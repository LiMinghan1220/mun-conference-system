const express = require('express');
const { getDb } = require('../config/db');
const { auth, isAdminOrSecretariat } = require('../middleware/auth');
const { addAuditLog } = require('../services/audit');

const router = express.Router();

// List all countries
router.get('/', auth, (req, res) => {
  try {
    const db = getDb();
    const { search } = req.query;
    let sql = 'SELECT * FROM countries WHERE 1=1';
    const params = [];
    if (search) { sql += ' AND (name LIKE ? OR name_en LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    sql += ' ORDER BY name';
    const countries = db.prepare(sql).all(...params);
    res.json({ countries });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Bulk create countries
router.post('/', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const { countries } = req.body;
    if (!countries || !Array.isArray(countries) || countries.length === 0) {
      return res.status(400).json({ error: '请提供国家列表' });
    }

    const insert = db.prepare('INSERT OR IGNORE INTO countries (name, name_en, flag_emoji) VALUES (?,?,?)');
    const insertMany = db.transaction((list) => {
      for (const c of list) {
        if (c.name) insert.run(c.name, c.name_en || null, c.flag_emoji || null);
      }
    });
    insertMany(countries);

    addAuditLog(req.user.id, 'COUNTRIES_CREATE', 'countries', null, { count: countries.length }, req.ip);
    res.status(201).json({ message: `已添加 ${countries.length} 个国家` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Country assignments
router.get('/assignments', auth, (req, res) => {
  try {
    const db = getDb();
    const { conference_id, committee_id } = req.query;

    let sql = `
      SELECT ca.*, cm.name as committee_name, c.flag_emoji, u.real_name as delegate_name, u.username,
        conf.name as conference_name
      FROM country_assignments ca
      JOIN committees cm ON ca.committee_id = cm.id
      JOIN conferences conf ON cm.conference_id = conf.id
      LEFT JOIN countries c ON ca.country_id = c.id
      LEFT JOIN registrations r ON ca.registration_id = r.id
      LEFT JOIN users u ON r.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (conference_id) {
      sql += ' AND conf.id = ?';
      params.push(conference_id);
    }
    if (committee_id) { sql += ' AND ca.committee_id=?'; params.push(committee_id); }

    sql += ' ORDER BY ca.committee_id, ca.country_name';

    const assignments = db.prepare(sql).all(...params);
    res.json({ assignments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Assign country to delegate
router.post('/assign', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const { registration_id, committee_id, country_id, country_name, notes } = req.body;

    if (!registration_id || !committee_id || !country_name) {
      return res.status(400).json({ error: '缺少必要信息' });
    }

    const reg = db.prepare('SELECT * FROM registrations r JOIN users u ON r.user_id=u.id WHERE r.id=?').get(registration_id);
    if (!reg) return res.status(404).json({ error: '报名不存在' });
    if (reg.status !== 'accepted') return res.status(400).json({ error: '只有已录取的代表才能分配国家' });

    // Check committee belongs to same conference
    const cm = db.prepare('SELECT * FROM committees WHERE id=? AND conference_id=?').get(committee_id, reg.conference_id);
    if (!cm) return res.status(400).json({ error: '委员会不在此会议中' });

    // Check duplicate: same committee same country
    const existingCountry = db.prepare('SELECT * FROM country_assignments WHERE committee_id=? AND country_id=?').get(committee_id, country_id);
    if (existingCountry) return res.status(409).json({ error: '该国家已被分配' });

    // Check duplicate: same registration same committee
    const existingReg = db.prepare('SELECT * FROM country_assignments WHERE registration_id=? AND committee_id=?').get(registration_id, committee_id);
    if (existingReg) return res.status(409).json({ error: '该代表已在此委员会分配过国家' });

    const result = db.prepare(`
      INSERT INTO country_assignments (registration_id, committee_id, country_id, country_name, assigned_by, notes)
      VALUES (?,?,?,?,?,?)
    `).run(registration_id, committee_id, country_id || null, country_name, req.user.id, notes || null);

    // Mark country as assigned in pool
    db.prepare('UPDATE country_pool SET is_assigned=1 WHERE committee_id=? AND country_id=?').run(committee_id, country_id);

    // Notify delegate
    db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)')
      .run(reg.user_id, '国家分配通知', `您在 ${cm.name} 中代表「${country_name}」`, 'assignment');

    addAuditLog(req.user.id, 'COUNTRY_ASSIGN', 'country_assignments', result.lastInsertRowid,
      { registration_id, committee_id, country_name }, req.ip);

    const assignment = db.prepare('SELECT * FROM country_assignments WHERE id=?').get(result.lastInsertRowid);
    res.status(201).json({ assignment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Batch assign
router.post('/assign-batch', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const { assignments } = req.body;
    if (!assignments || !Array.isArray(assignments)) return res.status(400).json({ error: '请提供分配列表' });

    const insert = db.prepare(`
      INSERT OR IGNORE INTO country_assignments (registration_id, committee_id, country_id, country_name, assigned_by)
      VALUES (?,?,?,?,?)
    `);
    const markAssigned = db.prepare('UPDATE country_pool SET is_assigned=1 WHERE committee_id=? AND country_id=?');

    const insertBatch = db.transaction((list) => {
      for (const a of list) {
        insert.run(a.registration_id, a.committee_id, a.country_id, a.country_name, req.user.id);
        markAssigned.run(a.committee_id, a.country_id);
      }
    });
    insertBatch(assignments);

    addAuditLog(req.user.id, 'COUNTRY_BATCH_ASSIGN', 'country_assignments', null, { count: assignments.length }, req.ip);
    res.status(201).json({ message: `已分配 ${assignments.length} 个国家` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/assignments/:id', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const assignment = db.prepare('SELECT * FROM country_assignments WHERE id=?').get(req.params.id);
    if (!assignment) return res.status(404).json({ error: '分配不存在' });

    db.prepare('DELETE FROM country_assignments WHERE id=?').run(req.params.id);
    db.prepare('UPDATE country_pool SET is_assigned=0 WHERE committee_id=? AND country_id=?').run(assignment.committee_id, assignment.country_id);

    addAuditLog(req.user.id, 'COUNTRY_UNASSIGN', 'country_assignments', req.params.id, assignment, req.ip);
    res.json({ message: '国家分配已取消' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
