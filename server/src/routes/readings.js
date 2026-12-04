const express = require('express');
const db = require('../db');
const { clearUserReports } = require('../cache');
const { requireAuth } = require('../middleware/auth');
const { isValidDateString, todayString } = require('../dates');
const { validateReadingInput, validateAgainstExisting } = require('../validation');

const router = express.Router();
router.use(requireAuth);

const COLUMNS = 'id, reading_date AS date, slot, value';

// A user's other readings on a date (optionally excluding one being edited).
async function readingsOnDate(userId, date, excludeId = null) {
  const { rows } = await db.query(
    'SELECT id, slot FROM readings WHERE user_id = $1 AND reading_date = $2 AND ($3::int IS NULL OR id <> $3)',
    [userId, date, excludeId]
  );
  return rows;
}

// Shared by create and update.
async function validateFully(userId, body, excludeId) {
  const basic = validateReadingInput(body, todayString());
  if (basic) return basic;
  const existing = await readingsOnDate(userId, body.date, excludeId);
  return validateAgainstExisting(existing, body.slot);
}

// GET /readings?page=1&limit=20&date=YYYY-MM-DD&from=...&to=...
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 200);
    const { date, from, to } = req.query;

    for (const d of [date, from, to]) {
      if (d !== undefined && !isValidDateString(d)) {
        return res.status(400).json({ error: 'Please enter a valid date.' });
      }
    }

    const where = ['user_id = $1'];
    const params = [req.userId];
    if (date) { params.push(date); where.push(`reading_date = $${params.length}`); }
    if (from) { params.push(from); where.push(`reading_date >= $${params.length}`); }
    if (to) { params.push(to); where.push(`reading_date <= $${params.length}`); }
    const whereSql = where.join(' AND ');

    const total = (await db.query(`SELECT COUNT(*)::int AS n FROM readings WHERE ${whereSql}`, params)).rows[0].n;

    params.push(limit, (page - 1) * limit);
    const { rows } = await db.query(
      `SELECT ${COLUMNS} FROM readings WHERE ${whereSql}
       ORDER BY reading_date DESC,
         CASE slot WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2
                   WHEN 'after_lunch' THEN 3 ELSE 4 END
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    res.json({ data: rows, page, limit, total, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const error = await validateFully(req.userId, body, null);
    if (error) return res.status(400).json({ error });

    try {
      const { rows } = await db.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
        [req.userId, body.date, body.slot, Number(body.value)]
      );
      await clearUserReports(req.userId);
      res.status(201).json(rows[0]);
    } catch (err) {
      // Two requests racing past the check above: the unique constraint is the safety net.
      if (err.code === '23505') {
        return res.status(400).json({ error: 'You already have a reading for this slot on this date.' });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return res.status(404).json({ error: 'Reading not found.' });

    const owned = await db.query('SELECT id FROM readings WHERE id = $1 AND user_id = $2', [id, req.userId]);
    if (!owned.rows[0]) return res.status(404).json({ error: 'Reading not found.' });

    const body = req.body || {};
    const error = await validateFully(req.userId, body, id);
    if (error) return res.status(400).json({ error });

    try {
      const { rows } = await db.query(
        `UPDATE readings SET reading_date = $1, slot = $2, value = $3, updated_at = now()
         WHERE id = $4 AND user_id = $5 RETURNING ${COLUMNS}`,
        [body.date, body.slot, Number(body.value), id, req.userId]
      );
      await clearUserReports(req.userId);
      res.json(rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        return res.status(400).json({ error: 'You already have a reading for this slot on this date.' });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return res.status(404).json({ error: 'Reading not found.' });
    const { rowCount } = await db.query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [id, req.userId]);
    if (!rowCount) return res.status(404).json({ error: 'Reading not found.' });
    await clearUserReports(req.userId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
