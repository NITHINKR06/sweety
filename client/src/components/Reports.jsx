import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatRange } from '../dates.js';
import { slotLabel } from '../slots.js';
import TrendChart from './TrendChart.jsx';

const TABS = [
  { type: 'daily', label: 'Daily', desc: 'Readings for the selected day' },
  { type: 'month-to-date', label: 'Month to date', desc: 'From the 1st of the month to the selected date' },
  { type: 'monthly', label: 'Last month', desc: 'The full calendar month before the selected date' },
];

export default function Reports({ date, version, patientId = null, onQuickAdd }) {
  const [type, setType] = useState('daily');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const req = patientId ? api.doctorReport(patientId, type, date) : api.report(type, date);
    req
      .then((r) => { if (!cancelled) setReport(r); })
      .catch((err) => { if (!cancelled) { setReport(null); setError(err.message); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [type, date, version, patientId]);

  const activeTab = TABS.find((t) => t.type === type);

  return (
    <div className="reports" aria-busy={loading}>
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.type}
            role="tab"
            aria-selected={type === t.type}
            className={type === t.type ? 'tab active' : 'tab'}
            onClick={() => setType(t.type)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      {report && (
        <div className="report-body">
          <div className="report-meta">
            <span className="range-pill">{formatRange(report.from, report.to)}</span>
            <span className="hint">{activeTab?.desc}</span>
          </div>

          {report.count === 0 ? (
            <div className="empty-box">
              <strong>No readings for this period yet</strong>
              <p>
                {type === 'daily'
                  ? 'Log a reading above for this date and your daily summary will appear here.'
                  : 'Once you have readings in this date range, your highest, lowest, average, and trend chart will appear here.'}
              </p>
              {type === 'daily' && onQuickAdd && (
                <button type="button" className="btn-sm add-slot-btn" onClick={onQuickAdd}>
                  + Add a reading for this day
                </button>
              )}
            </div>
          ) : (
            <>
              <dl className="stats">
                <div className="stat-card">
                  <dt>Highest</dt>
                  <dd>{report.highest} <small>mg/dl</small></dd>
                </div>
                <div className="stat-card">
                  <dt>Lowest</dt>
                  <dd>{report.lowest} <small>mg/dl</small></dd>
                </div>
                <div className="stat-card accent">
                  <dt>Average</dt>
                  <dd>{report.average.toFixed(1)} <small>mg/dl</small></dd>
                </div>
                <div className="stat-card">
                  <dt>Readings</dt>
                  <dd>{report.count}</dd>
                </div>
              </dl>

              {type === 'daily' && (
                <div className="daily-breakdown">
                  <h3>Readings logged</h3>
                  <ul className="report-list">
                    {report.readings.map((r) => (
                      <li key={r.id}>
                        <span>{slotLabel(r.slot)}</span>
                        <strong>{r.value} mg/dl</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {type !== 'daily' && (
                <TrendChart from={report.from} to={report.to} version={version} patientId={patientId} />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
