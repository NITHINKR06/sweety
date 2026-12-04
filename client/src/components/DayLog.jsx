import { useState } from 'react';
import { api } from '../api.js';
import { SLOTS } from '../slots.js';

// The four slots of one day laid out as clear, guided cards.
export default function DayLog({ readings, loading, error, selectedSlot, editingId, onEdit, onAddSlot, onDeleted }) {
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [delError, setDelError] = useState('');

  async function remove(reading) {
    setBusyId(reading.id);
    setDelError('');
    try {
      await api.deleteReading(reading.id);
      setConfirmId(null);
      onDeleted();
    } catch (err) {
      setDelError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const bySlot = Object.fromEntries(readings.map((r) => [r.slot, r]));
  const filledCount = readings.length;
  const pct = Math.min(100, Math.round((filledCount / SLOTS.length) * 100));

  return (
    <div className="daylog" aria-busy={loading}>
      <div className="progress-bar-wrap">
        <div className="progress-meta">
          <span className="progress-count">
            <strong>{filledCount} of {SLOTS.length}</strong> readings logged
          </span>
          <span className="progress-hint">
            {filledCount === SLOTS.length
              ? 'All 4 slots completed for this day.'
              : 'Click any empty slot below or use the form to add a reading.'}
          </span>
        </div>
        <div className="progress-track" aria-hidden="true">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {(error || delError) && <p className="error" role="alert">{error || delError}</p>}

      <ul className="slots">
        {SLOTS.map((s) => {
          const r = bySlot[s.key];
          const isEditing = r && editingId === r.id;
          const isSelected = !r && selectedSlot === s.key;
          return (
            <li
              key={s.key}
              className={`slot ${r ? 'filled' : 'empty-card'} ${isEditing ? 'is-editing' : ''} ${isSelected ? 'is-selected' : ''}`}
            >
              <div className="slot-top">
                <span className="slot-name">{s.label}</span>
                <span className="slot-hint">{s.hint}</span>
              </div>

              {r ? (
                <>
                  <div className="slot-value">
                    {r.value} <small>mg/dl</small>
                  </div>
                  <div className="slot-actions">
                    {confirmId === r.id ? (
                      <>
                        <button
                          type="button"
                          className="btn-sm danger-solid"
                          disabled={busyId === r.id}
                          onClick={() => remove(r)}
                        >
                          {busyId === r.id ? 'Deleting…' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          className="btn-sm ghost-sm"
                          onClick={() => setConfirmId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="btn-sm ghost-sm" onClick={() => onEdit(r)}>
                          Edit
                        </button>
                        <button type="button" className="btn-sm link danger" onClick={() => setConfirmId(r.id)}>
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="slot-value empty">Not logged</div>
                  <div className="slot-actions">
                    <button
                      type="button"
                      className="btn-sm add-slot-btn"
                      onClick={() => onAddSlot(s.key)}
                    >
                      + Add reading
                    </button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
