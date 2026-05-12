const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../config/db');
const { auth, isAdmin } = require('../middleware/auth');
const { addAuditLog } = require('../services/audit');

const router = express.Router();

router.get('/', auth, (req, res) => {
  try {
    const db = getDb();
    const { role, search, is_active, page = 1, limit = 20 } = req.query;

    if (req.user.role !== 'admin' && req.user.role !== 'secretariat') {
      return res.status(403).json({ error: '权限不足' });
    }

    let sql = 'SELECT id, username, email, real_name, role, phone, institution, is_active, created_at FROM users WHERE 1=1';
    const params = [];

    if (role) { sql += ' AND role=?'; params.push(role); }
    if (is_active !== undefined) { sql += ' AND is_active=?'; params.push(is_active === '1' ? 1 : 0); }
    if (search) { sql += ' AND (username LIKE ? OR email LIKE ? OR real_name LIKE ? OR institution LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`); }

    const countSql = sql.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) as total FROM');
    const { total } = db.prepare(countSql).get(...params);

    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const users = db.prepare(sql).all(...params);
    res.json({ users, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/chairs', auth, (req, res) => {
  try {
    const db = getDb();
    const chairs = db.prepare(
      "SELECT id, username, email, real_name, institution FROM users WHERE role IN ('chair','admin','secretariat') AND is_active=1 ORDER BY real_name"
    ).all();
    res.json({ chairs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/role', isAdmin, (req, res) => {
  try {
    const db = getDb();
    const { role } = req.body;
    if (!['admin', 'secretariat', 'chair', 'delegate'].includes(role)) {
      return res.status(400).json({ error: '无效的角色' });
    }

    db.prepare('UPDATE users SET role=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(role, req.params.id);
    addAuditLog(req.user.id, 'USER_ROLE_CHANGE', 'users', req.params.id, { new_role: role }, req.ip);
    res.json({ message: '角色已更新' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/toggle-active', isAdmin, (req, res) => {
  try {
    const db = getDb();
    const user = db.prepare('SELECT id, is_active FROM users WHERE id=?').get(req.params.id);
    if (!user) return res.status(404).json({ error: '用户不存在' });
    if (user.id === req.user.id) return res.status(400).json({ error: '不能禁用自己的账号' });

    const newStatus = user.is_active ? 0 : 1;
    db.prepare('UPDATE users SET is_active=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(newStatus, req.params.id);
    addAuditLog(req.user.id, 'USER_TOGGLE_ACTIVE', 'users', req.params.id, { is_active: newStatus }, req.ip);
    res.json({ message: newStatus ? '账号已启用' : '账号已禁用' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: edit user info
router.put('/:id', isAdmin, (req, res) => {
  try {
    const db = getDb();
    const user = db.prepare('SELECT id FROM users WHERE id=?').get(req.params.id);
    if (!user) return res.status(404).json({ error: '用户不存在' });

    const { username, email, real_name, phone, institution, role } = req.body;

    // Check username/email uniqueness
    if (username) {
      const dupUser = db.prepare('SELECT id FROM users WHERE username=? AND id!=?').get(username, req.params.id);
      if (dupUser) return res.status(409).json({ error: '用户名已被占用' });
    }
    if (email) {
      const dupEmail = db.prepare('SELECT id FROM users WHERE email=? AND id!=?').get(email, req.params.id);
      if (dupEmail) return res.status(409).json({ error: '邮箱已被占用' });
    }

    db.prepare(`
      UPDATE users SET
        username = COALESCE(?, username),
        email = COALESCE(?, email),
        real_name = COALESCE(?, real_name),
        phone = ?,
        institution = ?,
        role = COALESCE(?, role),
        updated_at = CURRENT_TIMESTAMP
      WHERE id=?
    `).run(
      username || null, email || null, real_name || null,
      phone !== undefined ? phone : null,
      institution !== undefined ? institution : null,
      role || null,
      req.params.id
    );

    const updated = db.prepare('SELECT id, username, email, real_name, role, phone, institution, is_active, created_at FROM users WHERE id=?').get(req.params.id);
    addAuditLog(req.user.id, 'USER_EDIT', 'users', req.params.id, req.body, req.ip);
    res.json({ user: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: reset user password
router.put('/:id/reset-password', isAdmin, (req, res) => {
  try {
    const db = getDb();
    const user = db.prepare('SELECT id FROM users WHERE id=?').get(req.params.id);
    if (!user) return res.status(404).json({ error: '用户不存在' });

    const { new_password } = req.body;
    if (!new_password || new_password.length < 6) {
      return res.status(400).json({ error: '密码长度不能少于6位' });
    }

    const hash = bcrypt.hashSync(new_password, 10);
    db.prepare('UPDATE users SET password_hash=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(hash, req.params.id);
    addAuditLog(req.user.id, 'USER_PASSWORD_RESET', 'users', req.params.id, {}, req.ip);
    res.json({ message: '密码已重置' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
