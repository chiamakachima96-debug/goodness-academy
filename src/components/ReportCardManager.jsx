import React, { useEffect, useState } from 'react';
import {
  Download,
  Printer,
  FileSpreadsheet,
  Files,
  Save,
  RefreshCw,
  Eye,
  Edit3,
  Settings,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { api, getStoredToken } from '../api.js';
import ReportCardSheet from './ReportCardSheet.jsx';

async function downloadBinaryFile(url, fallbackFilename) {
  const token = getStoredToken();
  const res = await fetch(url, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let msg = `Download failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.error) msg = err.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const disp = res.headers.get('content-disposition') || '';
  const match = disp.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}

export default function ReportCardManager({ user, studentId, term, gradeLevel, notify }) {
  const isStaff = user.role === 'teacher' || user.role === 'admin';
  const isAdmin = user.role === 'admin';
  const [subTab, setSubTab] = useState('preview'); // 'preview' | 'edit' | 'settings'
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(null);
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [parentComment, setParentComment] = useState('');
  const [parentSign, setParentSign] = useState('');

  const loadReport = async () => {
    if (!studentId) return;
    setLoading(true);
    try {
      const data = await api(`/api/report-cards/student/${studentId}?term=${encodeURIComponent(term)}`);
      setPayload(data);
      setDraft({
        ...data.card,
        scores: data.scores.map(s => ({ ...s })),
      });
      setSettingsDraft({ ...data.settings });
      setParentComment(data.card.parent_comment || '');
      setParentSign(data.card.parent_sign || '');
    } catch (err) {
      setPayload(null);
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [studentId, term]);

  const handleSaveCard = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const saved = await api(`/api/report-cards/student/${studentId}`, {
        method: 'PUT',
        body: { ...draft, term },
      });
      setPayload(saved);
      setDraft({ ...saved.card, scores: saved.scores.map(s => ({ ...s })) });
      notify('Report card saved to database!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveParentComment = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await api(`/api/report-cards/student/${studentId}`, {
        method: 'PUT',
        body: { term, parent_comment: parentComment, parent_sign: parentSign },
      });
      setPayload(saved);
      notify("Parent's/Guardian's comment saved!", 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncAttendance = async () => {
    try {
      const saved = await api(`/api/report-cards/student/${studentId}/sync-attendance`, {
        method: 'POST',
        body: { term },
      });
      setPayload(saved);
      setDraft({ ...saved.card, scores: saved.scores.map(s => ({ ...s })) });
      notify('Attendance synced from attendance records!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/api/report-cards/settings', { method: 'PUT', body: settingsDraft });
      notify('Report card template settings updated!', 'success');
      await loadReport();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async (kind) => {
    try {
      if (kind === 'single') {
        await downloadBinaryFile(
          `/api/report-cards/pdf/student/${studentId}?term=${encodeURIComponent(term)}`,
          `Report_Card_${studentId}.pdf`
        );
        notify('PDF downloaded!', 'success');
      } else if (kind === 'class') {
        const cls = gradeLevel || payload?.student?.grade_level || 'SS 2A';
        await downloadBinaryFile(
          `/api/report-cards/pdf/class?grade_level=${encodeURIComponent(cls)}&term=${encodeURIComponent(term)}`,
          `All_Report_Cards_${cls}.pdf`
        );
        notify(`All ${cls} report cards downloaded!`, 'success');
      } else if (kind === 'sheet') {
        const cls = gradeLevel || payload?.student?.grade_level || 'SS 2A';
        await downloadBinaryFile(
          `/api/report-cards/pdf/result-sheet?grade_level=${encodeURIComponent(cls)}&term=${encodeURIComponent(term)}`,
          `Class_Result_Sheet_${cls}.pdf`
        );
        notify(`Class Result Sheet (${cls}) downloaded!`, 'success');
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const updateScore = (idx, field, val) => {
    setDraft(prev => ({
      ...prev,
      scores: prev.scores.map((row, i) => (i === idx ? { ...row, [field]: val } : row)),
    }));
  };

  const updateSport = (idx, field, val) => {
    setDraft(prev => {
      const next = [...(prev.sports || [])];
      next[idx] = { ...(next[idx] || { label: '', rating: null }), [field]: val };
      return { ...prev, sports: next };
    });
  };

  if (loading) {
    return <div className="surface-card">Loading Continuous Assessment Report Card...</div>;
  }

  if (!payload) {
    return <div className="surface-card">Report card is not available or not yet published for this term.</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Action Toolbar */}
      <div className="surface-card rc-no-print" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div className="filter-row">
            <button className={`chip-btn ${subTab === 'preview' ? 'active' : ''}`} onClick={() => setSubTab('preview')}>
              <Eye size={14} style={{ verticalAlign: -2, marginRight: 5 }} /> Preview Report Card
            </button>
            {isStaff && (
              <>
                <button className={`chip-btn ${subTab === 'edit' ? 'active' : ''}`} onClick={() => setSubTab('edit')}>
                  <Edit3 size={14} style={{ verticalAlign: -2, marginRight: 5 }} /> Enter Scores &amp; Traits
                </button>
                <button className={`chip-btn ${subTab === 'settings' ? 'active' : ''}`} onClick={() => setSubTab('settings')}>
                  <Settings size={14} style={{ verticalAlign: -2, marginRight: 5 }} /> Template Settings
                </button>
              </>
            )}
          </div>

          <span className={`status-pill ${payload.card.published ? 'green' : 'orange'}`}>
            {payload.card.published ? 'Published' : 'Draft'}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn-primary" onClick={() => handleDownload('single')}>
            <Download size={15} /> Download PDF
          </button>
          <button className="btn-secondary" onClick={() => window.print()}>
            <Printer size={15} /> Print Report Card
          </button>
          {isStaff && (
            <>
              <button className="btn-secondary" onClick={() => handleDownload('class')}>
                <Files size={15} /> Download All Class Report Cards
              </button>
              <button className="btn-secondary" onClick={() => handleDownload('sheet')}>
                <FileSpreadsheet size={15} /> Download Class Result Sheet
              </button>
            </>
          )}
        </div>
      </div>

      {/* LIVE A4 PREVIEW */}
      {subTab === 'preview' && (
        <>
          <ReportCardSheet data={payload} />

          {/* Parent Comment Box for Student/Parent Portal */}
          {!isStaff && (
            <form className="surface-card rc-no-print" onSubmit={handleSaveParentComment} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 style={{ fontSize: 15.5, fontWeight: 700 }}>Parent&apos;s / Guardian&apos;s Comment</h3>
              <div className="form-grid cols-2">
                <div className="field">
                  <label>Comment</label>
                  <input value={parentComment} onChange={e => setParentComment(e.target.value)} placeholder="Add parent/guardian remark..." />
                </div>
                <div className="field">
                  <label>Signature / Full Name</label>
                  <input value={parentSign} onChange={e => setParentSign(e.target.value)} placeholder="Parent/Guardian name" />
                </div>
              </div>
              <div>
                <button className="btn-primary" type="submit" disabled={saving}>
                  <Save size={15} /> {saving ? 'Saving...' : 'Save Parent Comment'}
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {/* TEACHER / ADMIN ENTRY INTERFACE */}
      {subTab === 'edit' && isStaff && draft && (
        <form onSubmit={handleSaveCard} className="rc-no-print" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Header Meta & Publish */}
          <div className="surface-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Report Header &amp; Attendance</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn-secondary" onClick={handleSyncAttendance}>
                  <RefreshCw size={14} /> Sync Attendance from DB
                </button>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean(draft.published)} onChange={e => setDraft({ ...draft, published: e.target.checked })} />
                  Published for Student Download
                </label>
              </div>
            </div>

            <div className="form-grid cols-2" style={{ marginBottom: 14 }}>
              <div className="field"><label>TEAM Label (Title)</label><input value={draft.team_label || ''} onChange={e => setDraft({ ...draft, team_label: e.target.value })} placeholder="SECOND" /></div>
              <div className="field"><label>Class</label><input value={draft.class_label || ''} onChange={e => setDraft({ ...draft, class_label: e.target.value })} /></div>
              <div className="field"><label>Academic Year</label><input value={draft.academic_year || ''} onChange={e => setDraft({ ...draft, academic_year: e.target.value })} /></div>
              <div className="field"><label>Next Term Begins On</label><input value={draft.next_term_begins || ''} onChange={e => setDraft({ ...draft, next_term_begins: e.target.value })} /></div>
            </div>

            <div className="form-grid cols-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))' }}>
              <div className="field"><label>Times School Opened</label><input type="number" value={draft.times_opened ?? ''} onChange={e => setDraft({ ...draft, times_opened: e.target.value })} /></div>
              <div className="field"><label>Times Present</label><input type="number" value={draft.times_present ?? ''} onChange={e => setDraft({ ...draft, times_present: e.target.value })} /></div>
              <div className="field"><label>Times Absent</label><input type="number" value={draft.times_absent ?? ''} onChange={e => setDraft({ ...draft, times_absent: e.target.value })} /></div>
              <div className="field"><label>Regular</label><input value={draft.att_regular || ''} onChange={e => setDraft({ ...draft, att_regular: e.target.value })} placeholder="Yes" /></div>
              <div className="field"><label>Irregular</label><input value={draft.att_irregular || ''} onChange={e => setDraft({ ...draft, att_irregular: e.target.value })} placeholder="-" /></div>
              <div className="field"><label>Punctual</label><input value={draft.att_punctual || ''} onChange={e => setDraft({ ...draft, att_punctual: e.target.value })} placeholder="Yes" /></div>
              <div className="field"><label>Late</label><input value={draft.att_late || ''} onChange={e => setDraft({ ...draft, att_late: e.target.value })} placeholder="-" /></div>
            </div>
          </div>

          {/* 18 Default Subjects + 3 Extra Rows */}
          <div className="surface-card">
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>2. Academic Ability Scores</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ minWidth: 165 }}>Subject</th>
                    <th>Assign ({payload.settings.max_assignment})</th>
                    <th>1st CA ({payload.settings.max_ca1})</th>
                    <th>2nd CA ({payload.settings.max_ca2})</th>
                    <th>Exam ({payload.settings.max_exam})</th>
                    <th>Total</th>
                    <th>Teacher&apos;s Remarks (optional override)</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.scores.map((row, idx) => {
                    const hasAny = row.assignment !== '' && row.assignment !== null || row.ca1 !== '' && row.ca1 !== null || row.ca2 !== '' && row.ca2 !== null || row.exam !== '' && row.exam !== null;
                    const tot = hasAny ? (Number(row.assignment) || 0) + (Number(row.ca1) || 0) + (Number(row.ca2) || 0) + (Number(row.exam) || 0) : '';
                    return (
                      <tr key={idx}>
                        <td>
                          <input
                            value={row.subject_name || ''}
                            placeholder={idx >= 18 ? 'Extra subject...' : ''}
                            onChange={e => updateScore(idx, 'subject_name', e.target.value)}
                            style={{ width: '100%', borderRadius: 8, border: '1px solid var(--border-medium)', padding: '6px 8px', fontSize: 13 }}
                          />
                        </td>
                        {['assignment', 'ca1', 'ca2', 'exam'].map(field => (
                          <td key={field}>
                            <input
                              type="number"
                              min={0}
                              max={field === 'exam' ? payload.settings.max_exam : payload.settings.max_assignment}
                              value={row[field] ?? ''}
                              onChange={e => updateScore(idx, field, e.target.value)}
                              style={{ width: 62, borderRadius: 8, border: '1px solid var(--border-medium)', padding: '6px 6px', textAlign: 'center', fontSize: 13 }}
                            />
                          </td>
                        ))}
                        <td style={{ fontWeight: 800, textAlign: 'center' }}>{tot}</td>
                        <td>
                          <input
                            value={row.teacher_remark || ''}
                            placeholder="Auto from grade"
                            onChange={e => updateScore(idx, 'teacher_remark', e.target.value)}
                            style={{ width: '100%', minWidth: 130, borderRadius: 8, border: '1px solid var(--border-medium)', padding: '6px 8px', fontSize: 13 }}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Psychomotor, Effective Traits & Sports */}
          <div className="card-grid-2">
            <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <h3 style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 8 }}>3. Psychomotor Skills (1–5)</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {payload.settings.psychomotor.map(item => (
                    <div key={item} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 13 }}>{item}</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {[1, 2, 3, 4, 5].map(n => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setDraft({ ...draft, psychomotor: { ...draft.psychomotor, [item]: n } })}
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 7,
                              border: '1px solid var(--border-medium)',
                              fontWeight: 700,
                              fontSize: 12,
                              background: Number(draft.psychomotor?.[item]) === n ? 'var(--brand-purple)' : '#fff',
                              color: Number(draft.psychomotor?.[item]) === n ? '#fff' : 'var(--text-secondary)',
                            }}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border-soft)', paddingTop: 12 }}>
                <h3 style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 8 }}>5. Area of Sport Best Featured (1–5)</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {(draft.sports || []).map((sr, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <input
                        value={sr.label || ''}
                        placeholder={`Sport/Club ${i + 1}`}
                        onChange={e => updateSport(i, 'label', e.target.value)}
                        style={{ flex: 1, borderRadius: 8, border: '1px solid var(--border-medium)', padding: '5px 8px', fontSize: 12.5 }}
                      />
                      <div style={{ display: 'flex', gap: 3 }}>
                        {[1, 2, 3, 4, 5].map(n => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => updateSport(i, 'rating', n)}
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: 6,
                              border: '1px solid var(--border-medium)',
                              fontWeight: 700,
                              fontSize: 11.5,
                              background: Number(sr.rating) === n ? '#0EA960' : '#fff',
                              color: Number(sr.rating) === n ? '#fff' : 'var(--text-secondary)',
                            }}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="surface-card">
              <h3 style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 8 }}>4. Effective Traits (1–5)</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {payload.settings.effective_traits.map(trait => (
                  <div key={trait} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 12.5 }}>{trait}</span>
                    <div style={{ display: 'flex', gap: 3 }}>
                      {[1, 2, 3, 4, 5].map(n => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setDraft({ ...draft, effective_traits: { ...draft.effective_traits, [trait]: n } })}
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 6,
                            border: '1px solid var(--border-medium)',
                            fontWeight: 700,
                            fontSize: 11.5,
                            background: Number(draft.effective_traits?.[trait]) === n ? '#247BFF' : '#fff',
                            color: Number(draft.effective_traits?.[trait]) === n ? '#fff' : 'var(--text-secondary)',
                          }}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Comments & Signatures */}
          <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700 }}>Comments &amp; Signatures</h3>

            <div className="form-grid cols-2">
              <div className="field">
                <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Class Teacher&apos;s Comments</span>
                  <button
                    type="button"
                    className="section-link"
                    style={{ fontSize: 11.5 }}
                    onClick={() => setDraft({ ...draft, class_teacher_comment: payload.performance.auto_comment_suggestion })}
                  >
                    <Sparkles size={12} style={{ verticalAlign: -2 }} /> Suggest Auto Comment
                  </button>
                </label>
                <textarea rows={2} value={draft.class_teacher_comment || ''} onChange={e => setDraft({ ...draft, class_teacher_comment: e.target.value })} />
              </div>
              <div className="field">
                <label>Class Teacher Signature Name</label>
                <input value={draft.class_teacher_sign || ''} onChange={e => setDraft({ ...draft, class_teacher_sign: e.target.value })} />
              </div>

              <div className="field">
                <label>Head Teacher&apos;s Comments {!isAdmin && '(Admin only)'}</label>
                <textarea rows={2} disabled={!isAdmin} value={draft.head_teacher_comment || ''} onChange={e => setDraft({ ...draft, head_teacher_comment: e.target.value })} />
              </div>
              <div className="field">
                <label>Head Teacher Signature Name {!isAdmin && '(Admin only)'}</label>
                <input disabled={!isAdmin} value={draft.head_teacher_sign || ''} onChange={e => setDraft({ ...draft, head_teacher_sign: e.target.value })} />
              </div>

              <div className="field">
                <label>Parent&apos;s/Guardian&apos;s Comments</label>
                <textarea rows={2} value={draft.parent_comment || ''} onChange={e => setDraft({ ...draft, parent_comment: e.target.value })} />
              </div>
              <div className="field">
                <label>Parent/Guardian Signature Name</label>
                <input value={draft.parent_sign || ''} onChange={e => setDraft({ ...draft, parent_sign: e.target.value })} />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn-secondary" onClick={() => setSubTab('preview')}>
                <Eye size={15} /> Back to Preview
              </button>
              <button className="btn-primary" type="submit" disabled={saving}>
                <CheckCircle2 size={16} /> {saving ? 'Saving...' : 'Save Report Card'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TEMPLATE SETTINGS */}
      {subTab === 'settings' && isStaff && settingsDraft && (
        <form className="surface-card rc-no-print" onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700 }}>Report Card Template Configuration</h3>
          <div className="form-grid cols-2">
            <div className="field"><label>Default TEAM Field (Title)</label><input value={settingsDraft.team_label} onChange={e => setSettingsDraft({ ...settingsDraft, team_label: e.target.value })} /></div>
            <div className="field"><label>Academic Year</label><input value={settingsDraft.year_label} onChange={e => setSettingsDraft({ ...settingsDraft, year_label: e.target.value })} /></div>
            <div className="field"><label>Next Term Begins On</label><input value={settingsDraft.next_term_begins} onChange={e => setSettingsDraft({ ...settingsDraft, next_term_begins: e.target.value })} /></div>
            <div className="field">
              <label>PDF / Print Font</label>
              <select value={settingsDraft.font_family} onChange={e => setSettingsDraft({ ...settingsDraft, font_family: e.target.value })}>
                <option value="Helvetica">Arial / Helvetica (Printed Form Sans)</option>
                <option value="Times-Roman">Times New Roman (Classic Serif)</option>
              </select>
            </div>
          </div>

          <div className="form-grid cols-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))' }}>
            <div className="field"><label>Max Assignment</label><input type="number" value={settingsDraft.max_assignment} onChange={e => setSettingsDraft({ ...settingsDraft, max_assignment: e.target.value })} /></div>
            <div className="field"><label>Max 1st C.A.</label><input type="number" value={settingsDraft.max_ca1} onChange={e => setSettingsDraft({ ...settingsDraft, max_ca1: e.target.value })} /></div>
            <div className="field"><label>Max 2nd C.A.</label><input type="number" value={settingsDraft.max_ca2} onChange={e => setSettingsDraft({ ...settingsDraft, max_ca2: e.target.value })} /></div>
            <div className="field"><label>Max EXAM</label><input type="number" value={settingsDraft.max_exam} onChange={e => setSettingsDraft({ ...settingsDraft, max_exam: e.target.value })} /></div>
            <div className="field"><label>Max TOTAL</label><input type="number" value={settingsDraft.max_total} onChange={e => setSettingsDraft({ ...settingsDraft, max_total: e.target.value })} /></div>
            <div className="field"><label>Page Margin (pt)</label><input type="number" min={18} max={34} value={settingsDraft.page_margin_pt} onChange={e => setSettingsDraft({ ...settingsDraft, page_margin_pt: e.target.value })} /></div>
          </div>

          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600 }}>
              <input type="checkbox" checked={Boolean(settingsDraft.enable_ranking)} onChange={e => setSettingsDraft({ ...settingsDraft, enable_ranking: e.target.checked })} />
              Enable Class &amp; Subject Ranking
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600 }}>
              <input type="checkbox" checked={Boolean(settingsDraft.show_grade_in_remarks)} onChange={e => setSettingsDraft({ ...settingsDraft, show_grade_in_remarks: e.target.checked })} />
              Include Grade Letter in Teacher&apos;s Remarks
            </label>
          </div>

          <div>
            <button className="btn-primary" type="submit" disabled={saving}>
              <Save size={15} /> {saving ? 'Saving...' : 'Save Template Settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
