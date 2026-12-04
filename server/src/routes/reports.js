const express = require('express');
const db = require('../db');
const { getCachedReport, setCachedReport } = require('../cache');
const { requireAuth } = require('../middleware/auth');
const { isValidDateString, isFuture, todayString, reportRange } = require('../dates');

const router = express.Router();
router.use(requireAuth);

const TYPES = ['daily', 'month-to-date', 'monthly'];

async function buildReport(userId, type, selected) {
  const cached = await getCachedReport(userId, type, selected);
  if (cached) return cached;

  const { from, to } = reportRange(type, selected);

  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS count,
            MAX(value) AS highest,
            MIN(value) AS lowest,
            ROUND(AVG(value)::numeric, 1)::float AS average
     FROM readings
     WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, from, to]
  );
  const s = rows[0];
  const report = { type, selectedDate: selected, from, to, count: s.count };

  let result;
  if (s.count === 0) {
    result = { ...report, highest: null, lowest: null, average: null, readings: [] };
  } else {
    result = { ...report, highest: s.highest, lowest: s.lowest, average: s.average };
    if (type === 'daily') {
      const list = await db.query(
        `SELECT id, slot, value FROM readings WHERE user_id = $1 AND reading_date = $2
         ORDER BY CASE slot WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2
                            WHEN 'after_lunch' THEN 3 ELSE 4 END`,
        [userId, selected]
      );
      result.readings = list.rows;
    }
  }

  await setCachedReport(userId, type, selected, result);
  return result;
}

// GET /reports/daily?date=YYYY-MM-DD   (also month-to-date, monthly)
router.get('/:type', async (req, res, next) => {
  try {
    const { type } = req.params;
    if (!TYPES.includes(type)) return res.status(404).json({ error: 'Unknown report type.' });

    const date = req.query.date || todayString();
    if (!isValidDateString(date)) return res.status(400).json({ error: 'Please enter a valid date.' });
    if (isFuture(date)) return res.status(400).json({ error: 'Date cannot be in the future.' });

    res.json(await buildReport(req.userId, type, date));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.buildReport = buildReport;
module.exports.TYPES = TYPES;
