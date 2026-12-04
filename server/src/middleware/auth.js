const jwt = require('jsonwebtoken');
const config = require('../config');

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role || 'patient' },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

// Reads "Authorization: Bearer <token>" and sets req.userId and req.userRole.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.userId = payload.sub;
    req.userRole = payload.role || 'patient';
    return next();
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }
}

function requireDoctor(req, res, next) {
  if (req.userRole !== 'doctor') {
    return res.status(403).json({ error: 'Doctor access required.' });
  }
  return next();
}

module.exports = { signToken, requireAuth, requireDoctor };
