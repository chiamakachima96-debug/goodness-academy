import React, { useState } from 'react';
import { GraduationCap, ShieldCheck, BookOpenCheck, ArrowRight } from 'lucide-react';
import { api, setStoredToken } from '../api.js';

export default function AuthScreen({ onAuthSuccess }) {
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    grade_level: 'SS 2A',
    phone: '',
    guardian_name: '',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = mode === 'login'
        ? { email: form.email, password: form.password }
        : form;
      const data = await api(endpoint, { method: 'POST', body: payload });
      setStoredToken(data.token);
      localStorage.removeItem('ga_logged_out');
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (role) => {
    setError('');
    setLoading(true);
    try {
      const data = await api('/api/auth/demo', { method: 'POST', body: { role } });
      setStoredToken(data.token);
      localStorage.removeItem('ga_logged_out');
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-visual">
        <img src="/images/campus-hero.jpg" alt="GOODNESS ACADEMY Campus" className="auth-visual-img" />
        <div className="auth-visual-content" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 46, height: 46, borderRadius: 14, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <GraduationCap size={26} />
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 19, letterSpacing: '0.02em' }}>
              GOODNESS ACADEMY
            </div>
            <div style={{ fontSize: 12.5, opacity: 0.85 }}>Excellence • Character • Innovation</div>
          </div>
        </div>

        <div className="auth-visual-content" style={{ maxWidth: 460 }}>
          <h1 style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.15, marginBottom: 14 }}>
            Your entire school life, beautifully connected.
          </h1>
          <p style={{ fontSize: 15.5, lineHeight: 1.6, opacity: 0.9 }}>
            Track attendance, view term gradesheets, submit assignments, pay tuition fees securely, borrow library books, and message teachers — all in one unified portal.
          </p>
        </div>

        <div className="auth-visual-content" style={{ display: 'flex', gap: 28, fontSize: 13 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>12+</div>
            <div style={{ opacity: 0.8 }}>Portal Modules</div>
          </div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>98%</div>
            <div style={{ opacity: 0.8 }}>WAEC Distinction Rate</div>
          </div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>Live</div>
            <div style={{ opacity: 0.8 }}>SQLite Persistence</div>
          </div>
        </div>
      </section>

      <section className="auth-form-side">
        <div className="auth-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--brand-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <GraduationCap size={22} />
            </div>
            <div>
              <h2 style={{ fontSize: 19, fontWeight: 800 }}>GOODNESS ACADEMY</h2>
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                {mode === 'login' ? 'Sign in to access your portal' : 'Create a new student account'}
              </p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, background: 'var(--bg-subtle)', padding: 4, borderRadius: 12, marginBottom: 20 }}>
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              style={{
                border: 'none',
                borderRadius: 9,
                padding: '8px 0',
                fontWeight: 700,
                fontSize: 13.5,
                background: mode === 'login' ? '#fff' : 'transparent',
                color: mode === 'login' ? 'var(--brand-purple)' : 'var(--text-secondary)',
                boxShadow: mode === 'login' ? 'var(--shadow-xs)' : 'none',
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              style={{
                border: 'none',
                borderRadius: 9,
                padding: '8px 0',
                fontWeight: 700,
                fontSize: 13.5,
                background: mode === 'register' ? '#fff' : 'transparent',
                color: mode === 'register' ? 'var(--brand-purple)' : 'var(--text-secondary)',
                boxShadow: mode === 'register' ? 'var(--shadow-xs)' : 'none',
              }}
            >
              Register
            </button>
          </div>

          {error && (
            <div style={{ background: 'var(--status-danger-bg)', color: 'var(--status-danger-text)', padding: '10px 12px', borderRadius: 12, fontSize: 13, fontWeight: 600, marginBottom: 14 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {mode === 'register' && (
              <>
                <div className="field">
                  <label>Full Name</label>
                  <input
                    required
                    value={form.full_name}
                    onChange={e => setForm({ ...form, full_name: e.target.value })}
                    placeholder="e.g. Damilola Ogunleye"
                  />
                </div>
                <div className="form-grid cols-2">
                  <div className="field">
                    <label>Class</label>
                    <select value={form.grade_level} onChange={e => setForm({ ...form, grade_level: e.target.value })}>
                      <option>JSS 1A</option>
                      <option>JSS 2A</option>
                      <option>JSS 3B</option>
                      <option>SS 1B</option>
                      <option>SS 2A</option>
                      <option>SS 3A</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Phone</label>
                    <input
                      value={form.phone}
                      onChange={e => setForm({ ...form, phone: e.target.value })}
                      placeholder="+234..."
                    />
                  </div>
                </div>
                <div className="field">
                  <label>Parent / Guardian Name</label>
                  <input
                    value={form.guardian_name}
                    onChange={e => setForm({ ...form, guardian_name: e.target.value })}
                    placeholder="Full name"
                  />
                </div>
              </>
            )}

            <div className="field">
              <label>School Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="alex@goodnessacademy.edu.ng"
              />
            </div>
            <div className="field">
              <label>Password</label>
              <input
                type="password"
                required
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="Enter password"
              />
            </div>

            <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: 4, padding: '12px 18px' }}>
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In to Portal' : 'Create Student Account'}
              <ArrowRight size={16} />
            </button>
          </form>

          <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border-soft)' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>
              Quick Demo Access
            </div>
            <div className="demo-role-grid">
              <button type="button" className="demo-role-btn" disabled={loading} onClick={() => handleDemo('student')}>
                <GraduationCap size={18} color="#5B35D5" />
                Student
              </button>
              <button type="button" className="demo-role-btn" disabled={loading} onClick={() => handleDemo('teacher')}>
                <BookOpenCheck size={18} color="#0EA960" />
                Teacher
              </button>
              <button type="button" className="demo-role-btn" disabled={loading} onClick={() => handleDemo('admin')}>
                <ShieldCheck size={18} color="#F5860A" />
                Admin
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
