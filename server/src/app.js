const express = require('express');
const cors = require('cors');
const config = require('./config');

const app = express();
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/auth', require('./routes/auth'));
app.use('/readings', require('./routes/readings'));
app.use('/reports', require('./routes/reports'));
app.use('/doctor', require('./routes/doctor'));

app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

module.exports = app;
