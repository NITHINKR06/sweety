import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDate, shiftDate, todayString } from '../dates.js';
import Reports from './Reports.jsx';

export default function DoctorDashboard({ user, onLogout }) {
  const today = todayString();
  const [patients, setPatients] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [date, setDate] = useState(today);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadPatients() {
    try {
      const res = await api.doctorPatients();
      setPatients(res.patients);
      if (res.patients.length && !selectedId) {
        setSelectedId(res.patients[0].id);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadPatients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function assign(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.assignPatient(email);
      setEmail('');
      await loadPatients();
      setSelectedId(res.patient.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const activePatient = patients.find((p) => p.id === selectedId) || null;
  const nextDate = shiftDate(date, 1);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand-row">
          <span className="brand-badge" aria-hidden="true">S</span>
          <div>
            <h1 className="brand">Sweety</h1>
            <p className="brand-sub">Doctor portal</p>
          </div>
        </div>
        <div className="who">
          <span className="slot-pill">Doctor</span>
          <span className="who-name">{user.name}</span>
          <button className="btn-sm ghost-sm" onClick={onLogout}>Log out</button>
        </div>
      </header>

      <main>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Assigned Patients</h2>
              <p className="panel-note">Select a patient to view their daily and monthly glucose reports.</p>
            </div>
          </div>

          <form className="assign-form" onSubmit={assign}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Assign patient by email (e.g. demo@sweety.app)"
              aria-label="Patient email"
            />
            <button className="primary" disabled={busy}>
              {busy ? 'Assigning…' : 'Assign patient'}
            </button>
          </form>

          {error && <p className="error" role="alert">{error}</p>}

          {patients.length === 0 ? (
            <div className="empty-box">
              <strong>No patients assigned yet</strong>
              <p>Enter a patient&apos;s registered email above to link them to your doctor account.</p>
            </div>
          ) : (
            <ul className="patient-list">
              {patients.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className={`patient-card ${p.id === selectedId ? 'active' : ''}`}
                    onClick={() => setSelectedId(p.id)}
                  >
                    <strong>{p.name}</strong>
                    <span className="hint">{p.email}</span>
                    <span className="patient-meta">
                      Today: {p.today_count}/4 · Last entry: {p.last_reading_date ? formatDate(p.last_reading_date) : 'None'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {activePatient && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>{activePatient.name} · Reports</h2>
                <p className="panel-note">Viewing {formatDate(date)}</p>
              </div>
              <div className="date-nav">
                <button
                  type="button"
                  className="btn-sm ghost-sm"
                  onClick={() => setDate(shiftDate(date, -1))}
                >
                  ← Prev
                </button>
                <input
                  type="date"
                  value={date}
                  max={today}
                  onChange={(e) => e.target.value && setDate(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-sm ghost-sm"
                  disabled={nextDate > today}
                  onClick={() => setDate(nextDate)}
                >
                  Next →
                </button>
              </div>
            </div>

            <Reports date={date} version={0} patientId={activePatient.id} />
          </section>
        )}
      </main>
    </div>
  );
}
