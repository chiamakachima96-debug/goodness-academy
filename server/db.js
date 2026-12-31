import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

export const dbPath = path.join(dataDir, 'goodness_academy.sqlite');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function computeGrade(total) {
  if (total >= 80) return { letter: 'A1', remark: 'Excellent' };
  if (total >= 70) return { letter: 'B2', remark: 'Very Good' };
  if (total >= 65) return { letter: 'B3', remark: 'Good' };
  if (total >= 60) return { letter: 'C4', remark: 'Credit' };
  if (total >= 55) return { letter: 'C5', remark: 'Credit' };
  if (total >= 50) return { letter: 'C6', remark: 'Credit' };
  if (total >= 45) return { letter: 'D7', remark: 'Pass' };
  if (total >= 40) return { letter: 'E8', remark: 'Fair' };
  return { letter: 'F9', remark: 'Needs Improvement' };
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'teacher', 'admin')),
      student_id TEXT,
      grade_level TEXT,
      phone TEXT,
      address TEXT,
      guardian_name TEXT,
      guardian_phone TEXT,
      dob TEXT,
      avatar_url TEXT,
      department TEXT,
      title TEXT,
      bio TEXT,
      house TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      event_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      location TEXT NOT NULL,
      category TEXT DEFAULT 'Academic',
      status TEXT DEFAULT 'Upcoming',
      created_by INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('present', 'absent', 'late', 'excused')),
      subject TEXT DEFAULT 'Daily Roll Call',
      remarks TEXT,
      marked_by INTEGER,
      UNIQUE(student_id, date, subject),
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (marked_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      term TEXT NOT NULL,
      score_ca REAL NOT NULL DEFAULT 0,
      score_exam REAL NOT NULL DEFAULT 0,
      total_score REAL NOT NULL DEFAULT 0,
      grade_letter TEXT NOT NULL,
      remark TEXT,
      teacher_id INTEGER,
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(student_id, subject, term),
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS fees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      term TEXT NOT NULL,
      category TEXT DEFAULT 'Tuition',
      amount REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('paid', 'partial', 'pending')),
      receipt_no TEXT,
      paid_at TEXT,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fee_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      method TEXT NOT NULL,
      reference TEXT NOT NULL,
      paid_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (fee_id) REFERENCES fees(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT DEFAULT 'General',
      priority TEXT DEFAULT 'normal',
      is_new INTEGER DEFAULT 1,
      author_name TEXT NOT NULL,
      author_id INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notice_reads (
      notice_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      read_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (notice_id, user_id),
      FOREIGN KEY (notice_id) REFERENCES notices(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      grade_level TEXT NOT NULL,
      due_date TEXT NOT NULL,
      max_score INTEGER DEFAULT 100,
      teacher_id INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      attachment_name TEXT,
      submitted_at TEXT DEFAULT (datetime('now')),
      score REAL,
      feedback TEXT,
      status TEXT DEFAULT 'submitted',
      UNIQUE(assignment_id, student_id),
      FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subject TEXT NOT NULL,
      grade_level TEXT NOT NULL,
      exam_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      room TEXT NOT NULL,
      term TEXT NOT NULL,
      syllabus TEXT,
      status TEXT DEFAULT 'Scheduled',
      result_published INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS library_books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT,
      category TEXT NOT NULL,
      shelf TEXT,
      available_copies INTEGER NOT NULL DEFAULT 1,
      total_copies INTEGER NOT NULL DEFAULT 1,
      cover_color TEXT DEFAULT '#5E35D1',
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS book_loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      borrowed_at TEXT DEFAULT (datetime('now')),
      due_date TEXT NOT NULL,
      returned_at TEXT,
      status TEXT DEFAULT 'borrowed',
      FOREIGN KEY (book_id) REFERENCES library_books(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS gallery_albums (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT,
      cover_url TEXT NOT NULL,
      event_date TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gallery_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      album_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      image_url TEXT NOT NULL,
      caption TEXT,
      uploaded_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (album_id) REFERENCES gallery_albums(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      recipient_id INTEGER NOT NULL,
      body TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link_module TEXT DEFAULT 'notices',
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  const count = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (count === 0) {
    seedDatabase();
  }
}

function seedDatabase() {
  const insertUser = db.prepare(`
    INSERT INTO users (
      full_name, email, password_hash, role, student_id, grade_level,
      phone, address, guardian_name, guardian_phone, dob, avatar_url,
      department, title, bio, house
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const studentPass = hashPassword('Student123!');
  const teacherPass = hashPassword('Teacher123!');
  const adminPass = hashPassword('Admin123!');

  // Admin
  const adminId = insertUser.run(
    'Dr. Ibrahim Musa',
    'admin@goodnessacademy.edu.ng',
    adminPass,
    'admin',
    'GA-ADM-0001',
    'All Classes',
    '+234 803 412 8800',
    '14 Unity Crescent, Victoria Island, Lagos',
    null,
    null,
    '1974-03-19',
    null,
    'Administration',
    'Principal & Head of School',
    'Leading GOODNESS ACADEMY toward academic excellence, character, and modern STEM innovation for over 18 years.',
    null
  ).lastInsertRowid;

  // Teachers / Staff
  const funkeId = insertUser.run(
    'Mrs. Funke Okafor',
    'funke.okafor@goodnessacademy.edu.ng',
    teacherPass,
    'teacher',
    'GA-STF-0102',
    'SS 2A',
    '+234 802 554 1120',
    '8 Admiralty Way, Lekki Phase 1, Lagos',
    null,
    null,
    '1985-07-11',
    null,
    'Mathematics',
    'Senior Mathematics & Further Maths Teacher',
    'Passionate about turning abstract calculus and geometry into intuitive visual problem solving.',
    'Sapphire'
  ).lastInsertRowid;

  const chukwudiId = insertUser.run(
    'Mr. Chukwudi Eze',
    'chukwudi.eze@goodnessacademy.edu.ng',
    teacherPass,
    'teacher',
    'GA-STF-0105',
    'SS 2A',
    '+234 809 301 7742',
    '22 Herbert Macaulay Way, Yaba, Lagos',
    null,
    null,
    '1988-11-04',
    null,
    'Sciences',
    'Head of Physics & Robotics Club',
    'Mentoring students in solar robotics, applied mechanics, and national STEM competitions.',
    'Emerald'
  ).lastInsertRowid;

  const aminaId = insertUser.run(
    'Mrs. Amina Bello',
    'amina.bello@goodnessacademy.edu.ng',
    teacherPass,
    'teacher',
    'GA-STF-0108',
    'SS 2A',
    '+234 805 612 9084',
    '5 Bourdillon Road, Ikoyi, Lagos',
    null,
    null,
    '1987-01-25',
    null,
    'Humanities',
    'English Language & Literature Lead',
    'Building confident speakers, debaters, and thoughtful writers across senior secondary classes.',
    'Amber'
  ).lastInsertRowid;

  const emekaId = insertUser.run(
    'Mr. Emeka Okonkwo',
    'emeka.okonkwo@goodnessacademy.edu.ng',
    teacherPass,
    'teacher',
    'GA-STF-0111',
    'SS 2A',
    '+234 818 220 3411',
    '11 Allen Avenue, Ikeja, Lagos',
    null,
    null,
    '1983-09-14',
    null,
    'Sciences',
    'Chemistry & Laboratory Coordinator',
    'Overseeing practical organic chemistry, safety protocols, and WAEC lab preparation.',
    'Ruby'
  ).lastInsertRowid;

  const graceId = insertUser.run(
    'Miss Grace Danjuma',
    'grace.danjuma@goodnessacademy.edu.ng',
    teacherPass,
    'teacher',
    'GA-STF-0114',
    'SS 2A',
    '+234 806 894 5532',
    '3 Freedom Way, Lekki, Lagos',
    null,
    null,
    '1993-05-02',
    null,
    'Technology',
    'ICT & Coding Instructor',
    'Teaching Python, web fundamentals, and digital citizenship in the Goodness Innovation Lab.',
    'Sapphire'
  ).lastInsertRowid;

  const seunId = insertUser.run(
    'Mr. Oluwaseun Ajayi',
    'oluwaseun.ajayi@goodnessacademy.edu.ng',
    teacherPass,
    'teacher',
    'GA-STF-0119',
    'SS 1B',
    '+234 803 778 9910',
    '19 Bode Thomas Street, Surulere, Lagos',
    null,
    null,
    '1986-04-18',
    null,
    'Sciences',
    'Biology & Health Science Teacher',
    'Helping learners connect cellular biology and environmental stewardship to everyday life.',
    'Emerald'
  ).lastInsertRowid;

  const ngoziId = insertUser.run(
    'Mrs. Ngozi Umeh',
    'ngozi.umeh@goodnessacademy.edu.ng',
    teacherPass,
    'teacher',
    'GA-STF-0123',
    'All Classes',
    '+234 802 910 6624',
    '7 Glover Road, Ikoyi, Lagos',
    null,
    null,
    '1982-12-09',
    null,
    'Student Affairs',
    'Guidance Counselor & Welfare Lead',
    'Supporting academic planning, university readiness, and student wellbeing.',
    'Amber'
  ).lastInsertRowid;

  // Students
  const alexId = insertUser.run(
    'Alex Adeyemi',
    'alex@goodnessacademy.edu.ng',
    studentPass,
    'student',
    'GA-2026-0142',
    'SS 2A',
    '+234 812 440 2198',
    '16 Chevron Drive, Lekki, Lagos',
    'Mr. Babatunde Adeyemi',
    '+234 803 440 2100',
    '2010-06-15',
    '/images/student-avatar.jpg',
    'Science Stream',
    'Class Prefect — SS 2A',
    'Aspiring aerospace & renewable energy engineer. Captain of the Goodness Robotics Club.',
    'Sapphire'
  ).lastInsertRowid;

  const chidinmaId = insertUser.run(
    'Chidinma Nwosu',
    'chidinma@goodnessacademy.edu.ng',
    studentPass,
    'student',
    'GA-2026-0145',
    'SS 2A',
    '+234 814 332 8821',
    '9 Isaac John Street, GRA Ikeja, Lagos',
    'Mrs. Ifeoma Nwosu',
    '+234 809 332 8800',
    '2010-02-22',
    null,
    'Science Stream',
    'Science Society Secretary',
    'Passionate about biotechnology, debate, and violin.',
    'Emerald'
  ).lastInsertRowid;

  const sadiqId = insertUser.run(
    'Sadiq Abdullahi',
    'sadiq@goodnessacademy.edu.ng',
    studentPass,
    'student',
    'GA-2026-0149',
    'SS 2A',
    '+234 807 219 4501',
    '42 Banana Island Link, Ikoyi, Lagos',
    'Alh. Yusuf Abdullahi',
    '+234 803 219 4500',
    '2009-10-08',
    null,
    'Science Stream',
    'Athletics Captain',
    'Varsity 400m relay sprinter and avid chess player.',
    'Amber'
  ).lastInsertRowid;

  const toluId = insertUser.run(
    'Toluwani Balogun',
    'toluwani@goodnessacademy.edu.ng',
    studentPass,
    'student',
    'GA-2026-0211',
    'SS 1B',
    '+234 810 665 3309',
    '12 Magodo Brooks Estate, Lagos',
    'Mrs. Kemi Balogun',
    '+234 802 665 3300',
    '2011-04-30',
    null,
    'Commercial & Tech',
    'ICT Club Lead',
    'Interested in software engineering, design, and economics.',
    'Ruby'
  ).lastInsertRowid;

  // Events
  const insertEvent = db.prepare(`
    INSERT INTO events (title, description, event_date, start_time, end_time, location, category, status, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertEvent.run(
    'Science Exhibition',
    'Annual showcase featuring solar robotics, water purification prototypes, and live chemistry demonstrations by SS 1–SS 3 learners.',
    '2027-05-24',
    '10:00 AM',
    '01:00 PM',
    'School Auditorium',
    'Academic',
    'Upcoming',
    chukwudiId
  );
  insertEvent.run(
    'PTM Meeting',
    'Second Term Parent–Teacher Meeting to review mid-term performance, attendance progress, and WAEC preparation milestones.',
    '2027-05-28',
    '02:00 PM',
    '04:00 PM',
    'Room 204',
    'Community',
    'Upcoming',
    adminId
  );
  insertEvent.run(
    'Inter-House Sports Day',
    'Sapphire, Emerald, Amber, and Ruby houses compete in track relays, long jump, football finals, and march past.',
    '2027-06-05',
    '08:30 AM',
    '03:30 PM',
    'Main Athletics Field',
    'Sports',
    'Upcoming',
    sadiqId
  );
  insertEvent.run(
    'ICT & Coding Hackathon',
    'A full-day team challenge building community web apps in the newly upgraded Innovation Computer Lab.',
    '2027-06-12',
    '09:00 AM',
    '04:00 PM',
    'ICT Innovation Lab',
    'Technology',
    'Upcoming',
    graceId
  );
  insertEvent.run(
    'Literary & Debate Finals',
    'Inter-class parliamentary debate finals on renewable energy and digital literacy in African education.',
    '2027-06-18',
    '11:00 AM',
    '01:30 PM',
    'Assembly Hall',
    'Culture',
    'Upcoming',
    aminaId
  );
  insertEvent.run(
    'Prize Giving & Speech Day',
    'Celebrating top academic achievers, outstanding attendance, leadership awards, and graduating prefects.',
    '2027-07-02',
    '10:00 AM',
    '02:00 PM',
    'Main Auditorium',
    'Ceremony',
    'Upcoming',
    adminId
  );

  // Attendance (past ~25 school days for Alex + classmates)
  const insertAtt = db.prepare(`
    INSERT INTO attendance (student_id, date, status, subject, remarks, marked_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const attDates = [
    ['2026-11-16', 'present', ''],
    ['2026-11-17', 'present', ''],
    ['2026-11-18', 'present', ''],
    ['2026-11-19', 'late', 'Traffic along Lekki-Epe'],
    ['2026-11-20', 'present', ''],
    ['2026-11-23', 'present', ''],
    ['2026-11-24', 'present', ''],
    ['2026-11-25', 'present', ''],
    ['2026-11-26', 'present', ''],
    ['2026-11-27', 'present', ''],
    ['2026-11-30', 'present', ''],
    ['2026-12-01', 'present', ''],
    ['2026-12-02', 'excused', 'Regional Robotics Quiz'],
    ['2026-12-03', 'present', ''],
    ['2026-12-04', 'present', ''],
    ['2026-12-07', 'present', ''],
    ['2026-12-08', 'present', ''],
    ['2026-12-09', 'present', ''],
    ['2026-12-10', 'present', ''],
    ['2026-12-11', 'present', ''],
    ['2026-12-14', 'present', ''],
    ['2026-12-15', 'present', ''],
    ['2026-12-16', 'absent', 'Mild flu reported by parent'],
    ['2026-12-17', 'present', ''],
    ['2026-12-18', 'present', ''],
    ['2026-12-21', 'present', ''],
    ['2026-12-22', 'present', ''],
    ['2026-12-23', 'present', ''],
  ];
  for (const [d, status, remark] of attDates) {
    insertAtt.run(alexId, d, status, 'Daily Roll Call', remark || null, funkeId);
    insertAtt.run(chidinmaId, d, d === '2026-12-09' ? 'late' : 'present', 'Daily Roll Call', null, funkeId);
    insertAtt.run(sadiqId, d, d === '2026-12-03' ? 'absent' : 'present', 'Daily Roll Call', null, funkeId);
    insertAtt.run(toluId, d, 'present', 'Daily Roll Call', null, seunId);
  }

  // Grades (First Term + Second Term)
  const insertGrade = db.prepare(`
    INSERT INTO grades (student_id, subject, term, score_ca, score_exam, total_score, grade_letter, remark, teacher_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const alexGradesT2 = [
    ['Mathematics', 28, 63, funkeId],
    ['Further Mathematics', 26, 58, funkeId],
    ['Physics', 27, 60, chukwudiId],
    ['Chemistry', 25, 55, emekaId],
    ['English Language', 26, 54, aminaId],
    ['Biology', 24, 52, seunId],
    ['Computer Science', 29, 66, graceId],
    ['Civic Education', 27, 56, ngoziId],
  ];
  for (const [subj, ca, exam, tid] of alexGradesT2) {
    const total = ca + exam;
    const g = computeGrade(total);
    insertGrade.run(alexId, subj, 'Second Term 2026', ca, exam, total, g.letter, g.remark, tid);
  }
  const alexGradesT1 = [
    ['Mathematics', 26, 59, funkeId],
    ['Further Mathematics', 24, 53, funkeId],
    ['Physics', 25, 57, chukwudiId],
    ['Chemistry', 24, 51, emekaId],
    ['English Language', 25, 52, aminaId],
    ['Biology', 23, 50, seunId],
    ['Computer Science', 28, 62, graceId],
    ['Civic Education', 26, 55, ngoziId],
  ];
  for (const [subj, ca, exam, tid] of alexGradesT1) {
    const total = ca + exam;
    const g = computeGrade(total);
    insertGrade.run(alexId, subj, 'First Term 2026', ca, exam, total, g.letter, g.remark, tid);
  }
  // Classmates' grades for Teacher/Admin management view
  for (const [sid, offset] of [[chidinmaId, 2], [sadiqId, -7], [toluId, -4]]) {
    for (const [subj, ca, exam, tid] of alexGradesT2.slice(0, 6)) {
      const nca = Math.min(30, Math.max(12, ca + offset));
      const nexam = Math.min(70, Math.max(28, exam + offset));
      const total = nca + nexam;
      const g = computeGrade(total);
      insertGrade.run(sid, subj, 'Second Term 2026', nca, nexam, total, g.letter, g.remark, tid);
    }
  }

  // Fees & Payments (₦ Nigerian Naira)
  const insertFee = db.prepare(`
    INSERT INTO fees (student_id, title, term, category, amount, paid_amount, due_date, status, receipt_no, paid_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertPayment = db.prepare(`
    INSERT INTO payments (fee_id, student_id, amount, method, reference, paid_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const f1 = insertFee.run(alexId, 'Second Term Tuition Fee', 'Second Term 2026', 'Tuition', 285000, 285000, '2026-10-15', 'paid', 'GA-REC-2026-8841', '2026-10-08 09:42:00').lastInsertRowid;
  insertPayment.run(f1, alexId, 285000, 'Bank Transfer', 'TXN-GTB-9041822', '2026-10-08 09:42:00');

  const f2 = insertFee.run(alexId, 'Science Lab & Robotics Levy', 'Second Term 2026', 'Laboratory', 35000, 35000, '2026-10-25', 'paid', 'GA-REC-2026-8910', '2026-10-20 14:15:00').lastInsertRowid;
  insertPayment.run(f2, alexId, 35000, 'Card Payment', 'TXN-PSK-7741209', '2026-10-20 14:15:00');

  const f3 = insertFee.run(alexId, 'ICT & Digital Library Access', 'Second Term 2026', 'Technology', 25000, 15000, '2027-01-15', 'partial', 'GA-REC-2026-9014', '2026-12-01 11:05:00').lastInsertRowid;
  insertPayment.run(f3, alexId, 15000, 'Bank Transfer', 'TXN-ACC-3391044', '2026-12-01 11:05:00');

  insertFee.run(alexId, 'Inter-House Sports & Uniform Kit', 'Second Term 2026', 'Activities', 18000, 0, '2027-01-30', 'pending', null, null);
  insertFee.run(alexId, 'First Term Tuition & Boarding', 'First Term 2026', 'Tuition', 285000, 285000, '2026-07-10', 'paid', 'GA-REC-2026-7102', '2026-07-03 10:20:00');

  insertFee.run(chidinmaId, 'Second Term Tuition Fee', 'Second Term 2026', 'Tuition', 285000, 285000, '2026-10-15', 'paid', 'GA-REC-2026-8845', '2026-10-11 08:30:00');
  insertFee.run(sadiqId, 'Second Term Tuition Fee', 'Second Term 2026', 'Tuition', 285000, 180000, '2026-10-15', 'partial', 'GA-REC-2026-8892', '2026-10-14 15:40:00');
  insertFee.run(toluId, 'Second Term Tuition Fee', 'Second Term 2026', 'Tuition', 265000, 0, '2026-10-15', 'pending', null, null);

  // Notices
  const insertNotice = db.prepare(`
    INSERT INTO notices (title, body, category, priority, is_new, author_name, author_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertNotice.run(
    'Second Term Science Exhibition Registration Open',
    'Teams of 2–4 students from JSS 3 to SS 3 may now register their solar, robotics, or environmental science prototypes with Mr. Chukwudi Eze before May 10. Top three projects represent GOODNESS ACADEMY at the Lagos State STEM Fair.',
    'Academic',
    'high',
    1,
    'Dr. Ibrahim Musa',
    adminId,
    '2026-12-23 09:00:00'
  );
  insertNotice.run(
    'Resumption & Mid-Term Exam Timetable Published',
    'The official Second Term mid-term examination timetable is now live in the Exams module. Students are advised to bring mathematical sets, approved non-programmable calculators, and arrive 20 minutes before each paper.',
    'Exams',
    'high',
    1,
    'Mrs. Funke Okafor',
    funkeId,
    '2026-12-21 13:30:00'
  );
  insertNotice.run(
    'Library Extended Study Hours for Senior Classes',
    'Starting next week, the Main Library will remain open until 6:00 PM on Tuesdays and Thursdays to support quiet revision and group research. Free e-book access is available via your portal login.',
    'Library',
    'normal',
    1,
    'Mrs. Ngozi Umeh',
    ngoziId,
    '2026-12-19 10:15:00'
  );
  insertNotice.run(
    'Inter-House Sports Jersey Fitting Schedule',
    'Sapphire and Emerald house members will complete jersey sizing on Wednesday during break in the Sports Pavilion. Amber and Ruby houses follow on Thursday.',
    'Sports',
    'normal',
    0,
    'Mr. Oluwaseun Ajayi',
    seunId,
    '2026-12-14 08:45:00'
  );
  insertNotice.run(
    'School Bus Route B Timing Update',
    'Route B (Lekki–Chevron–Ajah) morning pickup now departs 10 minutes earlier at 6:40 AM to ensure timely arrival for morning assembly at 7:45 AM.',
    'Transport',
    'normal',
    0,
    'Dr. Ibrahim Musa',
    adminId,
    '2026-12-10 16:00:00'
  );

  // Assignments
  const insertAssign = db.prepare(`
    INSERT INTO assignments (title, subject, description, grade_level, due_date, max_score, teacher_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const a1 = insertAssign.run(
    'Quadratic Graphs & Turning Points Worksheet',
    'Mathematics',
    'Solve problems 1–10 on pages 142–144. Plot each parabola neatly, clearly label the vertex, axis of symmetry, and y-intercept.',
    'SS 2A',
    '2027-01-08',
    100,
    funkeId
  ).lastInsertRowid;
  const a2 = insertAssign.run(
    'Solar Panel Efficiency Lab Report',
    'Physics',
    'Write a concise 2-page lab report analyzing how tilt angle (0°, 15°, 30°, 45°) affects output voltage measured during our rooftop experiment.',
    'SS 2A',
    '2027-01-11',
    50,
    chukwudiId
  ).lastInsertRowid;
  const a3 = insertAssign.run(
    'Essay: Technology & African Youth Leadership',
    'English Language',
    'Compose a well-structured argumentative essay (500–650 words) discussing how digital skills empower secondary students across Nigeria.',
    'SS 2A',
    '2027-01-05',
    100,
    aminaId
  ).lastInsertRowid;
  const a4 = insertAssign.run(
    'Build a Responsive Portfolio Card in HTML/CSS',
    'Computer Science',
    'Create a clean personal card displaying your name, favorite subject, and club using semantic HTML5 and CSS Flexbox.',
    'SS 2A',
    '2027-01-14',
    100,
    graceId
  ).lastInsertRowid;
  insertAssign.run(
    'Balancing Redox Reactions Problem Set',
    'Chemistry',
    'Balance all 8 oxidation-reduction equations using the half-equation method in acidic medium.',
    'SS 2A',
    '2027-01-16',
    40,
    emekaId
  );

  // Sample submissions
  const insertSub = db.prepare(`
    INSERT INTO submissions (assignment_id, student_id, content, attachment_name, score, feedback, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertSub.run(
    a3,
    alexId,
    'Submitted essay exploring solar-powered computer labs, peer mentorship networks, and open coding curricula for Nigerian secondary schools.',
    'alex_adeyemi_essay.pdf',
    88,
    'Compelling thesis and vivid local examples. Tighten paragraph 3 transitions for an even stronger finish!',
    'graded'
  );
  insertSub.run(
    a4,
    alexId,
    'Completed responsive HTML/CSS card with accessible contrast, hover micro-interaction, and Flexbox layout tested on mobile viewport.',
    'portfolio_card.zip',
    null,
    null,
    'submitted'
  );
  insertSub.run(
    a1,
    chidinmaId,
    'All 10 quadratic plots attached with full step-by-step completing-the-square derivations.',
    'chidinma_graphs.pdf',
    94,
    'Outstanding precision on every coordinate label!',
    'graded'
  );

  // Exams
  const insertExam = db.prepare(`
    INSERT INTO exams (title, subject, grade_level, exam_date, start_time, end_time, room, term, syllabus, status, result_published)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertExam.run('Second Term Mid-Term Exam', 'Mathematics', 'SS 2A', '2027-02-10', '09:00 AM', '11:30 AM', 'Hall A', 'Second Term 2026', 'Quadratic Equations, Simultaneous Equations, Trigonometry, Circle Theorems', 'Scheduled', 0);
  insertExam.run('Second Term Mid-Term Exam', 'Physics', 'SS 2A', '2027-02-11', '09:00 AM', '11:00 AM', 'Hall A', 'Second Term 2026', 'Vectors, Kinematics, Work-Energy-Power, Basic Optics', 'Scheduled', 0);
  insertExam.run('Second Term Mid-Term Exam', 'English Language', 'SS 2A', '2027-02-12', '09:00 AM', '11:30 AM', 'Hall B', 'Second Term 2026', 'Comprehension, Summary Writing, Essay, Lexis & Structure', 'Scheduled', 0);
  insertExam.run('Second Term Mid-Term Exam', 'Chemistry', 'SS 2A', '2027-02-15', '09:00 AM', '11:00 AM', 'Science Block 2', 'Second Term 2026', 'Chemical Equilibrium, Acids/Bases, Gas Laws, Redox Reactions', 'Scheduled', 0);
  insertExam.run('Second Term Practical', 'Computer Science', 'SS 2A', '2027-02-16', '10:00 AM', '12:00 PM', 'ICT Innovation Lab', 'Second Term 2026', 'Python Loops & Functions, HTML/CSS Layouts, Database Basics', 'Scheduled', 0);
  insertExam.run('First Term Final Exam', 'Mathematics', 'SS 2A', '2026-07-14', '09:00 AM', '11:30 AM', 'Hall A', 'First Term 2026', 'Indices, Logarithms, Sequences & Series, Sets', 'Completed', 1);
  insertExam.run('First Term Final Exam', 'Physics', 'SS 2A', '2026-07-15', '09:00 AM', '11:00 AM', 'Hall A', 'First Term 2026', 'Measurements, Motion, Forces, Heat Transfer', 'Completed', 1);

  // Library Books
  const insertBook = db.prepare(`
    INSERT INTO library_books (title, author, isbn, category, shelf, available_copies, total_copies, cover_color, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const b1 = insertBook.run('New General Mathematics SS 2', 'M.F. Macrae et al.', '978-978-808-122-4', 'Mathematics', 'A-01', 6, 8, '#5E35D1', 'Comprehensive senior secondary curriculum guide with worked examples and WAEC practice sets.').lastInsertRowid;
  const b2 = insertBook.run('Things Fall Apart', 'Chinua Achebe', '978-038-547-454-2', 'Literature', 'L-04', 9, 10, '#F58B00', 'Classic African novel exploring tradition, resilience, and change in pre-colonial Umuofia.').lastInsertRowid;
  insertBook.run('Essential Physics for Senior Secondary', 'O.E. Farinde', '978-978-145-990-1', 'Science', 'S-12', 4, 6, '#247BFF', 'Clear derivations, laboratory guides, and real-world mechanics problems for SS 1–SS 3.');
  insertBook.run('Python Crash Course', 'Eric Matthes', '978-171-850-270-3', 'Technology', 'T-03', 3, 4, '#0EA960', 'Hands-on project-based introduction to programming, data visualization, and web apps.');
  insertBook.run('Purple Hibiscus', 'Chimamanda Ngozi Adichie', '978-161-620-241-5', 'Literature', 'L-07', 5, 5, '#F05283', 'Poignant coming-of-age story set in contemporary Nigeria, widely studied for senior literature.');
  insertBook.run('Ababio New School Chemistry', 'Osei Yaw Ababio', '978-978-175-524-8', 'Science', 'S-08', 7, 9, '#10A899', 'Trusted West African chemistry textbook covering physical, inorganic, and organic modules.');
  insertBook.run('A Brief History of Time', 'Stephen Hawking', '978-055-338-016-3', 'Science', 'S-19', 2, 3, '#4DA3F5', 'Accessible exploration of black holes, relativity, spacetime, and the origins of the universe.');
  insertBook.run('Atomic Habits', 'James Clear', '978-073-521-129-2', 'Personal Growth', 'P-02', 4, 4, '#F5B700', 'Practical framework for building strong study routines and breaking unhelpful habits.');

  // Active loan for Alex
  db.prepare(`INSERT INTO book_loans (book_id, user_id, due_date, status) VALUES (?, ?, ?, ?)`).run(
    b2,
    alexId,
    '2027-01-10',
    'borrowed'
  );
  db.prepare(`UPDATE library_books SET available_copies = available_copies - 1 WHERE id = ?`).run(b2);

  // Gallery Albums & Photos
  const insertAlbum = db.prepare(`
    INSERT INTO gallery_albums (title, category, description, cover_url, event_date)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertPhoto = db.prepare(`
    INSERT INTO gallery_photos (album_id, title, image_url, caption)
    VALUES (?, ?, ?, ?)
  `);

  const gal1 = insertAlbum.run(
    'Science & Robotics Fair 2026',
    'Academics',
    'Highlights from our student-built solar rover demos and chemistry showcase in the main hall.',
    '/images/science-fair.jpg',
    '2026-11-18'
  ).lastInsertRowid;
  insertPhoto.run(gal1, 'Solar Rover Demonstration', '/images/science-fair.jpg', 'SS 2A robotics team presenting their solar-powered rover prototype to faculty judges.');
  insertPhoto.run(gal1, 'Campus Innovation Wing', '/images/campus-hero.jpg', 'Morning sunlight across the Science & Administration complex at GOODNESS ACADEMY.');

  const gal2 = insertAlbum.run(
    'Inter-House Sports Day',
    'Sports',
    'Relays, sprints, cheering house tents, and record-breaking team spirit on the main track.',
    '/images/sports-day.jpg',
    '2026-10-29'
  ).lastInsertRowid;
  insertPhoto.run(gal2, '4×100m Relay Heat', '/images/sports-day.jpg', 'Blue, Orange, and Green houses racing shoulder-to-shoulder down the home straight.');

  const gal3 = insertAlbum.run(
    'Campus & Learning Spaces',
    'Campus Life',
    'Tour our sunlit library, modern architecture, and ICT coding lab designed for focused learning.',
    '/images/campus-hero.jpg',
    '2026-09-12'
  ).lastInsertRowid;
  insertPhoto.run(gal3, 'Main Academic Complex', '/images/campus-hero.jpg', 'GOODNESS ACADEMY main courtyard, shaded walkways, and classrooms.');
  insertPhoto.run(gal3, 'Quiet Study Library', '/images/school-library.jpg', 'Group revision and digital research in the timber-ceilinged reading room.');
  insertPhoto.run(gal3, 'ICT & Coding Lab', '/images/computer-lab.jpg', 'Students collaborating on Python and web projects with Miss Grace Danjuma.');

  const gal4 = insertAlbum.run(
    'ICT & Coding Bootcamp',
    'Technology',
    'Hands-on software engineering workshops preparing students for digital careers.',
    '/images/computer-lab.jpg',
    '2026-12-04'
  ).lastInsertRowid;
  insertPhoto.run(gal4, 'Guided Debugging Session', '/images/computer-lab.jpg', 'Hands-on code review and web development lab inside the Innovation Center.');

  // Messages
  const insertMsg = db.prepare(`
    INSERT INTO messages (sender_id, recipient_id, body, is_read, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertMsg.run(funkeId, alexId, 'Hello Alex! Great improvement on your trigonometry test this week. Remember to submit your quadratic graphs worksheet before January 8.', 0, '2026-12-23 14:20:00');
  insertMsg.run(alexId, funkeId, 'Thank you, Mrs. Okafor! I am finishing graphs #8 to #10 tonight and will upload my PDF tomorrow.', 1, '2026-12-23 14:45:00');
  insertMsg.run(funkeId, alexId, 'Wonderful — let me know if you need any help sketching the vertex form on problem #9.', 0, '2026-12-23 15:02:00');

  insertMsg.run(chukwudiId, alexId, 'Hi Alex, Robotics Club meets Friday at 3:30 PM in Lab 2 to calibrate the solar sensor before the Science Exhibition.', 0, '2026-12-22 11:10:00');
  insertMsg.run(ngoziId, alexId, 'Good afternoon Alex, feel free to stop by the counseling office anytime next week for your SS 3 subject combination chat.', 1, '2026-12-20 13:05:00');
  insertMsg.run(graceId, alexId, 'Nice clean Flexbox code on your portfolio card! I will publish your grade shortly.', 1, '2026-12-24 09:15:00');

  // Notifications (3 unread for Alex, matching the reference red "3" badge!)
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title, body, link_module, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run(alexId, 'New Notice Posted', 'Second Term Science Exhibition registration is now open for SS 2A teams.', 'notices', 0, '2026-12-23 09:05:00');
  insertNotif.run(alexId, 'Message from Mrs. Okafor', 'Let me know if you need help sketching the vertex form on problem #9.', 'chatbox', 0, '2026-12-23 15:02:00');
  insertNotif.run(alexId, 'Exam Timetable Published', 'Second Term mid-term exam schedule is now available to view.', 'exams', 0, '2026-12-21 13:35:00');
  insertNotif.run(alexId, 'Assignment Graded', 'Your English essay received 88/100 from Mrs. Amina Bello.', 'assignments', 1, '2026-12-19 16:40:00');
}
