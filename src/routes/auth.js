const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDb } = require('../config/db');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/constants');
const { auth } = require('../middleware/auth');
const { addAuditLog } = require('../services/audit');

const router = express.Router();

function generateToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

router.post('/register', (req, res) => {
  try {
    const { username, email, password, real_name, phone, institution } = req.body;
    if (!username || !email || !password || !real_name) {
      return res.status(400).json({ error: '请填写所有必填字段' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: '密码长度不能少于6位' });
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
    if (existing) {
      return res.status(409).json({ error: '用户名或邮箱已被注册' });
    }

    const password_hash = bcrypt.hashSync(password, 10);
    const result = db.prepare(
      'INSERT INTO users (username, email, password_hash, real_name, role, phone, institution) VALUES (?,?,?,?,?,?,?)'
    ).run(username, email, password_hash, real_name, 'delegate', phone || null, institution || null);

    const user = db.prepare('SELECT id, username, email, real_name, role, institution FROM users WHERE id = ?').get(result.lastInsertRowid);

    addAuditLog(user.id, 'USER_REGISTER', 'users', user.id, '新用户注册', req.ip);

    const token = generateToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: '请输入用户名和密码' });
    }

    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE (username = ? OR email = ?) AND is_active = 1').get(username, username);

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    const token = generateToken(user);
    const { password_hash, ...userData } = user;
    res.json({ token, user: userData });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/me', auth, (req, res) => {
  res.json({ user: req.user });
});

router.put('/me', auth, (req, res) => {
  try {
    const db = getDb();
    const { real_name, phone, institution } = req.body;
    db.prepare('UPDATE users SET real_name=?, phone=?, institution=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
      .run(real_name, phone || null, institution || null, req.user.id);
    const user = db.prepare('SELECT id, username, email, real_name, role, phone, institution FROM users WHERE id=?').get(req.user.id);
    addAuditLog(req.user.id, 'PROFILE_UPDATE', 'users', req.user.id, '更新个人信息', req.ip);
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
