import { useCallback, useEffect, useRef, useState } from 'react';
import { api, getToken, setToken } from './api.js';
import { formatDate, shiftDate, todayString } from './dates.js';
import AuthForm from './components/AuthForm.jsx';
import DayLog from './components/DayLog.jsx';
import DoctorDashboard from './components/DoctorDashboard.jsx';
import ReadingForm from './components/ReadingForm.jsx';
import ReadingHistory from './components/ReadingHistory.jsx';
import Reports from './components/Reports.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));

  useEffect(() => {
    if (!getToken()) return;
    api.me()
      .then((res) => setUser(res.user))
      .catch(() => setToken(null))
      .finally(() => setChecking(false));
  }, []);

  function logout() {
    setToken(null);
    setUser(null);
  }

  if (checking) return <p className="loading">Loading…</p>;
  if (!user) return <AuthForm onAuthed={setUser} />;
  if (user.role === 'doctor') return <DoctorDashboard user={user} onLogout={logout} />;
  return <Dashboard user={user} onLogout={logout} />;
}

function Dashboard({ user, onLogout }) {
  const today = todayString();
  const [date, setDate] = useState(today);
  const [version, setVersion] = useState(0);
  const [dayReadings, setDayReadings] = useState([]);
  const [dayLoading, setDayLoading] = useState(true);
  const [dayError, setDayError] = useState('');
  const [editing, setEditing] = useState(null);
  const [prefillSlot, setPrefillSlot] = useState(null);
  const [toast, setToast] = useState('');
  const glucoseInputRef = useRef(null);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    setDayLoading(true);
    api.listReadings(`?date=${date}&limit=10`)
      .then((res) => {
        if (!cancelled) {
          setDayReadings(res.data);
          setDayError('');
        }
      })
      .catch((err) => { if (!cancelled) setDayError(err.message); })
      .finally(() => { if (!cancelled) setDayLoading(false); });
    return () => { cancelled = true; };
  }, [date, version]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  function focusForm() {
    requestAnimationFrame(() => {
      glucoseInputRef.current?.focus();
      glucoseInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  function handleSaved(savedDate) {
    const wasEdit = Boolean(editing);
    setEditing(null);
    setPrefillSlot(null);
    if (savedDate <= today) setDate(savedDate);
    setToast(wasEdit ? 'Reading updated.' : 'Reading saved.');
    refresh();
  }

  function handleDeleted() {
    setEditing(null);
    setToast('Reading deleted.');
    refresh();
  }

  function handleEdit(reading) {
    if (reading.date <= today) setDate(reading.date);
    setPrefillSlot(null);
    setEditing(reading);
    focusForm();
  }

  function handleAddSlot(slotKey) {
    setEditing(null);
    setPrefillSlot(slotKey);
    focusForm();
  }

  const takenSlots = dayReadings.map((r) => r.slot);
  const nextDate = shiftDate(date, 1);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand-row">
          <span className="brand-badge" aria-hidden="true">S</span>
          <div>
            <h1 className="brand">Sweety</h1>
            <p className="brand-sub">Blood glucose tracker</p>
          </div>
        </div>
        <div className="who">
          <span className="who-name">{user.name}</span>
          <button className="btn-sm ghost-sm" onClick={onLogout}>Log out</button>
        </div>
      </header>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <main>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{date === today ? `Today · ${formatDate(date)}` : formatDate(date)}</h2>
              <p className="panel-note">Daily logbook (up to 4 readings per day)</p>
            </div>

            <div className="date-nav">
              <button
                type="button"
                className="btn-sm ghost-sm"
                aria-label="Previous day"
                onClick={() => setDate(shiftDate(date, -1))}
              >
                ← Prev
              </button>
              <input
                type="date"
                aria-label="Viewing date"
                value={date}
                max={today}
                onChange={(e) => e.target.value && setDate(e.target.value)}
              />
              <button
                type="button"
                className="btn-sm ghost-sm"
                aria-label="Next day"
                disabled={nextDate > today}
                onClick={() => setDate(nextDate)}
              >
                Next →
              </button>
              {date !== today && (
                <button
                  type="button"
                  className="btn-sm add-slot-btn"
                  onClick={() => setDate(today)}
                >
                  Today
                </button>
              )}
            </div>
          </div>

          <DayLog
            readings={dayReadings}
            loading={dayLoading}
            error={dayError}
            selectedSlot={prefillSlot}
            editingId={editing?.id}
            onEdit={handleEdit}
            onAddSlot={handleAddSlot}
            onDeleted={handleDeleted}
          />

          <ReadingForm
            defaultDate={date}
            editing={editing}
            prefillSlot={prefillSlot}
            takenSlots={takenSlots}
            inputRef={glucoseInputRef}
            onSaved={handleSaved}
            onCancel={() => setEditing(null)}
          />
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Reports &amp; Trends</h2>
              <p className="panel-note">Calculated relative to {formatDate(date)}</p>
            </div>
          </div>
          <Reports
            date={date}
            version={version}
            onQuickAdd={() => focusForm()}
          />
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Recent Readings</h2>
              <p className="panel-note">Click any date to jump to that day&apos;s logbook</p>
            </div>
          </div>
          <ReadingHistory
            version={version}
            onSelectDate={(d) => {
              setDate(d);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onEdit={handleEdit}
          />
        </section>
      </main>
    </div>
  );
}
