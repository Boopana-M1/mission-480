import { useState, type FormEvent } from 'react'
import { SUBJECT_COLORS, computeAllStats } from '../gamification'
import { FlameIcon, SendIcon, ShieldIcon, TargetIcon, ZapIcon } from '../icons'
import type { SectionId, StateData } from '../types'
import { ExamLineChart } from '../components/Charts'

type Stats = ReturnType<typeof computeAllStats>

export function MonitorSection({
  data,
  stats,
  onSaveNote,
  onInspectSubject,
  onNavigate,
}: {
  data: StateData
  stats: Stats
  onSaveNote: (note: string) => Promise<void>
  onInspectSubject: (subject: string) => void
  onNavigate: (s: SectionId) => void
}) {
  const isGuardian = data.role === 'guardian'
  const [note, setNote] = useState(data.daily.guardianNote || '')
  const [saving, setSaving] = useState(false)
  const [savedFlag, setSavedFlag] = useState(false)

  const { latest, subjectAverages, weakestSubject, estimatedScore } = stats.examAnalytics

  const submitNote = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setSavedFlag(false)
    try {
      await onSaveNote(note)
      setSavedFlag(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="section-stack">
      {/* Guardian Header */}
      <section className="monitor-hero">
        <div className="monitor-head">
          <span className="banner-icon sky">
            <ShieldIcon size={22} />
          </span>
          <div>
            <h2>My Brother’s Progress</h2>
            <p>Live overview of daily consistency, exam trajectory & weak chapters</p>
          </div>
        </div>
        <span className="role-chip-lg">{isGuardian ? 'Guardian Live View' : 'Progress Report'}</span>
      </section>

      {/* Executive KPI Strip */}
      <section className="kpi-grid">
        <article className="kpi-card">
          <span>Today’s Missions</span>
          <strong>
            {stats.completedTodayCount} / {stats.dailyMissions.length}
          </strong>
          <small>
            <FlameIcon size={12} /> {stats.streak}-day streak
          </small>
        </article>

        <article className="kpi-card">
          <span>Latest Exam</span>
          <strong>{latest ? `${latest.scaled500} / 500` : '—'}</strong>
          <small>{latest ? `${latest.name} (${latest.pct.toFixed(1)}%)` : 'No exams logged'}</small>
        </article>

        <article className="kpi-card">
          <span>Estimated Board</span>
          <strong className="gold-text">{estimatedScore !== null ? `${estimatedScore} / 500` : '—'}</strong>
          <small>Trend-based estimate</small>
        </article>

        <article className="kpi-card">
          <span>Syllabus Covered</span>
          <strong className="mint-text">{stats.overallPct.toFixed(1)}%</strong>
          <small>{stats.chaptersMastered} chapters mastered</small>
        </article>
      </section>

      {/* Weakness Detector Spotlight */}
      <section className="weakness-panel">
        <div className="weakness-head">
          <ZapIcon size={18} />
          <div>
            <h3>Weakness Detector</h3>
            <p>Automatically flags chapters with test scores under 75% or declining marks</p>
          </div>
        </div>

        {weakestSubject && (
          <div className="weak-subject-alert">
            <TargetIcon size={16} />
            <span>
              Lowest recent exam subject: <b>{weakestSubject.subject}</b> ({weakestSubject.latestMark}/100)
            </span>
            <button
              type="button"
              className="mini-jump-btn"
              onClick={() => onInspectSubject(weakestSubject.subject)}
            >
              Open Syllabus
            </button>
          </div>
        )}

        {stats.weakChapters.length === 0 ? (
          <p className="muted-copy">
            No weak chapters flagged right now. Any chapter test below 75% will appear here and auto-add extra
            revision missions.
          </p>
        ) : (
          <div className="weak-list">
            {stats.weakChapters.map(w => (
              <div key={`${w.subject}-${w.chapter}`} className="weak-row">
                <div>
                  <strong>
                    {w.subject}: {w.chapter}
                  </strong>
                  <p>{w.reason}</p>
                </div>
                <button
                  type="button"
                  className="mini-jump-btn"
                  onClick={() => onInspectSubject(w.subject)}
                >
                  Review
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Subject Matrix: Syllabus % + Exam Score */}
      <section className="chart-card">
        <div className="chart-head">
          <div>
            <h3>Subject Readiness & Marks</h3>
            <p>Combines syllabus completion and exam marks per subject</p>
          </div>
          <button type="button" className="text-link" onClick={() => onNavigate('exams')}>
            Full Exam Analytics →
          </button>
        </div>

        <div className="matrix-list">
          {subjectAverages.map(sa => {
            const st = stats.bySubject[sa.subject]
            const color = SUBJECT_COLORS[sa.subject] || '#39e58c'
            return (
              <div key={sa.subject} className="matrix-row">
                <div className="matrix-top">
                  <strong>{sa.subject}</strong>
                  <span>
                    Syllabus <b>{st.pct}%</b> · Latest Exam{' '}
                    <b>{sa.latestMark !== null ? `${sa.latestMark}/100` : '—'}</b>
                  </span>
                </div>
                <div className="target-track">
                  <div className="target-fill" style={{ width: `${st.pct}%`, background: color }} />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {data.exams.length > 0 && <ExamLineChart exams={data.exams} subjects={stats.subjects} />}

      {/* Guardian Motivational Note */}
      <section className="note-editor-card">
        <h3>Encouragement Message for Your Brother</h3>
        {isGuardian ? (
          <form onSubmit={submitNote} className="note-form">
            <textarea
              rows={2}
              maxLength={240}
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Write a short motivating message (shows on his Champion Profile)..."
            />
            <div className="note-actions">
              {savedFlag && <span className="mint-text">Message sent to his Profile!</span>}
              <button type="submit" className="btn-gold-sm" disabled={saving}>
                <SendIcon size={15} />
                <span>{saving ? 'Sending...' : 'Send Note'}</span>
              </button>
            </div>
          </form>
        ) : (
          <p className="muted-copy">
            {data.daily.guardianNote
              ? `“${data.daily.guardianNote}”`
              : 'Your brother can leave encouraging notes here when signed in as guardian.'}
          </p>
        )}
      </section>
    </div>
  )
}
