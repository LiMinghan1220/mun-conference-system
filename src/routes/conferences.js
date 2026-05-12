const express = require('express');
const { getDb } = require('../config/db');
const { auth, isAdmin, isAdminOrSecretariat, isChairOrAbove } = require('../middleware/auth');
const { addAuditLog } = require('../services/audit');

const router = express.Router();

router.get('/', auth, (req, res) => {
  try {
    const db = getDb();
    const { status, search, page = 1, limit = 20 } = req.query;
    let sql = 'SELECT c.*, u.real_name as creator_name FROM conferences c LEFT JOIN users u ON c.created_by = u.id WHERE 1=1';
    const params = [];

    if (status) { sql += ' AND c.status = ?'; params.push(status); }
    if (search) { sql += ' AND (c.name LIKE ? OR c.theme LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

    const countSql = sql.replace('SELECT c.*, u.real_name as creator_name', 'SELECT COUNT(*) as total');
    const { total } = db.prepare(countSql).get(...params);

    // Exclude finished/cancelled from default view unless specifically filtered
    if (!status) {
      sql += ' AND c.status NOT IN (\'finished\',\'cancelled\')';
    } else if (status === 'all') {
      // Remove the status filter that was added above
      const idx = params.findIndex(p => p === status);
      if (idx >= 0) { params.splice(idx, 1); sql = sql.replace(' AND c.status = ?', ''); }
    }

    sql += ' ORDER BY c.created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const conferences = db.prepare(sql).all(...params);

    // For each conference, get committee count and registration count
    for (const conf of conferences) {
      const { cnt: cc } = db.prepare('SELECT COUNT(*) as cnt FROM committees WHERE conference_id=?').get(conf.id);
      const { cnt: rc } = db.prepare('SELECT COUNT(*) as cnt FROM registrations WHERE conference_id=?').get(conf.id);
      conf.committee_count = cc;
      conf.registration_count = rc;
    }

    res.json({ conferences, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', auth, (req, res) => {
  try {
    const db = getDb();
    const conf = db.prepare('SELECT c.*, u.real_name as creator_name FROM conferences c LEFT JOIN users u ON c.created_by = u.id WHERE c.id=?').get(req.params.id);
    if (!conf) return res.status(404).json({ error: '会议不存在' });

    // Get committees with chair info
    const committees = db.prepare(`
      SELECT cm.*,
        (SELECT COUNT(*) FROM registrations r WHERE r.conference_id = cm.conference_id AND r.status='accepted' AND
          EXISTS(SELECT 1 FROM academic_tests at WHERE at.registration_id=r.id AND at.committee_id=cm.id)
        ) as assigned_count
      FROM committees cm WHERE cm.conference_id=? ORDER BY cm.id
    `).all(conf.id);

    for (const cm of committees) {
      const chairs = db.prepare(`
        SELECT u.id, u.username, u.real_name, cc.chair_role
        FROM committee_chairs cc JOIN users u ON cc.user_id = u.id
        WHERE cc.committee_id=?
      `).all(cm.id);
      cm.chairs = chairs;
    }

    conf.committees = committees;
    conf.settings = conf.settings ? JSON.parse(conf.settings) : {};
    res.json({ conference: conf });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const { name, theme, description, start_date, end_date, location, registration_open, registration_deadline, status, max_delegates, settings } = req.body;

    if (!name || !start_date || !end_date) {
      return res.status(400).json({ error: '会议名称、开始和结束日期为必填项' });
    }

    const result = db.prepare(`
      INSERT INTO conferences (name, theme, description, start_date, end_date, location, registration_open, registration_deadline, status, max_delegates, settings, created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(name, theme || null, description || null, start_date, end_date, location || null,
      registration_open ? 1 : 0, registration_deadline || null, status || 'draft', max_delegates || null,
      JSON.stringify(settings || {}), req.user.id);

    const conference = db.prepare('SELECT * FROM conferences WHERE id=?').get(result.lastInsertRowid);
    addAuditLog(req.user.id, 'CONFERENCE_CREATE', 'conferences', conference.id, { name }, req.ip);
    res.status(201).json({ conference });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const conference = db.prepare('SELECT * FROM conferences WHERE id=?').get(req.params.id);
    if (!conference) return res.status(404).json({ error: '会议不存在' });

    const { name, theme, description, start_date, end_date, location, registration_open, registration_deadline, status, max_delegates, settings } = req.body;
    db.prepare(`
      UPDATE conferences SET name=?, theme=?, description=?, start_date=?, end_date=?, location=?,
      registration_open=?, registration_deadline=?, status=?, max_delegates=?, settings=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).run(
      name || conference.name, theme !== undefined ? theme : conference.theme,
      description !== undefined ? description : conference.description,
      start_date || conference.start_date, end_date || conference.end_date,
      location !== undefined ? location : conference.location,
      registration_open !== undefined ? (registration_open ? 1 : 0) : conference.registration_open,
      registration_deadline !== undefined ? registration_deadline : conference.registration_deadline,
      status || conference.status, max_delegates !== undefined ? max_delegates : conference.max_delegates,
      JSON.stringify(settings !== undefined ? settings : JSON.parse(conference.settings || '{}')),
      conference.id
    );

    const updated = db.prepare('SELECT * FROM conferences WHERE id=?').get(conference.id);
    addAuditLog(req.user.id, 'CONFERENCE_UPDATE', 'conferences', conference.id, req.body, req.ip);
    res.json({ conference: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', isAdmin, (req, res) => {
  try {
    const db = getDb();
    const conference = db.prepare('SELECT * FROM conferences WHERE id=?').get(req.params.id);
    if (!conference) return res.status(404).json({ error: '会议不存在' });

    const regCount = db.prepare('SELECT COUNT(*) as cnt FROM registrations WHERE conference_id=?').get(req.params.id);
    if (regCount.cnt > 0) {
      return res.status(400).json({ error: '该会议已有报名记录，无法删除。请先取消所有报名。' });
    }

    db.prepare('DELETE FROM conferences WHERE id=?').run(req.params.id);
    addAuditLog(req.user.id, 'CONFERENCE_DELETE', 'conferences', req.params.id, { name: conference.name }, req.ip);
    res.json({ message: '会议已删除' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
