const express = require('express');
const { getDb } = require('../config/db');
const { auth, isAdminOrSecretariat } = require('../middleware/auth');

const router = express.Router();

router.get('/overview', auth, (req, res) => {
  try {
    const db = getDb();

    const totalUsers = db.prepare('SELECT COUNT(*) as cnt FROM users WHERE is_active=1').get();
    const totalConferences = db.prepare('SELECT COUNT(*) as cnt FROM conferences WHERE status NOT IN (\'finished\',\'cancelled\')').get();
    const totalCommittees = db.prepare('SELECT COUNT(*) as cnt FROM committees').get();
    const totalRegistrations = db.prepare('SELECT COUNT(*) as cnt FROM registrations WHERE status NOT IN (\'cancelled\')').get();
    const pendingRegistrations = db.prepare('SELECT COUNT(*) as cnt FROM registrations WHERE status IN (\'pending\',\'academic_test\',\'under_review\')').get();
    const acceptedRegistrations = db.prepare('SELECT COUNT(*) as cnt FROM registrations WHERE status=\'accepted\'').get();

    res.json({
      totalUsers: totalUsers.cnt,
      totalConferences: totalConferences.cnt,
      totalCommittees: totalCommittees.cnt,
      totalRegistrations: totalRegistrations.cnt,
      pendingRegistrations: pendingRegistrations.cnt,
      acceptedRegistrations: acceptedRegistrations.cnt,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/conference/:id', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const confId = req.params.id;

    const conference = db.prepare('SELECT * FROM conferences WHERE id=?').get(confId);
    if (!conference) return res.status(404).json({ error: '会议不存在' });

    // Registration stats by status
    const regStats = db.prepare(`
      SELECT status, COUNT(*) as cnt FROM registrations WHERE conference_id=? GROUP BY status
    `).all(confId);

    // Committee stats
    const committeeStats = db.prepare(`
      SELECT cm.id, cm.name,
        (SELECT COUNT(*) FROM country_pool WHERE committee_id=cm.id) as total_countries,
        (SELECT COUNT(*) FROM country_pool WHERE committee_id=cm.id AND is_assigned=1) as assigned_countries,
        (SELECT COUNT(DISTINCT r.id) FROM registrations r
          JOIN academic_tests at ON at.registration_id=r.id
          WHERE at.committee_id=cm.id AND r.status='accepted' AND r.conference_id=?
        ) as accepted_delegates
      FROM committees cm WHERE cm.conference_id=?
    `).all(confId, confId);

    // Test score distribution
    const testScores = db.prepare(`
      SELECT at.total_score FROM academic_tests at
      JOIN registrations r ON at.registration_id=r.id
      WHERE r.conference_id=? AND at.status='graded'
    `).all(confId);

    // Daily registration trend (last 30 days)
    const dailyRegs = db.prepare(`
      SELECT date(submitted_at) as day, COUNT(*) as cnt
      FROM registrations WHERE conference_id=?
      AND submitted_at >= date('now', '-30 days')
      GROUP BY date(submitted_at) ORDER BY day
    `).all(confId);

    res.json({
      conference,
      registrationStats: regStats,
      committeeStats,
      testScores,
      dailyRegistrations: dailyRegs,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/export/registrations', isAdminOrSecretariat, (req, res) => {
  try {
    const db = getDb();
    const { conference_id, status } = req.query;

    let sql = `
      SELECT r.id, u.real_name, u.email, u.phone, u.institution,
        c.name as conference_name, r.delegate_type, r.delegation_name, r.status,
        r.experience, r.submitted_at, r.review_notes,
        (SELECT GROUP_CONCAT(ca.country_name || ' (' || cm2.name || ')', '; ')
         FROM country_assignments ca JOIN committees cm2 ON ca.committee_id=cm2.id
         WHERE ca.registration_id=r.id) as assigned_countries,
        (SELECT GROUP_CONCAT(at.total_score || '/' || at.max_score || ' (' || cm3.name || ')', '; ')
         FROM academic_tests at JOIN committees cm3 ON at.committee_id=cm3.id
         WHERE at.registration_id=r.id) as test_scores
      FROM registrations r
      JOIN users u ON r.user_id = u.id
      JOIN conferences c ON r.conference_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (conference_id) { sql += ' AND r.conference_id=?'; params.push(conference_id); }
    if (status) { sql += ' AND r.status=?'; params.push(status); }

    sql += ' ORDER BY r.submitted_at DESC';

    const registrations = db.prepare(sql).all(...params);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename=registrations_export.csv');

    const bom = '\uFEFF';
    const headers = ['ID', '姓名', '邮箱', '电话', '院校', '会议', '报名类型', '代表团', '状态', '经验', '提交时间', '审核备注', '分配国家', '测试成绩'];
    let csv = bom + headers.join(',') + '\n';

    for (const r of registrations) {
      const row = [
        r.id, `"${r.real_name || ''}"`, `"${r.email || ''}"`, `"${r.phone || ''}"`, `"${r.institution || ''}"`,
        `"${r.conference_name || ''}"`, `"${r.delegate_type || ''}"`, `"${r.delegation_name || ''}"`,
        `"${r.status || ''}"`, `"${(r.experience || '').replace(/"/g, '""')}"`,
        `"${r.submitted_at || ''}"`, `"${(r.review_notes || '').replace(/"/g, '""')}"`,
        `"${r.assigned_countries || ''}"`, `"${r.test_scores || ''}"`
      ];
      csv += row.join(',') + '\n';
    }

    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
