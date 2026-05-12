const express = require('express');
const { getDb } = require('../config/db');
const { auth, isAdminOrSecretariat, isChairOrAbove } = require('../middleware/auth');
const { addAuditLog } = require('../services/audit');

const router = express.Router();

// List interviews - filtered by role
router.get('/', auth, (req, res) => {
  try {
    const db = getDb();
    const { conference_id, committee_id, interviewer_id, status } = req.query;

    let sql = `
      SELECT ia.*,
        r.user_id as delegate_user_id, r.status as reg_status, r.delegate_type, r.experience,
        u.real_name as delegate_name, u.username, u.email, u.phone, u.institution,
        iu.real_name as interviewer_name, iu.email as interviewer_email, iu.phone as interviewer_phone,
        cm.name as committee_name, conf.name as conference_name, conf.id as conference_id
      FROM interview_assignments ia
      JOIN registrations r ON ia.registration_id = r.id
      JOIN users u ON r.user_id = u.id
      JOIN users iu ON ia.interviewer_id = iu.id
      LEFT JOIN committees cm ON ia.committee_id = cm.id
      LEFT JOIN conferences conf ON (cm.conference_id = conf.id OR r.conference_id = conf.id OR conf.id = ?)
      WHERE 1=1
    `;
    const params = [0];

    // Role-based filter
    if (req.user.role === 'chair') {
      sql += ' AND ia.interviewer_id = ?';
      params.push(req.user.id);
    } else if (req.user.role === 'delegate') {
      sql += ' AND r.user_id = ?';
      params.push(req.user.id);
    }
    // admin/secretariat see all

    if (conference_id) { sql += ' AND (r.conference_id = ? OR cm.conference_id = ?)'; params.push(conference_id, conference_id); }
    if (committee_id) { sql += ' AND ia.committee_id = ?'; params.push(committee_id); }
    if (status) { sql += ' AND ia.status = ?'; params.push(status); }

    sql += ' ORDER BY ia.assigned_at DESC';

    const interviews = db.prepare(sql).all(...params);

    // Fix conference_id for each row
    for (const iv of interviews) {
      if (!iv.conference_id) {
        const reg = db.prepare('SELECT conference_id FROM registrations WHERE id = ?').get(iv.registration_id);
        iv.conference_id = reg?.conference_id || null;
      }
    }

    res.json({ interviews });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Assign interviewer to a registration
router.post('/assign', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const { registration_id, interviewer_id, committee_id, notes } = req.body;

    if (!registration_id || !interviewer_id) {
      return res.status(400).json({ error: '缺少必要信息' });
    }

    const reg = db.prepare('SELECT r.*, u.real_name as delegate_name FROM registrations r JOIN users u ON r.user_id = u.id WHERE r.id = ?').get(registration_id);
    if (!reg) return res.status(404).json({ error: '报名不存在' });

    const interviewer = db.prepare('SELECT id, real_name, role FROM users WHERE id = ? AND is_active = 1').get(interviewer_id);
    if (!interviewer) return res.status(404).json({ error: '面试官不存在或已禁用' });

    // Upsert
    const existing = db.prepare('SELECT id FROM interview_assignments WHERE registration_id = ?').get(registration_id);
    if (existing) {
      db.prepare('UPDATE interview_assignments SET interviewer_id=?, committee_id=?, notes=?, assigned_by=? WHERE id=?')
        .run(interviewer_id, committee_id || null, notes || null, req.user.id, existing.id);
    } else {
      db.prepare('INSERT INTO interview_assignments (registration_id, interviewer_id, committee_id, notes, assigned_by) VALUES (?,?,?,?,?)')
        .run(registration_id, interviewer_id, committee_id || null, notes || null, req.user.id);
    }

    // Auto-promote interviewer to chair role if delegate
    if (interviewer.role === 'delegate') {
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run('chair', interviewer_id);
    }

    // Add interviewer as committee chair if committee specified
    if (committee_id) {
      const alreadyChair = db.prepare('SELECT 1 FROM committee_chairs WHERE committee_id = ? AND user_id = ?').get(committee_id, interviewer_id);
      if (!alreadyChair) {
        db.prepare('INSERT OR IGNORE INTO committee_chairs (committee_id, user_id, chair_role) VALUES (?,?,?)').run(committee_id, interviewer_id, 'director');
      }
    }

    // Notify delegate
    db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)')
      .run(reg.user_id, '面试安排通知', `您已被分配给面试官「${interviewer.real_name}」进行面试`, 'assignment');

    // Notify interviewer
    db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)')
      .run(interviewer_id, '面试任务通知', `代表「${reg.delegate_name}」已分配到您的面试队列`, 'assignment');

    const assignment = db.prepare(`
      SELECT ia.*, u.real_name as delegate_name, u.username, u.email as delegate_email,
        iu.real_name as interviewer_name, iu.email as interviewer_email
      FROM interview_assignments ia
      JOIN registrations r ON ia.registration_id = r.id
      JOIN users u ON r.user_id = u.id
      JOIN users iu ON ia.interviewer_id = iu.id
      WHERE ia.registration_id = ?
    `).get(registration_id);

    addAuditLog(req.user.id, 'INTERVIEW_ASSIGN', 'interview_assignments', assignment.id,
      { registration_id, interviewer_id }, req.ip);

    res.status(201).json({ assignment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update interview status
router.put('/:id/status', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    const { status } = req.body;
    if (!status || !['pending', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: '无效状态' });
    }

    const assignment = db.prepare('SELECT * FROM interview_assignments WHERE id = ?').get(req.params.id);
    if (!assignment) return res.status(404).json({ error: '面试记录不存在' });

    // Only assigned interviewer or admin can update
    if (req.user.role !== 'admin' && req.user.role !== 'secretariat' && assignment.interviewer_id !== req.user.id) {
      return res.status(403).json({ error: '只能更新自己的面试记录' });
    }

    db.prepare('UPDATE interview_assignments SET status = ? WHERE id = ?').run(status, req.params.id);

    res.json({ message: '状态已更新' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete interview assignment
router.delete('/:id', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const assignment = db.prepare('SELECT * FROM interview_assignments WHERE id = ?').get(req.params.id);
    if (!assignment) return res.status(404).json({ error: '面试记录不存在' });

    db.prepare('DELETE FROM interview_assignments WHERE id = ?').run(req.params.id);
    addAuditLog(req.user.id, 'INTERVIEW_DELETE', 'interview_assignments', req.params.id, assignment, req.ip);
    res.json({ message: '面试分配已取消' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
