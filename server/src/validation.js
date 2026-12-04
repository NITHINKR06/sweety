const { SLOT_KEYS, slotLabel } = require('./slots');
const { isValidDateString, isFuture } = require('./dates');

const MAX_READINGS_PER_DAY = 4;

// Checks that need no database. Returns an error message, or null when valid.
function validateReadingInput({ value, date, slot }, today) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return 'Please enter a glucose value.';
  }
  const num = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isInteger(num) || num < 40 || num > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }
  if (!SLOT_KEYS.includes(slot)) {
    return 'Please choose a time slot.';
  }
  if (!isValidDateString(date)) {
    return 'Please enter a valid date.';
  }
  if (isFuture(date, today)) {
    return 'Date cannot be in the future.';
  }
  return null;
}

// Rules that depend on what is already stored for that day.
// `existing` = the user's other readings on that date (excluding the one being edited).
// Max-4 is checked first: once a day is full every slot is taken, so the
// "slot already used" message would otherwise always hide the max-4 message.
function validateAgainstExisting(existing, slot) {
  if (existing.length >= MAX_READINGS_PER_DAY) {
    return 'You can add only 4 readings per day.';
  }
  if (existing.some((r) => r.slot === slot)) {
    const label = slotLabel(slot).replace(' (fasting)', '');
    const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
    return `You already have ${article} ${label} reading for this date.`;
  }
  return null;
}

function validateRegistration({ name, email, password }) {
  if (!name || !String(name).trim()) return 'Please enter your name.';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
    return 'Please enter a valid email address.';
  }
  if (!password || String(password).length < 8) {
    return 'Password must be at least 8 characters.';
  }
  return null;
}

module.exports = {
  MAX_READINGS_PER_DAY,
  validateReadingInput,
  validateAgainstExisting,
  validateRegistration,
};
