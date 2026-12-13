import { motion } from 'framer-motion'
import { useState } from 'react'
import { ProgressRing } from '../components/Charts'
import { SPRING_GENTLE, SPRING_SNAPPY, SpotlightCard } from '../components/MotionPrimitives'
import { SUBJECT_COLORS, computeAllStats } from '../gamification'
import { CheckIcon, CloseIcon, SearchIcon, SubjectIcon } from '../icons'
import type { StateData } from '../types'

type Stats = ReturnType<typeof computeAllStats>
type FilterMode = 'all' | 'todo' | 'done'

export function SyllabusSection({
  data,
  stats,
  subject,
  onSelectSubject,
  onToggleChapter,
}: {
  data: StateData
  stats: Stats
  subject: string
  onSelectSubject: (s: string) => void
  onToggleChapter: (subject: string, chapter: string, done: boolean) => void
}) {
  const [filter, setFilter] = useState<FilterMode>('all')
  const [query, setQuery] = useState('')

  const isStudent = data.role === 'student'
  const chapters = data.syllabus[subject] || []
  const subStats = stats.bySubject[subject]
  const taskName = data.tasks[0] || 'Completed'

  const items = chapters.map(c => ({
    name: c,
    done: stats.doneSet.has(`${subject}|${c}|${taskName}`),
  }))

  const todoCount = items.filter(x => !x.done).length
  const doneCount = items.filter(x => x.done).length
  const normalized = query.trim().toLowerCase()

  const visible = items.filter(item => {
    if (filter === 'todo' && item.done) return false
    if (filter === 'done' && !item.done) return false
    if (normalized && !item.name.toLowerCase().includes(normalized)) return false
    return true
  })

  return (
    <div className="section-stack">
      {/* 5 Subject Selector Strip */}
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

      {/* Active Subject Summary */}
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
            <h2>{subject} Syllabus</h2>
            <p>
              {subStats.chaptersDone} of {subStats.chaptersTotal} chapters completed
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
          {(['all', 'todo', 'done'] as const).map(mode => {
            const count = mode === 'all' ? items.length : mode === 'todo' ? todoCount : doneCount
            const label = mode === 'all' ? 'All' : mode === 'todo' ? 'To Do' : 'Completed'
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

      {/* Clean 1-Tap Chapter List */}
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
          {visible.map((item, idx) => (
            <motion.button
              key={`${subject}|${item.name}`}
              type="button"
              disabled={!isStudent}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_GENTLE, delay: Math.min(idx * 0.015, 0.2) }}
              whileTap={isStudent ? { scale: 0.98 } : undefined}
              className={`simple-chapter-card ${item.done ? 'full' : ''} ${!isStudent ? 'readonly' : ''}`}
              onClick={() => onToggleChapter(subject, item.name, !item.done)}
            >
              <span className="chapter-num">{idx + 1}</span>
              <span className="simple-chapter-name">{item.name}</span>
              <motion.span
                animate={item.done ? { scale: [1, 1.15, 1] } : undefined}
                transition={SPRING_SNAPPY}
                className={`simple-chapter-check ${item.done ? 'checked' : ''}`}
                aria-hidden="true"
              >
                {item.done && <CheckIcon size={15} />}
              </motion.span>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  )
}
