const express = require('express');
const { getDb } = require('../config/db');
const { auth, isAdminOrSecretariat, isChairOrAbove } = require('../middleware/auth');
const { addAuditLog } = require('../services/audit');

const router = express.Router();

// Questions CRUD
router.get('/questions', auth, (req, res) => {
  try {
    const db = getDb();
    const { committee_id, conference_id } = req.query;
    let sql = 'SELECT * FROM test_questions WHERE 1=1';
    const params = [];

    if (committee_id) { sql += ' AND committee_id=?'; params.push(committee_id); }
    if (conference_id) { sql += ' AND conference_id=?'; params.push(conference_id); }

    sql += ' ORDER BY sort_order, id';

    const questions = db.prepare(sql).all(...params);
    for (const q of questions) {
      if (q.options) q.options = JSON.parse(q.options);
    }
    res.json({ questions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/questions', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    const { committee_id, conference_id, question, question_type, options, correct_answer, points, is_required, sort_order } = req.body;

    if (!question) return res.status(400).json({ error: '题目内容不能为空' });

    const result = db.prepare(`
      INSERT INTO test_questions (committee_id, conference_id, question, question_type, options, correct_answer, points, is_required, sort_order)
      VALUES (?,?,?,?,?,?,?,?,?)
    `).run(
      committee_id || null, conference_id || null, question,
      question_type || 'multiple_choice', options ? JSON.stringify(options) : null,
      correct_answer || null, points || 1, is_required !== 0 ? 1 : 0, sort_order || 0
    );

    res.status(201).json({ question: db.prepare('SELECT * FROM test_questions WHERE id=?').get(result.lastInsertRowid) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/questions/:id', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    const { question, question_type, options, correct_answer, points, is_required, sort_order } = req.body;
    db.prepare(`
      UPDATE test_questions SET question=?, question_type=?, options=?, correct_answer=?, points=?, is_required=?, sort_order=? WHERE id=?
    `).run(question, question_type, options ? JSON.stringify(options) : null, correct_answer,
      points, is_required !== 0 ? 1 : 0, sort_order || 0, req.params.id);
    res.json({ question: db.prepare('SELECT * FROM test_questions WHERE id=?').get(req.params.id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/questions/:id', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM test_questions WHERE id=?').run(req.params.id);
    res.json({ message: '题目已删除' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Academic Tests (for delegates)
router.get('/', auth, (req, res) => {
  try {
    const db = getDb();
    const { registration_id, committee_id, status, page = 1, limit = 20 } = req.query;

    let sql = `
      SELECT at.*, cm.name as committee_name, u.real_name as delegate_name
      FROM academic_tests at
      LEFT JOIN committees cm ON at.committee_id = cm.id
      LEFT JOIN registrations r ON at.registration_id = r.id
      LEFT JOIN users u ON r.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (registration_id) { sql += ' AND at.registration_id=?'; params.push(registration_id); }
    if (committee_id) { sql += ' AND at.committee_id=?'; params.push(committee_id); }
    if (status) { sql += ' AND at.status=?'; params.push(status); }

    // Delegate can only see their own
    if (req.user.role === 'delegate') {
      sql += ' AND EXISTS(SELECT 1 FROM registrations r2 WHERE r2.id=at.registration_id AND r2.user_id=?)';
      params.push(req.user.id);
    }

    const countSql = sql.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) as total FROM');
    const { total } = db.prepare(countSql).get(...params);

    sql += ' ORDER BY at.created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));
    const tests = db.prepare(sql).all(...params);

    for (const test of tests) {
      test.answers = db.prepare(`
        SELECT ta.*, tq.question, tq.question_type, tq.options, tq.correct_answer, tq.points
        FROM test_answers ta JOIN test_questions tq ON ta.question_id = tq.id
        WHERE ta.test_id=?
      `).all(test.id);

      for (const ans of test.answers) {
        if (ans.options) ans.options = JSON.parse(ans.options);
      }
    }

    res.json({ tests, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', auth, (req, res) => {
  try {
    const db = getDb();
    const test = db.prepare(`
      SELECT at.*, cm.name as committee_name FROM academic_tests at
      LEFT JOIN committees cm ON at.committee_id=cm.id WHERE at.id=?
    `).get(req.params.id);
    if (!test) return res.status(404).json({ error: '测试不存在' });

    const reg = db.prepare('SELECT user_id FROM registrations WHERE id=?').get(test.registration_id);
    if (req.user.role === 'delegate' && reg.user_id !== req.user.id) return res.status(403).json({ error: '无权访问' });

    test.answers = db.prepare(`
      SELECT ta.*, tq.question, tq.question_type, tq.options, tq.correct_answer, tq.points
      FROM test_answers ta JOIN test_questions tq ON ta.question_id = tq.id
      WHERE ta.test_id=?
    `).all(test.id);
    for (const ans of test.answers) {
      if (ans.options) ans.options = JSON.parse(ans.options);
    }

    res.json({ test });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start/assign test to a registration
router.post('/assign', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    const { registration_id, committee_id } = req.body;

    if (!registration_id || !committee_id) return res.status(400).json({ error: '缺少必要信息' });

    const reg = db.prepare('SELECT * FROM registrations WHERE id=?').get(registration_id);
    if (!reg) return res.status(404).json({ error: '报名不存在' });

    const existing = db.prepare('SELECT id FROM academic_tests WHERE registration_id=? AND committee_id=?').get(registration_id, committee_id);
    if (existing) return res.status(409).json({ error: '该报名在此委员会已有学术测试' });

    const result = db.prepare(`
      INSERT INTO academic_tests (registration_id, committee_id, status) VALUES (?,?,?)
    `).run(registration_id, committee_id, 'not_started');

    // Update registration status to academic_test if pending
    if (reg.status === 'pending') {
      db.prepare('UPDATE registrations SET status=? WHERE id=?').run('academic_test', registration_id);
    }

    // Notify delegate
    db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)')
      .run(reg.user_id, '学术测试已分配', '您有一个新的学术测试需要完成', 'registration');

    addAuditLog(req.user.id, 'TEST_ASSIGN', 'academic_tests', result.lastInsertRowid, { registration_id, committee_id }, req.ip);
    res.status(201).json({ test: db.prepare('SELECT * FROM academic_tests WHERE id=?').get(result.lastInsertRowid) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delegate starts test (gets questions)
router.post('/:id/start', auth, (req, res) => {
  try {
    const db = getDb();
    const test = db.prepare('SELECT at.*, r.user_id FROM academic_tests at JOIN registrations r ON at.registration_id=r.id WHERE at.id=?').get(req.params.id);
    if (!test) return res.status(404).json({ error: '测试不存在' });
    if (req.user.role === 'delegate' && test.user_id !== req.user.id) return res.status(403).json({ error: '无权操作' });

    if (test.status === 'submitted' || test.status === 'graded') {
      return res.status(400).json({ error: '该测试已提交或已评分' });
    }

    // Get questions: committee-specific + conference-level (no committee)
    const cm = db.prepare('SELECT conference_id FROM committees WHERE id=?').get(test.committee_id);
    const questions = db.prepare(
      'SELECT * FROM test_questions WHERE committee_id=? OR (committee_id IS NULL AND conference_id=?) ORDER BY sort_order, id'
    ).all(test.committee_id, cm?.conference_id || null);

    // If no answers created yet, create them
    const existingAnswers = db.prepare('SELECT COUNT(*) as cnt FROM test_answers WHERE test_id=?').get(test.id);
    if (existingAnswers.cnt === 0) {
      const insertAnswer = db.prepare('INSERT INTO test_answers (test_id, question_id, answer) VALUES (?,?,?)');
      for (const q of questions) {
        insertAnswer.run(test.id, q.id, null);
      }
    }

    // Update status
    if (test.status === 'not_started') {
      db.prepare('UPDATE academic_tests SET status=?, started_at=CURRENT_TIMESTAMP WHERE id=?').run('in_progress', test.id);
    }

    const answers = db.prepare(`
      SELECT ta.*, tq.question, tq.question_type, tq.options, tq.points
      FROM test_answers ta JOIN test_questions tq ON ta.question_id = tq.id
      WHERE ta.test_id=?
    `).all(test.id);
    for (const a of answers) {
      if (a.options) a.options = JSON.parse(a.options);
    }

    res.json({ questions: questions.map(q => ({ ...q, options: q.options ? JSON.parse(q.options) : null })), answers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delegate submits answers
router.put('/:id/submit', auth, (req, res) => {
  try {
    const db = getDb();
    const test = db.prepare('SELECT at.*, r.user_id FROM academic_tests at JOIN registrations r ON at.registration_id=r.id WHERE at.id=?').get(req.params.id);
    if (!test) return res.status(404).json({ error: '测试不存在' });
    if (req.user.role === 'delegate' && test.user_id !== req.user.id) return res.status(403).json({ error: '无权操作' });
    if (test.status !== 'in_progress') return res.status(400).json({ error: '测试状态不正确' });

    const { answers } = req.body;
    if (!answers || !Array.isArray(answers)) return res.status(400).json({ error: '请提交答案' });

    const updateAnswer = db.prepare('UPDATE test_answers SET answer=? WHERE id=? AND test_id=?');
    for (const a of answers) {
      updateAnswer.run(a.answer || '', a.id, test.id);
    }

    db.prepare('UPDATE academic_tests SET status=?, submitted_at=CURRENT_TIMESTAMP WHERE id=?').run('submitted', test.id);

    // Auto-grade multiple choice and true/false
    const allAnswers = db.prepare(`
      SELECT ta.id, ta.answer, tq.correct_answer, tq.question_type, tq.points, tq.is_required
      FROM test_answers ta JOIN test_questions tq ON ta.question_id = tq.id
      WHERE ta.test_id=?
    `).all(test.id);

    let totalScore = 0;
    let maxScore = 0;
    const updateScore = db.prepare('UPDATE test_answers SET is_correct=?, score=?, graded_at=CURRENT_TIMESTAMP WHERE id=?');
    for (const a of allAnswers) {
      maxScore += a.points;
      if (a.question_type === 'multiple_choice' || a.question_type === 'true_false') {
        const correct = a.answer && a.answer.trim().toLowerCase() === a.correct_answer.trim().toLowerCase();
        const score = correct ? a.points : 0;
        totalScore += score;
        updateScore.run(correct ? 1 : 0, score, a.id);
      }
    }

    db.prepare('UPDATE academic_tests SET total_score=?, max_score=? WHERE id=?').run(totalScore, maxScore, test.id);

    // Notify chair/admins
    const chairs = db.prepare("SELECT u.id FROM committee_chairs cc JOIN users u ON cc.user_id=u.id WHERE cc.committee_id=?").all(test.committee_id);
    const insertNotif = db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)');
    for (const c of chairs) {
      insertNotif.run(c.id, '学术测试已提交', '有新的学术测试等待评分', 'review');
    }

    addAuditLog(req.user.id, 'TEST_SUBMIT', 'academic_tests', test.id, {}, req.ip);
    res.json({ message: '测试已提交', totalScore, maxScore });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Grade a test
router.put('/:id/grade', isChairOrAbove, (req, res) => {
  try {
    const db = getDb();
    const test = db.prepare('SELECT * FROM academic_tests WHERE id=?').get(req.params.id);
    if (!test) return res.status(404).json({ error: '测试不存在' });
    if (test.status !== 'submitted') return res.status(400).json({ error: '测试尚未提交' });

    const { answers } = req.body;
    if (!answers || !Array.isArray(answers)) return res.status(400).json({ error: '请提供评分' });

    let totalScore = 0;
    const updateScore = db.prepare('UPDATE test_answers SET is_correct=?, score=?, graded_at=CURRENT_TIMESTAMP WHERE id=?');
    for (const a of answers) {
      const isCorrect = a.is_correct ? 1 : 0;
      updateScore.run(isCorrect, a.score || 0, a.id);
      totalScore += (a.score || 0);
    }

    db.prepare('UPDATE academic_tests SET total_score=?, status=?, graded_at=CURRENT_TIMESTAMP, graded_by=? WHERE id=?')
      .run(totalScore, 'graded', req.user.id, test.id);

    const reg = db.prepare('SELECT user_id FROM registrations WHERE id=?').get(test.registration_id);
    db.prepare('INSERT INTO notifications (user_id, title, content, type) VALUES (?,?,?,?)')
      .run(reg.user_id, '学术测试已评分', `您的学术测试得分: ${totalScore}`, 'review');

    addAuditLog(req.user.id, 'TEST_GRADE', 'academic_tests', test.id, { totalScore }, req.ip);
    res.json({ test: db.prepare('SELECT * FROM academic_tests WHERE id=?').get(test.id), totalScore });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
