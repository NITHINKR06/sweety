const { reportRange, isValidDateString, isFuture } = require('../src/dates');

describe('reportRange', () => {
  test('daily is just the selected date', () => {
    expect(reportRange('daily', '2026-10-15')).toEqual({ from: '2026-10-15', to: '2026-10-15' });
  });

  test('month-to-date runs from the 1st to the selected date', () => {
    expect(reportRange('month-to-date', '2026-10-15')).toEqual({ from: '2026-10-01', to: '2026-10-15' });
  });

  test('monthly is the whole previous month', () => {
    expect(reportRange('monthly', '2026-10-15')).toEqual({ from: '2026-09-01', to: '2026-09-30' });
  });

  test('monthly crosses the year boundary in January', () => {
    expect(reportRange('monthly', '2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  });

  test('monthly handles leap-year February', () => {
    expect(reportRange('monthly', '2024-03-05')).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(reportRange('monthly', '2026-03-05')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });
});

describe('date helpers', () => {
  test('isValidDateString rejects impossible dates', () => {
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('15-10-2026')).toBe(false);
    expect(isValidDateString('2026-10-15')).toBe(true);
  });

  test('isFuture compares against today', () => {
    expect(isFuture('2026-10-16', '2026-10-15')).toBe(true);
    expect(isFuture('2026-10-15', '2026-10-15')).toBe(false);
  });
});
