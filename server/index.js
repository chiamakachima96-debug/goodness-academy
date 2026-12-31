import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, initDatabase, hashPassword, verifyPassword, computeGrade } from './db.js';
import {
  initReportCardTables,
  getSettings as getReportSettings,
  buildReportCardPayload,
  buildClassResultSheet,
  getOrEnsureReportCard,
} from './reportCard.js';
import {
  createReportCardPdfBuffer,
  createClassResultSheetPdfBuffer,
} from './reportPdf.js';
import {
  createSession,
  destroySession,
  sanitizeUser,
  getTokenFromReq,
  requireAuth,
  requireRole,
  setSessionCookie,
  clearSessionCookie,
} from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
initDatabase();
initReportCardTables();

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '4mb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  res.on('finish', () => {
    if (req.path.startsWith('/api/')) {
      console.log(`[API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (cookie=${Boolean(req.cookies?.ga_session)} auth=${Boolean(req.headers.authorization)})`);
    }
  });
  next();
});

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', school: 'GOODNESS ACADEMY', time: new Date().toISOString() });
});

// ==================== AUTH ====================
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

  const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(email.trim());
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const { rawToken } = createSession(user.id);
  setSessionCookie(res, rawToken);
  res.json({ user: sanitizeUser(user), token: rawToken });
});

app.post('/api/auth/demo', (req, res) => {
  const role = ['student', 'teacher', 'admin'].includes(req.body?.role) ? req.body.role : 'student';
  const emailMap = {
    student: 'alex@goodnessacademy.edu.ng',
    teacher: 'funke.okafor@goodnessacademy.edu.ng',
    admin: 'admin@goodnessacademy.edu.ng',
  };
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(emailMap[role]);
  if (!user) return res.status(404).json({ error: 'Demo account not found' });

  const { rawToken } = createSession(user.id);
  setSessionCookie(res, rawToken);
  res.json({ user: sanitizeUser(user), token: rawToken });
});

app.post('/api/auth/register', (req, res) => {
  const { full_name, email, password, grade_level, phone, guardian_name, guardian_phone } = req.body || {};
  if (!full_name || !email || !password) {
    return res.status(400).json({ error: 'Full name, email, and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const exists = db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(email.trim());
  if (exists) return res.status(409).json({ error: 'An account with this email already exists' });

  const randNum = Math.floor(1000 + Math.random() * 8999);
  const studentId = `GA-2026-${randNum}`;
  const info = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, student_id, grade_level, phone, guardian_name, guardian_phone, department, title, house)
    VALUES (?, ?, ?, 'student', ?, ?, ?, ?, ?, 'Science Stream', 'Student', 'Sapphire')
  `).run(
    full_name.trim(),
    email.trim().toLowerCase(),
    hashPassword(password),
    studentId,
    grade_level || 'SS 2A',
    phone || null,
    guardian_name || null,
    guardian_phone || null
  );

  // Welcome notification & initial tuition record
  const newUserId = Number(info.lastInsertRowid);
  db.prepare(`
    INSERT INTO notifications (user_id, title, body, link_module, is_read)
    VALUES (?, 'Welcome to GOODNESS ACADEMY', 'Your student portal account is ready. Explore your schedule, grades, library, and notices.', 'profile', 0)
  `).run(newUserId);
  db.prepare(`
    INSERT INTO fees (student_id, title, term, category, amount, paid_amount, due_date, status)
    VALUES (?, 'Second Term Tuition Fee', 'Second Term 2026', 'Tuition', 285000, 0, '2027-01-30', 'pending')
  `).run(newUserId);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(newUserId);
  const { rawToken } = createSession(user.id);
  setSessionCookie(res, rawToken);
  res.status(201).json({ user: sanitizeUser(user), token: rawToken });
});

app.post('/api/auth/logout', (req, res) => {
  destroySession(getTokenFromReq(req));
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// ==================== DASHBOARD & SEARCH ====================
app.get('/api/dashboard', requireAuth, (req, res) => {
  const userId = req.user.id;
  const unreadNotifications = db.prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0').get(userId).c;
  const unreadMessages = db.prepare('SELECT COUNT(*) as c FROM messages WHERE recipient_id = ? AND is_read = 0').get(userId).c;
  const newNotices = db.prepare(`
    SELECT COUNT(*) as c FROM notices n
    WHERE n.is_new = 1 AND NOT EXISTS (
      SELECT 1 FROM notice_reads nr WHERE nr.notice_id = n.id AND nr.user_id = ?
    )
  `).get(userId).c;
  const upcomingEvents = db.prepare(`
    SELECT * FROM events ORDER BY event_date ASC LIMIT 5
  `).all();

  let stats = {};
  if (req.user.role === 'student') {
    const att = db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present,
        SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late
      FROM attendance WHERE student_id = ?
    `).get(userId);
    const avgGrade = db.prepare(`
      SELECT ROUND(AVG(total_score), 1) as avg FROM grades WHERE student_id = ? AND term = 'Second Term 2026'
    `).get(userId).avg || 0;
    const feeBalance = db.prepare(`
      SELECT COALESCE(SUM(amount - paid_amount), 0) as balance FROM fees WHERE student_id = ?
    `).get(userId).balance;
    const pendingAssignments = db.prepare(`
      SELECT COUNT(*) as c FROM assignments a
      WHERE a.grade_level = ? AND NOT EXISTS (
        SELECT 1 FROM submissions s WHERE s.assignment_id = a.id AND s.student_id = ?
      )
    `).get(req.user.grade_level || 'SS 2A', userId).c;
    stats = {
      attendanceRate: att.total ? Math.round(((att.present + att.late * 0.5) / att.total) * 100) : 100,
      avgScore: avgGrade,
      feeBalance,
      pendingAssignments,
    };
  } else {
    const totalStudents = db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'student'`).get().c;
    const totalStaff = db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'teacher'`).get().c;
    const totalSubmissionsPending = db.prepare(`SELECT COUNT(*) as c FROM submissions WHERE status = 'submitted'`).get().c;
    const collectedFees = db.prepare(`SELECT COALESCE(SUM(paid_amount), 0) as total FROM fees`).get().total;
    stats = { totalStudents, totalStaff, totalSubmissionsPending, collectedFees };
  }

  res.json({
    user: req.user,
    unreadNotifications,
    unreadMessages,
    newNotices,
    upcomingEvents,
    stats,
  });
});

app.get('/api/search', requireAuth, (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return res.json({ results: [] });
  const like = `%${q}%`;

  const events = db.prepare('SELECT id, title, location, event_date FROM events WHERE title LIKE ? OR description LIKE ? OR location LIKE ? LIMIT 5').all(like, like, like)
    .map(r => ({ type: 'event', module: 'events', id: r.id, title: r.title, subtitle: `${r.event_date} • ${r.location}` }));
  const staff = db.prepare(`SELECT id, full_name, title, department FROM users WHERE role IN ('teacher','admin') AND (full_name LIKE ? OR department LIKE ? OR title LIKE ?) LIMIT 5`).all(like, like, like)
    .map(r => ({ type: 'staff', module: 'staffs', id: r.id, title: r.full_name, subtitle: `${r.title} • ${r.department}` }));
  const notices = db.prepare('SELECT id, title, category FROM notices WHERE title LIKE ? OR body LIKE ? LIMIT 5').all(like, like)
    .map(r => ({ type: 'notice', module: 'notices', id: r.id, title: r.title, subtitle: `Notice • ${r.category}` }));
  const assignments = db.prepare('SELECT id, title, subject, due_date FROM assignments WHERE title LIKE ? OR subject LIKE ? LIMIT 5').all(like, like)
    .map(r => ({ type: 'assignment', module: 'assignments', id: r.id, title: r.title, subtitle: `${r.subject} • Due ${r.due_date}` }));
  const books = db.prepare('SELECT id, title, author, category FROM library_books WHERE title LIKE ? OR author LIKE ? OR category LIKE ? LIMIT 5').all(like, like, like)
    .map(r => ({ type: 'book', module: 'library', id: r.id, title: r.title, subtitle: `${r.author} • ${r.category}` }));
  const exams = db.prepare('SELECT id, subject, exam_date, room FROM exams WHERE subject LIKE ? OR title LIKE ? LIMIT 5').all(like, like)
    .map(r => ({ type: 'exam', module: 'exams', id: r.id, title: `${r.subject} Exam`, subtitle: `${r.exam_date} • ${r.room}` }));

  res.json({ results: [...events, ...staff, ...notices, ...assignments, ...books, ...exams].slice(0, 12) });
});

// ==================== NOTIFICATIONS ====================
app.get('/api/notifications', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30').all(req.user.id);
  res.json({ notifications: rows });
});

app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

app.post('/api/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

// ==================== PROFILE ====================
app.put('/api/profile', requireAuth, (req, res) => {
  const { full_name, phone, address, guardian_name, guardian_phone, dob, bio } = req.body || {};
  db.prepare(`
    UPDATE users
    SET full_name = COALESCE(?, full_name),
        phone = ?,
        address = ?,
        guardian_name = ?,
        guardian_phone = ?,
        dob = ?,
        bio = ?
    WHERE id = ?
  `).run(
    full_name ? full_name.trim() : null,
    phone ?? req.user.phone,
    address ?? req.user.address,
    guardian_name ?? req.user.guardian_name,
    guardian_phone ?? req.user.guardian_phone,
    dob ?? req.user.dob,
    bio ?? req.user.bio,
    req.user.id
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: sanitizeUser(updated) });
});

app.put('/api/profile/password', requireAuth, (req, res) => {
  const { current_password, new_password } = req.body || {};
  if (!current_password || !new_password || new_password.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!verifyPassword(current_password, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(new_password), req.user.id);
  res.json({ ok: true });
});

// ==================== EVENTS ====================
app.get('/api/events', requireAuth, (req, res) => {
  const { category } = req.query;
  const rows = category && category !== 'All'
    ? db.prepare('SELECT * FROM events WHERE category = ? ORDER BY event_date ASC').all(category)
    : db.prepare('SELECT * FROM events ORDER BY event_date ASC').all();
  res.json({ events: rows });
});

app.post('/api/events', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  const { title, description, event_date, start_time, end_time, location, category, status } = req.body || {};
  if (!title || !event_date || !location) return res.status(400).json({ error: 'Title, date, and location are required' });
  const info = db.prepare(`
    INSERT INTO events (title, description, event_date, start_time, end_time, location, category, status, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    title.trim(),
    description || '',
    event_date,
    start_time || '09:00 AM',
    end_time || '11:00 AM',
    location.trim(),
    category || 'Academic',
    status || 'Upcoming',
    req.user.id
  );
  const created = db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ event: created });
});

app.delete('/api/events/:id', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  db.prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==================== STAFFS & STUDENTS DIRECTORY ====================
app.get('/api/staffs', requireAuth, (req, res) => {
  const { department } = req.query;
  const rows = department && department !== 'All'
    ? db.prepare(`SELECT id, full_name, email, role, student_id, phone, department, title, bio, house, avatar_url FROM users WHERE role IN ('teacher','admin') AND department = ? ORDER BY full_name ASC`).all(department)
    : db.prepare(`SELECT id, full_name, email, role, student_id, phone, department, title, bio, house, avatar_url FROM users WHERE role IN ('teacher','admin') ORDER BY role ASC, full_name ASC`).all();
  res.json({ staffs: rows });
});

app.get('/api/students', requireAuth, requireRole('teacher', 'admin'), (_req, res) => {
  const rows = db.prepare(`
    SELECT id, full_name, email, student_id, grade_level, phone, guardian_name, guardian_phone, house, avatar_url, created_at
    FROM users WHERE role = 'student' ORDER BY grade_level ASC, full_name ASC
  `).all();
  res.json({ students: rows });
});

// ==================== ATTENDANCE ====================
app.get('/api/attendance', requireAuth, (req, res) => {
  const targetStudentId = (req.user.role === 'student') ? req.user.id : (Number(req.query.student_id) || 0);
  if (targetStudentId) {
    const records = db.prepare(`
      SELECT a.*, u.full_name as marked_by_name
      FROM attendance a
      LEFT JOIN users u ON u.id = a.marked_by
      WHERE a.student_id = ?
      ORDER BY a.date DESC
    `).all(targetStudentId);
    const summary = {
      total: records.length,
      present: records.filter(r => r.status === 'present').length,
      absent: records.filter(r => r.status === 'absent').length,
      late: records.filter(r => r.status === 'late').length,
      excused: records.filter(r => r.status === 'excused').length,
    };
    summary.rate = summary.total ? Math.round(((summary.present + summary.late * 0.5) / summary.total) * 100) : 100;
    return res.json({ records, summary });
  }

  // Teacher / Admin class summary for a date
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const students = db.prepare(`
    SELECT u.id, u.full_name, u.student_id, u.grade_level,
           COALESCE(a.status, 'present') as status, a.remarks, a.id as attendance_id
    FROM users u
    LEFT JOIN attendance a ON a.student_id = u.id AND a.date = ? AND a.subject = 'Daily Roll Call'
    WHERE u.role = 'student'
    ORDER BY u.grade_level, u.full_name
  `).all(date);
  res.json({ date, students });
});

app.post('/api/attendance/mark', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  const { date, entries } = req.body || {};
  if (!date || !Array.isArray(entries)) return res.status(400).json({ error: 'Date and entries array required' });
  const stmt = db.prepare(`
    INSERT INTO attendance (student_id, date, status, subject, remarks, marked_by)
    VALUES (?, ?, ?, 'Daily Roll Call', ?, ?)
    ON CONFLICT(student_id, date, subject)
    DO UPDATE SET status = excluded.status, remarks = excluded.remarks, marked_by = excluded.marked_by
  `);
  for (const e of entries) {
    if (!['present', 'absent', 'late', 'excused'].includes(e.status)) continue;
    stmt.run(e.student_id, date, e.status, e.remarks || null, req.user.id);
  }
  res.json({ ok: true, count: entries.length });
});

// ==================== GRADESHEET ====================
app.get('/api/grades', requireAuth, (req, res) => {
  const term = req.query.term || 'Second Term 2026';
  const studentId = req.user.role === 'student' ? req.user.id : (Number(req.query.student_id) || 0);

  const terms = db.prepare('SELECT DISTINCT term FROM grades ORDER BY term DESC').all().map(r => r.term);

  if (!studentId && req.user.role !== 'student') {
    const firstStudent = db.prepare(`SELECT id FROM users WHERE role = 'student' ORDER BY id ASC LIMIT 1`).get();
    const sid = firstStudent ? firstStudent.id : 0;
    const rows = db.prepare(`
      SELECT g.*, u.full_name as teacher_name
      FROM grades g LEFT JOIN users u ON u.id = g.teacher_id
      WHERE g.student_id = ? AND g.term = ?
      ORDER BY g.subject ASC
    `).all(sid, term);
    return res.json({ student_id: sid, term, terms, grades: rows, summary: buildGradeSummary(rows) });
  }

  const rows = db.prepare(`
    SELECT g.*, u.full_name as teacher_name
    FROM grades g LEFT JOIN users u ON u.id = g.teacher_id
    WHERE g.student_id = ? AND g.term = ?
    ORDER BY g.subject ASC
  `).all(studentId, term);
  res.json({ student_id: studentId, term, terms, grades: rows, summary: buildGradeSummary(rows) });
});

function buildGradeSummary(rows) {
  if (!rows.length) return { count: 0, average: 0, gpa: '0.00', highest: null, passed: 0 };
  const total = rows.reduce((s, r) => s + Number(r.total_score), 0);
  const avg = total / rows.length;
  const gpa = ((avg / 100) * 4.0).toFixed(2);
  const highest = rows.reduce((best, r) => (r.total_score > best.total_score ? r : best), rows[0]);
  return {
    count: rows.length,
    average: Number(avg.toFixed(1)),
    gpa,
    highest: { subject: highest.subject, score: highest.total_score },
    passed: rows.filter(r => r.total_score >= 50).length,
  };
}

app.post('/api/grades', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  const { student_id, subject, term, score_ca, score_exam } = req.body || {};
  const ca = Math.min(30, Math.max(0, Number(score_ca) || 0));
  const exam = Math.min(70, Math.max(0, Number(score_exam) || 0));
  const total = ca + exam;
  const g = computeGrade(total);

  if (!student_id || !subject || !term) return res.status(400).json({ error: 'Student, subject, and term are required' });

  db.prepare(`
    INSERT INTO grades (student_id, subject, term, score_ca, score_exam, total_score, grade_letter, remark, teacher_id, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(student_id, subject, term)
    DO UPDATE SET score_ca = excluded.score_ca, score_exam = excluded.score_exam, total_score = excluded.total_score,
                  grade_letter = excluded.grade_letter, remark = excluded.remark, teacher_id = excluded.teacher_id, updated_at = datetime('now')
  `).run(student_id, subject.trim(), term, ca, exam, total, g.letter, g.remark, req.user.id);

  db.prepare(`
    INSERT INTO notifications (user_id, title, body, link_module, is_read)
    VALUES (?, 'Grade Updated', ?, 'grades', 0)
  `).run(student_id, `${subject} (${term}): ${total}/100 (${g.letter})`);

  res.json({ ok: true, total, grade_letter: g.letter, remark: g.remark });
});

// ==================== FEES & PAYMENTS ====================
app.get('/api/fees', requireAuth, (req, res) => {
  const isStaff = req.user.role === 'teacher' || req.user.role === 'admin';
  const studentId = isStaff ? (req.query.student_id ? Number(req.query.student_id) : null) : req.user.id;

  const fees = studentId
    ? db.prepare(`SELECT f.*, u.full_name as student_name, u.student_id as student_code FROM fees f JOIN users u ON u.id = f.student_id WHERE f.student_id = ? ORDER BY f.due_date DESC`).all(studentId)
    : db.prepare(`SELECT f.*, u.full_name as student_name, u.student_id as student_code FROM fees f JOIN users u ON u.id = f.student_id ORDER BY f.status DESC, f.due_date DESC`).all();

  const payments = studentId
    ? db.prepare(`SELECT p.*, f.title as fee_title FROM payments p JOIN fees f ON f.id = p.fee_id WHERE p.student_id = ? ORDER BY p.paid_at DESC`).all(studentId)
    : db.prepare(`SELECT p.*, f.title as fee_title, u.full_name as student_name FROM payments p JOIN fees f ON f.id = p.fee_id JOIN users u ON u.id = p.student_id ORDER BY p.paid_at DESC LIMIT 30`).all();

  const totals = fees.reduce(
    (acc, f) => {
      acc.total += Number(f.amount);
      acc.paid += Number(f.paid_amount);
      acc.balance += Math.max(0, Number(f.amount) - Number(f.paid_amount));
      return acc;
    },
    { total: 0, paid: 0, balance: 0 }
  );

  res.json({ fees, payments, totals });
});

app.post('/api/fees/:id/pay', requireAuth, (req, res) => {
  const fee = db.prepare('SELECT * FROM fees WHERE id = ?').get(req.params.id);
  if (!fee) return res.status(404).json({ error: 'Fee record not found' });
  if (req.user.role === 'student' && fee.student_id !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const remaining = Math.max(0, fee.amount - fee.paid_amount);
  const amount = Math.min(remaining, Math.max(1, Number(req.body?.amount) || remaining));
  const method = req.body?.method || 'Card Payment';
  if (remaining <= 0) return res.status(400).json({ error: 'This fee is already fully paid' });

  const newPaid = fee.paid_amount + amount;
  const newStatus = newPaid >= fee.amount ? 'paid' : 'partial';
  const ref = `TXN-GA-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const receiptNo = fee.receipt_no || `GA-REC-2026-${Math.floor(1000 + Math.random() * 8999)}`;

  db.prepare(`
    UPDATE fees SET paid_amount = ?, status = ?, receipt_no = ?, paid_at = datetime('now') WHERE id = ?
  `).run(newPaid, newStatus, receiptNo, fee.id);

  db.prepare(`
    INSERT INTO payments (fee_id, student_id, amount, method, reference)
    VALUES (?, ?, ?, ?, ?)
  `).run(fee.id, fee.student_id, amount, method, ref);

  db.prepare(`
    INSERT INTO notifications (user_id, title, body, link_module, is_read)
    VALUES (?, 'Payment Confirmed', ?, 'fees', 0)
  `).run(fee.student_id, `₦${amount.toLocaleString()} received for ${fee.title} (${ref}).`);

  res.json({ ok: true, reference: ref, receipt_no: receiptNo, status: newStatus, paid_amount: newPaid });
});

app.post('/api/fees', requireAuth, requireRole('admin'), (req, res) => {
  const { student_id, title, term, category, amount, due_date } = req.body || {};
  if (!student_id || !title || !amount || !due_date) {
    return res.status(400).json({ error: 'Student, title, amount, and due date are required' });
  }
  const info = db.prepare(`
    INSERT INTO fees (student_id, title, term, category, amount, paid_amount, due_date, status)
    VALUES (?, ?, ?, ?, ?, 0, ?, 'pending')
  `).run(student_id, title.trim(), term || 'Second Term 2026', category || 'Tuition', Number(amount), due_date);
  res.status(201).json({ fee: db.prepare('SELECT * FROM fees WHERE id = ?').get(info.lastInsertRowid) });
});

// ==================== NOTICES ====================
app.get('/api/notices', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT n.*,
      CASE WHEN nr.user_id IS NOT NULL THEN 1 ELSE 0 END as is_read
    FROM notices n
    LEFT JOIN notice_reads nr ON nr.notice_id = n.id AND nr.user_id = ?
    ORDER BY n.created_at DESC
  `).all(req.user.id);
  res.json({ notices: rows });
});

app.post('/api/notices/:id/read', requireAuth, (req, res) => {
  db.prepare('INSERT OR IGNORE INTO notice_reads (notice_id, user_id) VALUES (?, ?)').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

app.post('/api/notices', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  const { title, body, category, priority } = req.body || {};
  if (!title || !body) return res.status(400).json({ error: 'Title and message body are required' });
  const info = db.prepare(`
    INSERT INTO notices (title, body, category, priority, is_new, author_name, author_id)
    VALUES (?, ?, ?, ?, 1, ?, ?)
  `).run(title.trim(), body.trim(), category || 'General', priority || 'normal', req.user.full_name, req.user.id);

  // Notify students
  const students = db.prepare(`SELECT id FROM users WHERE role = 'student'`).all();
  const nStmt = db.prepare(`INSERT INTO notifications (user_id, title, body, link_module, is_read) VALUES (?, ?, ?, 'notices', 0)`);
  for (const s of students) nStmt.run(s.id, `Notice: ${title.trim()}`, body.trim().slice(0, 90));

  res.status(201).json({ notice: db.prepare('SELECT * FROM notices WHERE id = ?').get(info.lastInsertRowid) });
});

app.delete('/api/notices/:id', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  db.prepare('DELETE FROM notices WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==================== ASSIGNMENTS ====================
app.get('/api/assignments', requireAuth, (req, res) => {
  const assignments = db.prepare(`
    SELECT a.*, u.full_name as teacher_name
    FROM assignments a
    LEFT JOIN users u ON u.id = a.teacher_id
    ORDER BY a.due_date ASC
  `).all();

  if (req.user.role === 'student') {
    const subs = db.prepare('SELECT * FROM submissions WHERE student_id = ?').all(req.user.id);
    const subMap = new Map(subs.map(s => [s.assignment_id, s]));
    return res.json({
      assignments: assignments.map(a => ({ ...a, submission: subMap.get(a.id) || null })),
    });
  }

  const allSubs = db.prepare(`
    SELECT s.*, u.full_name as student_name, u.student_id as student_code
    FROM submissions s JOIN users u ON u.id = s.student_id
    ORDER BY s.submitted_at DESC
  `).all();
  res.json({
    assignments: assignments.map(a => ({ ...a, submissions: allSubs.filter(s => s.assignment_id === a.id) })),
  });
});

app.post('/api/assignments', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  const { title, subject, description, grade_level, due_date, max_score } = req.body || {};
  if (!title || !subject || !due_date) return res.status(400).json({ error: 'Title, subject, and due date are required' });
  const info = db.prepare(`
    INSERT INTO assignments (title, subject, description, grade_level, due_date, max_score, teacher_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(title.trim(), subject.trim(), description || '', grade_level || 'SS 2A', due_date, Number(max_score) || 100, req.user.id);
  res.status(201).json({ assignment: db.prepare('SELECT * FROM assignments WHERE id = ?').get(info.lastInsertRowid) });
});

app.post('/api/assignments/:id/submit', requireAuth, (req, res) => {
  const { content, attachment_name } = req.body || {};
  if (!content || !content.trim()) return res.status(400).json({ error: 'Please enter your submission notes or answer' });
  db.prepare(`
    INSERT INTO submissions (assignment_id, student_id, content, attachment_name, submitted_at, status)
    VALUES (?, ?, ?, ?, datetime('now'), 'submitted')
    ON CONFLICT(assignment_id, student_id)
    DO UPDATE SET content = excluded.content, attachment_name = excluded.attachment_name, submitted_at = datetime('now'), status = 'submitted'
  `).run(req.params.id, req.user.id, content.trim(), attachment_name || null);
  res.json({ ok: true });
});

app.post('/api/submissions/:id/grade', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  const { score, feedback } = req.body || {};
  const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(req.params.id);
  if (!sub) return res.status(404).json({ error: 'Submission not found' });
  db.prepare(`
    UPDATE submissions SET score = ?, feedback = ?, status = 'graded' WHERE id = ?
  `).run(Number(score), feedback || '', req.params.id);
  db.prepare(`
    INSERT INTO notifications (user_id, title, body, link_module, is_read)
    VALUES (?, 'Assignment Graded', ?, 'assignments', 0)
  `).run(sub.student_id, `Score: ${score} — ${feedback || 'Great work!'}`);
  res.json({ ok: true });
});

// ==================== EXAMS ====================
app.get('/api/exams', requireAuth, (req, res) => {
  const exams = db.prepare('SELECT * FROM exams ORDER BY exam_date ASC').all();
  res.json({ exams });
});

app.post('/api/exams', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  const { title, subject, grade_level, exam_date, start_time, end_time, room, term, syllabus } = req.body || {};
  if (!subject || !exam_date || !room) return res.status(400).json({ error: 'Subject, date, and room are required' });
  const info = db.prepare(`
    INSERT INTO exams (title, subject, grade_level, exam_date, start_time, end_time, room, term, syllabus, status, result_published)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled', 0)
  `).run(title || 'Second Term Exam', subject, grade_level || 'SS 2A', exam_date, start_time || '09:00 AM', end_time || '11:00 AM', room, term || 'Second Term 2026', syllabus || '');
  res.status(201).json({ exam: db.prepare('SELECT * FROM exams WHERE id = ?').get(info.lastInsertRowid) });
});

// ==================== LIBRARY ====================
app.get('/api/library', requireAuth, (req, res) => {
  const q = (req.query.q || '').trim();
  const category = req.query.category;
  let sql = 'SELECT * FROM library_books WHERE 1=1';
  const params = [];
  if (category && category !== 'All') { sql += ' AND category = ?'; params.push(category); }
  if (q) { sql += ' AND (title LIKE ? OR author LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
  sql += ' ORDER BY title ASC';
  const books = db.prepare(sql).all(...params);
  const myLoans = db.prepare(`
    SELECT l.*, b.title, b.author, b.cover_color
    FROM book_loans l JOIN library_books b ON b.id = l.book_id
    WHERE l.user_id = ? AND l.status = 'borrowed'
    ORDER BY l.due_date ASC
  `).all(req.user.id);
  res.json({ books, myLoans });
});

app.post('/api/library/:id/borrow', requireAuth, (req, res) => {
  const book = db.prepare('SELECT * FROM library_books WHERE id = ?').get(req.params.id);
  if (!book) return res.status(404).json({ error: 'Book not found' });
  if (book.available_copies < 1) return res.status(400).json({ error: 'No copies currently available' });
  const existing = db.prepare(`SELECT id FROM book_loans WHERE book_id = ? AND user_id = ? AND status = 'borrowed'`).get(book.id, req.user.id);
  if (existing) return res.status(400).json({ error: 'You already have this book borrowed' });

  const dueDate = new Date(Date.now() + 14 * 86400 * 1000).toISOString().slice(0, 10);
  db.prepare(`INSERT INTO book_loans (book_id, user_id, due_date, status) VALUES (?, ?, ?, 'borrowed')`).run(book.id, req.user.id, dueDate);
  db.prepare(`UPDATE library_books SET available_copies = available_copies - 1 WHERE id = ?`).run(book.id);
  res.json({ ok: true, due_date: dueDate });
});

app.post('/api/library/loans/:loanId/return', requireAuth, (req, res) => {
  const loan = db.prepare(`SELECT * FROM book_loans WHERE id = ? AND user_id = ? AND status = 'borrowed'`).get(req.params.loanId, req.user.id);
  if (!loan) return res.status(404).json({ error: 'Active loan not found' });
  db.prepare(`UPDATE book_loans SET status = 'returned', returned_at = datetime('now') WHERE id = ?`).run(loan.id);
  db.prepare(`UPDATE library_books SET available_copies = available_copies + 1 WHERE id = ?`).run(loan.book_id);
  res.json({ ok: true });
});

app.post('/api/library', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  const { title, author, isbn, category, shelf, total_copies, cover_color, description } = req.body || {};
  if (!title || !author) return res.status(400).json({ error: 'Title and author are required' });
  const copies = Math.max(1, Number(total_copies) || 1);
  const info = db.prepare(`
    INSERT INTO library_books (title, author, isbn, category, shelf, available_copies, total_copies, cover_color, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(title.trim(), author.trim(), isbn || '', category || 'General', shelf || 'G-01', copies, copies, cover_color || '#5E35D1', description || '');
  res.status(201).json({ book: db.prepare('SELECT * FROM library_books WHERE id = ?').get(info.lastInsertRowid) });
});

// ==================== GALLERY ====================
app.get('/api/gallery', requireAuth, (_req, res) => {
  const albums = db.prepare(`
    SELECT a.*, (SELECT COUNT(*) FROM gallery_photos p WHERE p.album_id = a.id) as photo_count
    FROM gallery_albums a ORDER BY a.event_date DESC
  `).all();
  const photos = db.prepare('SELECT * FROM gallery_photos ORDER BY id ASC').all();
  res.json({ albums, photos });
});

// ==================== MESSAGES / CHATBOX ====================
app.get('/api/messages/contacts', requireAuth, (req, res) => {
  const contacts = db.prepare(`
    SELECT id, full_name, role, title, department, avatar_url,
      (SELECT body FROM messages m WHERE (m.sender_id = u.id AND m.recipient_id = ?) OR (m.sender_id = ? AND m.recipient_id = u.id) ORDER BY m.created_at DESC LIMIT 1) as last_message,
      (SELECT created_at FROM messages m WHERE (m.sender_id = u.id AND m.recipient_id = ?) OR (m.sender_id = ? AND m.recipient_id = u.id) ORDER BY m.created_at DESC LIMIT 1) as last_time,
      (SELECT COUNT(*) FROM messages m WHERE m.sender_id = u.id AND m.recipient_id = ? AND m.is_read = 0) as unread_count
    FROM users u
    WHERE u.id != ?
    ORDER BY (last_time IS NULL) ASC, last_time DESC, u.full_name ASC
  `).all(req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id);
  res.json({ contacts });
});

app.get('/api/messages/:contactId', requireAuth, (req, res) => {
  const contactId = Number(req.params.contactId);
  db.prepare(`UPDATE messages SET is_read = 1 WHERE sender_id = ? AND recipient_id = ? AND is_read = 0`).run(contactId, req.user.id);
  const messages = db.prepare(`
    SELECT m.*, u.full_name as sender_name
    FROM messages m JOIN users u ON u.id = m.sender_id
    WHERE (m.sender_id = ? AND m.recipient_id = ?) OR (m.sender_id = ? AND m.recipient_id = ?)
    ORDER BY m.created_at ASC, m.id ASC
  `).all(req.user.id, contactId, contactId, req.user.id);
  res.json({ messages });
});

app.post('/api/messages/:contactId', requireAuth, (req, res) => {
  const contactId = Number(req.params.contactId);
  const body = (req.body?.body || '').trim();
  if (!body) return res.status(400).json({ error: 'Message cannot be empty' });
  const info = db.prepare(`
    INSERT INTO messages (sender_id, recipient_id, body, is_read) VALUES (?, ?, ?, 0)
  `).run(req.user.id, contactId, body);
  db.prepare(`
    INSERT INTO notifications (user_id, title, body, link_module, is_read)
    VALUES (?, ?, ?, 'chatbox', 0)
  `).run(contactId, `Message from ${req.user.full_name}`, body.slice(0, 90));
  const msg = db.prepare(`
    SELECT m.*, u.full_name as sender_name FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?
  `).get(info.lastInsertRowid);
  res.status(201).json({ message: msg });
});

// ==================== ADMIN OVERVIEW ====================
app.get('/api/admin/overview', requireAuth, requireRole('admin', 'teacher'), (_req, res) => {
  const students = db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'student'`).get().c;
  const teachers = db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'teacher'`).get().c;
  const feeTotals = db.prepare(`SELECT COALESCE(SUM(amount),0) as total, COALESCE(SUM(paid_amount),0) as paid FROM fees`).get();
  const activeLoans = db.prepare(`SELECT COUNT(*) as c FROM book_loans WHERE status = 'borrowed'`).get().c;
  const eventsCount = db.prepare(`SELECT COUNT(*) as c FROM events`).get().c;
  const noticesCount = db.prepare(`SELECT COUNT(*) as c FROM notices`).get().c;
  const recentPayments = db.prepare(`
    SELECT p.*, u.full_name as student_name, f.title as fee_title
    FROM payments p JOIN users u ON u.id = p.student_id JOIN fees f ON f.id = p.fee_id
    ORDER BY p.paid_at DESC LIMIT 8
  `).all();
  res.json({ students, teachers, feeTotals, activeLoans, eventsCount, noticesCount, recentPayments });
});

// ==================== CONTINUOUS ASSESSMENT REPORT CARDS ====================
app.get('/api/report-cards/settings', requireAuth, (_req, res) => {
  res.json({ settings: getReportSettings() });
});

app.put('/api/report-cards/settings', requireAuth, requireRole('admin', 'teacher'), (req, res) => {
  const b = req.body || {};
  const cur = getReportSettings();
  db.prepare(`
    UPDATE report_card_settings
    SET team_label = ?,
        year_label = ?,
        max_assignment = ?,
        max_ca1 = ?,
        max_ca2 = ?,
        max_exam = ?,
        max_total = ?,
        next_term_begins = ?,
        enable_ranking = ?,
        show_grade_in_remarks = ?,
        subjects_json = ?,
        font_family = ?,
        page_margin_pt = ?,
        updated_at = datetime('now')
    WHERE id = 1
  `).run(
    (b.team_label ?? cur.team_label).trim().toUpperCase(),
    (b.year_label ?? cur.year_label).trim(),
    Number(b.max_assignment ?? cur.max_assignment),
    Number(b.max_ca1 ?? cur.max_ca1),
    Number(b.max_ca2 ?? cur.max_ca2),
    Number(b.max_exam ?? cur.max_exam),
    Number(b.max_total ?? cur.max_total),
    (b.next_term_begins ?? cur.next_term_begins).trim(),
    b.enable_ranking === undefined ? (cur.enable_ranking ? 1 : 0) : (b.enable_ranking ? 1 : 0),
    b.show_grade_in_remarks === undefined ? (cur.show_grade_in_remarks ? 1 : 0) : (b.show_grade_in_remarks ? 1 : 0),
    JSON.stringify(Array.isArray(b.subjects) && b.subjects.length ? b.subjects : cur.subjects),
    b.font_family === 'Times-Roman' ? 'Times-Roman' : 'Helvetica',
    Math.min(34, Math.max(18, Number(b.page_margin_pt ?? cur.page_margin_pt))),
  );
  res.json({ settings: getReportSettings() });
});

app.get('/api/report-cards/student/:studentId', requireAuth, (req, res) => {
  const studentId = Number(req.params.studentId);
  const term = req.query.term || 'Second Term 2026';

  if (req.user.role === 'student' && req.user.id !== studentId) {
    return res.status(403).json({ error: 'Students can only view their own report card' });
  }

  const payload = buildReportCardPayload(studentId, term);
  if (!payload) return res.status(404).json({ error: 'Student not found' });

  if (req.user.role === 'student' && !payload.card.published) {
    return res.status(403).json({ error: 'This report card has not been published yet' });
  }

  res.json(payload);
});

app.put('/api/report-cards/student/:studentId', requireAuth, (req, res) => {
  const studentId = Number(req.params.studentId);
  const b = req.body || {};
  const term = b.term || 'Second Term 2026';

  if (req.user.role === 'student') {
    if (req.user.id !== studentId) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    // Students/Parents on student portal may only update parent comment & signature
    const card = getOrEnsureReportCard(studentId, term);
    db.prepare(`
      UPDATE report_cards
      SET parent_comment = ?, parent_sign = ?, updated_at = datetime('now'), updated_by = ?
      WHERE id = ?
    `).run(b.parent_comment ?? card.parent_comment, b.parent_sign ?? card.parent_sign, req.user.id, card.id);
    return res.json(buildReportCardPayload(studentId, term));
  }

  const card = getOrEnsureReportCard(studentId, term);
  if (!card) return res.status(404).json({ error: 'Student not found' });

  const isAdmin = req.user.role === 'admin';
  const settings = getReportSettings();

  db.prepare(`
    UPDATE report_cards
    SET academic_year = ?,
        class_label = ?,
        team_label = ?,
        times_opened = ?,
        times_present = ?,
        times_absent = ?,
        att_regular = ?,
        att_irregular = ?,
        att_punctual = ?,
        att_late = ?,
        psychomotor_json = ?,
        effective_traits_json = ?,
        sports_json = ?,
        class_teacher_comment = ?,
        class_teacher_sign = ?,
        head_teacher_comment = ?,
        head_teacher_sign = ?,
        parent_comment = ?,
        parent_sign = ?,
        next_term_begins = ?,
        published = ?,
        updated_at = datetime('now'),
        updated_by = ?
    WHERE id = ?
  `).run(
    b.academic_year ?? card.academic_year,
    b.class_label ?? card.class_label,
    (b.team_label ?? card.team_label ?? settings.team_label).toUpperCase(),
    b.times_opened === '' || b.times_opened === null || b.times_opened === undefined ? null : Number(b.times_opened),
    b.times_present === '' || b.times_present === null || b.times_present === undefined ? null : Number(b.times_present),
    b.times_absent === '' || b.times_absent === null || b.times_absent === undefined ? null : Number(b.times_absent),
    b.att_regular ?? card.att_regular,
    b.att_irregular ?? card.att_irregular,
    b.att_punctual ?? card.att_punctual,
    b.att_late ?? card.att_late,
    JSON.stringify(b.psychomotor ?? {}),
    JSON.stringify(b.effective_traits ?? {}),
    JSON.stringify(Array.isArray(b.sports) ? b.sports : []),
    b.class_teacher_comment ?? card.class_teacher_comment,
    b.class_teacher_sign ?? card.class_teacher_sign,
    isAdmin ? (b.head_teacher_comment ?? card.head_teacher_comment) : card.head_teacher_comment,
    isAdmin ? (b.head_teacher_sign ?? card.head_teacher_sign) : card.head_teacher_sign,
    b.parent_comment ?? card.parent_comment,
    b.parent_sign ?? card.parent_sign,
    b.next_term_begins ?? card.next_term_begins,
    b.published === undefined ? card.published : (b.published ? 1 : 0),
    req.user.id,
    card.id
  );

  if (Array.isArray(b.scores)) {
    const upsertScore = db.prepare(`
      INSERT INTO report_card_scores (
        report_card_id, subject_order, subject_name,
        assignment, ca1, ca2, exam, total, average, grade_letter, teacher_remark
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(report_card_id, subject_order)
      DO UPDATE SET
        subject_name = excluded.subject_name,
        assignment = excluded.assignment,
        ca1 = excluded.ca1,
        ca2 = excluded.ca2,
        exam = excluded.exam,
        total = excluded.total,
        average = excluded.average,
        grade_letter = excluded.grade_letter,
        teacher_remark = excluded.teacher_remark
    `);

    const toNumOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

    b.scores.forEach((sc, idx) => {
      const a = toNumOrNull(sc.assignment);
      const c1 = toNumOrNull(sc.ca1);
      const c2 = toNumOrNull(sc.ca2);
      const ex = toNumOrNull(sc.exam);
      const hasAny = a !== null || c1 !== null || c2 !== null || ex !== null;
      const tot = hasAny ? (a || 0) + (c1 || 0) + (c2 || 0) + (ex || 0) : null;
      const scaled = tot !== null && settings.max_total > 0 ? (tot / settings.max_total) * 100 : 0;
      const g = tot !== null && (sc.subject_name || '').trim() ? computeGrade(scaled).letter : null;

      upsertScore.run(
        card.id,
        sc.subject_order ?? idx,
        (sc.subject_name || '').trim(),
        a !== null ? Math.min(settings.max_assignment, Math.max(0, a)) : null,
        c1 !== null ? Math.min(settings.max_ca1, Math.max(0, c1)) : null,
        c2 !== null ? Math.min(settings.max_ca2, Math.max(0, c2)) : null,
        ex !== null ? Math.min(settings.max_exam, Math.max(0, ex)) : null,
        tot,
        tot,
        g,
        sc.teacher_remark || ''
      );
    });
  }

  res.json(buildReportCardPayload(studentId, term));
});

app.post('/api/report-cards/student/:studentId/sync-attendance', requireAuth, requireRole('teacher', 'admin'), (req, res) => {
  const studentId = Number(req.params.studentId);
  const term = req.body?.term || 'Second Term 2026';
  const card = getOrEnsureReportCard(studentId, term);
  if (!card) return res.status(404).json({ error: 'Student not found' });

  const att = db.prepare(`
    SELECT COUNT(*) as opened,
           SUM(CASE WHEN status IN ('present','late') THEN 1 ELSE 0 END) as present,
           SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent,
           SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late
    FROM attendance WHERE student_id = ?
  `).get(studentId);

  db.prepare(`
    UPDATE report_cards
    SET times_opened = ?, times_present = ?, times_absent = ?,
        att_regular = ?, att_irregular = ?, att_punctual = ?, att_late = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    att.opened || 0,
    att.present || 0,
    att.absent || 0,
    att.absent <= 1 ? 'Yes' : 'Fair',
    att.absent >= 3 ? 'Yes' : '-',
    att.late <= 1 ? 'Yes' : 'Fair',
    att.late >= 2 ? `${att.late}x` : '-',
    card.id
  );

  res.json(buildReportCardPayload(studentId, term));
});

app.get('/api/report-cards/pdf/student/:studentId', requireAuth, async (req, res) => {
  try {
    const studentId = Number(req.params.studentId);
    const term = req.query.term || 'Second Term 2026';

    if (req.user.role === 'student' && req.user.id !== studentId) {
      return res.status(403).json({ error: 'Students can only download their own report card' });
    }

    const payload = buildReportCardPayload(studentId, term);
    if (!payload) return res.status(404).json({ error: 'Student not found' });

    if (req.user.role === 'student' && !payload.card.published) {
      return res.status(403).json({ error: 'This report card has not been published yet' });
    }

    const buf = await createReportCardPdfBuffer([payload]);
    const safeName = payload.student.full_name.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const filename = `Report_Card_${safeName}_${term.replace(/\s+/g, '_')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buf);
  } catch (err) {
    console.error('PDF generation failed:', err);
    res.status(500).json({ error: 'Failed to generate report card PDF' });
  }
});

app.get('/api/report-cards/pdf/class', requireAuth, requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const gradeLevel = req.query.grade_level || 'SS 2A';
    const term = req.query.term || 'Second Term 2026';
    const students = gradeLevel && gradeLevel !== 'All'
      ? db.prepare(`SELECT id FROM users WHERE role = 'student' AND grade_level = ? ORDER BY full_name ASC`).all(gradeLevel)
      : db.prepare(`SELECT id FROM users WHERE role = 'student' ORDER BY grade_level ASC, full_name ASC`).all();

    if (!students.length) return res.status(404).json({ error: 'No students found for this class' });

    const reports = students.map(s => buildReportCardPayload(s.id, term)).filter(Boolean);
    const buf = await createReportCardPdfBuffer(reports);
    const filename = `All_Report_Cards_${gradeLevel.replace(/\s+/g, '_')}_${term.replace(/\s+/g, '_')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buf);
  } catch (err) {
    console.error('Batch PDF error:', err);
    res.status(500).json({ error: 'Failed to generate class report cards PDF' });
  }
});

app.get('/api/report-cards/pdf/result-sheet', requireAuth, requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const gradeLevel = req.query.grade_level || 'SS 2A';
    const term = req.query.term || 'Second Term 2026';
    const sheet = buildClassResultSheet(gradeLevel, term);
    const buf = await createClassResultSheetPdfBuffer(sheet);
    const filename = `Class_Result_Sheet_${gradeLevel.replace(/\s+/g, '_')}_${term.replace(/\s+/g, '_')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buf);
  } catch (err) {
    console.error('Result sheet PDF error:', err);
    res.status(500).json({ error: 'Failed to generate class result sheet PDF' });
  }
});

// Serve built frontend static assets
const distDir = path.join(__dirname, '..', 'dist');
const publicDir = path.join(__dirname, '..', 'public');
if (fs.existsSync(publicDir)) app.use(express.static(publicDir));
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API endpoint not found' });
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`GOODNESS ACADEMY server running on http://localhost:${PORT}`);
});
