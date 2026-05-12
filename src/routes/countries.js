const express = require('express');
const { getDb } = require('../config/db');
const { auth, isChairOrAbove, isAdminOrSecretariat } = require('../middleware/auth');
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

// Assign country to delegate (chairs and admins)
router.post('/assign', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    const { registration_id, committee_id, country_id, country_name, notes } = req.body;

    if (!registration_id || !committee_id || !country_name) {
      return res.status(400).json({ error: '缺少必要信息' });
    }

    const reg = db.prepare('SELECT r.*, u.role, u.real_name FROM registrations r JOIN users u ON r.user_id=u.id WHERE r.id=?').get(registration_id);
    if (!reg) return res.status(404).json({ error: '报名不存在' });

    // Only accepted delegates can be assigned pool countries; custom countries can be assigned to anyone
    const isCustom = !country_id;
    if (!isCustom && reg.status !== 'accepted') {
      return res.status(400).json({ error: '只有已录取的代表才能分配预设国家' });
    }

    // Check committee belongs to same conference
    const cm = db.prepare('SELECT * FROM committees WHERE id=? AND conference_id=?').get(committee_id, reg.conference_id);
    if (!cm) return res.status(400).json({ error: '委员会不在此会议中' });

    // Check duplicate: same committee same country (only for pool countries)
    if (country_id) {
      const existingCountry = db.prepare('SELECT * FROM country_assignments WHERE committee_id=? AND country_id=?').get(committee_id, country_id);
      if (existingCountry) return res.status(409).json({ error: '该国家已被分配' });
    } else {
      // For custom countries, check by name within the committee
      const existingName = db.prepare('SELECT * FROM country_assignments WHERE committee_id=? AND country_name=? AND country_id IS NULL').get(committee_id, country_name);
      if (existingName) return res.status(409).json({ error: '该席位名称已被分配' });
    }

    // Check duplicate: same registration same committee
    const existingReg = db.prepare('SELECT * FROM country_assignments WHERE registration_id=? AND committee_id=?').get(registration_id, committee_id);
    if (existingReg) return res.status(409).json({ error: '该代表已在此委员会分配过席位' });

    const result = db.prepare(`
      INSERT INTO country_assignments (registration_id, committee_id, country_id, country_name, assigned_by, notes)
      VALUES (?,?,?,?,?,?)
    `).run(registration_id, committee_id, country_id || null, country_name, req.user.id, notes || null);

    // Mark country as assigned in pool (only for pool countries)
    if (country_id) {
      db.prepare('UPDATE country_pool SET is_assigned=1 WHERE committee_id=? AND country_id=?').run(committee_id, country_id);
    }

    // Notify delegate
    db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)')
      .run(reg.user_id, '席位分配通知', `您在 ${cm.name} 中代表「${country_name}」`, 'assignment');

    addAuditLog(req.user.id, 'COUNTRY_ASSIGN', 'country_assignments', result.lastInsertRowid,
      { registration_id, committee_id, country_name, is_custom: isCustom }, req.ip);

    const assignment = db.prepare('SELECT * FROM country_assignments WHERE id=?').get(result.lastInsertRowid);
    res.status(201).json({ assignment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Batch assign (admin/secretariat only for bulk operations)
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

// Unassign (chairs can unassign in their own committees, admins can unassign anywhere)
// Assign a seat to a chair directly (admin only, auto-registers if needed)
router.post('/assign-chair', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const { user_id, committee_id, country_name, country_id, notes } = req.body;

    if (!user_id || !committee_id || !country_name) {
      return res.status(400).json({ error: '缺少必要信息' });
    }

    const user = db.prepare('SELECT id, real_name, role FROM users WHERE id=?').get(user_id);
    if (!user) return res.status(404).json({ error: '用户不存在' });

    const cm = db.prepare('SELECT * FROM committees WHERE id=?').get(committee_id);
    if (!cm) return res.status(404).json({ error: '委员会不存在' });

    // Find or create registration for this user in the conference
    let reg = db.prepare('SELECT * FROM registrations WHERE user_id=? AND conference_id=?').get(user_id, cm.conference_id);
    if (!reg) {
      const result = db.prepare(`
        INSERT INTO registrations (user_id, conference_id, delegate_type, status, notes)
        VALUES (?,?,?,?,?)
      `).run(user_id, cm.conference_id, 'individual', 'accepted', JSON.stringify({ auto_created: true }));
      reg = db.prepare('SELECT * FROM registrations WHERE id=?').get(result.lastInsertRowid);
      db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)')
        .run(user_id, '席位分配通知', `您已被指定为 ${cm.name} 的成员，席位「${country_name}」`, 'assignment');
    }

    // Auto-add as chair if not already
    const existingChair = db.prepare('SELECT 1 FROM committee_chairs WHERE committee_id=? AND user_id=?').get(committee_id, user_id);
    if (!existingChair) {
      db.prepare('INSERT INTO committee_chairs (committee_id, user_id, chair_role) VALUES (?,?,?)').run(committee_id, user_id, 'director');
    }

    // Check duplicate: same registration same committee
    const existingAssignment = db.prepare('SELECT * FROM country_assignments WHERE registration_id=? AND committee_id=?').get(reg.id, committee_id);
    if (existingAssignment) {
      // Update existing assignment instead
      db.prepare('UPDATE country_assignments SET country_id=?, country_name=?, notes=?, assigned_by=? WHERE id=?')
        .run(country_id || null, country_name, notes || null, req.user.id, existingAssignment.id);
      const updated = db.prepare('SELECT * FROM country_assignments WHERE id=?').get(existingAssignment.id);
      return res.json({ assignment: updated, message: '席位已更新' });
    }

    const isCustom = !country_id;
    if (country_id) {
      const dup = db.prepare('SELECT * FROM country_assignments WHERE committee_id=? AND country_id=?').get(committee_id, country_id);
      if (dup) return res.status(409).json({ error: '该国家已被分配' });
    }

    const result = db.prepare(`
      INSERT INTO country_assignments (registration_id, committee_id, country_id, country_name, assigned_by, notes)
      VALUES (?,?,?,?,?,?)
    `).run(reg.id, committee_id, country_id || null, country_name, req.user.id, notes || null);

    if (country_id) {
      db.prepare('UPDATE country_pool SET is_assigned=1 WHERE committee_id=? AND country_id=?').run(committee_id, country_id);
    }

    addAuditLog(req.user.id, 'COUNTRY_ASSIGN_CHAIR', 'country_assignments', result.lastInsertRowid,
      { user_id, committee_id, country_name, is_custom: isCustom }, req.ip);

    const assignment = db.prepare('SELECT * FROM country_assignments WHERE id=?').get(result.lastInsertRowid);
    res.status(201).json({ assignment, message: '主席席位已分配' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/assignments/:id', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    const assignment = db.prepare('SELECT * FROM country_assignments WHERE id=?').get(req.params.id);
    if (!assignment) return res.status(404).json({ error: '分配不存在' });

    // Chairs can only unassign from their own committees
    if (req.user.role === 'chair') {
      const isChair = db.prepare('SELECT 1 FROM committee_chairs WHERE committee_id=? AND user_id=?').get(assignment.committee_id, req.user.id);
      if (!isChair) return res.status(403).json({ error: '只能取消自己委员会中的席位分配' });
    }

    db.prepare('DELETE FROM country_assignments WHERE id=?').run(req.params.id);
    if (assignment.country_id) {
      db.prepare('UPDATE country_pool SET is_assigned=0 WHERE committee_id=? AND country_id=?').run(assignment.committee_id, assignment.country_id);
    }

    addAuditLog(req.user.id, 'COUNTRY_UNASSIGN', 'country_assignments', req.params.id, assignment, req.ip);
    res.json({ message: '席位分配已取消' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
