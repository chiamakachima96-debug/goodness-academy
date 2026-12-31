import PDFDocument from 'pdfkit';

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;

/**
 * Draw a cell rectangle with thin crisp black borders
 */
function drawBox(doc, x, y, w, h, lineWidth = 0.65) {
  doc.save().lineWidth(lineWidth).strokeColor('#000000').rect(x, y, w, h).stroke().restore();
}

/**
 * Draw rotated vertical text centered inside a cell (bottom-to-top like original printed card)
 */
function drawVerticalText(doc, text, x, y, w, h, opts = {}) {
  const { fontSize = 8, bold = false, fontName = 'Helvetica', lineHeight = 1.05 } = opts;
  doc.save();
  doc.font(bold ? `${fontName}-Bold` : fontName).fontSize(fontSize).fillColor('#000000');
  const cx = x + w / 2;
  const cy = y + h / 2;
  doc.translate(cx, cy);
  doc.rotate(-90);
  const lines = String(text).split('\n');
  const totalH = lines.length * fontSize * lineHeight;
  lines.forEach((line, idx) => {
    const lineY = -totalH / 2 + idx * fontSize * lineHeight;
    doc.text(line, -h / 2 + 2, lineY, {
      width: h - 4,
      align: 'center',
      lineBreak: false,
    });
  });
  doc.restore();
}

/**
 * Draw dotted writing line between x1 and x2 at baseline y
 */
function drawDottedLine(doc, x1, x2, y) {
  doc.save()
    .lineWidth(0.7)
    .strokeColor('#000000')
    .dash(1.2, { space: 2.0 })
    .moveTo(x1, y)
    .lineTo(x2, y)
    .stroke()
    .undash()
    .restore();
}

/**
 * Render ONE student's Continuous Assessment Report Card onto the current PDFKit page.
 * Faithfully reproduces the exact layout, proportions, headings, vertical assessment headers,
 * 18 default subjects + 3 blank rows + TOTAL row, Psychomotor, Effective Traits, Area of Sport,
 * Class Performance, Comments, Signature lines, and Next Term footer on a single A4 portrait page.
 */
export function renderReportCardPage(doc, data) {
  const { settings, student, card, scores, totals, performance } = data;
  const M = Math.min(34, Math.max(18, Number(settings.page_margin_pt) || 24));
  const W = A4_WIDTH - M * 2;
  const fontBase = settings.font_family === 'Times-Roman' ? 'Times-Roman' : 'Helvetica';
  const fontBold = fontBase === 'Times-Roman' ? 'Times-Bold' : 'Helvetica-Bold';

  // Ensure pure white background & black ink
  doc.fillColor('#000000').strokeColor('#000000');

  let y = Math.min(18, Math.max(14, M - 8));

  // ==================== HEADER TITLE ====================
  const teamText = (card.team_label || settings.team_label || 'SECOND').toUpperCase();
  const titlePrefix = 'CONTINUOUS ASSESSMENT REPORT FOR ';
  const titleSuffix = ' TEAM';

  doc.font(fontBold).fontSize(15);
  const fullTitleWidth =
    doc.widthOfString(titlePrefix) +
    doc.widthOfString(teamText) +
    18 +
    doc.widthOfString(titleSuffix);
  const titleStartX = M + (W - fullTitleWidth) / 2;

  doc.text(titlePrefix, titleStartX, y, { lineBreak: false });
  const teamX = titleStartX + doc.widthOfString(titlePrefix);
  const teamW = Math.max(52, doc.widthOfString(teamText) + 18);
  doc.text(teamText, teamX, y, { width: teamW, align: 'center', lineBreak: false });
  doc.save().lineWidth(1.0).moveTo(teamX + 2, y + 15).lineTo(teamX + teamW - 2, y + 15).stroke().restore();
  doc.text(titleSuffix, teamX + teamW, y, { lineBreak: false });

  y += 22;

  // Student biodata row right under title so printed card identifies the student clearly
  doc.font(fontBold).fontSize(8.0).text('NAME:', M, y, { lineBreak: false });
  const nameValX = M + 32;
  const nameLineEnd = M + W * 0.62;
  doc.font(fontBase).fontSize(8.5).text(student.full_name || '', nameValX + 4, y - 0.5, {
    width: nameLineEnd - nameValX - 6,
    lineBreak: false,
  });
  drawDottedLine(doc, nameValX, nameLineEnd, y + 8.5);

  doc.font(fontBold).fontSize(8.0).text('ID:', nameLineEnd + 14, y, { lineBreak: false });
  const idLineStart = nameLineEnd + 28;
  doc.font(fontBase).fontSize(8.2).text(student.student_id || '', idLineStart + 4, y - 0.5, {
    width: M + W - idLineStart - 4,
    lineBreak: false,
  });
  drawDottedLine(doc, idLineStart, M + W, y + 8.5);

  y += 13;

  // CLASS & YEAR row (matching original left/right alignment)
  doc.font(fontBold).fontSize(9.0).text('CLASS', M, y, { lineBreak: false });
  const classLineStart = M + 35;
  const classLineEnd = M + W * 0.42;
  doc.font(fontBase).fontSize(9.0).text(card.class_label || '', classLineStart + 6, y - 0.5, {
    width: classLineEnd - classLineStart - 10,
    lineBreak: false,
  });
  drawDottedLine(doc, classLineStart, classLineEnd, y + 9.5);

  const yearLabelX = M + W * 0.62;
  doc.font(fontBold).fontSize(9.0).text('YEAR', yearLabelX, y, { lineBreak: false });
  const yearLineStart = yearLabelX + 32;
  doc.font(fontBase).fontSize(9.0).text(card.academic_year || '', yearLineStart + 6, y - 0.5, {
    width: M + W - yearLineStart - 10,
    lineBreak: false,
  });
  drawDottedLine(doc, yearLineStart, M + W, y + 9.5);

  y += 15;

  // ==================== SECTION 1: ATTENDANCE RECORD ====================
  const attTopY = y;
  doc.font(fontBold).fontSize(9.2).text('1.   ATTENDANCE RECORD', M, attTopY, { lineBreak: false });

  const attTableY = attTopY + 11.5;
  const attLeftW = Math.round(W * 0.49);
  const attLabelW = Math.round(attLeftW * 0.56);
  const attValW = attLeftW - attLabelW;
  const attRowH = 13;

  // Left Attendance Table
  drawBox(doc, M, attTableY, attLabelW, attRowH);
  drawBox(doc, M + attLabelW, attTableY, attValW, attRowH);
  doc.font(fontBold).fontSize(7.2).text('School Attendance Remarks', M + attLabelW + 2, attTableY + 3.2, {
    width: attValW - 4,
    align: 'center',
    lineBreak: false,
  });

  const attRows = [
    ['No. of Times School opened', card.times_opened],
    ['No. of Times present', card.times_present],
    ['No. of Times absent', card.times_absent],
  ];
  attRows.forEach(([label, val], idx) => {
    const ry = attTableY + attRowH * (idx + 1);
    drawBox(doc, M, ry, attLabelW, attRowH);
    drawBox(doc, M + attLabelW, ry, attValW, attRowH);
    doc.font(fontBase).fontSize(7.8).text(label, M + 4, ry + 3, { width: attLabelW - 8, lineBreak: false });
    doc.font(fontBold).fontSize(8.2).text(val === null || val === undefined ? '' : String(val), M + attLabelW + 2, ry + 2.6, {
      width: attValW - 4,
      align: 'center',
      lineBreak: false,
    });
  });

  // Right: CLASS ATTENDANCE REMARKS
  const remarkTableW = Math.round(W * 0.36);
  const remarkTableX = M + W - remarkTableW;
  const remarkLabelW = Math.round(remarkTableW * 0.44);
  const remarkValW = remarkTableW - remarkLabelW;

  drawBox(doc, remarkTableX, attTopY, remarkTableW, attRowH + 1.5);
  doc.font(fontBold).fontSize(7.5).text('CLASS ATTENDANCE REMARKS', remarkTableX + 2, attTopY + 3.8, {
    width: remarkTableW - 4,
    align: 'center',
    lineBreak: false,
  });

  const remarkRows = [
    ['Regular', card.att_regular],
    ['Irregular', card.att_irregular],
    ['Punctual', card.att_punctual],
    ['Late', card.att_late],
  ];
  remarkRows.forEach(([label, val], idx) => {
    const ry = attTopY + (attRowH + 1.5) + attRowH * idx;
    drawBox(doc, remarkTableX, ry, remarkLabelW, attRowH);
    drawBox(doc, remarkTableX + remarkLabelW, ry, remarkValW, attRowH);
    doc.font(fontBase).fontSize(7.8).text(label, remarkTableX + 4, ry + 3, { width: remarkLabelW - 6, lineBreak: false });
    doc.font(fontBase).fontSize(7.8).text(val || '', remarkTableX + remarkLabelW + 4, ry + 3, {
      width: remarkValW - 8,
      align: 'center',
      lineBreak: false,
    });
  });

  y = Math.max(attTableY + attRowH * 4, attTopY + attRowH + 1.5 + attRowH * 4) + 9;

  // ==================== SECTION 2: ACADEMIC ABILITY ====================
  const acadTopY = y;
  const colWidths = [
    Math.round(W * 0.275), // 1. Subject
    Math.round(W * 0.068), // 2. Assignment
    Math.round(W * 0.068), // 3. 1st C.A.
    Math.round(W * 0.068), // 4. 2nd C.A.
    Math.round(W * 0.068), // 5. EXAM
    Math.round(W * 0.072), // 6. TOTAL
    Math.round(W * 0.075), // 7. AVERAGE
    Math.round(W * 0.076), // 8. Subject Position
  ];
  const usedW = colWidths.reduce((s, n) => s + n, 0);
  colWidths.push(W - usedW); // 9. Teacher's Remarks

  const colX = [];
  let cx = M;
  for (const w of colWidths) {
    colX.push(cx);
    cx += w;
  }

  const headTopH = 46;
  const maxRowH = 15;
  const dataRowH = 13.6;

  // Header row (matching original rotated column headings)
  drawBox(doc, colX[0], acadTopY, colWidths[0], headTopH);
  doc.font(fontBold).fontSize(9.5).text('2.   ACADEMIC ABILITY', colX[0] + 4, acadTopY + 12, {
    width: colWidths[0] - 8,
    lineBreak: true,
  });

  drawBox(doc, colX[1], acadTopY, colWidths[1], headTopH);
  drawVerticalText(doc, 'Assign-\nment', colX[1], acadTopY, colWidths[1], headTopH, { fontSize: 7.4, bold: true, fontName: fontBase });

  drawBox(doc, colX[2], acadTopY, colWidths[2], headTopH);
  drawVerticalText(doc, '1st\nC.A', colX[2], acadTopY, colWidths[2], headTopH, { fontSize: 7.8, bold: true, fontName: fontBase });

  drawBox(doc, colX[3], acadTopY, colWidths[3], headTopH);
  drawVerticalText(doc, '2nd\nC.A', colX[3], acadTopY, colWidths[3], headTopH, { fontSize: 7.8, bold: true, fontName: fontBase });

  drawBox(doc, colX[4], acadTopY, colWidths[4], headTopH);
  drawVerticalText(doc, 'EXAM', colX[4], acadTopY, colWidths[4], headTopH, { fontSize: 7.8, bold: true, fontName: fontBase });

  drawBox(doc, colX[5], acadTopY, colWidths[5], headTopH);
  drawVerticalText(doc, 'TOTAL', colX[5], acadTopY, colWidths[5], headTopH, { fontSize: 7.8, bold: true, fontName: fontBase });

  drawBox(doc, colX[6], acadTopY, colWidths[6], headTopH);
  drawVerticalText(doc, 'AVERAGE', colX[6], acadTopY, colWidths[6], headTopH, { fontSize: 7.5, bold: true, fontName: fontBase });

  drawBox(doc, colX[7], acadTopY, colWidths[7], headTopH);
  drawVerticalText(doc, 'Subject\nPosition', colX[7], acadTopY, colWidths[7], headTopH, { fontSize: 7.4, bold: true, fontName: fontBase });

  drawBox(doc, colX[8], acadTopY, colWidths[8], headTopH);
  doc.font(fontBold).fontSize(8.5).text("Teacher's\nRemarks", colX[8] + 4, acadTopY + 13, {
    width: colWidths[8] - 8,
    align: 'center',
  });

  // Maximum Score Row (20 | 20 | 20 | 40 | 100)
  const maxY = acadTopY + headTopH;
  const maxVals = [
    '',
    String(settings.max_assignment),
    String(settings.max_ca1),
    String(settings.max_ca2),
    String(settings.max_exam),
    String(settings.max_total),
    '',
    '',
    '',
  ];
  colWidths.forEach((w, i) => {
    drawBox(doc, colX[i], maxY, w, maxRowH);
    if (i === 0) {
      doc.font(fontBold).fontSize(7.8).text('Subject', colX[i] + 5, maxY + 3.8, { lineBreak: false });
    } else if (maxVals[i]) {
      doc.font(fontBold).fontSize(9.0).text(maxVals[i], colX[i], maxY + 3, {
        width: w,
        align: 'center',
        lineBreak: false,
      });
    }
  });

  // Subject rows (18 default + 3 blank extra rows = 21)
  let rowY = maxY + maxRowH;
  const displayRows = scores.slice(0, Math.max(21, settings.subjects.length + 3));
  displayRows.forEach(row => {
    colWidths.forEach((w, i) => {
      drawBox(doc, colX[i], rowY, w, dataRowH);
    });

    doc.font(fontBase).fontSize(7.9).text(row.subject_name || '', colX[0] + 5, rowY + 3, {
      width: colWidths[0] - 8,
      lineBreak: false,
    });

    const numCells = [
      row.assignment,
      row.ca1,
      row.ca2,
      row.exam,
      row.total,
      row.average,
      row.position,
    ];
    numCells.forEach((val, idx) => {
      if (val !== null && val !== undefined && val !== '') {
        doc.font(idx === 4 ? fontBold : fontBase)
          .fontSize(7.7)
          .text(String(val), colX[idx + 1] + 1, rowY + 3, {
            width: colWidths[idx + 1] - 2,
            align: 'center',
            lineBreak: false,
          });
      }
    });

    if (row.display_remark && row.subject_name) {
      doc.font(fontBase).fontSize(7.1).text(row.display_remark, colX[8] + 3, rowY + 3.2, {
        width: colWidths[8] - 6,
        align: 'center',
        lineBreak: false,
      });
    }

    rowY += dataRowH;
  });

  // Final TOTAL Row
  const totalRowH = 15.5;
  colWidths.forEach((w, i) => drawBox(doc, colX[i], rowY, w, totalRowH));
  doc.font(fontBold).fontSize(8.2).text('TOTAL', colX[0] + 5, rowY + 3.8, { lineBreak: false });
  if (totals.scored_subjects > 0) {
    doc.font(fontBold).fontSize(7.8).text(String(totals.assignment), colX[1], rowY + 4, { width: colWidths[1], align: 'center', lineBreak: false });
    doc.text(String(totals.ca1), colX[2], rowY + 4, { width: colWidths[2], align: 'center', lineBreak: false });
    doc.text(String(totals.ca2), colX[3], rowY + 4, { width: colWidths[3], align: 'center', lineBreak: false });
    doc.text(String(totals.exam), colX[4], rowY + 4, { width: colWidths[4], align: 'center', lineBreak: false });
    doc.text(String(totals.total), colX[5], rowY + 4, { width: colWidths[5], align: 'center', lineBreak: false });
    doc.text(`${totals.average}%`, colX[6], rowY + 4, { width: colWidths[6], align: 'center', lineBreak: false });
    doc.text(performance.position_in_class || '', colX[7], rowY + 4, { width: colWidths[7], align: 'center', lineBreak: false });
  }

  y = rowY + totalRowH + 8;

  // ==================== LOWER TABLES: PSYCHOMOTOR, SPORT, EFFECTIVE TRAITS ====================
  const lowerStartY = y;
  const ratingCellW = 16.5;

  // LEFT TOP: 3. PSYCHOMOTOR SKILLS
  const leftTableW = Math.round(W * 0.34);
  const leftLabelW = leftTableW - ratingCellW * 5;
  const traitRowH = 11.2;

  doc.font(fontBold).fontSize(8.2).text('3.   PSYCHOMOTOR SKILLS', M, lowerStartY, { lineBreak: false });
  let ly = lowerStartY + 10;

  drawBox(doc, M, ly, leftLabelW, traitRowH + 1.5);
  doc.font(fontBold).fontSize(7.2).text('PSYCHOMOTOR', M + 3, ly + 2.8, { width: leftLabelW - 4, lineBreak: false });
  for (let r = 1; r <= 5; r++) {
    const rx = M + leftLabelW + (r - 1) * ratingCellW;
    drawBox(doc, rx, ly, ratingCellW, traitRowH + 1.5);
    doc.font(fontBold).fontSize(7.2).text(String(r), rx, ly + 2.8, { width: ratingCellW, align: 'center', lineBreak: false });
  }
  ly += traitRowH + 1.5;

  const psychList = settings.psychomotor;
  psychList.forEach(item => {
    const rating = Number(card.psychomotor?.[item] || 0);
    drawBox(doc, M, ly, leftLabelW, traitRowH);
    doc.font(fontBase).fontSize(7.1).text(item, M + 3, ly + 2.2, { width: leftLabelW - 5, lineBreak: false });
    for (let r = 1; r <= 5; r++) {
      const rx = M + leftLabelW + (r - 1) * ratingCellW;
      drawBox(doc, rx, ly, ratingCellW, traitRowH);
      if (rating === r) {
        doc.font(fontBold).fontSize(7.2).text('X', rx, ly + 2.2, { width: ratingCellW, align: 'center', lineBreak: false });
      }
    }
    ly += traitRowH;
  });

  // LEFT BOTTOM: 5. AREA OF SPORT BEST FEATURED
  ly += 8;
  doc.font(fontBold).fontSize(8.2).text('5.   AREA OF SPORT BEST FEATURED', M, ly, { lineBreak: false });
  ly += 10;

  drawBox(doc, M, ly, leftLabelW, traitRowH + 1.5);
  for (let r = 1; r <= 5; r++) {
    const rx = M + leftLabelW + (r - 1) * ratingCellW;
    drawBox(doc, rx, ly, ratingCellW, traitRowH + 1.5);
    doc.font(fontBold).fontSize(7.2).text(String(r), rx, ly + 2.8, { width: ratingCellW, align: 'center', lineBreak: false });
  }
  ly += traitRowH + 1.5;

  const sportRows = card.sports || [];
  for (let i = 0; i < 6; i++) {
    const sRow = sportRows[i] || { label: settings.sports[i] || '', rating: null };
    const rating = Number(sRow.rating || 0);
    drawBox(doc, M, ly, leftLabelW, traitRowH);
    doc.font(fontBase).fontSize(7.1).text(sRow.label || '', M + 3, ly + 2.2, { width: leftLabelW - 5, lineBreak: false });
    for (let r = 1; r <= 5; r++) {
      const rx = M + leftLabelW + (r - 1) * ratingCellW;
      drawBox(doc, rx, ly, ratingCellW, traitRowH);
      if (rating === r) {
        doc.font(fontBold).fontSize(7.2).text('X', rx, ly + 2.2, { width: ratingCellW, align: 'center', lineBreak: false });
      }
    }
    ly += traitRowH;
  }

  // RIGHT: 4. EFFECTIVE TRAITS (15 rows)
  const rightTableW = Math.round(W * 0.45);
  const rightTableX = M + W - rightTableW;
  const rightLabelW = rightTableW - ratingCellW * 5;
  const effRowH = 11.4;
  let ry = lowerStartY + 2;

  drawBox(doc, rightTableX, ry, rightLabelW, effRowH + 2);
  doc.font(fontBold).fontSize(7.8).text('4.   EFFECTIVE TRAITS', rightTableX + 4, ry + 3, { width: rightLabelW - 6, lineBreak: false });
  for (let r = 1; r <= 5; r++) {
    const rx = rightTableX + rightLabelW + (r - 1) * ratingCellW;
    drawBox(doc, rx, ry, ratingCellW, effRowH + 2);
    doc.font(fontBold).fontSize(7.2).text(String(r), rx, ry + 3, { width: ratingCellW, align: 'center', lineBreak: false });
  }
  ry += effRowH + 2;

  settings.effective_traits.forEach(trait => {
    const rating = Number(card.effective_traits?.[trait] || 0);
    drawBox(doc, rightTableX, ry, rightLabelW, effRowH);
    doc.font(fontBase).fontSize(7.0).text(trait, rightTableX + 4, ry + 2.2, { width: rightLabelW - 6, lineBreak: false });
    for (let r = 1; r <= 5; r++) {
      const rx = rightTableX + rightLabelW + (r - 1) * ratingCellW;
      drawBox(doc, rx, ry, ratingCellW, effRowH);
      if (rating === r) {
        doc.font(fontBold).fontSize(7.2).text('X', rx, ry + 2.2, { width: ratingCellW, align: 'center', lineBreak: false });
      }
    }
    ry += effRowH;
  });

  y = Math.max(ly, ry) + 12;

  // ==================== CLASS PERFORMANCE & COMMENTS ====================
  // Number in Class & Position in Class
  doc.font(fontBold).fontSize(8.8).text('Number in Class', M, y, { lineBreak: false });
  const numLineStart = M + 74;
  const numLineEnd = M + W * 0.56;
  doc.font(fontBase).fontSize(8.8).text(String(performance.number_in_class || ''), numLineStart + 8, y - 0.5, {
    width: numLineEnd - numLineStart - 12,
    lineBreak: false,
  });
  drawDottedLine(doc, numLineStart, numLineEnd, y + 9);

  doc.font(fontBold).fontSize(8.8).text('Position in Class', numLineEnd + 8, y, { lineBreak: false });
  const posLineStart = numLineEnd + 84;
  doc.font(fontBold).fontSize(8.8).text(performance.position_in_class || '', posLineStart + 8, y - 0.5, {
    width: M + W - posLineStart - 10,
    lineBreak: false,
  });
  drawDottedLine(doc, posLineStart, M + W, y + 9);

  y += 18;

  // Comment + Signature helper matching original dotted lines (wraps cleanly onto 2nd line!)
  const drawCommentBlock = (label, comment, signName) => {
    const signLabelX = M + W * 0.72;
    const labelW = doc.font(fontBold).fontSize(8.4).widthOfString(label);

    doc.font(fontBold).fontSize(8.4).text(label, M, y, { lineBreak: false });
    const textStart = M + labelW + 4;
    const line1MaxW = signLabelX - textStart - 10;
    const fullText = String(comment || '').trim();

    let line1 = '';
    let line2 = '';
    if (fullText) {
      doc.font(fontBase).fontSize(7.8);
      if (doc.widthOfString(fullText) <= line1MaxW) {
        line1 = fullText;
      } else {
        const words = fullText.split(/\s+/);
        for (const word of words) {
          const cand = line1 ? `${line1} ${word}` : word;
          if (doc.widthOfString(cand) <= line1MaxW) {
            line1 = cand;
          } else {
            line2 = line2 ? `${line2} ${word}` : word;
          }
        }
      }
      if (line1) {
        doc.font(fontBase).fontSize(7.8).text(line1, textStart + 2, y, {
          width: line1MaxW,
          lineBreak: false,
        });
      }
      if (line2) {
        doc.font(fontBase).fontSize(7.8).text(line2, M + 2, y + 11.2, {
          width: W - 4,
          lineBreak: false,
        });
      }
    }
    drawDottedLine(doc, textStart, signLabelX - 4, y + 9);

    doc.font(fontBold).fontSize(8.4).text('Sign', signLabelX, y, { lineBreak: false });
    const signLineStart = signLabelX + 24;
    if (signName) {
      doc.font('Helvetica-Oblique').fontSize(7.8).text(signName, signLineStart + 4, y, {
        width: M + W - signLineStart - 6,
        lineBreak: false,
      });
    }
    drawDottedLine(doc, signLineStart, M + W, y + 9);

    // Second dotted line beneath for continuation / extra writing space
    drawDottedLine(doc, M, M + W, y + 20);
    y += 27.5;
  };

  drawCommentBlock("Class Teacher's Comments:", card.class_teacher_comment, card.class_teacher_sign);
  drawCommentBlock("Head Teacher's Comments:", card.head_teacher_comment, card.head_teacher_sign);
  drawCommentBlock("Parent's/Guardian's Comments:", card.parent_comment, card.parent_sign);

  // ==================== FOOTER INSTRUCTION & NEXT TERM ====================
  const footerY = Math.min(y + 8, A4_HEIGHT - 36);
  doc.font(fontBase).fontSize(7.8).text(
    '(Parent should please return this card to the School\nat the beginning of next term)',
    M,
    footerY,
    { width: W * 0.55, lineGap: 1.5 }
  );

  const ntLabelX = M + W * 0.58;
  doc.font(fontBold).fontSize(8.2).text('Next term begins on', ntLabelX, footerY + 4, { lineBreak: false });
  const ntLineStart = ntLabelX + 86;
  doc.font(fontBase).fontSize(8.2).text(card.next_term_begins || settings.next_term_begins || '', ntLineStart + 4, footerY + 3.5, {
    width: M + W - ntLineStart - 4,
    lineBreak: false,
  });
  drawDottedLine(doc, ntLineStart, M + W, footerY + 13);
}

export function createReportCardPdfBuffer(reports) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      autoFirstPage: false,
      info: {
        Title: 'Continuous Assessment Report Card — GOODNESS ACADEMY',
        Author: 'GOODNESS ACADEMY',
      },
    });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    for (const r of reports) {
      doc.addPage({ size: 'A4', margin: 0 });
      renderReportCardPage(doc, r);
    }
    doc.end();
  });
}

export function createClassResultSheetPdfBuffer(sheet) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'portrait',
      margin: 32,
      info: {
        Title: `Class Result Sheet — ${sheet.grade_level} (${sheet.term})`,
        Author: 'GOODNESS ACADEMY',
      },
    });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = A4_WIDTH - 64;
    let y = 32;

    doc.font('Helvetica-Bold').fontSize(14).text('GOODNESS ACADEMY', 32, y, { width: W, align: 'center' });
    y += 18;
    doc.font('Helvetica-Bold').fontSize(11).text(
      `CLASS RESULT SHEET — ${sheet.grade_level.toUpperCase()} (${sheet.term.toUpperCase()})`,
      32,
      y,
      { width: W, align: 'center' }
    );
    y += 24;

    const cols = [
      { label: 'Student ID', w: 88 },
      { label: 'Full Name', w: 170 },
      { label: 'Class', w: 58 },
      { label: 'Attend.', w: 54 },
      { label: 'Total', w: 56 },
      { label: 'Average', w: 56 },
      { label: 'Pos.', w: W - (88 + 170 + 58 + 54 + 56 + 56) },
    ];

    let x = 32;
    cols.forEach(c => {
      drawBox(doc, x, y, c.w, 22);
      doc.font('Helvetica-Bold').fontSize(8.5).text(c.label, x + 4, y + 7, { width: c.w - 8, align: 'center' });
      x += c.w;
    });
    y += 22;

    sheet.rows.forEach(row => {
      x = 32;
      const vals = [
        row.student.student_id || '',
        row.student.full_name || '',
        row.student.grade_level || '',
        row.attendance,
        String(row.totals.total),
        `${row.totals.average}%`,
        row.position || '-',
      ];
      cols.forEach((c, idx) => {
        drawBox(doc, x, y, c.w, 20);
        doc.font(idx === 1 ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.2).text(vals[idx], x + 4, y + 6, {
          width: c.w - 8,
          align: idx === 1 ? 'left' : 'center',
          lineBreak: false,
        });
        x += c.w;
      });
      y += 20;
    });

    doc.end();
  });
}
