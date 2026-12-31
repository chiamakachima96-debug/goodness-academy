import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Upload,
  Award,
  Calendar,
  MapPin,
  Plus,
  Lock,
  Save,
  TrendingUp,
  FileDown,
} from 'lucide-react';
import { api, formatShortDate } from '../api.js';
import { Avatar, ModuleHeader } from './PortalConfig.jsx';
import ReportCardManager from './ReportCardManager.jsx';

/* ==================== PROFILE MODULE ==================== */
export function ProfileModule({ user, onBack, onUserUpdated, notify }) {
  const [form, setForm] = useState({
    full_name: user.full_name || '',
    phone: user.phone || '',
    address: user.address || '',
    guardian_name: user.guardian_name || '',
    guardian_phone: user.guardian_phone || '',
    dob: user.dob || '',
    bio: user.bio || '',
  });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [saving, setSaving] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api('/api/profile', { method: 'PUT', body: form });
      onUserUpdated(res.user);
      notify('Profile updated successfully', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      await api('/api/profile/password', { method: 'PUT', body: pwForm });
      setPwForm({ current_password: '', new_password: '' });
      notify('Password updated', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader title="My Profile" subtitle="Manage your personal details and school record" onBack={onBack} />

      <div className="surface-card" style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', background: 'linear-gradient(125deg, #F0ECFC 0%, #EAF3FF 100%)' }}>
        <Avatar user={user} size={76} />
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: 21, fontWeight: 800 }}>{user.full_name}</h3>
            <span className="status-pill purple" style={{ textTransform: 'capitalize' }}>{user.role}</span>
            {user.house && <span className="status-pill blue">{user.house} House</span>}
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, marginTop: 4 }}>{user.title || user.department}</p>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 8, fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
            <span>ID: {user.student_id}</span>
            <span>Class: {user.grade_level}</span>
            <span>{user.email}</span>
          </div>
        </div>
      </div>

      <form className="surface-card" onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700 }}>Personal & Guardian Information</h3>
        <div className="form-grid cols-2">
          <div className="field"><label>Full Name</label><input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required /></div>
          <div className="field"><label>Phone Number</label><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="field"><label>Date of Birth</label><input type="date" value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })} /></div>
          <div className="field"><label>Residential Address</label><input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></div>
          {user.role === 'student' && (
            <>
              <div className="field"><label>Guardian Name</label><input value={form.guardian_name} onChange={e => setForm({ ...form, guardian_name: e.target.value })} /></div>
              <div className="field"><label>Guardian Phone</label><input value={form.guardian_phone} onChange={e => setForm({ ...form, guardian_phone: e.target.value })} /></div>
            </>
          )}
        </div>
        <div className="field"><label>About / Bio</label><textarea rows={3} value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} /></div>
        <div>
          <button className="btn-primary" type="submit" disabled={saving}>
            <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      <form className="surface-card" onSubmit={changePassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Lock size={16} color="var(--brand-purple)" /> Security & Password
        </h3>
        <div className="form-grid cols-2">
          <div className="field"><label>Current Password</label><input type="password" required value={pwForm.current_password} onChange={e => setPwForm({ ...pwForm, current_password: e.target.value })} /></div>
          <div className="field"><label>New Password</label><input type="password" required minLength={6} value={pwForm.new_password} onChange={e => setPwForm({ ...pwForm, new_password: e.target.value })} /></div>
        </div>
        <div>
          <button className="btn-secondary" type="submit">Update Password</button>
        </div>
      </form>
    </div>
  );
}

/* ==================== ATTENDANCE MODULE ==================== */
export function AttendanceModule({ user, onBack, notify }) {
  const isStaff = user.role === 'teacher' || user.role === 'admin';
  const [data, setData] = useState(null);
  const [rollDate, setRollDate] = useState(new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (isStaff) {
      const res = await api(`/api/attendance?date=${rollDate}`);
      setRoster(res.students || []);
    } else {
      const res = await api('/api/attendance');
      setData(res);
    }
  };

  useEffect(() => { load().catch(e => notify(e.message, 'error')); }, [rollDate, user.role]);

  const submitRollCall = async () => {
    setSaving(true);
    try {
      await api('/api/attendance/mark', {
        method: 'POST',
        body: { date: rollDate, entries: roster.map(r => ({ student_id: r.id, status: r.status, remarks: r.remarks })) },
      });
      notify(`Attendance saved for ${rollDate}`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (isStaff) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <ModuleHeader
          title="Attendance Roll Call"
          subtitle="Mark daily attendance across students"
          onBack={onBack}
          right={
            <input
              type="date"
              value={rollDate}
              onChange={e => setRollDate(e.target.value)}
              style={{ border: '1px solid var(--border-medium)', borderRadius: 12, padding: '8px 12px', fontSize: 13.5 }}
            />
          }
        />
        <div className="surface-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Student</th><th>Class</th><th>Status</th><th>Remarks</th></tr>
              </thead>
              <tbody>
                {roster.map((st, idx) => (
                  <tr key={st.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{st.full_name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{st.student_id}</div>
                    </td>
                    <td><span className="status-pill blue">{st.grade_level}</span></td>
                    <td>
                      <select
                        value={st.status}
                        onChange={e => setRoster(prev => prev.map((r, i) => i === idx ? { ...r, status: e.target.value } : r))}
                        style={{ borderRadius: 10, padding: '6px 10px', border: '1px solid var(--border-medium)' }}
                      >
                        <option value="present">Present</option>
                        <option value="late">Late</option>
                        <option value="absent">Absent</option>
                        <option value="excused">Excused</option>
                      </select>
                    </td>
                    <td>
                      <input
                        placeholder="Optional note"
                        value={st.remarks || ''}
                        onChange={e => setRoster(prev => prev.map((r, i) => i === idx ? { ...r, remarks: e.target.value } : r))}
                        style={{ borderRadius: 10, padding: '6px 10px', border: '1px solid var(--border-medium)', width: '100%' }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn-primary" onClick={submitRollCall} disabled={saving}>
              <CheckCircle2 size={16} /> {saving ? 'Saving...' : 'Save Roll Call'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const s = data?.summary || { rate: 0, present: 0, late: 0, absent: 0, excused: 0, total: 0 };
  const pPct = s.total ? (s.present / s.total) * 100 : 100;
  const lPct = s.total ? (s.late / s.total) * 100 : 0;
  const ePct = s.total ? (s.excused / s.total) * 100 : 0;
  const aPct = s.total ? (s.absent / s.total) * 100 : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader title="Attendance" subtitle="Track your daily attendance & term punctuality" onBack={onBack} />

      <div className="summary-strip">
        <div className="summary-chip"><div><div className="summary-chip-label">Overall Rate</div><div className="summary-chip-value" style={{ color: '#0EA960' }}>{s.rate}%</div></div></div>
        <div className="summary-chip"><div><div className="summary-chip-label">Days Present</div><div className="summary-chip-value">{s.present}</div></div></div>
        <div className="summary-chip"><div><div className="summary-chip-label">Late / Excused</div><div className="summary-chip-value">{s.late + s.excused}</div></div></div>
        <div className="summary-chip"><div><div className="summary-chip-label">Absent</div><div className="summary-chip-value" style={{ color: '#D13438' }}>{s.absent}</div></div></div>
      </div>

      <div className="surface-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h3 style={{ fontSize: 15.5, fontWeight: 700 }}>Attendance Breakdown ({s.total} school days)</h3>
          <span className="status-pill green">Good Standing</span>
        </div>
        <div className="att-progress">
          <div style={{ width: `${pPct}%`, background: '#0EA960' }} />
          <div style={{ width: `${lPct}%`, background: '#F5860A' }} />
          <div style={{ width: `${ePct}%`, background: '#5B35D5' }} />
          <div style={{ width: `${aPct}%`, background: '#D13438' }} />
        </div>
        <div className="att-dot-grid" style={{ marginTop: 18 }}>
          {(data?.records || []).slice(0, 21).map(r => (
            <div key={r.id} className={`att-day-cell ${r.status}`} title={r.remarks || r.status}>
              <div style={{ fontSize: 10.5, fontWeight: 700 }}>{r.date.slice(5)}</div>
              <div style={{ fontSize: 11, textTransform: 'capitalize', marginTop: 2, fontWeight: 600 }}>{r.status}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ==================== GRADESHEET MODULE ==================== */
export function GradesModule({ user, onBack, notify }) {
  const isStaff = user.role === 'teacher' || user.role === 'admin';
  const [term, setTerm] = useState('Second Term 2026');
  const [terms, setTerms] = useState(['Second Term 2026', 'First Term 2026']);
  const [grades, setGrades] = useState([]);
  const [summary, setSummary] = useState({ count: 0, average: 0, gpa: '0.00', passed: 0 });
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [showEntry, setShowEntry] = useState(false);
  const [entryForm, setEntryForm] = useState({ subject: 'Mathematics', score_ca: 25, score_exam: 55 });
  const [viewMode, setViewMode] = useState('report'); // 'summary' | 'report'

  const load = async (sid) => {
    const q = new URLSearchParams({ term });
    if (isStaff && sid) q.set('student_id', sid);
    const res = await api(`/api/grades?${q.toString()}`);
    setGrades(res.grades || []);
    setSummary(res.summary || { count: 0, average: 0, gpa: '0.00', passed: 0 });
    if (res.terms?.length) setTerms(res.terms);
    if (isStaff && !selectedStudent && res.student_id) setSelectedStudent(String(res.student_id));
  };

  useEffect(() => {
    if (isStaff) {
      api('/api/students').then(r => setStudents(r.students || [])).catch(() => {});
    }
  }, [isStaff]);

  useEffect(() => {
    load(selectedStudent).catch(e => notify(e.message, 'error'));
  }, [term, selectedStudent]);

  const saveGrade = async (e) => {
    e.preventDefault();
    try {
      await api('/api/grades', {
        method: 'POST',
        body: { student_id: Number(selectedStudent), term, ...entryForm },
      });
      setShowEntry(false);
      notify('Grade recorded & student notified', 'success');
      load(selectedStudent);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader
        title="GradeSheet"
        subtitle="Academic performance, continuous assessment & exam results"
        onBack={onBack}
        right={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {isStaff && students.length > 0 && (
              <select value={selectedStudent} onChange={e => setSelectedStudent(e.target.value)} style={{ borderRadius: 12, padding: '8px 12px', border: '1px solid var(--border-medium)' }}>
                {students.map(st => <option key={st.id} value={st.id}>{st.full_name} ({st.grade_level})</option>)}
              </select>
            )}
            <select value={term} onChange={e => setTerm(e.target.value)} style={{ borderRadius: 12, padding: '8px 12px', border: '1px solid var(--border-medium)' }}>
              {terms.map(t => <option key={t}>{t}</option>)}
            </select>
            {isStaff && viewMode === 'summary' && (
              <button className="btn-primary" onClick={() => setShowEntry(true)}><Plus size={16} /> Record Score</button>
            )}
          </div>
        }
      />

      <div className="filter-row rc-no-print">
        <button className={`chip-btn ${viewMode === 'report' ? 'active' : ''}`} onClick={() => setViewMode('report')}>
          <FileDown size={14} style={{ verticalAlign: -2, marginRight: 5 }} /> Official Report Card (A4 PDF)
        </button>
        <button className={`chip-btn ${viewMode === 'summary' ? 'active' : ''}`} onClick={() => setViewMode('summary')}>
          Term Summary &amp; GPA
        </button>
      </div>

      {viewMode === 'report' ? (
        <ReportCardManager
          user={user}
          studentId={isStaff ? Number(selectedStudent) : user.id}
          term={term}
          gradeLevel={
            isStaff
              ? students.find(st => String(st.id) === String(selectedStudent))?.grade_level || 'SS 2A'
              : user.grade_level
          }
          notify={notify}
        />
      ) : (
        <>
          <div className="summary-strip">
            <div className="summary-chip">
              <div><div className="summary-chip-label">Term Average</div><div className="summary-chip-value" style={{ color: '#5B35D5' }}>{summary.average}%</div></div>
              <div className="summary-chip-icon" style={{ background: '#F0ECFC', color: '#5B35D5' }}><TrendingUp size={18} /></div>
            </div>
            <div className="summary-chip">
              <div><div className="summary-chip-label">GPA (4.0 Scale)</div><div className="summary-chip-value">{summary.gpa}</div></div>
              <div className="summary-chip-icon" style={{ background: '#FFF8E3', color: '#D49A00' }}><Award size={18} /></div>
            </div>
            <div className="summary-chip">
              <div><div className="summary-chip-label">Subjects Passed</div><div className="summary-chip-value">{summary.passed}/{summary.count}</div></div>
            </div>
            <div className="summary-chip">
              <div><div className="summary-chip-label">Top Subject</div><div className="summary-chip-value" style={{ fontSize: 15 }}>{summary.highest ? `${summary.highest.subject.split(' ')[0]} (${summary.highest.score})` : '—'}</div></div>
            </div>
          </div>

          <div className="surface-card">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Subject</th><th>CA (30)</th><th>Exam (70)</th><th>Total (100)</th><th>Grade</th><th>Remark</th><th>Teacher</th></tr>
                </thead>
                <tbody>
                  {grades.map(g => (
                    <tr key={g.id}>
                      <td style={{ fontWeight: 700 }}>{g.subject}</td>
                      <td>{g.score_ca}</td>
                      <td>{g.score_exam}</td>
                      <td style={{ fontWeight: 800 }}>{g.total_score}</td>
                      <td>
                        <span className={`status-pill ${g.total_score >= 70 ? 'green' : g.total_score >= 50 ? 'blue' : 'red'}`}>
                          {g.grade_letter}
                        </span>
                      </td>
                      <td>{g.remark}</td>
                      <td style={{ color: 'var(--text-muted)' }}>{g.teacher_name || 'Faculty'}</td>
                    </tr>
                  ))}
                  {!grades.length && (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>No grades recorded for {term}.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {showEntry && (
        <div className="modal-backdrop" onClick={() => setShowEntry(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>Record / Update Score</h3><button className="btn-secondary" onClick={() => setShowEntry(false)}>Close</button></div>
            <form onSubmit={saveGrade} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label>Subject</label>
                <input required value={entryForm.subject} onChange={e => setEntryForm({ ...entryForm, subject: e.target.value })} />
              </div>
              <div className="form-grid cols-2">
                <div className="field"><label>CA Score (0–30)</label><input type="number" min={0} max={30} required value={entryForm.score_ca} onChange={e => setEntryForm({ ...entryForm, score_ca: e.target.value })} /></div>
                <div className="field"><label>Exam Score (0–70)</label><input type="number" min={0} max={70} required value={entryForm.score_exam} onChange={e => setEntryForm({ ...entryForm, score_exam: e.target.value })} /></div>
              </div>
              <button className="btn-primary" type="submit">Save Grade</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== ASSIGNMENTS MODULE ==================== */
export function AssignmentsModule({ user, onBack, notify }) {
  const isStaff = user.role === 'teacher' || user.role === 'admin';
  const [items, setItems] = useState([]);
  const [activeSub, setActiveSub] = useState(null);
  const [subForm, setSubForm] = useState({ content: '', attachment_name: '' });
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ title: '', subject: 'Mathematics', description: '', grade_level: 'SS 2A', due_date: '2027-01-20', max_score: 100 });
  const [grading, setGrading] = useState(null);

  const load = () => api('/api/assignments').then(r => setItems(r.assignments || [])).catch(e => notify(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const submitWork = async (e) => {
    e.preventDefault();
    try {
      await api(`/api/assignments/${activeSub.id}/submit`, { method: 'POST', body: subForm });
      setActiveSub(null);
      setSubForm({ content: '', attachment_name: '' });
      notify('Assignment submitted!', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const createAssignment = async (e) => {
    e.preventDefault();
    try {
      await api('/api/assignments', { method: 'POST', body: createForm });
      setShowCreate(false);
      notify('Assignment published', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const gradeSubmission = async (e) => {
    e.preventDefault();
    try {
      await api(`/api/submissions/${grading.id}/grade`, { method: 'POST', body: { score: grading.score, feedback: grading.feedback } });
      setGrading(null);
      notify('Submission graded!', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader
        title="Assignments"
        subtitle="Homework, lab reports & online submissions"
        onBack={onBack}
        right={isStaff && <button className="btn-primary" onClick={() => setShowCreate(true)}><Plus size={16} /> New Assignment</button>}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {items.map(a => {
          const sub = a.submission;
          const badge = !isStaff
            ? sub?.status === 'graded' ? { label: `Graded: ${sub.score}/${a.max_score}`, cls: 'green' }
              : sub ? { label: 'Submitted', cls: 'blue' } : { label: 'Pending', cls: 'orange' }
            : { label: `${a.submissions?.length || 0} Submissions`, cls: 'purple' };

          return (
            <div className="surface-card" key={a.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="status-pill purple">{a.subject}</span>
                    <span className={`status-pill ${badge.cls}`}>{badge.label}</span>
                  </div>
                  <h3 style={{ fontSize: 17, fontWeight: 700, marginTop: 8 }}>{a.title}</h3>
                  <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.5 }}>{a.description}</p>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 10, fontSize: 12.5, color: 'var(--text-muted)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Calendar size={13} /> Due: {formatShortDate(a.due_date)}</span>
                    <span>By {a.teacher_name || 'Faculty'}</span>
                    <span>Max Score: {a.max_score}</span>
                  </div>
                </div>
                {!isStaff && (
                  <button className={sub ? 'btn-secondary' : 'btn-primary'} onClick={() => { setActiveSub(a); setSubForm({ content: sub?.content || '', attachment_name: sub?.attachment_name || '' }); }}>
                    <Upload size={15} /> {sub ? 'Update Submission' : 'Submit Work'}
                  </button>
                )}
              </div>

              {!isStaff && sub?.feedback && (
                <div style={{ marginTop: 12, padding: '10px 14px', background: '#E9F8F0', borderRadius: 12, fontSize: 13, color: '#0A6E3E' }}>
                  <strong>Teacher Feedback:</strong> {sub.feedback}
                </div>
              )}

              {isStaff && a.submissions?.length > 0 && (
                <div style={{ marginTop: 14, borderTop: '1px solid var(--border-soft)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {a.submissions.map(s => (
                    <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', background: '#F8F9FD', padding: '10px 12px', borderRadius: 12 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13.5 }}>{s.student_name} <span style={{ fontWeight: 500, color: 'var(--text-muted)' }}>({s.student_code})</span></div>
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{s.content}</div>
                      </div>
                      <button className="btn-secondary" onClick={() => setGrading({ id: s.id, student_name: s.student_name, max: a.max_score, score: s.score ?? Math.round(a.max_score * 0.85), feedback: s.feedback || '' })}>
                        {s.status === 'graded' ? `Score: ${s.score}/${a.max_score}` : 'Grade'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {activeSub && (
        <div className="modal-backdrop" onClick={() => setActiveSub(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>Submit: {activeSub.title}</h3><button className="btn-secondary" onClick={() => setActiveSub(null)}>Close</button></div>
            <form onSubmit={submitWork} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field"><label>Your Answer / Summary Notes</label><textarea rows={4} required value={subForm.content} onChange={e => setSubForm({ ...subForm, content: e.target.value })} placeholder="Describe your work or paste your response..." /></div>
              <div className="field"><label>Attachment File Name (optional)</label><input value={subForm.attachment_name} onChange={e => setSubForm({ ...subForm, attachment_name: e.target.value })} placeholder="e.g. physics_lab_report.pdf" /></div>
              <button className="btn-primary" type="submit">Submit Assignment</button>
            </form>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>Create Assignment</h3><button className="btn-secondary" onClick={() => setShowCreate(false)}>Close</button></div>
            <form onSubmit={createAssignment} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field"><label>Title</label><input required value={createForm.title} onChange={e => setCreateForm({ ...createForm, title: e.target.value })} /></div>
              <div className="form-grid cols-2">
                <div className="field"><label>Subject</label><input required value={createForm.subject} onChange={e => setCreateForm({ ...createForm, subject: e.target.value })} /></div>
                <div className="field"><label>Due Date</label><input type="date" required value={createForm.due_date} onChange={e => setCreateForm({ ...createForm, due_date: e.target.value })} /></div>
                <div className="field"><label>Class</label><input value={createForm.grade_level} onChange={e => setCreateForm({ ...createForm, grade_level: e.target.value })} /></div>
                <div className="field"><label>Max Score</label><input type="number" value={createForm.max_score} onChange={e => setCreateForm({ ...createForm, max_score: e.target.value })} /></div>
              </div>
              <div className="field"><label>Instructions</label><textarea rows={3} required value={createForm.description} onChange={e => setCreateForm({ ...createForm, description: e.target.value })} /></div>
              <button className="btn-primary" type="submit">Publish Assignment</button>
            </form>
          </div>
        </div>
      )}

      {grading && (
        <div className="modal-backdrop" onClick={() => setGrading(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>Grade {grading.student_name}</h3><button className="btn-secondary" onClick={() => setGrading(null)}>Close</button></div>
            <form onSubmit={gradeSubmission} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field"><label>Score (0–{grading.max})</label><input type="number" min={0} max={grading.max} required value={grading.score} onChange={e => setGrading({ ...grading, score: e.target.value })} /></div>
              <div className="field"><label>Feedback</label><textarea rows={3} value={grading.feedback} onChange={e => setGrading({ ...grading, feedback: e.target.value })} /></div>
              <button className="btn-primary" type="submit">Save Grade</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== EXAMS MODULE ==================== */
export function ExamsModule({ user, onBack, notify }) {
  const isStaff = user.role === 'teacher' || user.role === 'admin';
  const [exams, setExams] = useState([]);
  const [tab, setTab] = useState('Scheduled');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ subject: '', title: 'Second Term Mid-Term Exam', grade_level: 'SS 2A', exam_date: '2027-02-20', start_time: '09:00 AM', end_time: '11:00 AM', room: 'Hall A', syllabus: '' });

  const load = () => api('/api/exams').then(r => setExams(r.exams || [])).catch(e => notify(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const addExam = async (e) => {
    e.preventDefault();
    try {
      await api('/api/exams', { method: 'POST', body: form });
      setShowAdd(false);
      notify('Exam scheduled', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const filtered = exams.filter(ex => ex.status === tab);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader
        title="Exams"
        subtitle="Examination timetable, halls & syllabus scope"
        onBack={onBack}
        right={isStaff && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Schedule Exam</button>}
      />

      <div className="filter-row">
        {['Scheduled', 'Completed'].map(t => (
          <button key={t} className={`chip-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      <div className="card-grid-2">
        {filtered.map(ex => (
          <div className="surface-card" key={ex.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className={`status-pill ${ex.status === 'Scheduled' ? 'blue' : 'green'}`}>{ex.status}</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>{ex.term}</span>
            </div>
            <h3 style={{ fontSize: 17, fontWeight: 800, marginTop: 10 }}>{ex.subject}</h3>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>{ex.title} • {ex.grade_level}</p>
            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, color: 'var(--text-secondary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Calendar size={14} color="var(--brand-purple)" /> {formatShortDate(ex.exam_date)}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Clock size={14} color="var(--brand-purple)" /> {ex.start_time} – {ex.end_time}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><MapPin size={14} color="var(--brand-purple)" /> {ex.room}</div>
            </div>
            {ex.syllabus && (
              <div style={{ marginTop: 12, padding: '10px 12px', background: '#F6F7FB', borderRadius: 12, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                <strong>Syllabus:</strong> {ex.syllabus}
              </div>
            )}
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>Schedule Exam</h3><button className="btn-secondary" onClick={() => setShowAdd(false)}>Close</button></div>
            <form onSubmit={addExam} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-grid cols-2">
                <div className="field"><label>Subject</label><input required value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} /></div>
                <div className="field"><label>Exam Date</label><input type="date" required value={form.exam_date} onChange={e => setForm({ ...form, exam_date: e.target.value })} /></div>
                <div className="field"><label>Start Time</label><input value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} /></div>
                <div className="field"><label>End Time</label><input value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} /></div>
                <div className="field"><label>Room / Hall</label><input required value={form.room} onChange={e => setForm({ ...form, room: e.target.value })} /></div>
                <div className="field"><label>Class</label><input value={form.grade_level} onChange={e => setForm({ ...form, grade_level: e.target.value })} /></div>
              </div>
              <div className="field"><label>Syllabus Topics</label><textarea rows={2} value={form.syllabus} onChange={e => setForm({ ...form, syllabus: e.target.value })} /></div>
              <button className="btn-primary" type="submit">Add to Timetable</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
