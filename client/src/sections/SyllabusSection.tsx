import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { ProgressRing } from '../components/Charts'
import { SPRING_GENTLE, SPRING_SNAPPY, SpotlightCard } from '../components/MotionPrimitives'
import { SUBJECT_COLORS, computeAllStats } from '../gamification'
import {
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  SearchIcon,
  SubjectIcon,
  TrophyIcon,
  ZapIcon,
} from '../icons'
import type { StateData } from '../types'

type Stats = ReturnType<typeof computeAllStats>
type FilterMode = 'all' | 'todo' | 'weak' | 'done'

const STAGE_HINTS: Record<string, string> = {
  'Understand concept': 'Read textbook & understand formulas/rules',
  'Textbook practice': 'Solve examples and textbook exercises',
  'Independent practice': 'Solve questions without seeing answers',
  'Chapter test': 'Take a timed test & log your marks',
  'Mistake correction': 'Record wrong answers and understand why',
  'Spaced revision': 'Revisit after 1d, 3d, 7d, and 14d',
}

export function SyllabusSection({
  data,
  stats,
  subject,
  onSelectSubject,
  onToggleTask,
  onToggleRevision,
  onSaveChapterTest,
}: {
  data: StateData
  stats: Stats
  subject: string
  onSelectSubject: (s: string) => void
  onToggleTask: (subject: string, chapter: string, task: string, done: boolean) => void
  onToggleRevision: (subject: string, chapter: string, interval: string, done: boolean) => void
  onSaveChapterTest: (subject: string, chapter: string, score: number) => Promise<void>
}) {
  const [filter, setFilter] = useState<FilterMode>('all')
  const [query, setQuery] = useState('')
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({})
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, string>>({})

  const isStudent = data.role === 'student'
  const chapters = data.syllabus[subject] || []
  const subStats = stats.bySubject[subject]
  const weakSet = new Set(stats.weakChapters.filter(w => w.subject === subject).map(w => w.chapter))
  const testMap = new Map(data.chapterTests.map(ct => [`${ct.subject}|${ct.chapter}`, ct]))

  const items = chapters.map(c => {
    const k = data.tasks.filter(t => stats.doneSet.has(`${subject}|${c}|${t}`)).length
    const test = testMap.get(`${subject}|${c}`)
    const isWeak = weakSet.has(c)
    return { name: c, k, test, isWeak }
  })

  const todoCount = items.filter(x => x.k < stats.n).length
  const weakCount = items.filter(x => x.isWeak).length
  const doneCount = items.filter(x => stats.n > 0 && x.k === stats.n).length
  const normalized = query.trim().toLowerCase()

  const visible = items.filter(item => {
    if (filter === 'todo' && item.k === stats.n) return false
    if (filter === 'weak' && !item.isWeak) return false
    if (filter === 'done' && item.k < stats.n) return false
    if (normalized && !item.name.toLowerCase().includes(normalized)) return false
    return true
  })

  const toggleOpen = (c: string) => {
    const id = `${subject}|${c}`
    setOpenMap(prev => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="section-stack">
      {/* Subject Selector Strip */}
      <section className="subject-strip" aria-label="Choose subject">
        {stats.subjects.map(s => {
          const st = stats.bySubject[s]
          const active = s === subject
          return (
            <motion.button
              key={s}
              type="button"
              whileTap={{ scale: 0.95 }}
              className={`sub-pill ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => {
                onSelectSubject(s)
                setQuery('')
              }}
            >
              <SubjectIcon subject={s} size={17} />
              <span>{s === 'Social Science' ? 'Social' : s}</span>
              <b>{st.pct}%</b>
            </motion.button>
          )
        })}
      </section>

      {/* Active Subject Hero */}
      <SpotlightCard
        className="subject-hero"
        spotlightColor={SUBJECT_COLORS[subject] ? `${SUBJECT_COLORS[subject]}33` : 'rgba(57, 229, 140, 0.2)'}
      >
        <div className="subject-hero-head">
          <div
            className="subject-icon-lg"
            style={{ borderColor: SUBJECT_COLORS[subject], color: SUBJECT_COLORS[subject] }}
          >
            <SubjectIcon subject={subject} size={24} />
          </div>
          <div className="subject-titles">
            <h2>{subject} Adventure</h2>
            <p>
              {subStats.chaptersDone} of {subStats.chaptersTotal} chapters mastered · 6-stage 480+ engine
            </p>
          </div>
          <ProgressRing
            value={subStats.pct}
            size={64}
            stroke={6}
            color={SUBJECT_COLORS[subject] || '#39e58c'}
            label={`${subStats.pct}%`}
          />
        </div>
      </SpotlightCard>

      {/* Filters & Search */}
      <section className="toolbar">
        <div className="filter-pills" role="tablist">
          {(['all', 'todo', 'weak', 'done'] as const).map(mode => {
            const count =
              mode === 'all'
                ? items.length
                : mode === 'todo'
                  ? todoCount
                  : mode === 'weak'
                    ? weakCount
                    : doneCount
            const label =
              mode === 'all' ? 'All' : mode === 'todo' ? 'To Do' : mode === 'weak' ? 'Weak' : 'Mastered'
            return (
              <motion.button
                key={mode}
                type="button"
                whileTap={{ scale: 0.95 }}
                className={`chip ${filter === mode ? 'active' : ''}`}
                onClick={() => setFilter(mode)}
              >
                {label} <span>{count}</span>
              </motion.button>
            )
          })}
        </div>

        <div className="search-box">
          <SearchIcon size={16} className="search-icon" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={`Search ${subject} chapters...`}
          />
          {query && (
            <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="Clear">
              <CloseIcon size={14} />
            </button>
          )}
        </div>
      </section>

      {/* Chapters */}
      {visible.length === 0 ? (
        <div className="empty-state">
          <p>No chapters match this filter.</p>
          <button
            type="button"
            className="ghost-btn"
            onClick={() => {
              setFilter('all')
              setQuery('')
            }}
          >
            Reset filter
          </button>
        </div>
      ) : (
        <div className="chapters-grid">
          {visible.map(({ name: c, k, test, isWeak }, idx) => {
            const id = `${subject}|${c}`
            const isOpen = Boolean(openMap[id])
            const status = stats.n > 0 && k === stats.n ? 'full' : k > 0 ? 'some' : 'none'
            const pct = stats.n ? Math.round((100 * k) / stats.n) : 0
            const draft = scoreDrafts[id] ?? (test ? String(test.score) : '')

            return (
              <motion.article
                key={id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING_GENTLE, delay: Math.min(idx * 0.02, 0.25) }}
                className={`chapter-card ${status} ${isOpen ? 'open' : ''}`}
              >
                <button
                  type="button"
                  className="chapter-trigger"
                  aria-expanded={isOpen}
                  onClick={() => toggleOpen(c)}
                >
                  <div className="chapter-main">
                    <div className="chapter-title-line">
                      <span className="chapter-name">{c}</span>
                      {isWeak && (
                        <span className="weak-badge">
                          <ZapIcon size={11} /> Weak ({test?.score}%)
                        </span>
                      )}
                      {test?.score === 100 && <span className="centum-badge">💯 Centum</span>}
                    </div>
                    <span className="chapter-bar">
                      <motion.span
                        className="chapter-bar-fill"
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.35 }}
                      />
                    </span>
                  </div>

                  <div className="chapter-right">
                    <span className={`chapter-count ${status}`}>
                      {status === 'full' ? (
                        <>
                          <CheckIcon size={13} /> Mastered
                        </>
                      ) : (
                        `${k}/${stats.n}`
                      )}
                    </span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={SPRING_SNAPPY}
                      style={{ display: 'grid', placeItems: 'center' }}
                    >
                      <ChevronDownIcon size={18} className="chevron" />
                    </motion.span>
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      style={{ overflow: 'hidden' }}
                    >
                      <div className="task-list">
                        {data.tasks.map((t, stepIdx) => {
                          const checked = stats.doneSet.has(`${subject}|${c}|${t}`)
                          return (
                            <div key={t} className="stage-block">
                              <label className={`task-row ${checked ? 'checked' : ''} ${!isStudent ? 'readonly' : ''}`}>
                                <input
                                  type="checkbox"
                                  className="sr-checkbox"
                                  checked={checked}
                                  disabled={!isStudent}
                                  onChange={e => onToggleTask(subject, c, t, e.target.checked)}
                                />
                                <span className="custom-check" aria-hidden="true">
                                  {checked && <CheckIcon size={14} />}
                                </span>
                                <span className="stage-text">
                                  <span className="task-label">
                                    {stepIdx + 1}. {t}
                                  </span>
                                  <small className="stage-hint">{STAGE_HINTS[t] || ''}</small>
                                </span>
                                {!checked && isStudent && <span className="xp-tag">+20 XP</span>}
                              </label>

                              {t === 'Chapter test' && (
                                <div className="inline-subtool">
                                  <span className="subtool-label">
                                    Test Score: {test ? <b>{test.score}/100</b> : 'Not logged'}
                                  </span>
                                  {isStudent && (
                                    <div className="score-entry">
                                      <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        inputMode="numeric"
                                        placeholder="Marks"
                                        value={draft}
                                        onChange={e =>
                                          setScoreDrafts(prev => ({ ...prev, [id]: e.target.value }))
                                        }
                                      />
                                      <button
                                        type="button"
                                        className="mini-save-btn"
                                        onClick={() => {
                                          const val = Number(draft)
                                          if (Number.isFinite(val) && val >= 0 && val <= 100) {
                                            onSaveChapterTest(subject, c, val)
                                          }
                                        }}
                                      >
                                        Save
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}

                              {t === 'Spaced revision' && (
                                <div className="inline-subtool rev-row">
                                  <span className="subtool-label">Revisit:</span>
                                  <div className="rev-pills">
                                    {(data.revisionIntervals || ['1d', '3d', '7d', '14d']).map(iv => {
                                      const revChecked = stats.doneSet.has(`rev|${subject}|${c}|${iv}`)
                                      return (
                                        <button
                                          key={iv}
                                          type="button"
                                          disabled={!isStudent}
                                          className={`rev-pill ${revChecked ? 'checked' : ''}`}
                                          onClick={() => onToggleRevision(subject, c, iv, !revChecked)}
                                        >
                                          {revChecked && <CheckIcon size={11} />}
                                          {iv}
                                        </button>
                                      )
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}

                        {status === 'full' && (
                          <motion.div
                            initial={{ scale: 0.94, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="mastered-banner"
                          >
                            <TrophyIcon size={16} />
                            <span>Stage 7: Mastered! Chapter Completion Trophy Unlocked</span>
                          </motion.div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.article>
            )
          })}
        </div>
      )}
    </div>
  )
}
