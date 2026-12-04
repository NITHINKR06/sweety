const app = require('./app');
const config = require('./config');
const { startReminderWorker, stopReminderWorker } = require('./jobs/reminders');
const { closeCache } = require('./cache');

const server = app.listen(config.port, () => {
  console.log(`Sweety API listening on http://localhost:${config.port}`);
  startReminderWorker().catch((err) => console.warn('[BullMQ] failed to start:', err.message));
});

async function shutdown() {
  await stopReminderWorker();
  await closeCache();
  server.close(() => process.exit(0));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
