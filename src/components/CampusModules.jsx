import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  MapPin,
  Plus,
  Trash2,
  Mail,
  Phone,
  MessageCircle,
  CreditCard,
  Receipt,
  CheckCircle2,
  BookMarked,
  RotateCcw,
  Send,
  X,
  Search,
} from 'lucide-react';
import {
  api,
  formatEventDateParts,
  formatNaira,
  formatShortDate,
  formatShortTime,
} from '../api.js';
import { Avatar, ModuleHeader } from './PortalConfig.jsx';

/* ==================== EVENTS MODULE ==================== */
export function EventsModule({ user, onBack, notify, onRefreshDashboard }) {
  const isStaff = user.role === 'teacher' || user.role === 'admin';
  const [events, setEvents] = useState([]);
  const [category, setCategory] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', event_date: '2027-06-25', start_time: '09:00 AM', end_time: '12:00 PM', location: 'School Auditorium', category: 'Academic' });

  const categories = ['All', 'Academic', 'Community', 'Sports', 'Technology', 'Culture', 'Ceremony'];
  const load = () => api(`/api/events${category !== 'All' ? `?category=${category}` : ''}`).then(r => setEvents(r.events || [])).catch(e => notify(e.message, 'error'));
  useEffect(() => { load(); }, [category]);

  const createEvent = async (e) => {
    e.preventDefault();
    try {
      await api('/api/events', { method: 'POST', body: form });
      setShowAdd(false);
      notify('Event added to school calendar', 'success');
      load();
      onRefreshDashboard?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const deleteEvent = async (id) => {
    try {
      await api(`/api/events/${id}`, { method: 'DELETE' });
      notify('Event removed', 'success');
      load();
      onRefreshDashboard?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const colors = ['purple', 'orange', 'blue', 'green'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader
        title="Events & Calendar"
        subtitle="School activities, competitions & parent meetings"
        onBack={onBack}
        right={isStaff && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Add Event</button>}
      />

      <div className="filter-row">
        {categories.map(c => (
          <button key={c} className={`chip-btn ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>{c}</button>
        ))}
      </div>

      <div className="events-card" style={{ padding: '10px 18px' }}>
        {events.map((ev, i) => {
          const dp = formatEventDateParts(ev.event_date);
          const color = colors[i % colors.length];
          return (
            <div className="event-row" key={ev.id} style={{ cursor: 'default' }}>
              <div className={`event-date-box ${color}`}>
                <span className="event-date-month">{dp.month}</span>
                <span className="event-date-day">{dp.day}</span>
                <span className="event-date-dow">{dp.dow}</span>
              </div>
              <div className="event-info">
                <div className="event-title-row">
                  <div className="event-title">{ev.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`status-pill ${color}`}>{ev.status}</span>
                    {isStaff && (
                      <button className="btn-danger-soft" onClick={() => deleteEvent(ev.id)} title="Delete event">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
                {ev.description && <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.45 }}>{ev.description}</p>}
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 6 }}>
                  <span className="event-meta"><Clock size={13} /> {ev.start_time} – {ev.end_time}</span>
                  <span className="event-meta"><MapPin size={13} /> {ev.location}</span>
                  <span className="event-meta">• {ev.category}</span>
                </div>
              </div>
            </div>
          );
        })}
        {!events.length && <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>No events in this category.</p>}
      </div>

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>Add School Event</h3><button className="btn-secondary" onClick={() => setShowAdd(false)}>Close</button></div>
            <form onSubmit={createEvent} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field"><label>Title</label><input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
              <div className="form-grid cols-2">
                <div className="field"><label>Date</label><input type="date" required value={form.event_date} onChange={e => setForm({ ...form, event_date: e.target.value })} /></div>
                <div className="field"><label>Category</label><select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{categories.filter(c => c !== 'All').map(c => <option key={c}>{c}</option>)}</select></div>
                <div className="field"><label>Start Time</label><input value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} /></div>
                <div className="field"><label>End Time</label><input value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} /></div>
              </div>
              <div className="field"><label>Location</label><input required value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} /></div>
              <div className="field"><label>Description</label><textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
              <button className="btn-primary" type="submit">Save Event</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== STAFFS DIRECTORY ==================== */
export function StaffsModule({ user, onBack, onStartChat, notify }) {
  const [staffs, setStaffs] = useState([]);
  const [dept, setDept] = useState('All');
  const depts = ['All', 'Administration', 'Mathematics', 'Sciences', 'Humanities', 'Technology', 'Student Affairs'];

  useEffect(() => {
    api(`/api/staffs${dept !== 'All' ? `?department=${encodeURIComponent(dept)}` : ''}`)
      .then(r => setStaffs(r.staffs || []))
      .catch(e => notify(e.message, 'error'));
  }, [dept]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader title="Staffs & Faculty" subtitle="GOODNESS ACADEMY teachers, counselors & leadership" onBack={onBack} />

      <div className="filter-row">
        {depts.map(d => (
          <button key={d} className={`chip-btn ${dept === d ? 'active' : ''}`} onClick={() => setDept(d)}>{d}</button>
        ))}
      </div>

      <div className="card-grid-2">
        {staffs.map(st => (
          <div className="surface-card" key={st.id} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Avatar user={st} size={56} />
              <div style={{ minWidth: 0 }}>
                <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>{st.full_name}</h3>
                <p style={{ fontSize: 12.5, color: 'var(--brand-purple)', fontWeight: 600 }}>{st.title}</p>
                <span className="status-pill blue" style={{ marginTop: 4 }}>{st.department}</span>
              </div>
            </div>
            {st.bio && <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{st.bio}</p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5, color: 'var(--text-muted)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Mail size={13} /> {st.email}</span>
              {st.phone && <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Phone size={13} /> {st.phone}</span>}
            </div>
            {st.id !== user.id && (
              <div>
                <button className="btn-secondary" onClick={() => onStartChat(st.id)}>
                  <MessageCircle size={15} color="var(--brand-purple)" /> Message {st.full_name.split(' ')[1] || st.full_name}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== FEES & PAYMENTS ==================== */
export function FeesModule({ user, onBack, notify, onRefreshDashboard }) {
  const isAdmin = user.role === 'admin';
  const [data, setData] = useState({ fees: [], payments: [], totals: { total: 0, paid: 0, balance: 0 } });
  const [payingFee, setPayingFee] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'Card Payment' });
  const [students, setStudents] = useState([]);
  const [showAddFee, setShowAddFee] = useState(false);
  const [feeForm, setFeeForm] = useState({ student_id: '', title: '', term: 'Second Term 2026', category: 'Tuition', amount: 25000, due_date: '2027-02-28' });

  const load = () => api('/api/fees').then(setData).catch(e => notify(e.message, 'error'));
  useEffect(() => {
    load();
    if (isAdmin) api('/api/students').then(r => setStudents(r.students || [])).catch(() => {});
  }, []);

  const submitPayment = async (e) => {
    e.preventDefault();
    try {
      const res = await api(`/api/fees/${payingFee.id}/pay`, { method: 'POST', body: { amount: Number(payForm.amount), method: payForm.method } });
      setPayingFee(null);
      notify(`Payment confirmed! Ref: ${res.reference}`, 'success');
      load();
      onRefreshDashboard?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const createFee = async (e) => {
    e.preventDefault();
    try {
      await api('/api/fees', { method: 'POST', body: feeForm });
      setShowAddFee(false);
      notify('Fee invoice created', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader
        title="Fees Details"
        subtitle="Tuition invoices, payment receipts & balance tracker"
        onBack={onBack}
        right={isAdmin && <button className="btn-primary" onClick={() => setShowAddFee(true)}><Plus size={16} /> Create Invoice</button>}
      />

      <div className="summary-strip" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
        <div className="summary-chip"><div><div className="summary-chip-label">Total Billed</div><div className="summary-chip-value">{formatNaira(data.totals.total)}</div></div></div>
        <div className="summary-chip"><div><div className="summary-chip-label">Amount Paid</div><div className="summary-chip-value" style={{ color: '#0EA960' }}>{formatNaira(data.totals.paid)}</div></div></div>
        <div className="summary-chip"><div><div className="summary-chip-label">Outstanding Balance</div><div className="summary-chip-value" style={{ color: data.totals.balance > 0 ? '#D13438' : '#0EA960' }}>{formatNaira(data.totals.balance)}</div></div></div>
      </div>

      <div className="surface-card">
        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Invoices</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Fee Item</th>{user.role !== 'student' && <th>Student</th>}<th>Amount</th><th>Paid</th><th>Due Date</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {data.fees.map(f => {
                const rem = Math.max(0, f.amount - f.paid_amount);
                return (
                  <tr key={f.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{f.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{f.term} • {f.category}</div>
                    </td>
                    {user.role !== 'student' && <td>{f.student_name}</td>}
                    <td style={{ fontWeight: 600 }}>{formatNaira(f.amount)}</td>
                    <td style={{ color: '#0EA960', fontWeight: 600 }}>{formatNaira(f.paid_amount)}</td>
                    <td>{formatShortDate(f.due_date)}</td>
                    <td>
                      <span className={`status-pill ${f.status === 'paid' ? 'green' : f.status === 'partial' ? 'orange' : 'red'}`} style={{ textTransform: 'capitalize' }}>
                        {f.status}
                      </span>
                    </td>
                    <td>
                      {rem > 0 ? (
                        <button className="btn-primary" style={{ padding: '6px 12px', fontSize: 12.5 }} onClick={() => { setPayingFee(f); setPayForm({ amount: String(rem), method: 'Card Payment' }); }}>
                          <CreditCard size={14} /> Pay Now
                        </button>
                      ) : (
                        <span style={{ fontSize: 12, color: '#0C8A4E', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <CheckCircle2 size={14} /> {f.receipt_no || 'Cleared'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="surface-card">
        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Receipt size={17} color="#0FA697" /> Payment History
        </h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Reference</th><th>Fee</th>{user.role !== 'student' && <th>Student</th>}<th>Method</th><th>Amount</th><th>Date</th></tr></thead>
            <tbody>
              {data.payments.map(p => (
                <tr key={p.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 12.5 }}>{p.reference}</td>
                  <td>{p.fee_title}</td>
                  {user.role !== 'student' && <td>{p.student_name}</td>}
                  <td>{p.method}</td>
                  <td style={{ color: '#0EA960', fontWeight: 700 }}>{formatNaira(p.amount)}</td>
                  <td>{formatShortDate(p.paid_at)}</td>
                </tr>
              ))}
              {!data.payments.length && <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>No payment transactions yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {payingFee && (
        <div className="modal-backdrop" onClick={() => setPayingFee(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>Make Payment</h3><button className="btn-secondary" onClick={() => setPayingFee(null)}>Close</button></div>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 14 }}>
              <strong>{payingFee.title}</strong> — Balance remaining: {formatNaira(payingFee.amount - payingFee.paid_amount)}
            </p>
            <form onSubmit={submitPayment} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field"><label>Amount (₦)</label><input type="number" min={1} max={payingFee.amount - payingFee.paid_amount} required value={payForm.amount} onChange={e => setPayForm({ ...payForm, amount: e.target.value })} /></div>
              <div className="field">
                <label>Payment Method (Demo Checkout)</label>
                <select value={payForm.method} onChange={e => setPayForm({ ...payForm, method: e.target.value })}>
                  <option>Card Payment</option>
                  <option>Bank Transfer</option>
                  <option>USSD</option>
                </select>
              </div>
              <button className="btn-primary" type="submit"><CheckCircle2 size={16} /> Confirm Payment</button>
            </form>
          </div>
        </div>
      )}

      {showAddFee && (
        <div className="modal-backdrop" onClick={() => setShowAddFee(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>Create Fee Invoice</h3><button className="btn-secondary" onClick={() => setShowAddFee(false)}>Close</button></div>
            <form onSubmit={createFee} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field">
                <label>Student</label>
                <select required value={feeForm.student_id} onChange={e => setFeeForm({ ...feeForm, student_id: e.target.value })}>
                  <option value="">Select student...</option>
                  {students.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.grade_level})</option>)}
                </select>
              </div>
              <div className="field"><label>Fee Title</label><input required value={feeForm.title} onChange={e => setFeeForm({ ...feeForm, title: e.target.value })} /></div>
              <div className="form-grid cols-2">
                <div className="field"><label>Amount (₦)</label><input type="number" required value={feeForm.amount} onChange={e => setFeeForm({ ...feeForm, amount: e.target.value })} /></div>
                <div className="field"><label>Due Date</label><input type="date" required value={feeForm.due_date} onChange={e => setFeeForm({ ...feeForm, due_date: e.target.value })} /></div>
              </div>
              <button className="btn-primary" type="submit">Issue Invoice</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== NOTICES MODULE ==================== */
export function NoticesModule({ user, onBack, notify, onRefreshDashboard }) {
  const isStaff = user.role === 'teacher' || user.role === 'admin';
  const [notices, setNotices] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', category: 'Academic', priority: 'normal' });

  const load = () => api('/api/notices').then(r => setNotices(r.notices || [])).catch(e => notify(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const markRead = async (id) => {
    await api(`/api/notices/${id}/read`, { method: 'POST' });
    setNotices(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n));
    onRefreshDashboard?.();
  };

  const publish = async (e) => {
    e.preventDefault();
    try {
      await api('/api/notices', { method: 'POST', body: form });
      setShowAdd(false);
      setForm({ title: '', body: '', category: 'Academic', priority: 'normal' });
      notify('Notice broadcast to students', 'success');
      load();
      onRefreshDashboard?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const removeNotice = async (id) => {
    await api(`/api/notices/${id}`, { method: 'DELETE' });
    notify('Notice removed', 'success');
    load();
    onRefreshDashboard?.();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader
        title="Notices"
        subtitle="Official circulars & announcements from GOODNESS ACADEMY"
        onBack={onBack}
        right={isStaff && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Post Notice</button>}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {notices.map(n => (
          <div className="surface-card" key={n.id} onClick={() => !n.is_read && markRead(n.id)} style={{ cursor: !n.is_read ? 'pointer' : 'default' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className={`status-pill ${n.priority === 'high' ? 'red' : 'purple'}`}>{n.category}</span>
                {n.is_new === 1 && !n.is_read && <span className="status-pill purple" style={{ background: 'var(--brand-purple)', color: '#fff' }}>NEW</span>}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatShortDate(n.created_at)}</span>
                {isStaff && (
                  <button className="btn-danger-soft" onClick={e => { e.stopPropagation(); removeNotice(n.id); }}><Trash2 size={14} /></button>
                )}
              </div>
            </div>
            <h3 style={{ fontSize: 17, fontWeight: 700, marginTop: 10 }}>{n.title}</h3>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.55 }}>{n.body}</p>
            <div style={{ marginTop: 10, fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>Posted by {n.author_name}</div>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>Broadcast Notice</h3><button className="btn-secondary" onClick={() => setShowAdd(false)}>Close</button></div>
            <form onSubmit={publish} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field"><label>Headline</label><input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
              <div className="form-grid cols-2">
                <div className="field"><label>Category</label><select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}><option>Academic</option><option>Exams</option><option>Sports</option><option>Library</option><option>Transport</option><option>General</option></select></div>
                <div className="field"><label>Priority</label><select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}><option value="normal">Normal</option><option value="high">High Priority</option></select></div>
              </div>
              <div className="field"><label>Message</label><textarea rows={4} required value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} /></div>
              <button className="btn-primary" type="submit">Publish Notice</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== LIBRARY MODULE ==================== */
export function LibraryModule({ user, onBack, notify }) {
  const isStaff = user.role === 'teacher' || user.role === 'admin';
  const [books, setBooks] = useState([]);
  const [loans, setLoans] = useState([]);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [bookForm, setBookForm] = useState({ title: '', author: '', category: 'Science', shelf: 'S-21', total_copies: 3, cover_color: '#5B35D5', description: '' });

  const cats = ['All', 'Mathematics', 'Science', 'Technology', 'Literature', 'Personal Growth'];
  const load = () => {
    const p = new URLSearchParams();
    if (cat !== 'All') p.set('category', cat);
    if (query.trim()) p.set('q', query.trim());
    api(`/api/library?${p.toString()}`).then(r => { setBooks(r.books || []); setLoans(r.myLoans || []); }).catch(e => notify(e.message, 'error'));
  };
  useEffect(() => { load(); }, [cat, query]);

  const borrow = async (id) => {
    try {
      const r = await api(`/api/library/${id}/borrow`, { method: 'POST' });
      notify(`Borrowed! Due back ${r.due_date}`, 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const returnBook = async (loanId) => {
    try {
      await api(`/api/library/loans/${loanId}/return`, { method: 'POST' });
      notify('Book returned to library', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const addBook = async (e) => {
    e.preventDefault();
    try {
      await api('/api/library', { method: 'POST', body: bookForm });
      setShowAdd(false);
      notify('Book added to catalog', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader
        title="Library"
        subtitle="Browse textbooks, literature & digital catalog"
        onBack={onBack}
        right={isStaff && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Add Book</button>}
      />

      {loans.length > 0 && (
        <div className="surface-card" style={{ background: 'linear-gradient(125deg, #ECF4FD 0%, #F0ECFC 100%)' }}>
          <h3 style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 10 }}>My Borrowed Books ({loans.length})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {loans.map(l => (
              <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, background: '#fff', padding: '10px 14px', borderRadius: 14, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{l.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>By {l.author} • Due {formatShortDate(l.due_date)}</div>
                </div>
                <button className="btn-secondary" onClick={() => returnBook(l.id)}><RotateCcw size={14} /> Return</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="search-bar" style={{ height: 44, flex: '1 1 240px', boxShadow: 'var(--shadow-xs)' }}>
          <Search size={17} color="var(--brand-purple)" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter books by title or author..." />
        </div>
      </div>

      <div className="filter-row">
        {cats.map(c => <button key={c} className={`chip-btn ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
      </div>

      <div className="card-grid-2">
        {books.map(b => (
          <div className="surface-card" key={b.id} style={{ display: 'flex', gap: 14 }}>
            <div className="book-spine" style={{ background: b.cover_color }}>{b.title[0]}</div>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span className="status-pill blue">{b.category}</span>
                <span className={`status-pill ${b.available_copies > 0 ? 'green' : 'red'}`}>
                  {b.available_copies}/{b.total_copies} avail.
                </span>
              </div>
              <h3 style={{ fontSize: 15.5, fontWeight: 700 }}>{b.title}</h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{b.author} • Shelf {b.shelf}</p>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{b.description}</p>
              <div style={{ marginTop: 4 }}>
                <button className="btn-primary" style={{ padding: '7px 14px', fontSize: 12.5 }} disabled={b.available_copies < 1} onClick={() => borrow(b.id)}>
                  <BookMarked size={14} /> Borrow Book
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>Add Library Book</h3><button className="btn-secondary" onClick={() => setShowAdd(false)}>Close</button></div>
            <form onSubmit={addBook} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field"><label>Title</label><input required value={bookForm.title} onChange={e => setBookForm({ ...bookForm, title: e.target.value })} /></div>
              <div className="field"><label>Author</label><input required value={bookForm.author} onChange={e => setBookForm({ ...bookForm, author: e.target.value })} /></div>
              <div className="form-grid cols-2">
                <div className="field"><label>Category</label><select value={bookForm.category} onChange={e => setBookForm({ ...bookForm, category: e.target.value })}>{cats.filter(c => c !== 'All').map(c => <option key={c}>{c}</option>)}</select></div>
                <div className="field"><label>Copies</label><input type="number" min={1} value={bookForm.total_copies} onChange={e => setBookForm({ ...bookForm, total_copies: e.target.value })} /></div>
              </div>
              <div className="field"><label>Description</label><textarea rows={2} value={bookForm.description} onChange={e => setBookForm({ ...bookForm, description: e.target.value })} /></div>
              <button className="btn-primary" type="submit">Add to Catalog</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== GALLERY MODULE ==================== */
export function GalleryModule({ onBack, notify }) {
  const [data, setData] = useState({ albums: [], photos: [] });
  const [activeAlbum, setActiveAlbum] = useState(null);
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    api('/api/gallery').then(setData).catch(e => notify(e.message, 'error'));
  }, []);

  const visiblePhotos = activeAlbum
    ? data.photos.filter(p => p.album_id === activeAlbum.id)
    : data.photos;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader
        title={activeAlbum ? activeAlbum.title : 'Gallery'}
        subtitle={activeAlbum ? activeAlbum.description : 'Photos, events & campus highlights'}
        onBack={() => (activeAlbum ? setActiveAlbum(null) : onBack())}
      />

      {!activeAlbum && (
        <div className="card-grid-2">
          {data.albums.map(al => (
            <div key={al.id} className="gallery-card" onClick={() => setActiveAlbum(al)}>
              <img src={al.cover_url} alt={al.title} className="gallery-thumb" />
              <div style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="status-pill blue">{al.category}</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{al.photo_count} photos</span>
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 700, marginTop: 8 }}>{al.title}</h3>
                <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>{al.description}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div>
        <h3 style={{ fontSize: 16.5, fontWeight: 700, marginBottom: 12 }}>
          {activeAlbum ? 'Album Photos' : 'All Featured Photos'}
        </h3>
        <div className="card-grid-3">
          {visiblePhotos.map(p => (
            <div key={p.id} className="gallery-card" onClick={() => setLightbox(p)}>
              <img src={p.image_url} alt={p.title} className="gallery-thumb" />
              <div style={{ padding: 12 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{p.title}</div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>{p.caption}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {lightbox && (
        <div className="modal-backdrop" onClick={() => setLightbox(null)}>
          <div className="modal-card" style={{ maxWidth: 720, padding: 14 }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ fontSize: 16 }}>{lightbox.title}</h3>
              <button className="btn-secondary" style={{ padding: 6 }} onClick={() => setLightbox(null)}><X size={18} /></button>
            </div>
            <img src={lightbox.image_url} alt={lightbox.title} style={{ width: '100%', borderRadius: 14 }} />
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 10 }}>{lightbox.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== CHATBOX / MESSAGES ==================== */
export function ChatboxModule({ user, initialContactId, onBack, notify, onRefreshDashboard }) {
  const [contacts, setContacts] = useState([]);
  const [selectedId, setSelectedId] = useState(initialContactId || null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const endRef = useRef(null);

  const loadContacts = async () => {
    const res = await api('/api/messages/contacts');
    const list = res.contacts || [];
    setContacts(list);
    if (!selectedId && list.length) {
      setSelectedId(initialContactId || list[0].id);
    }
  };

  useEffect(() => { loadContacts().catch(e => notify(e.message, 'error')); }, []);

  useEffect(() => {
    if (!selectedId) return;
    api(`/api/messages/${selectedId}`)
      .then(r => {
        setMessages(r.messages || []);
        onRefreshDashboard?.();
      })
      .catch(e => notify(e.message, 'error'));
  }, [selectedId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMsg = async (e) => {
    e.preventDefault();
    if (!text.trim() || !selectedId) return;
    try {
      const res = await api(`/api/messages/${selectedId}`, { method: 'POST', body: { body: text } });
      setMessages(prev => [...prev, res.message]);
      setText('');
      loadContacts();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const activeContact = contacts.find(c => c.id === selectedId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModuleHeader title="Chatbox" subtitle="Direct messages with faculty, counselors & support" onBack={onBack} />

      <div className="chat-shell">
        <div className="chat-contacts">
          {contacts.map(c => (
            <button
              key={c.id}
              className={`chat-contact-btn ${c.id === selectedId ? 'active' : ''}`}
              onClick={() => setSelectedId(c.id)}
            >
              <Avatar user={c} size={42} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.full_name}</span>
                  {c.unread_count > 0 && <span className="nav-badge red">{c.unread_count}</span>}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
                  {c.last_message || c.title || c.role}
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="chat-pane">
          {activeContact ? (
            <>
              <div className="chat-pane-head">
                <Avatar user={activeContact} size={40} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{activeContact.full_name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{activeContact.title || activeContact.role}</div>
                </div>
              </div>
              <div className="chat-messages">
                {messages.map(m => {
                  const mine = m.sender_id === user.id;
                  return (
                    <div key={m.id} className={`msg-bubble ${mine ? 'mine' : 'theirs'}`}>
                      <div>{m.body}</div>
                      <div className="msg-time">{formatShortTime(m.created_at)}</div>
                    </div>
                  );
                })}
                {!messages.length && (
                  <p style={{ textAlign: 'center', color: 'var(--text-muted)', marginTop: 40, fontSize: 13.5 }}>
                    Start a conversation with {activeContact.full_name}.
                  </p>
                )}
                <div ref={endRef} />
              </div>
              <form className="chat-input-bar" onSubmit={sendMsg}>
                <input value={text} onChange={e => setText(e.target.value)} placeholder={`Message ${activeContact.full_name.split(' ')[0]}...`} />
                <button className="btn-primary" type="submit" style={{ borderRadius: 999, padding: '10px 16px' }}>
                  <Send size={16} />
                </button>
              </form>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
              Select a contact to start messaging
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
