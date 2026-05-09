const express = require('express');
const path = require('path');
const fs = require('fs');
const { getDb } = require('../config/db');
const { auth, isAdminOrSecretariat, isChairOrAbove } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { addAuditLog } = require('../services/audit');

const router = express.Router();

router.get('/', auth, (req, res) => {
  try {
    const db = getDb();
    const { conference_id, committee_id, category, page = 1, limit = 20 } = req.query;

    let sql = `
      SELECT f.*, u.real_name as uploader_name, c.name as conference_name, cm.name as committee_name
      FROM files f
      JOIN users u ON f.uploader_id = u.id
      LEFT JOIN conferences c ON f.conference_id = c.id
      LEFT JOIN committees cm ON f.committee_id = cm.id
      WHERE 1=1
    `;
    const params = [];

    if (conference_id) { sql += ' AND f.conference_id=?'; params.push(conference_id); }
    if (committee_id) { sql += ' AND f.committee_id=?'; params.push(committee_id); }
    if (category) { sql += ' AND f.category=?'; params.push(category); }

    const countSql = sql.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) as total FROM');
    const { total } = db.prepare(countSql).get(...params);

    sql += ' ORDER BY f.created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const files = db.prepare(sql).all(...params);
    res.json({ files, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', auth, upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: '请选择文件' });

    const db = getDb();
    const { conference_id, committee_id, category, description } = req.body;

    const result = db.prepare(`
      INSERT INTO files (conference_id, committee_id, uploader_id, filename, original_name, file_type, file_size, category, description)
      VALUES (?,?,?,?,?,?,?,?,?)
    `).run(
      conference_id || null, committee_id || null, req.user.id,
      req.file.filename, req.file.originalname, req.file.mimetype,
      req.file.size, category || 'other', description || null
    );

    const file = db.prepare('SELECT * FROM files WHERE id=?').get(result.lastInsertRowid);
    addAuditLog(req.user.id, 'FILE_UPLOAD', 'files', file.id, { original_name: file.original_name }, req.ip);

    res.status(201).json({ file });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/download/:id', auth, (req, res) => {
  try {
    const db = getDb();
    const file = db.prepare('SELECT * FROM files WHERE id=?').get(req.params.id);
    if (!file) return res.status(404).json({ error: '文件不存在' });

    const category = file.category || 'other';
    const filePath = path.join(__dirname, '..', '..', 'uploads', category, file.filename);

    if (!fs.existsSync(filePath)) return res.status(404).json({ error: '文件已从服务器删除' });

    db.prepare('UPDATE files SET download_count = download_count + 1 WHERE id=?').run(file.id);

    res.download(filePath, file.original_name);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const file = db.prepare('SELECT * FROM files WHERE id=?').get(req.params.id);
    if (!file) return res.status(404).json({ error: '文件不存在' });

    const category = file.category || 'other';
    const filePath = path.join(__dirname, '..', '..', 'uploads', category, file.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    db.prepare('DELETE FROM files WHERE id=?').run(req.params.id);
    addAuditLog(req.user.id, 'FILE_DELETE', 'files', req.params.id, { filename: file.original_name }, req.ip);
    res.json({ message: '文件已删除' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
