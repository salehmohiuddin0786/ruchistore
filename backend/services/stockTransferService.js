const {
  StockTransfer,
  StockTransferItem,
  Warehouse,
  Shop,
  Product,
  InventoryBalance,
  DeliveryPartner,
  User,
} = require("../models");
const { sequelize } = require("../config/db");
const { AppError } = require("../middleware/error.middleware");
const { getAvailableQty, applyBalanceMovement } = require("./inventoryService");
const { publishOutboxEvent } = require("./eventOutboxService");
const { logAudit } = require("./auditService");

const getCentralWarehouse = async (transaction = null) => {
  const [wh] = await Warehouse.findOrCreate({
    where: { code: "RUCHI-CENTRAL-WH-01" },
    defaults: {
      name: "Ruchi Store Central Warehouse",
      code: "RUCHI-CENTRAL-WH-01",
      address: "Plot 10, IDA Uppal Logistics Hub",
      city: "Hyderabad",
      state: "Telangana",
      pincode: "500039",
      is_active: true,
    },
    ...(transaction ? { transaction } : {}),
  });
  return wh;
};

/**
 * STEP 1: Shop Owner submits a Stock Transfer Request
 */
async function createTransferRequest({ shopId, userId, items, notes, req = null }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError("At least one product is required for a stock transfer request", 400, "EMPTY_TRANSFER");
  }

  return sequelize.transaction(async (t) => {
    const centralWh = await getCentralWarehouse(t);
    const shop = await Shop.findByPk(shopId, { transaction: t });
    if (!shop) throw new AppError("Shop not found", 404, "SHOP_NOT_FOUND");

    const transferNumber = `STR-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
    const transfer = await StockTransfer.create(
      {
        transfer_number: transferNumber,
        warehouse_id: centralWh.id,
        shop_id: shop.id,
        requested_by_id: userId,
        status: "PENDING",
        delivery_status: "UNASSIGNED",
        notes: notes || null,
      },
      { transaction: t }
    );

    for (const item of items) {
      const qty = Math.floor(Number(item.quantity || 0));
      if (qty <= 0) throw new AppError("Requested quantity must be positive", 400, "INVALID_QTY");
      const product = await Product.findByPk(item.productId, { transaction: t });
      if (!product) throw new AppError(`Product #${item.productId} not found`, 404, "PRODUCT_NOT_FOUND");

      await StockTransferItem.create(
        {
          stock_transfer_id: transfer.id,
          product_id: product.id,
          sku: product.sku,
          product_name: product.name,
          requested_qty: qty,
          approved_qty: qty,
        },
        { transaction: t }
      );
    }

    await publishOutboxEvent({
      eventName: "warehouse.transfer.requested",
      idempotencyKey: `STR-REQ-${transfer.id}`,
      correlationId: transferNumber,
      sourcePortal: "SHOP_OWNER",
      targetPortal: "WAREHOUSE",
      payload: { transferId: transfer.id, transferNumber, shopId: shop.id },
      transaction: t,
    });

    await logAudit({
      userId,
      action: "STOCK_TRANSFER_REQUESTED",
      entityType: "STOCK_TRANSFER",
      entityId: transfer.id,
      afterData: { transferNumber, shopId: shop.id, itemCount: items.length },
      req,
      transaction: t,
    });

    return StockTransfer.findByPk(transfer.id, {
      include: [{ model: StockTransferItem, as: "items" }, { model: Shop, as: "shop", attributes: ["id", "name"] }],
      transaction: t,
    });
  });
}

/**
 * STEP 2: Warehouse approves, rejects, or prepares the transfer request
 */
async function reviewTransferRequest({ transferId, decision, approvedItems = [], reason, userId, req = null }) {
  return sequelize.transaction(async (t) => {
    const transfer = await StockTransfer.findByPk(transferId, {
      include: [{ model: StockTransferItem, as: "items" }],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!transfer) throw new AppError("Stock transfer not found", 404, "TRANSFER_NOT_FOUND");

    if (decision === "REJECT") {
      if (!["PENDING", "APPROVED"].includes(transfer.status)) {
        throw new AppError(`Cannot reject transfer in '${transfer.status}' status`, 400, "INVALID_TRANSITION");
      }
      await transfer.update({ status: "REJECTED", approved_by_id: userId, rejection_reason: reason || "Rejected by Warehouse" }, { transaction: t });
      return transfer;
    }

    if (decision === "APPROVE") {
      if (transfer.status !== "PENDING") {
        throw new AppError(`Transfer must be PENDING to approve (current: ${transfer.status})`, 400, "INVALID_TRANSITION");
      }
      const overrideMap = new Map((approvedItems || []).map((x) => [Number(x.itemId), Math.floor(Number(x.approvedQty))]));
      for (const item of transfer.items || []) {
        const appQty = overrideMap.has(item.id) ? overrideMap.get(item.id) : item.requested_qty;
        if (appQty < 0) throw new AppError("Approved quantity cannot be negative", 400, "INVALID_QTY");
        const bal = await InventoryBalance.findOne({
          where: { product_id: item.product_id, owner_type: "WAREHOUSE", warehouse_id: transfer.warehouse_id },
          transaction: t,
        });
        const avail = bal ? getAvailableQty(bal) : 0;
        if (avail < appQty) {
          throw new AppError(`Insufficient warehouse stock for ${item.product_name}. Available: ${avail}, approved: ${appQty}`, 400, "INSUFFICIENT_WAREHOUSE_STOCK");
        }
        await item.update({ approved_qty: appQty }, { transaction: t });
      }
      await transfer.update({ status: "APPROVED", approved_by_id: userId }, { transaction: t });
      await publishOutboxEvent({
        eventName: "warehouse.transfer.approved",
        idempotencyKey: `STR-APP-${transfer.id}`,
        correlationId: transfer.transfer_number,
        sourcePortal: "WAREHOUSE",
        targetPortal: "SHOP_OWNER",
        payload: { transferId: transfer.id, transferNumber: transfer.transfer_number },
        transaction: t,
      });
      return transfer;
    }

    if (decision === "PREPARE") {
      if (!["APPROVED", "PREPARING"].includes(transfer.status)) {
        throw new AppError("Transfer must be APPROVED to prepare", 400, "INVALID_TRANSITION");
      }
      await transfer.update({ status: "READY_FOR_DISPATCH" }, { transaction: t });
      return transfer;
    }

    throw new AppError("Invalid review decision", 400, "INVALID_DECISION");
  });
}

/**
 * STEP 3: Warehouse dispatches stock & assigns Delivery Partner (reduces warehouse stock ONCE into in-transit)
 */
async function dispatchTransfer({ transferId, deliveryPartnerId, notes, userId, req = null }) {
  return sequelize.transaction(async (t) => {
    const transfer = await StockTransfer.findByPk(transferId, {
      include: [{ model: StockTransferItem, as: "items" }],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!transfer) throw new AppError("Stock transfer not found", 404, "TRANSFER_NOT_FOUND");
    if (!["APPROVED", "PREPARING", "READY_FOR_DISPATCH"].includes(transfer.status)) {
      throw new AppError(`Transfer cannot be dispatched from '${transfer.status}'`, 400, "INVALID_DISPATCH_STATE");
    }

    if (deliveryPartnerId) {
      const dp = await DeliveryPartner.findByPk(deliveryPartnerId, { transaction: t });
      if (!dp) throw new AppError("Delivery partner not found", 404, "DELIVERY_PARTNER_NOT_FOUND");
    }

    const dispatchRef = `DSP-${Date.now().toString().slice(-6)}`;
    const challanNo = `CHN-${transfer.id}-${Math.floor(100 + Math.random() * 900)}`;

    for (const item of transfer.items || []) {
      const qty = Number(item.approved_qty || item.requested_qty || 0);
      if (qty <= 0) continue;

      const whBal = await InventoryBalance.findOne({
        where: { product_id: item.product_id, owner_type: "WAREHOUSE", warehouse_id: transfer.warehouse_id },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (!whBal || getAvailableQty(whBal) < qty) {
        throw new AppError(`Insufficient warehouse stock to dispatch ${item.product_name}`, 400, "INSUFFICIENT_WAREHOUSE_STOCK");
      }

      // Deduct from central warehouse ONCE and move to in_transit_qty
      await applyBalanceMovement({
        balanceId: whBal.id,
        movementType: "TRANSFER_OUT",
        quantity: qty,
        referenceType: "STOCK_TRANSFER",
        referenceId: transfer.id,
        performedById: userId,
        notes: `Dispatched ${transfer.transfer_number} (${dispatchRef}) to Shop #${transfer.shop_id}`,
        transaction: t,
      });

      await item.update(
        {
          dispatched_qty: qty,
          in_transit_qty: qty,
          batch_number: whBal.batch_number || null,
        },
        { transaction: t }
      );
    }

    await transfer.update(
      {
        status: "DISPATCHED",
        delivery_status: deliveryPartnerId ? "ASSIGNED" : "IN_TRANSIT",
        delivery_partner_id: deliveryPartnerId ? Number(deliveryPartnerId) : null,
        dispatched_by_id: userId,
        dispatch_reference: dispatchRef,
        challan_number: challanNo,
        dispatched_at: new Date(),
        notes: notes || transfer.notes,
      },
      { transaction: t }
    );

    await publishOutboxEvent({
      eventName: "warehouse.transfer.dispatched",
      idempotencyKey: `STR-DSP-${transfer.id}`,
      correlationId: transfer.transfer_number,
      sourcePortal: "WAREHOUSE",
      targetPortal: "DELIVERY",
      payload: { transferId: transfer.id, dispatchRef, challanNo, deliveryPartnerId },
      transaction: t,
    });

    await logAudit({
      userId,
      action: "STOCK_TRANSFER_DISPATCHED",
      entityType: "STOCK_TRANSFER",
      entityId: transfer.id,
      afterData: { dispatchRef, challanNo, deliveryPartnerId },
      req,
      transaction: t,
    });

    return transfer;
  });
}

/**
 * STEP 4 & 5: Delivery Partner updates status & confirms delivery -> AUTOMATICALLY updates Shop Inventory ONCE
 */
async function confirmTransferDelivery({
  transferId,
  deliveryStatus,
  itemReceipts = [],
  recipientName,
  proofOfDeliveryUrl,
  remarks,
  userId,
  req = null,
}) {
  return sequelize.transaction(async (t) => {
    const transfer = await StockTransfer.findByPk(transferId, {
      include: [{ model: StockTransferItem, as: "items" }],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!transfer) throw new AppError("Stock transfer not found", 404, "TRANSFER_NOT_FOUND");

    if (["PICKED_UP", "IN_TRANSIT", "ARRIVED"].includes(deliveryStatus)) {
      await transfer.update(
        {
          status: deliveryStatus === "PICKED_UP" ? "IN_TRANSIT" : deliveryStatus,
          delivery_status: deliveryStatus,
          delivery_remarks: remarks || transfer.delivery_remarks,
        },
        { transaction: t }
      );
      return { transfer, duplicatePrevented: false };
    }

    if (["FAILED_DELIVERY", "RETURNED"].includes(deliveryStatus)) {
      if (transfer.stock_synced) {
        throw new AppError("Cannot mark delivered transfer as failed", 400, "ALREADY_DELIVERED");
      }
      for (const item of transfer.items || []) {
        await item.update({ in_transit_qty: 0 }, { transaction: t });
      }
      await transfer.update(
        {
          status: deliveryStatus,
          delivery_status: deliveryStatus,
          delivery_remarks: remarks || "Delivery failed / returned to warehouse",
        },
        { transaction: t }
      );
      return { transfer, duplicatePrevented: false };
    }

    if (!["DELIVERED", "PARTIALLY_DELIVERED"].includes(deliveryStatus)) {
      throw new AppError("Unsupported delivery status", 400, "INVALID_DELIVERY_STATUS");
    }

    // IDEMPOTENCY GUARD: Prevent duplicate delivery webhook from double-incrementing shop stock
    if (transfer.stock_synced) {
      return { transfer, duplicatePrevented: true };
    }

    if (!["DISPATCHED", "IN_TRANSIT", "ARRIVED"].includes(transfer.status)) {
      throw new AppError(`Transfer must be DISPATCHED before delivery confirmation (current: ${transfer.status})`, 400, "NOT_DISPATCHED");
    }

    const receiptMap = new Map((itemReceipts || []).map((r) => [Number(r.itemId || r.productId), r]));
    const receiptRef = `RCP-${transfer.id}-${Date.now().toString().slice(-5)}`;
    let anyPartial = deliveryStatus === "PARTIALLY_DELIVERED";

    for (const item of transfer.items || []) {
      const dispatched = Number(item.dispatched_qty || 0);
      if (dispatched <= 0) continue;

      const rec = receiptMap.get(item.id) || receiptMap.get(item.product_id);
      const deliveredQty = rec?.deliveredQty !== undefined ? Math.max(0, Math.min(dispatched, Math.floor(Number(rec.deliveredQty)))) : dispatched;
      const damagedQty = rec?.damagedQty !== undefined ? Math.max(0, Math.floor(Number(rec.damagedQty))) : 0;
      const missingQty = Math.max(0, dispatched - deliveredQty - damagedQty);

      if (deliveredQty < dispatched) anyPartial = true;

      if (deliveredQty > 0) {
        // 1. Automatically increment Shop's InventoryBalance
        const [shopBal] = await InventoryBalance.findOrCreate({
          where: {
            product_id: item.product_id,
            owner_type: "SHOP",
            shop_id: transfer.shop_id,
            stock_source: "RUCHI_SUPPLIED",
          },
          defaults: {
            product_id: item.product_id,
            owner_type: "SHOP",
            owner_id: transfer.shop_id,
            shop_id: transfer.shop_id,
            stock_source: "RUCHI_SUPPLIED",
            physical_qty: 0,
            reserved_qty: 0,
            batch_number: item.batch_number || null,
          },
          transaction: t,
        });

        await applyBalanceMovement({
          balanceId: shopBal.id,
          movementType: "TRANSFER_IN",
          quantity: deliveredQty,
          referenceType: "STOCK_TRANSFER",
          referenceId: transfer.id,
          performedById: userId,
          notes: `Auto stock receipt ${receiptRef} from ${transfer.transfer_number}`,
          transaction: t,
        });

        // 2. Automatically sync Shop storefront Product.stock_quantity for Customer Portal visibility
        const whProd = await Product.findByPk(item.product_id, { transaction: t });
        let shopProd = await Product.findOne({
          where: { shop_id: transfer.shop_id, ...(whProd?.sku ? { sku: whProd.sku } : { name: item.product_name }) },
          transaction: t,
          lock: t.LOCK.UPDATE,
        });

        if (shopProd) {
          await shopProd.update(
            {
              stock_quantity: Number(shopProd.stock_quantity || 0) + deliveredQty,
              is_available: true,
            },
            { transaction: t }
          );
        } else if (whProd) {
          await Product.create(
            {
              shop_id: transfer.shop_id,
              category_id: whProd.category_id,
              name: whProd.name,
              slug: `${whProd.slug}-s${transfer.shop_id}-${Math.floor(100 + Math.random() * 900)}`,
              description: whProd.description,
              image: whProd.image,
              sku: whProd.sku,
              price: whProd.price,
              discount_price: whProd.discount_price,
              unit: whProd.unit,
              unit_value: whProd.unit_value,
              stock_quantity: deliveredQty,
              low_stock_threshold: whProd.low_stock_threshold,
              is_available: true,
              is_b2c_enabled: true,
            },
            { transaction: t }
          );
        }
      }

      if (damagedQty > 0) {
        const [shopBal] = await InventoryBalance.findOrCreate({
          where: {
            product_id: item.product_id,
            owner_type: "SHOP",
            shop_id: transfer.shop_id,
            stock_source: "RUCHI_SUPPLIED",
          },
          defaults: {
            product_id: item.product_id,
            owner_type: "SHOP",
            owner_id: transfer.shop_id,
            shop_id: transfer.shop_id,
            stock_source: "RUCHI_SUPPLIED",
            physical_qty: 0,
            reserved_qty: 0,
          },
          transaction: t,
        });
        await shopBal.update(
          {
            physical_qty: Number(shopBal.physical_qty || 0) + damagedQty,
            damaged_qty: Number(shopBal.damaged_qty || 0) + damagedQty,
          },
          { transaction: t }
        );
      }

      await item.update(
        {
          delivered_qty: deliveredQty,
          damaged_qty: damagedQty,
          missing_qty: missingQty,
          in_transit_qty: 0,
        },
        { transaction: t }
      );
    }

    const finalStatus = anyPartial ? "PARTIALLY_DELIVERED" : "DELIVERED";
    await transfer.update(
      {
        status: finalStatus,
        delivery_status: finalStatus,
        stock_synced: true,
        receipt_reference: receiptRef,
        delivered_at: new Date(),
        recipient_name: recipientName || "Shop Representative",
        proof_of_delivery_url: proofOfDeliveryUrl || null,
        delivery_remarks: remarks || null,
      },
      { transaction: t }
    );

    await publishOutboxEvent({
      eventName: anyPartial ? "delivery.partially_delivered" : "delivery.delivered",
      idempotencyKey: `STR-DEL-${transfer.id}`,
      correlationId: transfer.transfer_number,
      sourcePortal: "DELIVERY",
      targetPortal: "SHOP_OWNER",
      payload: { transferId: transfer.id, receiptRef, shopId: transfer.shop_id, finalStatus },
      transaction: t,
    });

    await publishOutboxEvent({
      eventName: "shop.stock.received",
      idempotencyKey: `STR-RCP-${transfer.id}`,
      correlationId: transfer.transfer_number,
      sourcePortal: "INVENTORY_SYNC",
      targetPortal: "CUSTOMER",
      payload: { transferId: transfer.id, receiptRef, shopId: transfer.shop_id },
      transaction: t,
    });

    await logAudit({
      userId,
      action: "SHOP_STOCK_AUTO_RECEIVED",
      entityType: "STOCK_TRANSFER",
      entityId: transfer.id,
      afterData: { receiptRef, finalStatus, shopId: transfer.shop_id },
      req,
      transaction: t,
    });

    return { transfer, duplicatePrevented: false };
  });
}

module.exports = {
  createTransferRequest,
  reviewTransferRequest,
  dispatchTransfer,
  confirmTransferDelivery,
};
