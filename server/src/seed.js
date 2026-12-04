const bcrypt = require('bcrypt');
const db = require('./db');
const migrate = require('./migrate');
const { SLOT_KEYS } = require('./slots');

const DEMO = { name: 'Demo Patient', email: 'demo@sweety.app', password: 'demo12345' };
const DOCTOR = { name: 'Dr. Priya Nair', email: 'doctor@sweety.app', password: 'doctor12345' };
const DAYS_BACK = 75; // covers the current month and the whole previous month

const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Deterministic pseudo-random so the demo data looks the same on every run.
function rng(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

async function seed() {
  await migrate();
  const hash = await bcrypt.hash(DEMO.password, 10);
  const { rows } = await db.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [DEMO.name, DEMO.email, hash]
  );
  const userId = rows[0].id;
  await db.query('DELETE FROM readings WHERE user_id = $1', [userId]);

  const rand = rng(42);
  const base = { morning: 110, after_breakfast: 150, after_lunch: 140, after_dinner: 145 };
  let inserted = 0;

  for (let i = 1; i <= DAYS_BACK; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const date = fmt(d);
    for (const slot of SLOT_KEYS) {
      if (rand() < 0.15) continue; // a few missed readings, like real life
      const value = Math.round(base[slot] + (rand() - 0.5) * 70);
      await db.query(
        'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)',
        [userId, date, slot, Math.min(Math.max(value, 40), 600)]
      );
      inserted++;
    }
  }
  console.log(`Seeded ${DEMO.email} / ${DEMO.password} with ${inserted} readings.`);

  const docHash = await bcrypt.hash(DOCTOR.password, 10);
  const docRes = await db.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'doctor')
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'doctor'
     RETURNING id`,
    [DOCTOR.name, DOCTOR.email, docHash]
  );
  await db.query(
    'INSERT INTO doctor_patients (doctor_id, patient_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [docRes.rows[0].id, userId]
  );
  console.log(`Seeded ${DOCTOR.email} / ${DOCTOR.password} (doctor) assigned to ${DEMO.email}.`);
}

seed()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => db.pool.end());
