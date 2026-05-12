const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'mun.db');

let db;

function getDb() {
  if (!db) {
    const fs = require('fs');
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('busy_timeout = 5000');
    db.pragma('synchronous = NORMAL');
    db.pragma('cache_size = -20000');
  }
  return db;
}

function initDb() {
  const d = getDb();

  d.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      real_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','secretariat','chair','delegate')) DEFAULT 'delegate',
      phone TEXT,
      institution TEXT,
      avatar_url TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

  `);

  // Migration: add new columns (ignore if already exist)
  const userColumns = ['gender', 'id_number', 'emergency_contact', 'emergency_contact_phone', 'qq', 'wechat', 'grade', 'high_school', 'other_experience'];
  for (const col of userColumns) {
    try { d.exec('ALTER TABLE users ADD COLUMN ' + col + ' TEXT') } catch (_) {}
  }

  d.exec(`
    CREATE TABLE IF NOT EXISTS conferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      theme TEXT,
      description TEXT,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      location TEXT,
      registration_open INTEGER DEFAULT 0,
      registration_deadline TEXT,
      status TEXT CHECK(status IN ('draft','open','ongoing','finished','cancelled')) DEFAULT 'draft',
      max_delegates INTEGER,
      settings TEXT DEFAULT '{}',
      created_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS committees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conference_id INTEGER NOT NULL REFERENCES conferences(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      name_en TEXT,
      topic TEXT,
      topic_en TEXT,
      description TEXT,
      capacity INTEGER DEFAULT 0,
      language TEXT DEFAULT 'Chinese',
      difficulty TEXT CHECK(difficulty IN ('beginner','intermediate','advanced')) DEFAULT 'intermediate',
      rules_of_procedure TEXT DEFAULT 'Standard',
      settings TEXT DEFAULT '{}',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS committee_chairs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      committee_id INTEGER NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      chair_role TEXT CHECK(chair_role IN ('head_chair','co_chair','rapporteur','director')) DEFAULT 'co_chair',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(committee_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS countries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      name_en TEXT,
      flag_emoji TEXT,
      UNIQUE(name)
    );

    CREATE TABLE IF NOT EXISTS country_pool (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      committee_id INTEGER NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
      country_id INTEGER NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
      is_assigned INTEGER DEFAULT 0,
      UNIQUE(committee_id, country_id)
    );

    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      conference_id INTEGER NOT NULL REFERENCES conferences(id),
      delegate_type TEXT CHECK(delegate_type IN ('individual','delegation_leader','delegation_member')) DEFAULT 'individual',
      delegation_name TEXT,
      status TEXT CHECK(status IN ('pending','academic_test','under_review','accepted','rejected','waitlisted','cancelled')) DEFAULT 'pending',
      experience TEXT,
      notes TEXT,
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      reviewed_at DATETIME,
      reviewed_by INTEGER REFERENCES users(id),
      review_notes TEXT,
      UNIQUE(user_id, conference_id)
    );

    CREATE TABLE IF NOT EXISTS test_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      committee_id INTEGER REFERENCES committees(id) ON DELETE SET NULL,
      conference_id INTEGER REFERENCES conferences(id) ON DELETE CASCADE,
      question TEXT NOT NULL,
      question_type TEXT CHECK(question_type IN ('multiple_choice','short_answer','essay','true_false')) DEFAULT 'multiple_choice',
      options TEXT,
      correct_answer TEXT,
      points INTEGER DEFAULT 1,
      is_required INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS academic_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
      committee_id INTEGER REFERENCES committees(id),
      status TEXT CHECK(status IN ('not_started','in_progress','submitted','graded')) DEFAULT 'not_started',
      total_score INTEGER DEFAULT 0,
      max_score INTEGER DEFAULT 0,
      started_at DATETIME,
      submitted_at DATETIME,
      graded_at DATETIME,
      graded_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS test_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      test_id INTEGER NOT NULL REFERENCES academic_tests(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES test_questions(id),
      answer TEXT,
      is_correct INTEGER,
      score INTEGER DEFAULT 0,
      graded_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS country_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_id INTEGER NOT NULL REFERENCES registrations(id),
      committee_id INTEGER NOT NULL REFERENCES committees(id),
      country_id INTEGER REFERENCES countries(id),
      country_name TEXT NOT NULL,
      assigned_by INTEGER REFERENCES users(id),
      notes TEXT,
      assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(registration_id, committee_id),
      UNIQUE(committee_id, country_id)
    );

    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conference_id INTEGER REFERENCES conferences(id) ON DELETE CASCADE,
      committee_id INTEGER REFERENCES committees(id) ON DELETE SET NULL,
      uploader_id INTEGER NOT NULL REFERENCES users(id),
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      file_type TEXT,
      file_size INTEGER,
      category TEXT CHECK(category IN ('background_guide','rules','resolution','template','announcement','other')) DEFAULT 'other',
      description TEXT,
      download_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conference_id INTEGER NOT NULL REFERENCES conferences(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      is_pinned INTEGER DEFAULT 0,
      created_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT,
      type TEXT CHECK(type IN ('system','registration','assignment','announcement','review','file')) DEFAULT 'system',
      link TEXT,
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id INTEGER,
      details TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS delegation_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      delegation_registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
      member_name TEXT NOT NULL,
      member_email TEXT,
      member_phone TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS homepage_sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section_key TEXT UNIQUE NOT NULL,
      section_type TEXT CHECK(section_type IN ('hero','about','schedule','committee_intro','faq','contact','custom')) DEFAULT 'custom',
      title TEXT,
      content TEXT,
      settings TEXT DEFAULT '{}',
      sort_order INTEGER DEFAULT 0,
      is_published INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS interview_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
      interviewer_id INTEGER NOT NULL REFERENCES users(id),
      committee_id INTEGER REFERENCES committees(id),
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','completed','cancelled')),
      notes TEXT,
      assigned_by INTEGER REFERENCES users(id),
      assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(registration_id)
    );
  `);

  return d;
}

module.exports = { getDb, initDb, DB_PATH };
