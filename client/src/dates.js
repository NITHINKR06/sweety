const pad = (n) => String(n).padStart(2, '0');

// Local calendar date as YYYY-MM-DD (not UTC, so late-evening users get the right day).
export function todayString(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function shiftDate(str, days) {
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return todayString(dt);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// "1 Oct – 15 Oct 2026", or just "15 Oct 2026" for a single day.
export function formatRange(from, to) {
  if (from === to) return formatDate(from);
  const [fy, fm, fd] = from.split('-').map(Number);
  const start = fy === Number(to.slice(0, 4)) ? `${fd} ${MONTHS[fm - 1]}` : formatDate(from);
  return `${start} – ${formatDate(to)}`;
}
