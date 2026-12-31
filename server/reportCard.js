import { db, computeGrade } from './db.js';

export const DEFAULT_SUBJECTS = [
  'English Language',
  'Phonics',
  'Verbal Reasoning',
  'Mathematics',
  'Quantitative',
  'Prevocational',
  'Basic Science & Tech',
  'Nursery Science',
  'CRK',
  'Health Habit / PHE',
  'French',
  'Handwriting',
  'Social Habit',
  'Shapes',
  'Rymes',
  'Creative Art',
  'ICT',
  'Hausa',
];

export const DEFAULT_PSYCHOMOTOR = [
  'Verbal Fluency',
  'Handwriting',
  'Drawing & Painting',
  'Sports',
  'Musical Skills',
  'Tools Handling',
];

export const DEFAULT_EFFECTIVE_TRAITS = [
  'Punctuality',
  'Politeness',
  'Honesty',
  'Leadership',
  'Reliability',
  'Neatness',
  'Relationship with other Students',
  'Emotional Stability',
  'Spirit Cooperation',
  'Helping Others',
  'Perseverance',
  'Health',
  'Attitude to Work',
  'Initiative',
  'Speaking/Handwriting',
];

export const DEFAULT_SPORTS = [
  'Club',
  'Youth',
  'Organization',
  '',
  '',
  '',
];

export const DEFAULT_AUTO_REMARKS = {
  A1: 'Excellent',
  B2: 'Very Good',
  B3: 'Good',
  C4: 'Credit',
  C5: 'Credit',
  C6: 'Fairly Good',
  D7: 'Pass',
  E8: 'Fair',
  F9: 'Needs Effort',
};

export function ordinal(n) {
  const num = Number(n);
  if (!num || num < 1) return '';
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
  switch (num % 10) {
    case 1: return `${num}st`;
    case 2: return `${num}nd`;
    case 3: return `${num}rd`;
    default: return `${num}th`;
  }
}

export function autoCommentFromAverage(avg) {
  if (avg >= 85) return 'An outstanding term result. Keep up your brilliant focus, curiosity, and exemplary leadership.';
  if (avg >= 75) return 'Very impressive academic performance across subjects. Maintain this steady momentum next term.';
  if (avg >= 65) return 'Good and consistent effort this term. With a little extra revision, distinction is well within reach.';
  if (avg >= 50) return 'A fair performance. More dedication to assignments and daily study habits is encouraged next term.';
  return 'Below expected standard. Consistent attendance, guided revision, and close support are strongly advised.';
}

export function termToTeam(term = '') {
  const lower = term.toLowerCase();
  if (lower.includes('first')) return 'FIRST';
  if (lower.includes('third')) return 'THIRD';
  return 'SECOND';
}

export function initReportCardTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS report_card_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      team_label TEXT NOT NULL DEFAULT 'SECOND',
      year_label TEXT NOT NULL DEFAULT '2026/2027',
      max_assignment REAL NOT NULL DEFAULT 20,
      max_ca1 REAL NOT NULL DEFAULT 20,
      max_ca2 REAL NOT NULL DEFAULT 20,
      max_exam REAL NOT NULL DEFAULT 40,
      max_total REAL NOT NULL DEFAULT 100,
      next_term_begins TEXT NOT NULL DEFAULT '11th January, 2027',
      enable_ranking INTEGER NOT NULL DEFAULT 1,
      show_grade_in_remarks INTEGER NOT NULL DEFAULT 1,
      subjects_json TEXT NOT NULL,
      psychomotor_json TEXT NOT NULL,
      effective_traits_json TEXT NOT NULL,
      sports_json TEXT NOT NULL,
      auto_remarks_json TEXT NOT NULL,
      font_family TEXT NOT NULL DEFAULT 'Helvetica',
      page_margin_pt REAL NOT NULL DEFAULT 24,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS report_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      term TEXT NOT NULL,
      academic_year TEXT NOT NULL DEFAULT '2026/2027',
      class_label TEXT,
      team_label TEXT,
      times_opened INTEGER,
      times_present INTEGER,
      times_absent INTEGER,
      att_regular TEXT DEFAULT '',
      att_irregular TEXT DEFAULT '',
      att_punctual TEXT DEFAULT '',
      att_late TEXT DEFAULT '',
      psychomotor_json TEXT DEFAULT '{}',
      effective_traits_json TEXT DEFAULT '{}',
      sports_json TEXT DEFAULT '[]',
      class_teacher_comment TEXT DEFAULT '',
      class_teacher_sign TEXT DEFAULT '',
      head_teacher_comment TEXT DEFAULT '',
      head_teacher_sign TEXT DEFAULT '',
      parent_comment TEXT DEFAULT '',
      parent_sign TEXT DEFAULT '',
      next_term_begins TEXT DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT DEFAULT (datetime('now')),
      updated_by INTEGER,
      UNIQUE(student_id, term),
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS report_card_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_card_id INTEGER NOT NULL,
      subject_order INTEGER NOT NULL,
      subject_name TEXT NOT NULL,
      assignment REAL,
      ca1 REAL,
      ca2 REAL,
      exam REAL,
      total REAL,
      average REAL,
      grade_letter TEXT,
      teacher_remark TEXT DEFAULT '',
      UNIQUE(report_card_id, subject_order),
      FOREIGN KEY (report_card_id) REFERENCES report_cards(id) ON DELETE CASCADE
    );
  `);

  const hasSettings = db.prepare('SELECT id FROM report_card_settings WHERE id = 1').get();
  if (!hasSettings) {
    db.prepare(`
      INSERT INTO report_card_settings (
        id, team_label, year_label, max_assignment, max_ca1, max_ca2, max_exam, max_total,
        next_term_begins, enable_ranking, show_grade_in_remarks,
        subjects_json, psychomotor_json, effective_traits_json, sports_json, auto_remarks_json
      ) VALUES (1, 'SECOND', '2026/2027', 20, 20, 20, 40, 100, '11th January, 2027', 1, 1, ?, ?, ?, ?, ?)
    `).run(
      JSON.stringify(DEFAULT_SUBJECTS),
      JSON.stringify(DEFAULT_PSYCHOMOTOR),
      JSON.stringify(DEFAULT_EFFECTIVE_TRAITS),
      JSON.stringify(DEFAULT_SPORTS),
      JSON.stringify(DEFAULT_AUTO_REMARKS)
    );
  }

  seedInitialReportCards();
}

export function getSettings() {
  const row = db.prepare('SELECT * FROM report_card_settings WHERE id = 1').get();
  if (!row) return null;
  return {
    team_label: row.team_label,
    year_label: row.year_label,
    max_assignment: Number(row.max_assignment),
    max_ca1: Number(row.max_ca1),
    max_ca2: Number(row.max_ca2),
    max_exam: Number(row.max_exam),
    max_total: Number(row.max_total),
    next_term_begins: row.next_term_begins,
    enable_ranking: Boolean(row.enable_ranking),
    show_grade_in_remarks: Boolean(row.show_grade_in_remarks),
    subjects: safeParseJson(row.subjects_json, DEFAULT_SUBJECTS),
    psychomotor: safeParseJson(row.psychomotor_json, DEFAULT_PSYCHOMOTOR),
    effective_traits: safeParseJson(row.effective_traits_json, DEFAULT_EFFECTIVE_TRAITS),
    sports: safeParseJson(row.sports_json, DEFAULT_SPORTS),
    auto_remarks: safeParseJson(row.auto_remarks_json, DEFAULT_AUTO_REMARKS),
    font_family: row.font_family || 'Helvetica',
    page_margin_pt: Number(row.page_margin_pt) || 24,
  };
}

function safeParseJson(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function seedInitialReportCards() {
  const count = db.prepare('SELECT COUNT(*) as c FROM report_cards').get().c;
  if (count > 0) return;

  const settings = getSettings();
  const term = 'Second Term 2026';
  const students = db.prepare(`SELECT * FROM users WHERE role = 'student' ORDER BY id ASC`).all();
  if (!students.length) return;

  const admin = db.prepare(`SELECT full_name FROM users WHERE role = 'admin' LIMIT 1`).get();
  const teacher = db.prepare(`SELECT full_name FROM users WHERE role = 'teacher' LIMIT 1`).get();

  const insertCard = db.prepare(`
    INSERT INTO report_cards (
      student_id, term, academic_year, class_label, team_label,
      times_opened, times_present, times_absent,
      att_regular, att_irregular, att_punctual, att_late,
      psychomotor_json, effective_traits_json, sports_json,
      class_teacher_comment, class_teacher_sign,
      head_teacher_comment, head_teacher_sign,
      parent_comment, parent_sign,
      next_term_begins, published
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const insertScore = db.prepare(`
    INSERT INTO report_card_scores (
      report_card_id, subject_order, subject_name,
      assignment, ca1, ca2, exam, total, average, grade_letter, teacher_remark
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Seed realistic scores mapped onto the official 18 subjects
  const subjectScoreTemplates = [
    [18, 17, 16, 33], // English Language
    [17, 16, 17, 31], // Phonics
    [18, 18, 17, 34], // Verbal Reasoning
    [19, 18, 19, 36], // Mathematics
    [18, 17, 18, 34], // Quantitative
    [16, 16, 15, 30], // Prevocational
    [19, 17, 18, 35], // Basic Science & Tech
    [17, 16, 17, 32], // Nursery Science
    [18, 17, 16, 33], // CRK
    [17, 17, 16, 32], // Health Habit / PHE
    [16, 15, 16, 29], // French
    [17, 17, 18, 31], // Handwriting
    [18, 17, 17, 33], // Social Habit
    [17, 16, 17, 30], // Shapes
    [18, 16, 17, 31], // Rymes
    [18, 18, 17, 33], // Creative Art
    [19, 19, 19, 37], // ICT
    [16, 15, 16, 30], // Hausa
  ];

  // Offsets per student index so positions are varied & realistic (Chidinma 1st, Alex 2nd, Sadiq 3rd, etc.)
  const offsets = [0, 1, -2, -1];

  students.forEach((student, sIdx) => {
    const att = db.prepare(`
      SELECT COUNT(*) as total,
             SUM(CASE WHEN status IN ('present','late') THEN 1 ELSE 0 END) as present,
             SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent,
             SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late
      FROM attendance WHERE student_id = ?
    `).get(student.id);

    const psychomotor = {};
    settings.psychomotor.forEach((k, i) => {
      psychomotor[k] = Math.min(5, Math.max(3, 5 - ((i + sIdx) % 2)));
    });

    const traits = {};
    settings.effective_traits.forEach((k, i) => {
      traits[k] = Math.min(5, Math.max(3, 5 - ((i + sIdx) % 3 === 0 ? 1 : 0)));
    });

    const sports = [
      { label: 'Club', rating: sIdx === 0 ? 5 : 4 },
      { label: 'Youth', rating: sIdx === 2 ? 5 : 4 },
      { label: 'Organization', rating: 4 },
      { label: '', rating: null },
      { label: '', rating: null },
      { label: '', rating: null },
    ];

    const off = offsets[sIdx % offsets.length];
    const opened = att.total || 28;
    const present = att.present || 26;
    const absent = att.absent || 1;
    const lateCount = att.late || 0;

    const cardInfo = insertCard.run(
      student.id,
      term,
      settings.year_label,
      student.grade_level || 'SS 2A',
      'SECOND',
      opened,
      present,
      absent,
      absent <= 1 ? 'Yes' : 'Fair',
      absent >= 3 ? 'Yes' : '-',
      lateCount <= 1 ? 'Yes' : 'Fair',
      lateCount >= 2 ? `${lateCount}x` : '-',
      JSON.stringify(psychomotor),
      JSON.stringify(traits),
      JSON.stringify(sports),
      sIdx === 0
        ? 'Alex is attentive, respectful, and shows exceptional strength in Mathematics, ICT, and Science.'
        : sIdx === 1
          ? 'Chidinma is an exemplary learner who consistently leads class discussions and excels in every subject.'
          : 'A dedicated student with strong potential. Consistent revision will yield even higher results next term.',
      teacher?.full_name || 'Mrs. Funke Okafor',
      'Commendable result. Keep upholding the values and academic excellence of GOODNESS ACADEMY.',
      admin?.full_name || 'Dr. Ibrahim Musa',
      '',
      student.guardian_name || '',
      settings.next_term_begins
    );

    const cardId = Number(cardInfo.lastInsertRowid);
    settings.subjects.forEach((subj, i) => {
      const base = subjectScoreTemplates[i] || [16, 16, 16, 32];
      const assignment = Math.min(20, Math.max(8, base[0] + off));
      const ca1 = Math.min(20, Math.max(8, base[1] + off));
      const ca2 = Math.min(20, Math.max(8, base[2] + off));
      const exam = Math.min(40, Math.max(18, base[3] + off));
      const total = assignment + ca1 + ca2 + exam;
      const g = computeGrade(total);
      insertScore.run(cardId, i, subj, assignment, ca1, ca2, exam, total, total, g.letter, g.remark);
    });
    // 3 blank subject rows matching the original paper card
    for (let i = settings.subjects.length; i < settings.subjects.length + 3; i++) {
      insertScore.run(cardId, i, '', null, null, null, null, null, null, null, '');
    }
  });
}

function getAttendanceDefaults(studentId) {
  const att = db.prepare(`
    SELECT COUNT(*) as opened,
           SUM(CASE WHEN status IN ('present','late') THEN 1 ELSE 0 END) as present,
           SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent,
           SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late
    FROM attendance WHERE student_id = ?
  `).get(studentId);
  return {
    opened: att?.opened || 0,
    present: att?.present || 0,
    absent: att?.absent || 0,
    late: att?.late || 0,
  };
}

export function getOrEnsureReportCard(studentId, term = 'Second Term 2026') {
  const settings = getSettings();
  let card = db.prepare('SELECT * FROM report_cards WHERE student_id = ? AND term = ?').get(studentId, term);
  if (!card) {
    const student = db.prepare('SELECT * FROM users WHERE id = ?').get(studentId);
    if (!student) return null;
    const att = getAttendanceDefaults(studentId);
    const defaultSports = settings.sports.map(label => ({ label, rating: null }));
    const info = db.prepare(`
      INSERT INTO report_cards (
        student_id, term, academic_year, class_label, team_label,
        times_opened, times_present, times_absent,
        att_regular, att_irregular, att_punctual, att_late,
        psychomotor_json, effective_traits_json, sports_json,
        next_term_begins, published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', '{}', ?, ?, 0)
    `).run(
      studentId,
      term,
      settings.year_label,
      student.grade_level || '',
      termToTeam(term) || settings.team_label,
      att.opened,
      att.present,
      att.absent,
      att.opened && att.absent <= 1 ? 'Yes' : '',
      att.absent >= 3 ? 'Yes' : '',
      att.opened && att.late <= 1 ? 'Yes' : '',
      att.late >= 2 ? `${att.late}x` : '',
      JSON.stringify(defaultSports),
      settings.next_term_begins
    );
    card = db.prepare('SELECT * FROM report_cards WHERE id = ?').get(info.lastInsertRowid);

    const insertScore = db.prepare(`
      INSERT INTO report_card_scores (
        report_card_id, subject_order, subject_name,
        assignment, ca1, ca2, exam, total, average, grade_letter, teacher_remark
      ) VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '')
    `);
    settings.subjects.forEach((subj, i) => insertScore.run(card.id, i, subj));
    for (let i = settings.subjects.length; i < settings.subjects.length + 3; i++) {
      insertScore.run(card.id, i, '');
    }
  }
  return card;
}

/**
 * Build full computed report card payload for one student & term,
 * including live attendance fallback, class size, subject positions,
 * and overall class position calculated from SQLite.
 */
export function buildReportCardPayload(studentId, term = 'Second Term 2026') {
  const settings = getSettings();
  const student = db.prepare(`
    SELECT id, full_name, email, student_id, grade_level, phone, guardian_name, guardian_phone, dob, house
    FROM users WHERE id = ?
  `).get(studentId);
  if (!student) return null;

  const card = getOrEnsureReportCard(studentId, term);
  const scores = db.prepare(`
    SELECT * FROM report_card_scores WHERE report_card_id = ? ORDER BY subject_order ASC
  `).all(card.id);

  // Determine class peers for ranking
  const classmates = db.prepare(`
    SELECT id, full_name FROM users WHERE role = 'student' AND grade_level = ? ORDER BY full_name ASC
  `).all(student.grade_level);
  const numberInClass = classmates.length || 1;
  const peerIds = classmates.map(c => c.id);

  // Fetch all scores across peers in same term for accurate subject & overall positions
  let peerCardRows = [];
  if (peerIds.length > 0) {
    const placeholders = peerIds.map(() => '?').join(',');
    peerCardRows = db.prepare(`
      SELECT rc.student_id, rcs.subject_name, rcs.total
      FROM report_cards rc
      JOIN report_card_scores rcs ON rcs.report_card_id = rc.id
      WHERE rc.term = ? AND rc.student_id IN (${placeholders}) AND rcs.total IS NOT NULL AND trim(rcs.subject_name) != ''
    `).all(term, ...peerIds);
  }

  // Group subject scores by subject_name
  const subjectBuckets = new Map();
  const studentTotals = new Map();
  const studentCounts = new Map();

  for (const row of peerCardRows) {
    const key = row.subject_name.trim().toLowerCase();
    if (!subjectBuckets.has(key)) subjectBuckets.set(key, []);
    subjectBuckets.get(key).push({ student_id: row.student_id, total: Number(row.total) });
    studentTotals.set(row.student_id, (studentTotals.get(row.student_id) || 0) + Number(row.total));
    studentCounts.set(row.student_id, (studentCounts.get(row.student_id) || 0) + 1);
  }

  const computeRank = (items, targetStudentId, valueKey) => {
    if (!settings.enable_ranking) return '';
    const sorted = [...items].sort((a, b) => b[valueKey] - a[valueKey]);
    const idx = sorted.findIndex(item => item.student_id === targetStudentId);
    if (idx === -1) return '';
    // Standard competition ranking (ties share position)
    const myVal = sorted[idx][valueKey];
    const firstIdx = sorted.findIndex(item => item[valueKey] === myVal);
    return ordinal(firstIdx + 1);
  };

  // Compute class ranking based on overall average
  const classAverageList = peerIds
    .filter(pid => (studentCounts.get(pid) || 0) > 0)
    .map(pid => ({
      student_id: pid,
      avg: (studentTotals.get(pid) || 0) / (studentCounts.get(pid) || 1),
    }));

  const positionInClass = settings.enable_ranking
    ? computeRank(classAverageList, studentId, 'avg')
    : '';

  // Compute live enriched subject rows
  let grandTotal = 0;
  let totalAssignment = 0;
  let totalCa1 = 0;
  let totalCa2 = 0;
  let totalExam = 0;
  let scoredCount = 0;

  const enrichedScores = scores.map(sc => {
    const hasAny = sc.assignment !== null || sc.ca1 !== null || sc.ca2 !== null || sc.exam !== null;
    const total = hasAny
      ? Number(sc.assignment || 0) + Number(sc.ca1 || 0) + Number(sc.ca2 || 0) + Number(sc.exam || 0)
      : null;

    let gradeLetter = '';
    let autoRemark = '';
    let position = '';

    if (total !== null && sc.subject_name.trim() !== '') {
      const scaledPercent = settings.max_total > 0 ? (total / settings.max_total) * 100 : total;
      const g = computeGrade(scaledPercent);
      gradeLetter = g.letter;
      autoRemark = settings.auto_remarks?.[g.letter] || g.remark;

      const bucket = subjectBuckets.get(sc.subject_name.trim().toLowerCase()) || [];
      position = computeRank(bucket, studentId, 'total');

      grandTotal += total;
      totalAssignment += Number(sc.assignment || 0);
      totalCa1 += Number(sc.ca1 || 0);
      totalCa2 += Number(sc.ca2 || 0);
      totalExam += Number(sc.exam || 0);
      scoredCount += 1;
    }

    const baseRemark = (sc.teacher_remark || '').trim() || autoRemark;
    const displayRemark =
      total !== null && settings.show_grade_in_remarks && gradeLetter
        ? (baseRemark.includes(gradeLetter) ? baseRemark : `${baseRemark} (${gradeLetter})`)
        : baseRemark;

    return {
      subject_order: sc.subject_order,
      subject_name: sc.subject_name,
      assignment: sc.assignment,
      ca1: sc.ca1,
      ca2: sc.ca2,
      exam: sc.exam,
      total,
      average: total !== null ? Number(total.toFixed(1)) : null,
      grade_letter: gradeLetter,
      position,
      teacher_remark: sc.teacher_remark || '',
      display_remark: displayRemark,
    };
  });

  // Ensure at least 18 default subjects + 3 blank rows (21 total rows)
  while (enrichedScores.length < settings.subjects.length + 3) {
    const idx = enrichedScores.length;
    enrichedScores.push({
      subject_order: idx,
      subject_name: settings.subjects[idx] || '',
      assignment: null,
      ca1: null,
      ca2: null,
      exam: null,
      total: null,
      average: null,
      grade_letter: '',
      position: '',
      teacher_remark: '',
      display_remark: '',
    });
  }

  const overallAverage = scoredCount > 0 ? Number((grandTotal / scoredCount).toFixed(1)) : 0;
  const attLive = getAttendanceDefaults(studentId);
  const sportsParsed = safeParseJson(card.sports_json, []);
  const sportsRows = [];
  for (let i = 0; i < 6; i++) {
    const existing = sportsParsed[i];
    const defaultLabel = settings.sports[i] ?? '';
    if (existing && typeof existing === 'object') {
      sportsRows.push({ label: existing.label ?? defaultLabel, rating: existing.rating ?? null });
    } else {
      sportsRows.push({ label: defaultLabel, rating: null });
    }
  }

  return {
    settings,
    student,
    card: {
      id: card.id,
      student_id: card.student_id,
      term: card.term,
      academic_year: card.academic_year || settings.year_label,
      class_label: card.class_label || student.grade_level,
      team_label: card.team_label || termToTeam(term) || settings.team_label,
      times_opened: card.times_opened ?? attLive.opened,
      times_present: card.times_present ?? attLive.present,
      times_absent: card.times_absent ?? attLive.absent,
      att_regular: card.att_regular || '',
      att_irregular: card.att_irregular || '',
      att_punctual: card.att_punctual || '',
      att_late: card.att_late || '',
      psychomotor: safeParseJson(card.psychomotor_json, {}),
      effective_traits: safeParseJson(card.effective_traits_json, {}),
      sports: sportsRows,
      class_teacher_comment: card.class_teacher_comment || '',
      class_teacher_sign: card.class_teacher_sign || '',
      head_teacher_comment: card.head_teacher_comment || '',
      head_teacher_sign: card.head_teacher_sign || '',
      parent_comment: card.parent_comment || '',
      parent_sign: card.parent_sign || '',
      next_term_begins: card.next_term_begins || settings.next_term_begins,
      published: Boolean(card.published),
      updated_at: card.updated_at,
    },
    scores: enrichedScores,
    totals: {
      assignment: totalAssignment,
      ca1: totalCa1,
      ca2: totalCa2,
      exam: totalExam,
      total: grandTotal,
      average: overallAverage,
      scored_subjects: scoredCount,
    },
    performance: {
      number_in_class: numberInClass,
      position_in_class: positionInClass,
      auto_comment_suggestion: autoCommentFromAverage(overallAverage),
    },
    live_attendance: attLive,
  };
}

export function buildClassResultSheet(gradeLevel, term = 'Second Term 2026') {
  const settings = getSettings();
  const students = gradeLevel && gradeLevel !== 'All'
    ? db.prepare(`SELECT id, full_name, student_id, grade_level FROM users WHERE role = 'student' AND grade_level = ? ORDER BY full_name ASC`).all(gradeLevel)
    : db.prepare(`SELECT id, full_name, student_id, grade_level FROM users WHERE role = 'student' ORDER BY grade_level ASC, full_name ASC`).all();

  const rows = students.map(s => {
    const payload = buildReportCardPayload(s.id, term);
    return {
      student: s,
      totals: payload.totals,
      position: payload.performance.position_in_class,
      attendance: `${payload.card.times_present}/${payload.card.times_opened}`,
      published: payload.card.published,
    };
  });

  rows.sort((a, b) => b.totals.average - a.totals.average);
  return { grade_level: gradeLevel || 'All Classes', term, settings, rows };
}
