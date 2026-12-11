const { AuditLog } = require("../models");

const logAudit = async ({
  actorId = null,
  role = null,
  action,
  entityType,
  entityId = null,
  before = null,
  after = null,
  ip = null,
}) => {
  try {
    await AuditLog.create({
      actor_id: actorId,
      role,
      action,
      entity_type: entityType,
      entity_id: entityId,
      before_json: before,
      after_json: after,
      ip_address: ip,
    });
  } catch (err) {
    console.error("AuditLog write error:", err.message);
  }
};

module.exports = { logAudit };
