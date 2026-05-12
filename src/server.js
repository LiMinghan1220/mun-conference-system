const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { initDb, getDb } = require('./config/db');

const authRoutes = require('./routes/auth');
const conferenceRoutes = require('./routes/conferences');
const committeeRoutes = require('./routes/committees');
const registrationRoutes = require('./routes/registrations');
const testRoutes = require('./routes/tests');
const countryRoutes = require('./routes/countries');
const fileRoutes = require('./routes/files');
const notificationRoutes = require('./routes/notifications');
const announcementRoutes = require('./routes/announcements');
const statsRoutes = require('./routes/stats');
const userRoutes = require('./routes/users');
const homepageRoutes = require('./routes/homepage');
const interviewRoutes = require('./routes/interviews');

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
  const secret = crypto.randomBytes(32).toString('hex');
  process.env.JWT_SECRET = secret;
  console.log('[MUN] JWT_SECRET not set, generated random key for this session.');
  console.log('[MUN] Set JWT_SECRET environment variable for production.');
}

initDb();

try {
  const db = getDb();
  const adminCount = db.prepare('SELECT COUNT(*) as count FROM users WHERE role = ?').get('admin');
  if (adminCount.count === 0) {
    console.log('[MUN] No admin account found. Running initial seed...');
    const { seed } = require('./seed');
    seed();
    console.log('[MUN] Seed complete. Admin: admin / admin123');
  }
} catch (e) {
  console.error('[MUN] Seed error:', e.message);
}

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.set('trust proxy', 1);

app.get('/api/health', (req, res) => {
  try {
    const db = getDb();
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'error', message: err.message });
  }
});

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.use('/api/auth', authRoutes);
app.use('/api/conferences', conferenceRoutes);
app.use('/api/committees', committeeRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/countries', countryRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/users', userRoutes);
app.use('/api/homepage', homepageRoutes);
app.use('/api/interviews', interviewRoutes);

const publicDir = path.join(__dirname, '..', 'public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir, { maxAge: '1d' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(publicDir, 'index.html'));
  });
  console.log('[MUN] Serving frontend from:', publicDir);
}

app.use((err, req, res, _next) => {
  console.error(`[ERROR] ${new Date().toISOString()} ${req.method} ${req.path}:`, err.stack || err.message);
  res.status(err.status || 500).json({ error: err.message || '服务器内部错误' });
});

app.use('/api/*', (req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

const server = app.listen(PORT, () => {
  console.log(`[MUN] Server started on port ${PORT}`);
  console.log(`[MUN] Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`[MUN] Access: http://localhost:${PORT}`);
  console.log(`[MUN] Default admin: admin / admin123`);
});

function shutdown(signal) {
  console.log(`\n[MUN] Received ${signal}, shutting down...`);
  server.close(() => {
    try {
      const db = getDb();
      if (db && db.open) {
        db.pragma('wal_checkpoint(TRUNCATE)');
        db.close();
        console.log('[MUN] Database closed');
      }
    } catch (e) { console.error('[MUN] DB close error:', e.message); }
    console.log('[MUN] Shutdown complete');
    process.exit(0);
  });
  setTimeout(() => { console.error('[MUN] Forced shutdown'); process.exit(1); }, 10000);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
  console.error('[MUN] Uncaught exception:', err.stack || err.message);
  try { const db = getDb(); if (db && db.open) db.close(); } catch (_) {}
  process.exit(1);
});
process.on('unhandledRejection', (reason) => { console.error('[MUN] Unhandled rejection:', reason); });

module.exports = app;
