const SLOTS = [
  { key: 'morning', label: 'Morning (fasting)' },
  { key: 'after_breakfast', label: 'After breakfast' },
  { key: 'after_lunch', label: 'After lunch' },
  { key: 'after_dinner', label: 'After dinner' },
];

const SLOT_KEYS = SLOTS.map((s) => s.key);
const slotLabel = (key) => SLOTS.find((s) => s.key === key)?.label ?? key;
const slotOrder = (key) => SLOT_KEYS.indexOf(key);

module.exports = { SLOTS, SLOT_KEYS, slotLabel, slotOrder };
