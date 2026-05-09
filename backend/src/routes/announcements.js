const express = require('express');
const { getDb } = require('../config/db');
const { auth, isAdminOrSecretariat, isChairOrAbove } = require('../middleware/auth');
const { addAuditLog } = require('../services/audit');

const router = express.Router();

router.get('/', auth, (req, res) => {
  try {
    const db = getDb();
    const { conference_id, page = 1, limit = 20 } = req.query;

    let sql = `
      SELECT a.*, u.real_name as creator_name, c.name as conference_name
      FROM announcements a
      JOIN users u ON a.created_by = u.id
      JOIN conferences c ON a.conference_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (conference_id) { sql += ' AND a.conference_id=?'; params.push(conference_id); }

    const countSql = sql.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) as total FROM');
    const { total } = db.prepare(countSql).get(...params);

    sql += ' ORDER BY a.is_pinned DESC, a.created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const announcements = db.prepare(sql).all(...params);
    res.json({ announcements, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    const { conference_id, title, content, is_pinned } = req.body;

    if (!conference_id || !title || !content) {
      return res.status(400).json({ error: '请填写完整的公告信息' });
    }

    const result = db.prepare(`
      INSERT INTO announcements (conference_id, title, content, is_pinned, created_by)
      VALUES (?,?,?,?,?)
    `).run(conference_id, title, content, is_pinned ? 1 : 0, req.user.id);

    const announcement = db.prepare('SELECT * FROM announcements WHERE id=?').get(result.lastInsertRowid);

    // Notify all users of this conference's registrants
    const registrants = db.prepare('SELECT DISTINCT user_id FROM registrations WHERE conference_id=? AND status IN (\'accepted\',\'pending\',\'academic_test\',\'under_review\')').all(conference_id);
    const insertNotif = db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)');
    for (const r of registrants) {
      insertNotif.run(r.user_id, `[公告] ${title}`, content.substring(0, 200), 'announcement');
    }

    addAuditLog(req.user.id, 'ANNOUNCEMENT_CREATE', 'announcements', announcement.id, { title }, req.ip);
    res.status(201).json({ announcement });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    const { title, content, is_pinned } = req.body;
    db.prepare('UPDATE announcements SET title=?, content=?, is_pinned=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
      .run(title, content, is_pinned ? 1 : 0, req.params.id);
    const announcement = db.prepare('SELECT * FROM announcements WHERE id=?').get(req.params.id);
    res.json({ announcement });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM announcements WHERE id=?').run(req.params.id);
    res.json({ message: '公告已删除' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
