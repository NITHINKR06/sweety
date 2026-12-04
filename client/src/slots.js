export const SLOTS = [
  { key: 'morning', label: 'Morning (fasting)', hint: 'Before breakfast' },
  { key: 'after_breakfast', label: 'After breakfast', hint: '~2 hrs after meal' },
  { key: 'after_lunch', label: 'After lunch', hint: '~2 hrs after meal' },
  { key: 'after_dinner', label: 'After dinner', hint: '~2 hrs after meal' },
];

export const slotLabel = (key) => SLOTS.find((s) => s.key === key)?.label ?? key;
export const slotHint = (key) => SLOTS.find((s) => s.key === key)?.hint ?? '';
