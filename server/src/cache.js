const Redis = require('ioredis');
const config = require('./config');

const REPORT_TTL_SECONDS = 300;
let client = null;

function getRedis() {
  if (!config.redisUrl) return null;
  if (!client) {
    client = new Redis(config.redisUrl, { maxRetriesPerRequest: null, lazyConnect: true });
    client.on('error', (err) => console.warn('[Redis] connection error:', err.message));
  }
  return client;
}

const reportKey = (userId, type, date) => `report:${userId}:${type}:${date}`;

async function getCachedReport(userId, type, date) {
  const redis = getRedis();
  if (!redis) return null;
  try {
    const raw = await redis.get(reportKey(userId, type, date));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function setCachedReport(userId, type, date, data) {
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.set(reportKey(userId, type, date), JSON.stringify(data), 'EX', REPORT_TTL_SECONDS);
  } catch {
    // Cache writes are best-effort.
  }
}

async function clearUserReports(userId) {
  const redis = getRedis();
  if (!redis) return;
  try {
    const keys = await redis.keys(`report:${userId}:*`);
    if (keys.length) await redis.del(...keys);
  } catch {
    // Cache invalidation is best-effort.
  }
}

async function closeCache() {
  if (client) {
    await client.quit().catch(() => {});
    client = null;
  }
}

module.exports = { getCachedReport, setCachedReport, clearUserReports, closeCache };
