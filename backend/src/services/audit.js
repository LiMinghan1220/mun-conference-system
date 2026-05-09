const { getDb } = require('../config/db');

function addAuditLog(userId, action, entityType, entityId, details, ip) {
  try {
    const db = getDb();
    const detailsStr = typeof details === 'string' ? details : JSON.stringify(details || {});
    db.prepare(
      'INSERT INTO audit_log (user_id, action, entity_type, entity_id, details, ip_address) VALUES (?,?,?,?,?,?)'
    ).run(userId, action, entityType, entityId, detailsStr, ip || null);
  } catch (e) {
    console.error('Audit log error:', e.message);
  }
}

module.exports = { addAuditLog };
