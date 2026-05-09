const bcrypt = require('bcryptjs');
const { initDb, getDb } = require('./config/db');

console.log('Initializing database and seeding data...');

initDb();
const db = getDb();

// Create admin user
const adminHash = bcrypt.hashSync('admin123', 10);
db.prepare(`INSERT OR IGNORE INTO users (username, email, password_hash, real_name, role) VALUES (?,?,?,?,?)`)
  .run('admin', 'admin@mun.org', adminHash, '系统管理员', 'admin');

// Seed countries (30 standard UN member states)
const countries = [
  { name: '中国', name_en: 'China', emoji: '🇨🇳' },
  { name: '美国', name_en: 'United States', emoji: '🇺🇸' },
  { name: '俄罗斯', name_en: 'Russia', emoji: '🇷🇺' },
  { name: '英国', name_en: 'United Kingdom', emoji: '🇬🇧' },
  { name: '法国', name_en: 'France', emoji: '🇫🇷' },
  { name: '德国', name_en: 'Germany', emoji: '🇩🇪' },
  { name: '日本', name_en: 'Japan', emoji: '🇯🇵' },
  { name: '印度', name_en: 'India', emoji: '🇮🇳' },
  { name: '巴西', name_en: 'Brazil', emoji: '🇧🇷' },
  { name: '南非', name_en: 'South Africa', emoji: '🇿🇦' },
  { name: '澳大利亚', name_en: 'Australia', emoji: '🇦🇺' },
  { name: '加拿大', name_en: 'Canada', emoji: '🇨🇦' },
  { name: '韩国', name_en: 'South Korea', emoji: '🇰🇷' },
  { name: '意大利', name_en: 'Italy', emoji: '🇮🇹' },
  { name: '沙特阿拉伯', name_en: 'Saudi Arabia', emoji: '🇸🇦' },
  { name: '墨西哥', name_en: 'Mexico', emoji: '🇲🇽' },
  { name: '印度尼西亚', name_en: 'Indonesia', emoji: '🇮🇩' },
  { name: '土耳其', name_en: 'Turkey', emoji: '🇹🇷' },
  { name: '尼日利亚', name_en: 'Nigeria', emoji: '🇳🇬' },
  { name: '阿根廷', name_en: 'Argentina', emoji: '🇦🇷' },
  { name: '埃及', name_en: 'Egypt', emoji: '🇪🇬' },
  { name: '巴基斯坦', name_en: 'Pakistan', emoji: '🇵🇰' },
  { name: '伊朗', name_en: 'Iran', emoji: '🇮🇷' },
  { name: '西班牙', name_en: 'Spain', emoji: '🇪🇸' },
  { name: '荷兰', name_en: 'Netherlands', emoji: '🇳🇱' },
  { name: '瑞士', name_en: 'Switzerland', emoji: '🇨🇭' },
  { name: '瑞典', name_en: 'Sweden', emoji: '🇸🇪' },
  { name: '挪威', name_en: 'Norway', emoji: '🇳🇴' },
  { name: '新加坡', name_en: 'Singapore', emoji: '🇸🇬' },
  { name: '马来西亚', name_en: 'Malaysia', emoji: '🇲🇾' },
];

const insertCountry = db.prepare('INSERT OR IGNORE INTO countries (name, name_en, flag_emoji) VALUES (?,?,?)');
for (const c of countries) {
  insertCountry.run(c.name, c.name_en, c.emoji);
}

// Create sample conference
const confResult = db.prepare(`
  INSERT OR IGNORE INTO conferences (name, theme, description, start_date, end_date, location, registration_open, registration_deadline, status, max_delegates, created_by)
  VALUES (?,?,?,?,?,?,?,?,?,?,?)
`).run(
  '2025 模拟联合国大会', '全球治理与可持续发展',
  '本届大会将围绕全球治理、气候变化、地区安全等议题展开深入讨论，为参会代表提供高水平的学术交流平台。',
  '2025-08-15', '2025-08-17', '北京国际会议中心',
  1, '2025-07-20', 'open', 200, 1
);

const confId = confResult.lastInsertRowid || 1;

// Create sample committees
const committees = [
  {
    name: '联合国安全理事会',
    name_en: 'UNSC',
    topic: '朝鲜半岛无核化与地区安全',
    topic_en: 'Denuclearization of the Korean Peninsula',
    difficulty: 'advanced',
    language: 'English',
    capacity: 30,
    countries: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 22, 23, 24],
  },
  {
    name: '联合国环境规划署',
    name_en: 'UNEP',
    topic: '气候变化与生物多样性保护',
    topic_en: 'Climate Change and Biodiversity Protection',
    difficulty: 'intermediate',
    language: 'Chinese',
    capacity: 40,
    countries: [0, 1, 2, 3, 4, 5, 6, 8, 10, 11, 16, 17, 18, 19, 20],
  },
  {
    name: '世界卫生组织',
    name_en: 'WHO',
    topic: '全球公共卫生应急机制建设',
    topic_en: 'Global Public Health Emergency Mechanism',
    difficulty: 'beginner',
    language: 'Chinese',
    capacity: 50,
    countries: [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 13, 20, 21, 26, 28],
  },
];

const insertCommittee = db.prepare(`
  INSERT INTO committees (conference_id, name, name_en, topic, topic_en, capacity, language, difficulty)
  VALUES (?,?,?,?,?,?,?,?)
`);
const insertCountryPool = db.prepare('INSERT OR IGNORE INTO country_pool (committee_id, country_id) VALUES (?,?)');

for (const cm of committees) {
  const cmResult = insertCommittee.run(confId, cm.name, cm.name_en, cm.topic, cm.topic_en, cm.capacity, cm.language, cm.difficulty);
  const cmId = cmResult.lastInsertRowid;
  for (const cidx of cm.countries) {
    insertCountryPool.run(cmId, cidx + 1);
  }
}

// Sample test questions
const questions = [
  { committee_id: 1, question: '联合国安全理事会的常任理事国有哪些？', question_type: 'multiple_choice',
    options: JSON.stringify(['A. 中美俄英法', 'B. 中美俄德日', 'C. 中美英法德', 'D. 中美俄英日']),
    correct_answer: 'a', points: 5 },
  { committee_id: 1, question: '联合国成立于哪一年？', question_type: 'multiple_choice',
    options: JSON.stringify(['A. 1943年', 'B. 1945年', 'C. 1947年', 'D. 1949年']),
    correct_answer: 'b', points: 5 },
  { committee_id: 1, question: '朝鲜半岛无核化的核心障碍是什么？请简述你的观点。', question_type: 'short_answer',
    options: null, correct_answer: null, points: 10 },
  { committee_id: 2, question: '《巴黎协定》的目标是将全球平均气温升幅控制在多少摄氏度以内？', question_type: 'multiple_choice',
    options: JSON.stringify(['A. 1°C', 'B. 1.5°C', 'C. 2°C', 'D. 2.5°C']),
    correct_answer: 'c', points: 5 },
  { committee_id: 2, question: '请简述你对气候难民问题的理解及可能的解决方案。', question_type: 'essay',
    options: null, correct_answer: null, points: 15 },
  { committee_id: 3, question: 'WHO的全称是什么？', question_type: 'short_answer',
    options: null, correct_answer: null, points: 5 },
];

const insertQuestion = db.prepare(`
  INSERT INTO test_questions (committee_id, conference_id, question, question_type, options, correct_answer, points)
  VALUES (?,?,?,?,?,?,?)
`);
for (const q of questions) {
  insertQuestion.run(q.committee_id, confId, q.question, q.question_type, q.options, q.correct_answer, q.points);
}

console.log('Database initialized successfully.');
console.log('Default admin account created.');
console.log('');
console.log('Countries, sample conference, committees and test questions have been created.');

process.exit(0);
