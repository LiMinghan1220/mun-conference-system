const jwt = require('jsonwebtoken');
const { JWT_SECRET, ROLES } = require('../config/constants');
const { getDb } = require('../config/db');

function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: '未提供认证令牌' });
  }

  try {
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    const db = getDb();
    const user = db.prepare('SELECT id, username, email, real_name, role, institution, is_active FROM users WHERE id = ?').get(decoded.id);
    if (!user) return res.status(401).json({ error: '用户不存在' });
    if (!user.is_active) return res.status(403).json({ error: '账号已被禁用' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: '令牌无效或已过期' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: '未认证' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: '权限不足' });
    }
    next();
  };
}

function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return next();
  try {
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    const db = getDb();
    const user = db.prepare('SELECT id, username, email, real_name, role, institution, is_active FROM users WHERE id = ?').get(decoded.id);
    if (user && user.is_active) req.user = user;
  } catch (_) {}
  next();
}

function isAdmin(req, res, next) { auth(req, res, () => requireRole(ROLES.ADMIN)(req, res, next)); }
function isAdminOrSecretariat(req, res, next) { auth(req, res, () => requireRole(ROLES.ADMIN, ROLES.SECRETARIAT)(req, res, next)); }
function isChairOrAbove(req, res, next) { auth(req, res, () => requireRole(ROLES.ADMIN, ROLES.SECRETARIAT, ROLES.CHAIR)(req, res, next)); }

module.exports = { auth, requireRole, optionalAuth, isAdmin, isAdminOrSecretariat, isChairOrAbove };
