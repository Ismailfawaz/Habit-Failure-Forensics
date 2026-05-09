/**
 * Production Readiness Script for Habit Failure Forensics
 * This script hardens the backend by:
 * 1. Disabling insecure "Offline Mode" fallbacks in production.
 * 2. Moving test scripts to a restricted directory.
 * 3. Adding a global error handler to the server.
 */

const fs = require('fs');
const path = require('path');

const BACKEND_DIR = path.join(__dirname, '..');
const TEST_FILES = [
  'seed-failure.js',
  'seed-data.js',
  'test-e2e.js',
  'test-cron.js',
  'test-push.js',
  'check-db.js'
];

async function prepare() {
  console.log('🚀 Starting Production Hardening...');

  // 1. Create tests directory and move files
  const testDir = path.join(BACKEND_DIR, 'scripts', 'testing');
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  TEST_FILES.forEach(file => {
    const oldPath = path.join(BACKEND_DIR, file);
    const newPath = path.join(testDir, file);
    if (fs.existsSync(oldPath)) {
      fs.renameSync(oldPath, newPath);
      console.log(`[MOVED] ${file} -> scripts/testing/`);
    }
  });

  // 2. Patch Auth Middleware to disable mock user in production
  const authPath = path.join(BACKEND_DIR, 'middleware', 'auth.js');
  if (fs.existsSync(authPath)) {
    let content = fs.readFileSync(authPath, 'utf8');
    const secureAuth = content.replace(
      'if (!supabase) {',
      "if (!supabase) {\n    if (process.env.NODE_ENV === 'production') return res.status(503).json({ error: 'Database connection failed' });"
    );
    fs.writeFileSync(authPath, secureAuth);
    console.log('[PATCHED] auth.js middleware (Offline Mode disabled for production)');
  }

  // 3. Update server.js with Global Error Handler
  const serverPath = path.join(BACKEND_DIR, 'server.js');
  if (fs.existsSync(serverPath)) {
    let content = fs.readFileSync(serverPath, 'utf8');
    if (!content.includes('app.use((err, req, res, next)')) {
      const errorHandler = `
// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]:', err.stack);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message
  });
});
`;
      content = content.replace('app.listen(', errorHandler + '\napp.listen(');
      fs.writeFileSync(serverPath, content);
      console.log('[PATCHED] server.js (Global Error Handler added)');
    }
  }

  console.log('\n✅ Production preparation complete.');
  console.log('👉 IMPORTANT: Set NODE_ENV=production in your environment variables!');
}

prepare().catch(console.error);
