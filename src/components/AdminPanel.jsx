import React, { useEffect, useState } from 'react';
import { Users, GraduationCap, Wallet, BookMarked, CalendarDays, FileText } from 'lucide-react';
import { api, formatNaira, formatShortDate } from '../api.js';
import { ModuleHeader } from './PortalConfig.jsx';

export default function AdminPanel({ onBack, onOpenModule, notify }) {
  const [overview, setOverview] = useState(null);
  const [students, setStudents] = useState([]);

  useEffect(() => {
    Promise.all([api('/api/admin/overview'), api('/api/students')])
      .then(([ov, st]) => {
        setOverview(ov);
        setStudents(st.students || []);
      })
      .catch(e => notify(e.message, 'error'));
  }, []);

  if (!overview) {
    return <div className="surface-card">Loading school overview...</div>;
  }

  const pctCollected = overview.feeTotals.total
    ? Math.round((overview.feeTotals.paid / overview.feeTotals.total) * 100)
    : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader
        title="School Management"
        subtitle="Administrative snapshot & live student roster"
        onBack={onBack}
      />

      <div className="summary-strip">
        <div className="summary-chip">
          <div><div className="summary-chip-label">Students</div><div className="summary-chip-value">{overview.students}</div></div>
          <div className="summary-chip-icon" style={{ background: '#F0ECFC', color: '#5B35D5' }}><GraduationCap size={19} /></div>
        </div>
        <div className="summary-chip">
          <div><div className="summary-chip-label">Faculty Staff</div><div className="summary-chip-value">{overview.teachers}</div></div>
          <div className="summary-chip-icon" style={{ background: '#EAF3FF', color: '#247BFF' }}><Users size={19} /></div>
        </div>
        <div className="summary-chip">
          <div><div className="summary-chip-label">Fees Collected</div><div className="summary-chip-value" style={{ color: '#0EA960', fontSize: 17 }}>{formatNaira(overview.feeTotals.paid)}</div></div>
          <div className="summary-chip-icon" style={{ background: '#E8F8F0', color: '#0EA960' }}><Wallet size={19} /></div>
        </div>
        <div className="summary-chip">
          <div><div className="summary-chip-label">Active Book Loans</div><div className="summary-chip-value">{overview.activeLoans}</div></div>
          <div className="summary-chip-icon" style={{ background: '#FFF1E4', color: '#F5860A' }}><BookMarked size={19} /></div>
        </div>
      </div>

      <div className="card-grid-2">
        <div className="surface-card">
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Tuition Collection Progress</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
            {formatNaira(overview.feeTotals.paid)} collected of {formatNaira(overview.feeTotals.total)} billed ({pctCollected}%)
          </p>
          <div className="att-progress" style={{ height: 12 }}>
            <div style={{ width: `${pctCollected}%`, background: 'linear-gradient(90deg, #5B3FE0, #0EA960)' }} />
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
            <button className="btn-secondary" onClick={() => onOpenModule('events')}><CalendarDays size={15} /> Events ({overview.eventsCount})</button>
            <button className="btn-secondary" onClick={() => onOpenModule('notices')}><FileText size={15} /> Notices ({overview.noticesCount})</button>
            <button className="btn-secondary" onClick={() => onOpenModule('fees')}><Wallet size={15} /> Manage Fees</button>
          </div>
        </div>

        <div className="surface-card">
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>Recent Payments</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {overview.recentPayments.slice(0, 4).map(p => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, borderBottom: '1px solid var(--border-soft)', paddingBottom: 6 }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{p.student_name}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.fee_title}</div>
                </div>
                <div style={{ fontWeight: 800, color: '#0EA960' }}>{formatNaira(p.amount)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="surface-card">
        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Student Roster</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Student</th><th>ID</th><th>Class</th><th>House</th><th>Guardian</th><th>Joined</th></tr></thead>
            <tbody>
              {students.map(s => (
                <tr key={s.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{s.full_name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{s.email}</div>
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12.5 }}>{s.student_id}</td>
                  <td><span className="status-pill blue">{s.grade_level}</span></td>
                  <td>{s.house || '—'}</td>
                  <td>{s.guardian_name || '—'}</td>
                  <td>{formatShortDate(s.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
