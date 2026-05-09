const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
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

const app = express();
const PORT = process.env.PORT || 3000;

initDb();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Trust proxy for correct IP logging behind reverse proxy
app.set('trust proxy', 1);

// Health check endpoint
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

// Serve frontend static files in production
const frontendDist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist, { maxAge: '1d' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
  console.log('Frontend static files enabled from:', frontendDist);
}

// Global error handler
app.use((err, req, res, _next) => {
  console.error(`[ERROR] ${new Date().toISOString()} ${req.method} ${req.path}:`, err.stack || err.message);
  res.status(err.status || 500).json({ error: err.message || '服务器内部错误' });
});

// 404 handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

const server = app.listen(PORT, () => {
  console.log(`[MUN] Server started on port ${PORT}`);
  console.log(`[MUN] Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`[MUN] Database: ${path.resolve(require('./config/db').DB_PATH || 'backend/data/mun.db')}`);
});

// Graceful shutdown
function shutdown(signal) {
  console.log(`\n[MUN] Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    console.log('[MUN] HTTP server closed');
    try {
      const db = getDb();
      if (db && db.open) {
        db.pragma('wal_checkpoint(TRUNCATE)');
        db.close();
        console.log('[MUN] Database connection closed');
      }
    } catch (e) {
      console.error('[MUN] Error closing database:', e.message);
    }
    console.log('[MUN] Shutdown complete');
    process.exit(0);
  });
  // Force exit after 10 seconds
  setTimeout(() => {
    console.error('[MUN] Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// Uncaught exception handler
process.on('uncaughtException', (err) => {
  console.error(`[MUN] Uncaught exception:`, err.stack || err.message);
  try {
    const db = getDb();
    if (db && db.open) {
      db.pragma('wal_checkpoint(TRUNCATE)');
      db.close();
    }
  } catch (_) {}
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error(`[MUN] Unhandled rejection:`, reason);
});

module.exports = app;
