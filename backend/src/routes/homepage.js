const express = require('express');
const { getDb } = require('../config/db');
const { auth, isAdmin, optionalAuth } = require('../middleware/auth');
const { addAuditLog } = require('../services/audit');

const router = express.Router();

const defaultSections = [
  {
    section_key: 'hero',
    section_type: 'hero',
    title: '欢迎来到模拟联合国',
    content: '汇聚青年智慧，共议全球议题',
    settings: JSON.stringify({ heroImage: '', showRegisterButton: true, showConferences: true }),
    sort_order: 1,
  },
  {
    section_key: 'about',
    section_type: 'about',
    title: '关于模拟联合国',
    content: '模拟联合国（Model United Nations，简称MUN）是对联合国及其他多边机构的仿真学术模拟。青年学生们扮演不同国家的外交官，参与国际热点问题的讨论。',
    settings: JSON.stringify({ icon: 'globe', layout: 'left' }),
    sort_order: 2,
  },
  {
    section_key: 'schedule',
    section_type: 'schedule',
    title: '近期会议',
    content: '',
    settings: JSON.stringify({ showUpcoming: true, maxItems: 6 }),
    sort_order: 3,
  },
  {
    section_key: 'committee_intro',
    section_type: 'committee_intro',
    title: '委员会简介',
    content: '',
    settings: JSON.stringify({ layout: 'grid', showFromConference: null }),
    sort_order: 4,
  },
];

function ensureDefaults(db) {
  const insert = db.prepare(
    'INSERT OR IGNORE INTO homepage_sections (section_key, section_type, title, content, settings, sort_order) VALUES (?,?,?,?,?,?)'
  );
  for (const s of defaultSections) {
    insert.run(s.section_key, s.section_type, s.title, s.content, s.settings, s.sort_order);
  }
}

// Public: get all published homepage sections
router.get('/sections', optionalAuth, (req, res) => {
  try {
    const db = getDb();
    ensureDefaults(db);

    let sections = db.prepare(
      'SELECT * FROM homepage_sections WHERE is_published=1 ORDER BY sort_order, id'
    ).all();

    for (const s of sections) {
      s.settings = s.settings ? JSON.parse(s.settings) : {};
    }

    // For schedule section, include upcoming conferences
    for (const s of sections) {
      if (s.section_key === 'schedule' && s.settings.showUpcoming) {
        const conferences = db.prepare(
          "SELECT id, name, theme, start_date, end_date, location, status FROM conferences WHERE status IN ('open','ongoing') ORDER BY start_date LIMIT ?"
        ).all(s.settings.maxItems || 6);
        s._conferences = conferences;
      }
      if (s.section_key === 'committee_intro') {
        const targetConfId = s.settings.showFromConference || null;
        let committees;
        if (targetConfId) {
          committees = db.prepare(
            'SELECT cm.*, c.name as conference_name FROM committees cm JOIN conferences c ON cm.conference_id=c.id WHERE cm.conference_id=? ORDER BY cm.id'
          ).all(targetConfId);
        } else {
          committees = db.prepare(
            "SELECT cm.*, c.name as conference_name FROM committees cm JOIN conferences c ON cm.conference_id=c.id WHERE c.status IN ('open','ongoing') ORDER BY cm.id LIMIT 12"
          ).all();
        }
        s._committees = committees;
      }
    }

    res.json({ sections });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: get all sections (including unpublished)
router.get('/admin/sections', isAdmin, (req, res) => {
  try {
    const db = getDb();
    ensureDefaults(db);
    const sections = db.prepare('SELECT * FROM homepage_sections ORDER BY sort_order, id').all();
    for (const s of sections) {
      s.settings = s.settings ? JSON.parse(s.settings) : {};
    }
    res.json({ sections });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: update a section
router.put('/sections/:id', isAdmin, (req, res) => {
  try {
    const db = getDb();
    const { title, content, settings, is_published, section_type } = req.body;
    const section = db.prepare('SELECT * FROM homepage_sections WHERE id=?').get(req.params.id);
    if (!section) return res.status(404).json({ error: '区块不存在' });

    db.prepare(`
      UPDATE homepage_sections SET title=?, content=?, settings=?, is_published=?, section_type=?, updated_at=CURRENT_TIMESTAMP WHERE id=?
    `).run(
      title !== undefined ? title : section.title,
      content !== undefined ? content : section.content,
      settings !== undefined ? JSON.stringify(settings) : section.settings,
      is_published !== undefined ? (is_published ? 1 : 0) : section.is_published,
      section_type !== undefined ? section_type : section.section_type,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM homepage_sections WHERE id=?').get(req.params.id);
    updated.settings = updated.settings ? JSON.parse(updated.settings) : {};
    addAuditLog(req.user.id, 'HOMEPAGE_UPDATE', 'homepage_sections', req.params.id, { title }, req.ip);
    res.json({ section: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: create a new custom section
router.post('/sections', isAdmin, (req, res) => {
  try {
    const db = getDb();
    const { section_key, title, content, section_type, settings, sort_order } = req.body;

    if (!section_key || !title) return res.status(400).json({ error: '标识和标题不能为空' });

    const result = db.prepare(`
      INSERT INTO homepage_sections (section_key, section_type, title, content, settings, sort_order)
      VALUES (?,?,?,?,?,?)
    `).run(section_key, section_type || 'custom', title, content || '', JSON.stringify(settings || {}), sort_order || 99);

    const section = db.prepare('SELECT * FROM homepage_sections WHERE id=?').get(result.lastInsertRowid);
    section.settings = section.settings ? JSON.parse(section.settings) : {};
    addAuditLog(req.user.id, 'HOMEPAGE_CREATE', 'homepage_sections', section.id, { title }, req.ip);
    res.status(201).json({ section });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: reorder sections
router.put('/admin/reorder', isAdmin, (req, res) => {
  try {
    const db = getDb();
    const { orders } = req.body;
    if (!orders || !Array.isArray(orders)) return res.status(400).json({ error: '请提供排序数据' });

    const update = db.prepare('UPDATE homepage_sections SET sort_order=?, updated_at=CURRENT_TIMESTAMP WHERE id=?');
    const reorder = db.transaction((list) => {
      for (const o of list) {
        update.run(o.sort_order, o.id);
      }
    });
    reorder(orders);
    res.json({ message: '排序已更新' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: delete section
router.delete('/sections/:id', isAdmin, (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM homepage_sections WHERE id=?').run(req.params.id);
    res.json({ message: '区块已删除' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
