// All dates are handled as 'YYYY-MM-DD' strings to avoid timezone surprises.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateString(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function todayString(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// ISO date strings compare correctly as plain strings.
const isFuture = (dateStr, today = todayString()) => dateStr > today;

const pad = (n) => String(n).padStart(2, '0');

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate(); // month is 1-12
}

// Date ranges for the three reports, given the selected date.
function reportRange(type, selected) {
  const [y, m] = selected.split('-').map(Number);
  if (type === 'daily') {
    return { from: selected, to: selected };
  }
  if (type === 'month-to-date') {
    return { from: `${y}-${pad(m)}-01`, to: selected };
  }
  if (type === 'monthly') {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    return { from: `${py}-${pad(pm)}-01`, to: `${py}-${pad(pm)}-${pad(daysInMonth(py, pm))}` };
  }
  throw new Error(`Unknown report type: ${type}`);
}

module.exports = { isValidDateString, todayString, isFuture, reportRange };
