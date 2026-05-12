const express = require('express');
const { getDb } = require('../config/db');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, (req, res) => {
  try {
    const db = getDb();
    const { is_read, page = 1, limit = 20 } = req.query;

    let sql = 'SELECT * FROM notifications WHERE user_id = ?';
    const params = [req.user.id];

    if (is_read !== undefined) { sql += ' AND is_read = ?'; params.push(is_read === '1' ? 1 : 0); }

    const countSql = `SELECT COUNT(*) as total FROM (${sql})`;
    const { total } = db.prepare(countSql).get(...params);

    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const notifications = db.prepare(sql).all(...params);
    const unreadCount = db.prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id=? AND is_read=0').get(req.user.id);

    res.json({ notifications, total, unreadCount: unreadCount.cnt, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/read', auth, (req, res) => {
  try {
    const db = getDb();
    db.prepare('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
    res.json({ message: '已标记为已读' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/read-all', auth, (req, res) => {
  try {
    const db = getDb();
    db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=?').run(req.user.id);
    res.json({ message: '全部已标记为已读' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
