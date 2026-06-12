const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const dns = require('dns');

// Fix: Local DNS resolver (127.0.0.1) has no service running, causing ECONNREFUSED.
// Use public DNS servers for MX/A record lookups (email domain validation).
dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/habits', require('./routes/habits'));
app.use('/api/failures', require('./routes/failures'));
app.use('/api/notifications', require('./routes/notifications'));

const cron = require('node-cron');
const { runNightlyEvaluation } = require('./services/advancedRiskEngine');
const { startWorker } = require('./workers/forensicsWorker');

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

// Schedule Nightly Cron at 02:00 UTC
cron.schedule('0 2 * * *', async () => {
    try {
        await runNightlyEvaluation();
    } catch (e) {
        console.error('Nightly cron failed:', e);
    }
});

const { processScheduledNotifications } = require('./services/notificationScheduler');
// Schedule Notification processing every minute
cron.schedule('* * * * *', async () => {
    try {
        await processScheduledNotifications();
    } catch (e) {
        console.error('Notification scheduler cron failed:', e);
    }
});


// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]:', err.stack);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message
  });
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
  // Start Redis job queue listener
  startWorker().catch(e => console.error('Worker failed to start:', e));
});
