const express = require('express');
const db = require('../db');
const { requireAuth, requireDoctor } = require('../middleware/auth');
const { isValidDateString, isFuture, todayString } = require('../dates');
const { buildReport, TYPES } = require('./reports');

const router = express.Router();
router.use(requireAuth, requireDoctor);

async function isAssigned(doctorId, patientId) {
  const { rows } = await db.query(
    'SELECT 1 FROM doctor_patients WHERE doctor_id = $1 AND patient_id = $2',
    [doctorId, patientId]
  );
  return rows.length > 0;
}

// GET /doctor/patients
router.get('/patients', async (req, res, next) => {
  try {
    const today = todayString();
    const { rows } = await db.query(
      `SELECT u.id, u.name, u.email,
              COUNT(r.id) FILTER (WHERE r.reading_date = $2)::int AS today_count,
              MAX(r.reading_date)::text AS last_reading_date
       FROM doctor_patients dp
       JOIN users u ON u.id = dp.patient_id
       LEFT JOIN readings r ON r.user_id = u.id
       WHERE dp.doctor_id = $1
       GROUP BY u.id
       ORDER BY u.name`,
      [req.userId, today]
    );
    res.json({ patients: rows });
  } catch (err) {
    next(err);
  }
});

// POST /doctor/patients { email }
router.post('/patients', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ error: 'Please enter the patient email.' });

    const { rows } = await db.query(
      "SELECT id, name, email FROM users WHERE email = $1 AND role = 'patient'",
      [email]
    );
    const patient = rows[0];
    if (!patient) return res.status(404).json({ error: 'No patient account found with that email.' });

    await db.query(
      'INSERT INTO doctor_patients (doctor_id, patient_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.userId, patient.id]
    );
    res.status(201).json({ patient });
  } catch (err) {
    next(err);
  }
});

// GET /doctor/patients/:patientId/reports/:type?date=YYYY-MM-DD
router.get('/patients/:patientId/reports/:type', async (req, res, next) => {
  try {
    const patientId = parseInt(req.params.patientId, 10);
    if (!Number.isInteger(patientId) || !(await isAssigned(req.userId, patientId))) {
      return res.status(404).json({ error: 'Patient not found or not assigned to you.' });
    }

    const { type } = req.params;
    if (!TYPES.includes(type)) return res.status(404).json({ error: 'Unknown report type.' });

    const date = req.query.date || todayString();
    if (!isValidDateString(date)) return res.status(400).json({ error: 'Please enter a valid date.' });
    if (isFuture(date)) return res.status(400).json({ error: 'Date cannot be in the future.' });

    res.json(await buildReport(patientId, type, date));
  } catch (err) {
    next(err);
  }
});

// GET /doctor/patients/:patientId/readings?from=...&to=...&limit=200
router.get('/patients/:patientId/readings', async (req, res, next) => {
  try {
    const patientId = parseInt(req.params.patientId, 10);
    if (!Number.isInteger(patientId) || !(await isAssigned(req.userId, patientId))) {
      return res.status(404).json({ error: 'Patient not found or not assigned to you.' });
    }

    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
    const { from, to } = req.query;
    for (const d of [from, to]) {
      if (d !== undefined && !isValidDateString(d)) {
        return res.status(400).json({ error: 'Please enter a valid date.' });
      }
    }

    const where = ['user_id = $1'];
    const params = [patientId];
    if (from) { params.push(from); where.push(`reading_date >= $${params.length}`); }
    if (to) { params.push(to); where.push(`reading_date <= $${params.length}`); }
    params.push(limit);

    const { rows } = await db.query(
      `SELECT id, reading_date AS date, slot, value FROM readings
       WHERE ${where.join(' AND ')}
       ORDER BY reading_date DESC
       LIMIT $${params.length}`,
      params
    );
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
