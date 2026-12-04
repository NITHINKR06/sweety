const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const { validateRegistration } = require('../validation');

const router = express.Router();
const SALT_ROUNDS = 10;

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role || 'patient' });

router.post('/register', async (req, res, next) => {
  try {
    const error = validateRegistration(req.body || {});
    if (error) return res.status(400).json({ error });

    const name = String(req.body.name).trim();
    const email = String(req.body.email).trim().toLowerCase();
    const role = req.body.role === 'doctor' ? 'doctor' : 'patient';
    const passwordHash = await bcrypt.hash(String(req.body.password), SALT_ROUNDS);

    try {
      const { rows } = await db.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
        [name, email, passwordHash, role]
      );
      return res.status(201).json({ token: signToken(rows[0]), user: publicUser(rows[0]) });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Please enter your email and password.' });
    }
    const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [
      String(email).trim().toLowerCase(),
    ]);
    const user = rows[0];
    // Same message for "no such user" and "wrong password" so emails can't be probed.
    const ok = user && (await bcrypt.compare(String(password), user.password_hash));
    if (!ok) return res.status(401).json({ error: 'Incorrect email or password.' });

    return res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await db.query('SELECT id, name, email, role FROM users WHERE id = $1', [req.userId]);
    if (!rows[0]) return res.status(401).json({ error: 'Please log in to continue.' });
    res.json({ user: publicUser(rows[0]) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
