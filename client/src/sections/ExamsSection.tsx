import { useState, type FormEvent } from 'react'
import { SUBJECT_COLORS, computeAllStats, getTodayKey } from '../gamification'
import { ChartIcon, PlusIcon, TrashIcon, TrophyIcon } from '../icons'
import type { StateData } from '../types'
import { ExamLineChart } from '../components/Charts'

type Stats = ReturnType<typeof computeAllStats>

const EXAM_PRESETS = [
  'Cyclic 1',
  'Cyclic 2',
  'First Mid-Term',
  'Quarterly',
  'Second Mid-Term',
  'Half-Yearly',
  'Revision 1',
  'Revision 2',
  'Revision 3',
]

export function ExamsSection({
  data,
  stats,
  onSaveExam,
  onDeleteExam,
}: {
  data: StateData
  stats: Stats
  onSaveExam: (payload: { name: string; date: string; marks: Record<string, number> }) => Promise<void>
  onDeleteExam: (id: string) => Promise<void>
}) {
  const isStudent = data.role === 'student'
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('Cyclic 1')
  const [date, setDate] = useState(getTodayKey())
  const [marks, setMarks] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const { enriched, latest, subjectAverages, weakestSubject, estimatedScore } = stats.examAnalytics

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const clean: Record<string, number> = {}
    for (const s of stats.subjects) {
      const raw = marks[s]?.trim()
      if (raw !== undefined && raw !== '') {
        const val = Math.max(0, Math.min(100, Math.round(Number(raw))))
        if (Number.isFinite(val)) clean[s] = val
      }
    }
    if (!name.trim() || Object.keys(clean).length === 0) return
    setSaving(true)
    try {
      await onSaveExam({ name: name.trim(), date, marks: clean })
      setMarks({})
      setShowForm(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="section-stack">
      <section className="section-banner">
        <div className="banner-left">
          <span className="banner-icon">
            <ChartIcon size={22} />
          </span>
          <div>
            <h2>My Exam Results</h2>
            <p>Track cyclic, quarterly, half-yearly & revision tests toward 480+</p>
          </div>
        </div>
        {isStudent && (
          <button
            type="button"
            className="btn-gold-sm"
            onClick={() => setShowForm(v => !v)}
          >
            <PlusIcon size={16} />
            <span>{showForm ? 'Close' : 'Add Exam'}</span>
          </button>
        )}
      </section>

      {showForm && isStudent && (
        <form className="exam-form-card" onSubmit={submit}>
          <h3>Enter Exam Marks (out of 100)</h3>
          <div className="preset-row">
            {EXAM_PRESETS.map(p => (
              <button
                key={p}
                type="button"
                className={`chip ${name === p ? 'active' : ''}`}
                onClick={() => setName(p)}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="form-two-col">
            <div className="field">
              <label htmlFor="exam-name">Exam Name</label>
              <input
                id="exam-name"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Quarterly Exam"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="exam-date">Exam Date</label>
              <input
                id="exam-date"
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="marks-input-grid">
            {stats.subjects.map(s => (
              <div key={s} className="field">
                <label htmlFor={`mark-${s}`}>{s}</label>
                <input
                  id={`mark-${s}`}
                  type="number"
                  min={0}
                  max={100}
                  inputMode="numeric"
                  placeholder="0–100"
                  value={marks[s] ?? ''}
                  onChange={e => setMarks(prev => ({ ...prev, [s]: e.target.value }))}
                />
              </div>
            ))}
          </div>

          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving Marks...' : 'Save Exam Result'}
          </button>
        </form>
      )}

      {/* Analytics KPI Strip */}
      <section className="kpi-grid">
        <article className="kpi-card">
          <span>Latest Total</span>
          <strong>{latest ? `${latest.scaled500} / 500` : '—'}</strong>
          <small>
            {latest
              ? `${latest.pct.toFixed(1)}% · ${latest.name}`
              : 'Enter your first test'}
          </small>
        </article>

        <article className="kpi-card">
          <span>Vs Previous Exam</span>
          <strong
            className={
              latest?.delta !== null && latest?.delta !== undefined
                ? latest.delta >= 0
                  ? 'mint-text'
                  : 'danger-text'
                : ''
            }
          >
            {latest?.delta !== null && latest?.delta !== undefined
              ? `${latest.delta >= 0 ? '+' : ''}${latest.delta}`
              : '—'}
          </strong>
          <small>{latest?.delta !== null && latest?.delta !== undefined ? 'marks change' : 'Need 2+ exams'}</small>
        </article>

        <article className="kpi-card">
          <span>Predicted Score</span>
          <strong className="gold-text">{estimatedScore !== null ? `${estimatedScore} / 500` : '—'}</strong>
          <small>Estimate from recent trend</small>
        </article>

        <article className="kpi-card">
          <span>Focus Subject</span>
          <strong>{weakestSubject ? weakestSubject.subject : '—'}</strong>
          <small>
            {weakestSubject ? `Latest: ${weakestSubject.latestMark}/100` : 'No marks logged'}
          </small>
        </article>
      </section>

      {enriched.length === 0 ? (
        <div className="empty-state">
          <TrophyIcon size={28} />
          <p>No exam marks entered yet. Add Cyclic, Quarterly, or Revision test marks to unlock your improvement graph!</p>
          {isStudent && (
            <button type="button" className="btn-gold-sm" onClick={() => setShowForm(true)}>
              <PlusIcon size={16} /> Enter First Exam
            </button>
          )}
        </div>
      ) : (
        <>
          <ExamLineChart exams={data.exams} subjects={stats.subjects} />

          {/* Target 480+ (96%) vs Actual Subject Bars */}
          <section className="chart-card">
            <div className="chart-head">
              <div>
                <h3>Target (96%+) vs Latest Marks</h3>
                <p>96 average across all 5 subjects hits 480 / 500</p>
              </div>
            </div>
            <div className="target-bars">
              {subjectAverages.map(item => {
                const val = item.latestMark ?? 0
                const color = SUBJECT_COLORS[item.subject] || '#39e58c'
                return (
                  <div key={item.subject} className="target-bar-row">
                    <div className="target-bar-top">
                      <span>{item.subject}</span>
                      <span>
                        <b>{item.latestMark ?? '—'}</b> / 100{' '}
                        {item.delta !== null && (
                          <em className={item.delta >= 0 ? 'mint-text' : 'danger-text'}>
                            ({item.delta >= 0 ? '+' : ''}
                            {item.delta})
                          </em>
                        )}
                      </span>
                    </div>
                    <div className="target-track">
                      <div className="target-fill" style={{ width: `${val}%`, background: color }} />
                      <span className="target-marker" style={{ left: '96%' }} title="96% Goal" />
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Exam History List */}
          <section className="exam-history">
            <h3>Exam Log ({enriched.length})</h3>
            <div className="exam-cards">
              {[...enriched].reverse().map(ex => (
                <article key={ex.id} className="exam-item-card">
                  <div className="exam-item-head">
                    <div>
                      <h4>{ex.name}</h4>
                      <span>{ex.date}</span>
                    </div>
                    <div className="exam-score-badge">
                      <strong>{ex.scaled500}/500</strong>
                      <span>{ex.pct.toFixed(1)}%</span>
                    </div>
                  </div>

                  <div className="exam-subject-pills">
                    {stats.subjects.map(s => {
                      const m = ex.marks[s]
                      return (
                        <span key={s} className={`mark-pill ${m === 100 ? 'centum' : ''}`}>
                          {s === 'Social Science' ? 'Social' : s}: <b>{typeof m === 'number' ? m : '—'}</b>
                          {m === 100 && ' 💯'}
                        </span>
                      )
                    })}
                  </div>

                  {isStudent && (
                    <button
                      type="button"
                      className="delete-exam-btn"
                      onClick={() => onDeleteExam(ex.id)}
                      aria-label={`Delete ${ex.name}`}
                    >
                      <TrashIcon size={14} /> Remove
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
