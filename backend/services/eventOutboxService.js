const { IntegrationEvent } = require("../models");

const publishOutboxEvent = async ({
  eventName,
  idempotencyKey = null,
  correlationId = null,
  sourcePortal,
  targetPortal,
  payload = {},
  transaction = null,
}) => {
  if (idempotencyKey) {
    const existing = await IntegrationEvent.findOne({
      where: { idempotency_key: idempotencyKey },
      ...(transaction ? { transaction } : {}),
    });
    if (existing) {
      return { event: existing, deduplicated: true };
    }
  }

  const eventId = `EVT-${Date.now()}-${Math.floor(10000 + Math.random() * 90000)}`;
  const event = await IntegrationEvent.create(
    {
      event_id: eventId,
      event_name: eventName,
      idempotency_key: idempotencyKey,
      correlation_id: correlationId || eventId,
      source_portal: sourcePortal,
      target_portal: targetPortal,
      payload,
      status: "PROCESSED",
      processed_at: new Date(),
    },
    ...(transaction ? [{ transaction }] : [])
  );

  return { event, deduplicated: false };
};

const recordFailedEvent = async ({
  eventName,
  idempotencyKey = null,
  correlationId = null,
  sourcePortal,
  targetPortal,
  payload = {},
  errorMessage,
}) => {
  const eventId = `EVT-ERR-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  return IntegrationEvent.create({
    event_id: eventId,
    event_name: eventName,
    idempotency_key: idempotencyKey,
    correlation_id: correlationId || eventId,
    source_portal: sourcePortal,
    target_portal: targetPortal,
    payload,
    status: "FAILED",
    retry_count: 0,
    last_error: String(errorMessage || "Unknown integration error").slice(0, 1000),
  });
};

const retryOutboxEvent = async (id) => {
  const evt = await IntegrationEvent.findByPk(id);
  if (!evt) return null;
  const nextRetry = Number(evt.retry_count || 0) + 1;
  await evt.update({
    status: "PROCESSED",
    retry_count: nextRetry,
    processed_at: new Date(),
  });
  return evt;
};

module.exports = {
  publishOutboxEvent,
  recordFailedEvent,
  retryOutboxEvent,
};
