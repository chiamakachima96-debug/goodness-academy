import React from 'react';

/**
 * Pixel-faithful black-and-white A4 portrait digital recreation of the official
 * school Continuous Assessment Report Card. Used for live preview & window.print().
 */
export default function ReportCardSheet({ data }) {
  if (!data) return null;
  const { settings, student, card, scores, totals, performance } = data;
  const teamText = (card.team_label || settings.team_label || 'SECOND').toUpperCase();
  const fontStack =
    settings.font_family === 'Times-Roman'
      ? '"Times New Roman", Times, Georgia, serif'
      : 'Arial, Helvetica, sans-serif';

  const displayScores = scores.slice(0, Math.max(21, settings.subjects.length + 3));
  const sportRows = [];
  for (let i = 0; i < 6; i++) {
    sportRows.push(card.sports?.[i] || { label: settings.sports[i] || '', rating: null });
  }

  return (
    <div className="rc-paper-wrap">
      <article
        className="rc-paper"
        id="printable-report-card"
        style={{
          fontFamily: fontStack,
          padding: `${Math.round((settings.page_margin_pt || 24) * 1.15)}px`,
        }}
      >
        {/* Main Centered Title */}
        <h1 className="rc-title">
          CONTINUOUS ASSESSMENT REPORT FOR{' '}
          <span className="rc-team-slot">{teamText}</span> TEAM
        </h1>

        {/* Biodata row */}
        <div className="rc-line-row rc-meta-row">
          <div className="rc-field-inline" style={{ flex: 1.6 }}>
            <span className="rc-label">NAME:</span>
            <span className="rc-dotted-fill">{student.full_name}</span>
          </div>
          <div className="rc-field-inline" style={{ flex: 0.9 }}>
            <span className="rc-label">ID:</span>
            <span className="rc-dotted-fill">{student.student_id}</span>
          </div>
        </div>

        {/* CLASS & YEAR row */}
        <div className="rc-line-row rc-meta-row">
          <div className="rc-field-inline" style={{ flex: 1 }}>
            <span className="rc-label">CLASS</span>
            <span className="rc-dotted-fill">{card.class_label}</span>
          </div>
          <div style={{ width: '16%' }} />
          <div className="rc-field-inline" style={{ flex: 1 }}>
            <span className="rc-label">YEAR</span>
            <span className="rc-dotted-fill">{card.academic_year}</span>
          </div>
        </div>

        {/* SECTION 1: ATTENDANCE RECORD & CLASS ATTENDANCE REMARKS */}
        <div className="rc-att-grid">
          <div className="rc-att-left">
            <div className="rc-section-heading">1. &nbsp; ATTENDANCE RECORD</div>
            <table className="rc-table rc-att-table">
              <thead>
                <tr>
                  <th style={{ width: '56%' }} />
                  <th style={{ width: '44%' }}>School Attendance Remarks</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>No. of Times School opened</td>
                  <td className="rc-center rc-bold">{card.times_opened}</td>
                </tr>
                <tr>
                  <td>No. of Times present</td>
                  <td className="rc-center rc-bold">{card.times_present}</td>
                </tr>
                <tr>
                  <td>No. of Times absent</td>
                  <td className="rc-center rc-bold">{card.times_absent}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="rc-att-right">
            <table className="rc-table rc-att-table">
              <thead>
                <tr>
                  <th colSpan={2} className="rc-center">CLASS ATTENDANCE REMARKS</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ width: '44%' }}>Regular</td>
                  <td className="rc-center">{card.att_regular}</td>
                </tr>
                <tr>
                  <td>Irregular</td>
                  <td className="rc-center">{card.att_irregular}</td>
                </tr>
                <tr>
                  <td>Punctual</td>
                  <td className="rc-center">{card.att_punctual}</td>
                </tr>
                <tr>
                  <td>Late</td>
                  <td className="rc-center">{card.att_late}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION 2: ACADEMIC ABILITY */}
        <table className="rc-table rc-acad-table">
          <thead>
            <tr className="rc-acad-head-row">
              <th className="rc-acad-title-cell">
                <div className="rc-acad-title">2. &nbsp; ACADEMIC ABILITY</div>
              </th>
              <th className="rc-vert-th"><span>Assign-<br />ment</span></th>
              <th className="rc-vert-th"><span>1st<br />C.A</span></th>
              <th className="rc-vert-th"><span>2nd<br />C.A</span></th>
              <th className="rc-vert-th"><span>EXAM</span></th>
              <th className="rc-vert-th"><span>TOTAL</span></th>
              <th className="rc-vert-th"><span>AVERAGE</span></th>
              <th className="rc-vert-th"><span>Subject<br />Position</span></th>
              <th className="rc-remarks-th">Teacher&apos;s<br />Remarks</th>
            </tr>
            <tr className="rc-max-row">
              <th className="rc-left">Subject</th>
              <th>{settings.max_assignment}</th>
              <th>{settings.max_ca1}</th>
              <th>{settings.max_ca2}</th>
              <th>{settings.max_exam}</th>
              <th>{settings.max_total}</th>
              <th />
              <th />
              <th />
            </tr>
          </thead>
          <tbody>
            {displayScores.map(row => (
              <tr key={row.subject_order}>
                <td className="rc-subj-cell">{row.subject_name}</td>
                <td className="rc-center">{row.assignment ?? ''}</td>
                <td className="rc-center">{row.ca1 ?? ''}</td>
                <td className="rc-center">{row.ca2 ?? ''}</td>
                <td className="rc-center">{row.exam ?? ''}</td>
                <td className="rc-center rc-bold">{row.total ?? ''}</td>
                <td className="rc-center">{row.average ?? ''}</td>
                <td className="rc-center">{row.position || ''}</td>
                <td className="rc-center rc-remark-cell">{row.subject_name ? row.display_remark : ''}</td>
              </tr>
            ))}
            <tr className="rc-total-row">
              <td className="rc-bold">TOTAL</td>
              <td className="rc-center rc-bold">{totals.scored_subjects > 0 ? totals.assignment : ''}</td>
              <td className="rc-center rc-bold">{totals.scored_subjects > 0 ? totals.ca1 : ''}</td>
              <td className="rc-center rc-bold">{totals.scored_subjects > 0 ? totals.ca2 : ''}</td>
              <td className="rc-center rc-bold">{totals.scored_subjects > 0 ? totals.exam : ''}</td>
              <td className="rc-center rc-bold">{totals.scored_subjects > 0 ? totals.total : ''}</td>
              <td className="rc-center rc-bold">{totals.scored_subjects > 0 ? `${totals.average}%` : ''}</td>
              <td className="rc-center rc-bold">{performance.position_in_class || ''}</td>
              <td />
            </tr>
          </tbody>
        </table>

        {/* SECTIONS 3, 4 & 5 */}
        <div className="rc-lower-grid">
          <div className="rc-lower-left">
            <div className="rc-section-heading">3. &nbsp; PSYCHOMOTOR SKILLS</div>
            <table className="rc-table rc-rating-table">
              <thead>
                <tr>
                  <th className="rc-left">PSYCHOMOTOR</th>
                  {[1, 2, 3, 4, 5].map(n => <th key={n} className="rc-rate-col">{n}</th>)}
                </tr>
              </thead>
              <tbody>
                {settings.psychomotor.map(item => {
                  const val = Number(card.psychomotor?.[item] || 0);
                  return (
                    <tr key={item}>
                      <td>{item}</td>
                      {[1, 2, 3, 4, 5].map(n => (
                        <td key={n} className="rc-center rc-bold">{val === n ? 'X' : ''}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="rc-section-heading" style={{ marginTop: 10 }}>
              5. &nbsp; AREA OF SPORT BEST FEATURED
            </div>
            <table className="rc-table rc-rating-table">
              <thead>
                <tr>
                  <th />
                  {[1, 2, 3, 4, 5].map(n => <th key={n} className="rc-rate-col">{n}</th>)}
                </tr>
              </thead>
              <tbody>
                {sportRows.map((sr, i) => (
                  <tr key={i}>
                    <td>{sr.label || '\u00A0'}</td>
                    {[1, 2, 3, 4, 5].map(n => (
                      <td key={n} className="rc-center rc-bold">{Number(sr.rating) === n ? 'X' : ''}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rc-lower-right">
            <table className="rc-table rc-rating-table" style={{ marginTop: 12 }}>
              <thead>
                <tr>
                  <th className="rc-left">4. &nbsp; EFFECTIVE TRAITS</th>
                  {[1, 2, 3, 4, 5].map(n => <th key={n} className="rc-rate-col">{n}</th>)}
                </tr>
              </thead>
              <tbody>
                {settings.effective_traits.map(trait => {
                  const val = Number(card.effective_traits?.[trait] || 0);
                  return (
                    <tr key={trait}>
                      <td>{trait}</td>
                      {[1, 2, 3, 4, 5].map(n => (
                        <td key={n} className="rc-center rc-bold">{val === n ? 'X' : ''}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* CLASS PERFORMANCE */}
        <div className="rc-line-row rc-perf-row">
          <div className="rc-field-inline" style={{ flex: 1.3 }}>
            <span className="rc-label">Number in Class</span>
            <span className="rc-dotted-fill">{performance.number_in_class}</span>
          </div>
          <div className="rc-field-inline" style={{ flex: 1 }}>
            <span className="rc-label">Position in Class</span>
            <span className="rc-dotted-fill rc-bold">{performance.position_in_class}</span>
          </div>
        </div>

        {/* COMMENTS & SIGNATURES */}
        {[
          { label: "Class Teacher's Comments:", comment: card.class_teacher_comment, sign: card.class_teacher_sign },
          { label: "Head Teacher's Comments:", comment: card.head_teacher_comment, sign: card.head_teacher_sign },
          { label: "Parent's/Guardian's Comments:", comment: card.parent_comment, sign: card.parent_sign },
        ].map(item => (
          <div className="rc-comment-block" key={item.label}>
            <div className="rc-comment-top">
              <div className="rc-field-inline" style={{ flex: 2.6 }}>
                <span className="rc-label">{item.label}</span>
                <span className="rc-dotted-fill">{item.comment}</span>
              </div>
              <div className="rc-field-inline" style={{ flex: 1 }}>
                <span className="rc-label">Sign</span>
                <span className="rc-dotted-fill rc-italic">{item.sign}</span>
              </div>
            </div>
            <div className="rc-dotted-blank" />
          </div>
        ))}

        {/* FOOTER */}
        <div className="rc-footer">
          <div className="rc-footer-note">
            (Parent should please return this card to the School
            <br />
            at the beginning of next term)
          </div>
          <div className="rc-field-inline rc-footer-date">
            <span className="rc-label">Next term begins on</span>
            <span className="rc-dotted-fill">{card.next_term_begins || settings.next_term_begins}</span>
          </div>
        </div>
      </article>
    </div>
  );
}
