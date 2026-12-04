import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { todayString } from '../dates.js';
import { SLOTS, slotLabel } from '../slots.js';
import { validateReading } from '../validate.js';

const EMPTY_SLOTS = [];

export default function ReadingForm({
  defaultDate,
  editing,
  prefillSlot,
  takenSlots = EMPTY_SLOTS,
  inputRef,
  onSaved,
  onCancel,
}) {
  const [date, setDate] = useState(defaultDate);
  const [slot, setSlot] = useState(prefillSlot || SLOTS[0].key);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Load the form when switching between "add" and "edit", or when the viewed day/slot changes.
  useEffect(() => {
    if (editing) {
      setDate(editing.date);
      setSlot(editing.slot);
      setValue(String(editing.value));
    } else {
      setDate(defaultDate);
      const firstFree = SLOTS.find((s) => !takenSlots.includes(s.key))?.key || SLOTS[0].key;
      setSlot(prefillSlot || firstFree);
      setValue('');
    }
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, defaultDate, prefillSlot]);

  async function submit(e) {
    e.preventDefault();
    const problem = validateReading({ value, date, slot });
    if (problem) return setError(problem);

    setBusy(true);
    setError('');
    try {
      const body = { date, slot, value: Number(value) };
      if (editing) await api.updateReading(editing.id, body);
      else await api.createReading(body);
      setValue('');
      onSaved(date);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const allFullForDay = !editing && date === defaultDate && takenSlots.length >= SLOTS.length;

  return (
    <form className={`reading-form ${editing ? 'is-editing' : ''}`} onSubmit={submit} noValidate>
      <div className="form-head">
        <div>
          <h3>{editing ? 'Edit reading' : 'Add a reading'}</h3>
          <p className="form-guide">
            {editing
              ? `Updating ${slotLabel(editing.slot)} on ${editing.date}.`
              : allFullForDay
                ? 'All 4 slots for this date are already logged. Pick another date or edit a card above.'
                : 'Enter a whole number between 40 and 600 mg/dl. Up to 4 readings per day (1 per slot).'}
          </p>
        </div>
        {!editing && (
          <span className="slot-pill">{slotLabel(slot)}</span>
        )}
      </div>

      <div className="fields">
        <label>
          Date
          <input
            type="date"
            max={todayString()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>

        <label>
          Time slot
          <select value={slot} onChange={(e) => setSlot(e.target.value)}>
            {SLOTS.map((s) => {
              const isTaken = !editing && date === defaultDate && takenSlots.includes(s.key);
              return (
                <option key={s.key} value={s.key}>
                  {s.label}{isTaken ? ' (already logged)' : ''}
                </option>
              );
            })}
          </select>
        </label>

        <label>
          Glucose (mg/dl)
          <input
            ref={inputRef}
            type="number"
            inputMode="numeric"
            min={40}
            max={600}
            step={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. 112"
          />
        </label>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="actions">
        <button className="primary" disabled={busy}>
          {busy ? 'Saving…' : editing ? 'Save changes' : 'Save reading'}
        </button>
        {editing && (
          <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
        )}
      </div>
    </form>
  );
}
