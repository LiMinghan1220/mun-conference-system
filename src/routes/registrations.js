const express = require('express');
const { getDb } = require('../config/db');
const { auth, isAdminOrSecretariat, isChairOrAbove } = require('../middleware/auth');
const { REGISTRATION_STATUS, STATUS_FLOW } = require('../config/constants');
const { addAuditLog } = require('../services/audit');

const router = express.Router();

// Delegate: submit registration
router.post('/', auth, (req, res) => {
  try {
    const db = getDb();
    const { conference_id, delegate_type, delegation_name, experience, committee_preferences,
      gender, id_number, emergency_contact, emergency_contact_phone, qq, wechat, grade, high_school, other_experience, institution, phone } = req.body;

    if (!conference_id) return res.status(400).json({ error: '请选择会议' });

    const conf = db.prepare('SELECT * FROM conferences WHERE id=?').get(conference_id);
    if (!conf) return res.status(404).json({ error: '会议不存在' });
    if (conf.status !== 'open' && conf.status !== 'ongoing') return res.status(400).json({ error: '该会议当前不开放报名' });
    if (!conf.registration_open) return res.status(400).json({ error: '该会议报名尚未开放' });
    if (conf.registration_deadline && new Date(conf.registration_deadline) < new Date()) {
      return res.status(400).json({ error: '报名已截止' });
    }

    const existing = db.prepare('SELECT id, status FROM registrations WHERE user_id=? AND conference_id=?').get(req.user.id, conference_id);
    if (existing) {
      if (existing.status !== 'cancelled') {
        return res.status(409).json({ error: '您已提交过该会议的报名，当前状态：' + existing.status });
      }
      // Reactivate cancelled registration
      db.prepare('UPDATE registrations SET status=?, delegate_type=?, delegation_name=?, experience=?, notes=?, submitted_at=CURRENT_TIMESTAMP, reviewed_at=NULL, reviewed_by=NULL WHERE id=?')
        .run('pending', delegate_type || 'individual', delegation_name || null, experience || null, JSON.stringify(committee_preferences || []), existing.id);
      addAuditLog(req.user.id, 'REGISTRATION_REACTIVATE', 'registrations', existing.id, { conference_id }, req.ip);

      // Create notification
      const admins = db.prepare("SELECT id FROM users WHERE role IN ('admin','secretariat')").all();
      const insertNotif = db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)');
      for (const a of admins) {
        insertNotif.run(a.id, '报名重新激活', `${req.user.real_name} 重新激活了 ${conf.name} 的报名`, 'registration');
      }

      return res.json({ registration: db.prepare('SELECT * FROM registrations WHERE id=?').get(existing.id) });
    }

    const result = db.prepare(`
      INSERT INTO registrations (user_id, conference_id, delegate_type, delegation_name, experience, notes, status)
      VALUES (?,?,?,?,?,?,?)
    `).run(req.user.id, conference_id, delegate_type || 'individual', delegation_name || null,
      experience || null, JSON.stringify(committee_preferences || []), 'pending');

    const registration = db.prepare('SELECT * FROM registrations WHERE id=?').get(result.lastInsertRowid);

    // Update user profile with additional info from registration form
    const profileUpdates = [];
    const profileValues = [];
    const profileFields = { gender, id_number, emergency_contact, emergency_contact_phone, qq, wechat, grade, high_school, other_experience, institution, phone };
    for (const [field, value] of Object.entries(profileFields)) {
      if (value !== undefined) {
        profileUpdates.push(`${field} = ?`);
        profileValues.push(value || null);
      }
    }
    if (profileUpdates.length > 0) {
      profileValues.push(req.user.id);
      db.prepare(`UPDATE users SET ${profileUpdates.join(', ')} WHERE id = ?`).run(...profileValues);
    }

    addAuditLog(req.user.id, 'REGISTRATION_CREATE', 'registrations', registration.id, { conference_id }, req.ip);

    // Notify admins
    const admins = db.prepare("SELECT id FROM users WHERE role IN ('admin','secretariat')").all();
    const insertNotif = db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)');
    for (const a of admins) {
      insertNotif.run(a.id, '新报名申请', `${req.user.real_name} 报名了 ${conf.name}`, 'registration');
    }

    res.status(201).json({ registration });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all registrations (filtered by role)
router.get('/', auth, (req, res) => {
  try {
    const db = getDb();
    const { conference_id, status, search, committee_id, page = 1, limit = 20 } = req.query;

    let sql = `
      SELECT r.*, u.real_name, u.username, u.email, u.institution, u.phone, u.role,
        u.gender, u.id_number, u.grade, u.high_school, u.qq, u.wechat,
        u.emergency_contact, u.emergency_contact_phone, u.other_experience,
        c.name as conference_name
      FROM registrations r
      JOIN users u ON r.user_id = u.id
      JOIN conferences c ON r.conference_id = c.id
      WHERE 1=1
    `;
    const params = [];

    // Role-based access
    if (req.user.role === 'delegate') {
      sql += ' AND r.user_id = ?';
      params.push(req.user.id);
    } else if (req.user.role === 'chair') {
      // Chairs see registrations for their committees' conferences
      const chairCommittees = db.prepare(
        'SELECT DISTINCT cm.conference_id FROM committee_chairs cc JOIN committees cm ON cc.committee_id=cm.id WHERE cc.user_id=?'
      ).all(req.user.id);
      if (chairCommittees.length > 0) {
        sql += ` AND r.conference_id IN (${chairCommittees.map(() => '?').join(',')})`;
        params.push(...chairCommittees.map(cc => cc.conference_id));
      } else {
        sql += ' AND 1=0';
      }
    }

    if (conference_id) { sql += ' AND r.conference_id=?'; params.push(conference_id); }
    if (status) { sql += ' AND r.status=?'; params.push(status); }
    if (search) { sql += ' AND (u.real_name LIKE ? OR u.username LIKE ? OR u.email LIKE ? OR r.delegation_name LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`); }
    if (committee_id) {
      sql += ' AND EXISTS(SELECT 1 FROM academic_tests at WHERE at.registration_id=r.id AND at.committee_id=?)';
      params.push(committee_id);
    }

    // Count total
    const countSql = sql.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(DISTINCT r.id) as total FROM');
    const { total } = db.prepare(countSql).get(...params);

    sql += ' ORDER BY r.submitted_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const registrations = db.prepare(sql).all(...params);

    // Get committee preferences for each registration
    for (const reg of registrations) {
      reg.committee_preferences = reg.notes ? JSON.parse(reg.notes) : [];

      // Get academic tests
      const tests = db.prepare(`
        SELECT at.*, cm.name as committee_name FROM academic_tests at
        LEFT JOIN committees cm ON at.committee_id = cm.id
        WHERE at.registration_id=?
      `).all(reg.id);
      reg.academic_tests = tests;

      // Get country assignments
      const assignments = db.prepare(`
        SELECT ca.*, cm.name as committee_name
        FROM country_assignments ca JOIN committees cm ON ca.committee_id=cm.id
        WHERE ca.registration_id=?
      `).all(reg.id);
      reg.country_assignments = assignments;
    }

    res.json({ registrations, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', auth, (req, res) => {
  try {
    const db = getDb();
    const reg = db.prepare(`
      SELECT r.*, u.real_name, u.username, u.email, u.institution, u.phone, u.role,
        u.gender, u.id_number, u.grade, u.high_school, u.qq, u.wechat,
        u.emergency_contact, u.emergency_contact_phone, u.other_experience,
        c.name as conference_name
      FROM registrations r JOIN users u ON r.user_id=u.id JOIN conferences c ON r.conference_id=c.id
      WHERE r.id=?
    `).get(req.params.id);

    if (!reg) return res.status(404).json({ error: '报名记录不存在' });
    if (req.user.role === 'delegate' && reg.user_id !== req.user.id) return res.status(403).json({ error: '无权访问' });

    reg.committee_preferences = reg.notes ? JSON.parse(reg.notes) : [];
    reg.academic_tests = db.prepare(`
      SELECT at.*, cm.name as committee_name FROM academic_tests at
      LEFT JOIN committees cm ON at.committee_id=cm.id WHERE at.registration_id=?
    `).all(reg.id);
    reg.country_assignments = db.prepare(`
      SELECT ca.*, cm.name as committee_name, c.flag_emoji
      FROM country_assignments ca JOIN committees cm ON ca.committee_id=cm.id LEFT JOIN countries c ON ca.country_id=c.id
      WHERE ca.registration_id=?
    `).all(reg.id);

    res.json({ registration: reg });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update registration status (review) - chairs can review their committees
router.put('/:id/status', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    const reg = db.prepare('SELECT r.*, c.name as conference_name FROM registrations r JOIN conferences c ON r.conference_id=c.id WHERE r.id=?').get(req.params.id);
    if (!reg) return res.status(404).json({ error: '报名记录不存在' });

    // Chairs can only review registrations for their own committees
    if (req.user.role === 'chair') {
      const chairCommittees = db.prepare(
        'SELECT cm.id FROM committee_chairs cc JOIN committees cm ON cc.committee_id = cm.id WHERE cc.user_id = ? AND cm.conference_id = ?'
      ).all(req.user.id, reg.conference_id);
      if (chairCommittees.length === 0) {
        return res.status(403).json({ error: '只能审核自己委员会中的报名' });
      }
    }

    const { status, review_notes, committee_id } = req.body;
    const allowedStatuses = STATUS_FLOW[reg.status];
    if (!allowedStatuses || !allowedStatuses.includes(status)) {
      return res.status(400).json({ error: `不允许从 ${reg.status} 转为 ${status}` });
    }

    // When moving to academic_test, require committee selection and auto-create test
    if (status === 'academic_test' && !committee_id) {
      return res.status(400).json({ error: '转为学测中需选择委员会' });
    }

    db.prepare('UPDATE registrations SET status=?, reviewed_at=CURRENT_TIMESTAMP, reviewed_by=?, review_notes=? WHERE id=?')
      .run(status, req.user.id, review_notes || null, reg.id);

    // Auto-create academic test when moving to academic_test
    if (status === 'academic_test' && committee_id) {
      const existing = db.prepare('SELECT id FROM academic_tests WHERE registration_id=? AND committee_id=?').get(reg.id, committee_id);
      if (!existing) {
        db.prepare('INSERT INTO academic_tests (registration_id, committee_id, status) VALUES (?,?,?)').run(reg.id, committee_id, 'not_started');
      }
    }

    // Send notification
    db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)')
      .run(reg.user_id,
        `报名状态更新：${status}`,
        `您在 ${reg.conference_name} 的报名状态已更新为「${status}」。${review_notes ? ' 备注: ' + review_notes : ''}`,
        'review');

    addAuditLog(req.user.id, 'REGISTRATION_REVIEW', 'registrations', reg.id, { from: reg.status, to: status }, req.ip);
    res.json({ registration: db.prepare('SELECT * FROM registrations WHERE id=?').get(reg.id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
