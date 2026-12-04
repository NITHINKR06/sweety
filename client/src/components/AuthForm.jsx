import { useState } from 'react';
import { api, setToken } from '../api.js';

export default function AuthForm({ onAuthed }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'patient' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data =
        mode === 'login'
          ? await api.login({ email: form.email, password: form.password })
          : await api.register(form);
      setToken(data.token);
      onAuthed(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(which = 'patient') {
    setMode('login');
    setError('');
    if (which === 'doctor') {
      setForm({ name: '', email: 'doctor@sweety.app', password: 'doctor12345', role: 'doctor' });
    } else {
      setForm({ name: '', email: 'demo@sweety.app', password: 'demo12345', role: 'patient' });
    }
  }

  const isLogin = mode === 'login';

  return (
    <main className="auth">
      <div className="auth-intro">
        <div className="brand-row">
          <span className="brand-badge" aria-hidden="true">S</span>
          <h1 className="brand brand-large">Sweety</h1>
        </div>
        <p className="auth-lead">
          A calm, simple blood glucose logbook. Record up to four daily readings and track your daily and monthly trends.
        </p>

        <ul className="auth-features">
          <li>
            <strong>4 structured daily slots</strong>
            <span>Morning (fasting), after breakfast, after lunch, and after dinner.</span>
          </li>
          <li>
            <strong>Instant reports &amp; trends</strong>
            <span>See highest, lowest, average, and month-over-month charts.</span>
          </li>
          <li>
            <strong>Private to your account</strong>
            <span>Your readings are securely stored and visible only to you.</span>
          </li>
        </ul>
      </div>

      <form className="auth-form" onSubmit={submit} noValidate>
        <div className="auth-form-head">
          <h2>{isLogin ? 'Welcome back' : 'Create your account'}</h2>
          <p className="hint">
            {isLogin
              ? 'Log in to view your logbook and reports.'
              : 'Takes less than a minute to get started.'}
          </p>
        </div>

        {!isLogin && (
          <>
            <label>
              Full name
              <input
                value={form.name}
                onChange={set('name')}
                autoComplete="name"
                placeholder="e.g. Nithin Kumar"
              />
            </label>
            <label>
              Account type
              <select value={form.role} onChange={set('role')}>
                <option value="patient">Patient (track my readings)</option>
                <option value="doctor">Doctor (view assigned patients)</option>
              </select>
            </label>
          </>
        )}
        <label>
          Email address
          <input
            type="email"
            value={form.email}
            onChange={set('email')}
            autoComplete="email"
            placeholder="you@example.com"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={set('password')}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            placeholder={isLogin ? 'Enter your password' : 'At least 8 characters'}
          />
          {!isLogin && <span className="hint">Must be at least 8 characters long.</span>}
        </label>

        {error && <p className="error" role="alert">{error}</p>}

        <button className="primary" disabled={busy}>
          {busy ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
        </button>

        {isLogin && (
          <div className="demo-box">
            <span>Demo accounts:</span>
            <div className="demo-btns">
              <button type="button" className="link" onClick={() => fillDemo('patient')}>
                Patient
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" className="link" onClick={() => fillDemo('doctor')}>
                Doctor
              </button>
            </div>
          </div>
        )}

        <p className="switch">
          {isLogin ? 'New to Sweety?' : 'Already have an account?'}{' '}
          <button
            type="button"
            className="link"
            onClick={() => { setMode(isLogin ? 'register' : 'login'); setError(''); }}
          >
            {isLogin ? 'Create an account' : 'Log in'}
          </button>
        </p>
      </form>
    </main>
  );
}
