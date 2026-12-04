const { Queue, Worker } = require('bullmq');
const Redis = require('ioredis');
const config = require('../config');
const db = require('../db');
const { todayString } = require('../dates');

const QUEUE_NAME = 'daily-reminders';
let connection = null;
let queue = null;
let worker = null;

async function findUnderloggedPatients(date = todayString()) {
  const { rows } = await db.query(
    `SELECT u.id, u.name, u.email, COUNT(r.id)::int AS count
     FROM users u
     LEFT JOIN readings r ON r.user_id = u.id AND r.reading_date = $1
     WHERE u.role = 'patient'
     GROUP BY u.id
     HAVING COUNT(r.id) < 4
     ORDER BY u.id`,
    [date]
  );
  return rows;
}

async function processReminderJob(job) {
  const date = job.data?.date || todayString();
  const patients = await findUnderloggedPatients(date);
  for (const p of patients) {
    console.log(`[Reminder] ${p.name} (${p.email}) has ${p.count}/4 readings logged for ${date}.`);
  }
  return { date, reminded: patients.length };
}

async function startReminderWorker() {
  if (!config.redisUrl || worker) return null;

  connection = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
  connection.on('error', (err) => console.warn('[BullMQ] Redis error:', err.message));

  queue = new Queue(QUEUE_NAME, { connection });
  worker = new Worker(QUEUE_NAME, processReminderJob, { connection });
  worker.on('error', (err) => console.warn('[BullMQ] Worker error:', err.message));

  // Schedule a daily 8:00 PM reminder check and run one initial check on startup.
  await queue.upsertJobScheduler(
    'daily-8pm-reminder',
    { pattern: '0 20 * * *' },
    { name: 'check-daily-readings', data: {} }
  );
  await queue.add('check-daily-readings', { date: todayString() });

  return { queue, worker };
}

async function enqueueReminderNow(date = todayString()) {
  if (!queue) return null;
  return queue.add('check-daily-readings', { date });
}

async function stopReminderWorker() {
  if (worker) await worker.close().catch(() => {});
  if (queue) await queue.close().catch(() => {});
  if (connection) await connection.quit().catch(() => {});
  worker = null;
  queue = null;
  connection = null;
}

module.exports = {
  findUnderloggedPatients,
  processReminderJob,
  startReminderWorker,
  enqueueReminderNow,
  stopReminderWorker,
};
