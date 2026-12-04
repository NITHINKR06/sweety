import { useEffect, useState } from 'react';
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { api } from '../api.js';
import { formatDate } from '../dates.js';
import { SLOTS } from '../slots.js';

const COLORS = {
  morning: '#A8204E',
  after_breakfast: '#C9791A',
  after_lunch: '#1F7A6B',
  after_dinner: '#2B5FBF',
};

// One line per time slot, one point per day.
export default function TrendChart({ from, to, version, patientId = null }) {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const qs = `?from=${from}&to=${to}&limit=200`;
    const req = patientId ? api.doctorReadings(patientId, qs) : api.listReadings(qs);
    req
      .then((res) => {
        if (cancelled) return;
        const byDate = {};
        for (const r of res.data) {
          byDate[r.date] ??= { date: r.date };
          byDate[r.date][r.slot] = r.value;
        }
        setRows(Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date)));
      })
      .catch(() => setRows([]));
    return () => { cancelled = true; };
  }, [from, to, version, patientId]);

  if (!rows.length) return null;

  return (
    <div className="chart" role="img" aria-label="Line chart of glucose readings by day and time slot">
      <div className="chart-head">
        <h3>Trend over time</h3>
        <span className="hint">Values in mg/dl by daily slot</span>
      </div>
      <ResponsiveContainer width="100%" height={270}>
        <LineChart data={rows} margin={{ top: 10, right: 16, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="#E2E8EC" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(d) => d.slice(8)} tick={{ fontSize: 12, fill: '#5A6E77' }} />
          <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12, fill: '#5A6E77' }} />
          <Tooltip
            labelFormatter={(d) => formatDate(d)}
            formatter={(val, name) => [`${val} mg/dl`, name]}
            contentStyle={{ borderRadius: '8px', borderColor: '#CBD5DA' }}
          />
          <Legend />
          {SLOTS.map((s) => (
            <Line
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stroke={COLORS[s.key]}
              strokeWidth={2.2}
              dot={{ r: 2.5 }}
              activeDot={{ r: 5 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
