const { validateReadingInput, validateAgainstExisting } = require('../src/validation');

const TODAY = '2026-10-15';
const ok = { value: 120, date: '2026-10-14', slot: 'morning' };

describe('validateReadingInput', () => {
  test('accepts a valid reading', () => {
    expect(validateReadingInput(ok, TODAY)).toBeNull();
  });

  test.each([undefined, null, '', '   '])('requires a value (%p)', (value) => {
    expect(validateReadingInput({ ...ok, value }, TODAY)).toBe('Please enter a glucose value.');
  });

  test.each([39, 601, 120.5, 'abc', -5])('rejects out-of-range or non-integer value %p', (value) => {
    expect(validateReadingInput({ ...ok, value }, TODAY)).toBe('Value must be between 40 and 600 mg/dl.');
  });

  test('accepts the boundaries 40 and 600, and numeric strings', () => {
    expect(validateReadingInput({ ...ok, value: 40 }, TODAY)).toBeNull();
    expect(validateReadingInput({ ...ok, value: 600 }, TODAY)).toBeNull();
    expect(validateReadingInput({ ...ok, value: '135' }, TODAY)).toBeNull();
  });

  test('rejects a future date but allows today', () => {
    expect(validateReadingInput({ ...ok, date: '2026-10-16' }, TODAY)).toBe('Date cannot be in the future.');
    expect(validateReadingInput({ ...ok, date: TODAY }, TODAY)).toBeNull();
  });

  test('rejects an unknown slot', () => {
    expect(validateReadingInput({ ...ok, slot: 'midnight' }, TODAY)).toBe('Please choose a time slot.');
  });
});

describe('validateAgainstExisting', () => {
  test('rejects a slot that is already used that day', () => {
    const existing = [{ slot: 'after_lunch' }];
    expect(validateAgainstExisting(existing, 'after_lunch')).toBe(
      'You already have an After lunch reading for this date.'
    );
    expect(validateAgainstExisting(existing, 'morning')).toBeNull();
  });

  test('uses "a" before slots that start with a consonant', () => {
    expect(validateAgainstExisting([{ slot: 'morning' }], 'morning')).toBe(
      'You already have a Morning reading for this date.'
    );
  });

  test('rejects a fifth reading in one day', () => {
    const full = ['morning', 'after_breakfast', 'after_lunch', 'after_dinner'].map((slot) => ({ slot }));
    expect(validateAgainstExisting(full, 'morning')).toBe('You can add only 4 readings per day.');
  });
});
