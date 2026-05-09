const express = require('express');
const { getDb } = require('../config/db');
const { auth, isAdminOrSecretariat, isChairOrAbove } = require('../middleware/auth');
const { addAuditLog } = require('../services/audit');

const router = express.Router({ mergeParams: true });

router.get('/', auth, (req, res) => {
  try {
    const db = getDb();
    const conferenceId = req.query.conference_id || req.params.conferenceId;
    let sql = 'SELECT cm.*, c.name as conference_name FROM committees cm JOIN conferences c ON cm.conference_id=c.id WHERE 1=1';
    const params = [];

    if (conferenceId) { sql += ' AND cm.conference_id=?'; params.push(conferenceId); }

    sql += ' ORDER BY cm.id';

    const committees = db.prepare(sql).all(...params);
    for (const cm of committees) {
      const chairs = db.prepare(
        'SELECT u.id, u.username, u.real_name, cc.chair_role FROM committee_chairs cc JOIN users u ON cc.user_id=u.id WHERE cc.committee_id=?'
      ).all(cm.id);
      cm.chairs = chairs;

      const { cnt } = db.prepare('SELECT COUNT(*) as cnt FROM country_pool WHERE committee_id=?').get(cm.id);
      const { assigned } = db.prepare('SELECT COUNT(*) as assigned FROM country_pool WHERE committee_id=? AND is_assigned=1').get(cm.id);
      cm.country_count = cnt;
      cm.assigned_count = assigned;
    }

    res.json({ committees });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', auth, (req, res) => {
  try {
    const db = getDb();
    const committee = db.prepare(`
      SELECT cm.*, c.name as conference_name, c.id as conference_id
      FROM committees cm JOIN conferences c ON cm.conference_id=c.id WHERE cm.id=?
    `).get(req.params.id);
    if (!committee) return res.status(404).json({ error: '委员会不存在' });

    const chairs = db.prepare(
      'SELECT u.id, u.username, u.real_name, cc.chair_role FROM committee_chairs cc JOIN users u ON cc.user_id=u.id WHERE cc.committee_id=?'
    ).all(committee.id);
    committee.chairs = chairs;

    const countries = db.prepare(`
      SELECT cp.*, c.name as country_name, c.name_en, c.flag_emoji
      FROM country_pool cp JOIN countries c ON cp.country_id=c.id WHERE cp.committee_id=?
    `).all(committee.id);
    committee.countries = countries;

    committee.settings = committee.settings ? JSON.parse(committee.settings) : {};
    res.json({ committee });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const { conference_id, name, name_en, topic, topic_en, description, capacity, language, difficulty, rules_of_procedure, settings } = req.body;

    if (!conference_id || !name) {
      return res.status(400).json({ error: '所属会议和委员会名称为必填项' });
    }

    const conf = db.prepare('SELECT id FROM conferences WHERE id=?').get(conference_id);
    if (!conf) return res.status(404).json({ error: '会议不存在' });

    const result = db.prepare(`
      INSERT INTO committees (conference_id, name, name_en, topic, topic_en, description, capacity, language, difficulty, rules_of_procedure, settings)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
    `).run(conference_id, name, name_en || null, topic || null, topic_en || null,
      description || null, capacity || 0, language || 'Chinese', difficulty || 'intermediate',
      rules_of_procedure || 'Standard', JSON.stringify(settings || {}));

    const committee = db.prepare('SELECT * FROM committees WHERE id=?').get(result.lastInsertRowid);
    addAuditLog(req.user.id, 'COMMITTEE_CREATE', 'committees', committee.id, { name, conference_id }, req.ip);
    res.status(201).json({ committee });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const cm = db.prepare('SELECT * FROM committees WHERE id=?').get(req.params.id);
    if (!cm) return res.status(404).json({ error: '委员会不存在' });

    const { name, name_en, topic, topic_en, description, capacity, language, difficulty, rules_of_procedure, settings } = req.body;
    db.prepare(`
      UPDATE committees SET name=?, name_en=?, topic=?, topic_en=?, description=?, capacity=?, language=?, difficulty=?, rules_of_procedure=?, settings=?, updated_at=CURRENT_TIMESTAMP WHERE id=?
    `).run(
      name || cm.name, name_en !== undefined ? name_en : cm.name_en,
      topic !== undefined ? topic : cm.topic, topic_en !== undefined ? topic_en : cm.topic_en,
      description !== undefined ? description : cm.description,
      capacity !== undefined ? capacity : cm.capacity,
      language || cm.language, difficulty || cm.difficulty,
      rules_of_procedure || cm.rules_of_procedure,
      JSON.stringify(settings !== undefined ? settings : JSON.parse(cm.settings || '{}')),
      cm.id
    );

    const updated = db.prepare('SELECT * FROM committees WHERE id=?').get(cm.id);
    addAuditLog(req.user.id, 'COMMITTEE_UPDATE', 'committees', cm.id, req.body, req.ip);
    res.json({ committee: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const cm = db.prepare('SELECT * FROM committees WHERE id=?').get(req.params.id);
    if (!cm) return res.status(404).json({ error: '委员会不存在' });

    db.prepare('DELETE FROM committees WHERE id=?').run(req.params.id);
    addAuditLog(req.user.id, 'COMMITTEE_DELETE', 'committees', req.params.id, { name: cm.name }, req.ip);
    res.json({ message: '委员会已删除' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Chair management
router.post('/:id/chairs', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const { user_id, chair_role } = req.body;
    if (!user_id) return res.status(400).json({ error: '请选择主席' });

    const cm = db.prepare('SELECT id FROM committees WHERE id=?').get(req.params.id);
    if (!cm) return res.status(404).json({ error: '委员会不存在' });

    const user = db.prepare('SELECT id, role FROM users WHERE id=?').get(user_id);
    if (!user) return res.status(404).json({ error: '用户不存在' });

    // Update user role to chair if delegate
    if (user.role === 'delegate') {
      db.prepare('UPDATE users SET role=? WHERE id=?').run('chair', user_id);
    }

    try {
      db.prepare('INSERT INTO committee_chairs (committee_id, user_id, chair_role) VALUES (?,?,?)')
        .run(req.params.id, user_id, chair_role || 'co_chair');
    } catch (e) {
      if (e.message.includes('UNIQUE')) return res.status(409).json({ error: '该用户已是此委员会主席团成员' });
      throw e;
    }

    addAuditLog(req.user.id, 'CHAIR_ASSIGN', 'committee_chairs', req.params.id, { user_id, chair_role }, req.ip);
    res.status(201).json({ message: '主席团成员已添加' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id/chairs/:userId', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM committee_chairs WHERE committee_id=? AND user_id=?').run(req.params.id, req.params.userId);
    addAuditLog(req.user.id, 'CHAIR_REMOVE', 'committee_chairs', req.params.id, { user_id: req.params.userId }, req.ip);
    res.json({ message: '主席团成员已移除' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Country pool management
router.get('/:id/countries', auth, (req, res) => {
  try {
    const db = getDb();
    const countries = db.prepare(`
      SELECT cp.*, c.name as country_name, c.name_en, c.flag_emoji
      FROM country_pool cp JOIN countries c ON cp.country_id=c.id WHERE cp.committee_id=?
    `).all(req.params.id);
    res.json({ countries });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/countries', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const { country_ids } = req.body;
    if (!country_ids || !Array.isArray(country_ids) || country_ids.length === 0) {
      return res.status(400).json({ error: '请选择要添加的国家' });
    }

    const insert = db.prepare('INSERT OR IGNORE INTO country_pool (committee_id, country_id) VALUES (?,?)');
    const insertMany = db.transaction((ids) => {
      for (const cid of ids) {
        insert.run(req.params.id, cid);
      }
    });
    insertMany(country_ids);

    addAuditLog(req.user.id, 'COUNTRY_POOL_ADD', 'committees', req.params.id, { country_ids }, req.ip);
    res.status(201).json({ message: '国家已添加到候选池' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id/countries/:countryId', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM country_pool WHERE committee_id=? AND country_id=?').run(req.params.id, req.params.countryId);
    res.json({ message: '国家已从候选池移除' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
