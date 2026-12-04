import { todayString } from './dates.js';

// Mirrors the server's first-line checks so people get instant feedback.
// The server stays the source of truth (duplicate slot / max 4 per day come from it).
export function validateReading({ value, date, slot }, today = todayString()) {
  if (value === '' || value === null || value === undefined || String(value).trim() === '') {
    return 'Please enter a glucose value.';
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < 40 || n > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }
  if (!slot) return 'Please choose a time slot.';
  if (!date) return 'Please enter a valid date.';
  if (date > today) return 'Date cannot be in the future.';
  return null;
}
