import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDate } from '../dates.js';
import { slotLabel } from '../slots.js';

export default function ReadingHistory({ version, onSelectDate, onEdit }) {
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ data: [], page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.listReadings(`?page=${page}&limit=8`)
      .then((data) => {
        if (!cancelled) {
          setRes(data);
          setError('');
        }
      })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page, version]);

  if (error) return <p className="error" role="alert">{error}</p>;

  if (!loading && res.total === 0) {
    return (
      <div className="empty-box">
        <strong>No readings recorded yet</strong>
        <p>Your recent entries will show up here once you save your first reading.</p>
      </div>
    );
  }

  return (
    <div className="history" aria-busy={loading}>
      <div className="history-table-wrap">
        <table className="history-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Time slot</th>
              <th>Glucose</th>
              <th className="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {res.data.map((r) => (
              <tr key={r.id}>
                <td>
                  <button type="button" className="link" onClick={() => onSelectDate(r.date)}>
                    {formatDate(r.date)}
                  </button>
                </td>
                <td>{slotLabel(r.slot)}</td>
                <td><strong>{r.value}</strong> <span className="hint">mg/dl</span></td>
                <td className="col-actions">
                  <button type="button" className="btn-sm ghost-sm" onClick={() => onEdit(r)}>
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {res.totalPages > 1 && (
        <div className="pager">
          <span className="hint">
            Page {res.page} of {res.totalPages} ({res.total} total)
          </span>
          <div className="pager-btns">
            <button
              type="button"
              className="btn-sm ghost-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn-sm ghost-sm"
              disabled={page >= res.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
