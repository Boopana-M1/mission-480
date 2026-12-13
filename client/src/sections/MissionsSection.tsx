import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { ProgressRing } from '../components/Charts'
import {
  AnimatedNumber,
  SPRING_GENTLE,
  SPRING_SNAPPY,
  SpotlightCard,
  TextReveal,
} from '../components/MotionPrimitives'
import { computeAllStats, lookupTopicHistory } from '../gamification'
import { CheckIcon, CloseIcon, FlameIcon, PlusIcon, SubjectIcon, TargetIcon, TrashIcon, TrophyIcon, ZapIcon } from '../icons'
import type { DayMode, MissionItem, SectionId, StateData } from '../types'

type Stats = ReturnType<typeof computeAllStats>

export function MissionsSection({
  data,
  stats,
  onToggleMission,
  onSetDayMode,
  onAddExamLesson,
  onAddExamQuestion,
  onToggleExamQuestion,
  onDeleteExamLesson,
  onDeleteExamQuestion,
  onUpdateExamTitle,
  onNavigate,
}: {
  data: StateData
  stats: Stats
  onToggleMission: (
    mission: MissionItem,
    nextDone: boolean,
    allCompleted: boolean,
    meta?: { topic?: string; note?: string },
  ) => void
  onSetDayMode: (mode: DayMode) => Promise<void>
  onAddExamLesson: (payload: { subject: string; lesson: string; questions: string[] }) => Promise<void>
  onAddExamQuestion: (lessonId: string, label: string) => Promise<void>
  onToggleExamQuestion: (lessonId: string, questionId: string, done: boolean) => Promise<void>
  onDeleteExamLesson: (lessonId: string) => Promise<void>
  onDeleteExamQuestion: (lessonId: string, questionId: string) => Promise<void>
  onUpdateExamTitle: (examTitle: string) => Promise<void>
  onNavigate: (s: SectionId) => void
}) {
  const isStudent = data.role === 'student'
  const dayMode = stats.dayMode
  const coreMissions = stats.coreMissions
  const boostMissions = stats.dailyMissions.filter(m => m.isWeaknessBoost)
  const totalCore = coreMissions.length
  const doneCore = stats.completedTodayCount
  const pct = totalCore ? Math.round((100 * doneCore) / totalCore) : 0
  const allCleared = totalCore > 0 && doneCore === totalCore

  const [topicInputs, setTopicInputs] = useState<Record<string, string>>({})
  const [topicErrorId, setTopicErrorId] = useState<string>('')

  // Exam Day state
  const [examSubject, setExamSubject] = useState(stats.subjects[0] || 'Maths')
  const [examLesson, setExamLesson] = useState('')
  const [questionPreset, setQuestionPreset] = useState<'standard' | 'numbered'>('standard')
  const [questionCount, setQuestionCount] = useState('5')
  const [newQuestions, setNewQuestions] = useState<Record<string, string>>({})
  const [titleDraft, setTitleDraft] = useState(stats.examPrep.examTitle || 'Exam Revision')
  const [editingTitle, setEditingTitle] = useState(false)

  const examLessons = stats.examPrep.lessons || []
  const examTotalQ = examLessons.reduce((a, l) => a + l.questions.length, 0)
  const examDoneQ = examLessons.reduce((a, l) => a + l.questions.filter(q => q.done).length, 0)
  const examPct = examTotalQ ? Math.round((100 * examDoneQ) / examTotalQ) : 0

  const handleNormalToggle = (m: MissionItem) => {
    if (!isStudent) return
    const checked = stats.todayDoneIds.has(m.id)
    const savedEntry = stats.todayEntries[m.id]
    const currentTopic = (topicInputs[m.id] ?? savedEntry?.topic ?? '').trim()

    if (!checked && m.requiresTopic && !currentTopic) {
      setTopicErrorId(m.id)
      return
    }
    setTopicErrorId('')

    const isCore = !m.isWeaknessBoost
    const nextDoneCore = isCore ? (checked ? doneCore - 1 : doneCore + 1) : doneCore
    const willClearAll = nextDoneCore === totalCore

    onToggleMission(m, !checked, willClearAll, {
      topic: currentTopic,
    })
  }

  const submitAddLesson = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isStudent || !examLesson.trim()) return
    let questions: string[]
    if (questionPreset === 'numbered') {
      const count = Math.max(1, Math.min(25, Number(questionCount) || 5))
      questions = Array.from({ length: count }, (_, i) => `Question ${i + 1}`)
    } else {
      questions = ['Book Back 1-Marks', '2-Mark Questions', '5-Mark / Paragraph', 'Diagrams / Formulas']
    }
    await onAddExamLesson({ subject: examSubject, lesson: examLesson.trim(), questions })
    setExamLesson('')
  }

  return (
    <div className="section-stack">
      {/* Normal Day vs Exam Day Mode Switcher */}
      <section className="mode-bar" aria-label="Day type switcher">
        <div className="mode-copy">
          <strong>Day Mode</strong>
          <span>{dayMode === 'normal' ? 'Fixed daily targets + topic tracking' : 'Lesson-wise & question-wise exam list'}</span>
        </div>
        <div className="mode-switch" role="tablist">
          <button
            type="button"
            role="tab"
            disabled={!isStudent}
            aria-selected={dayMode === 'normal'}
            className={`mode-btn ${dayMode === 'normal' ? 'active' : ''}`}
            onClick={() => isStudent && onSetDayMode('normal')}
          >
            {dayMode === 'normal' && (
              <motion.span layoutId="dayModePill" transition={SPRING_SNAPPY} className="mode-pill-bg" />
            )}
            <span>Normal Day</span>
          </button>
          <button
            type="button"
            role="tab"
            disabled={!isStudent}
            aria-selected={dayMode === 'exam'}
            className={`mode-btn ${dayMode === 'exam' ? 'active' : ''}`}
            onClick={() => isStudent && onSetDayMode('exam')}
          >
            {dayMode === 'exam' && (
              <motion.span layoutId="dayModePill" transition={SPRING_SNAPPY} className="mode-pill-bg" />
            )}
            <span>Exam Day</span>
          </button>
        </div>
      </section>

      {dayMode === 'normal' ? (
        <>
          {/* Normal Day Hero */}
          <SpotlightCard
            className="missions-hero"
            spotlightColor={allCleared ? 'rgba(57, 229, 140, 0.22)' : 'rgba(245, 200, 91, 0.22)'}
          >
            <div className="missions-hero-inner">
              <div className="missions-hero-left">
                <div className="mission-kicker-row">
                  <span className="kicker-badge">NORMAL DAY TARGETS</span>
                  <span className="streak-pill">
                    <FlameIcon size={14} /> <AnimatedNumber value={stats.streak} />-day streak
                  </span>
                </div>
                <h2>
                  <TextReveal text={`${doneCore} / ${totalCore} Daily Targets Done`} />
                </h2>
                <p className="muted-copy">
                  {allCleared
                    ? 'Victory! All 4 daily targets completed—Daily Champion unlocked!'
                    : 'Fixed daily discipline: 2 Maths sums, 1 Social Q, 1 Science Q, and School Homework.'}
                </p>
              </div>

              <ProgressRing
                value={pct}
                size={88}
                stroke={8}
                color={allCleared ? '#39e58c' : '#f5c85b'}
                label={`${pct}%`}
                sub="today"
              />
            </div>
          </SpotlightCard>

          {/* Repeat Topic Anti-Cheat Notice */}
          {stats.repeatedTopics.length > 0 && (
            <section className="repeat-alert-banner">
              <ZapIcon size={18} />
              <div>
                <strong>Topic Repeat Tracker</strong>
                <p>
                  Repeated topics noticed:{' '}
                  {stats.repeatedTopics
                    .slice(0, 3)
                    .map(r => `${r.topic} (${r.count}×)`)
                    .join(', ')}
                </p>
              </div>
            </section>
          )}

          {/* 4 Fixed Normal-Day Mission Cards */}
          <section className="missions-list" aria-label="Daily targets">
            {coreMissions.map((m, idx) => {
              const checked = stats.todayDoneIds.has(m.id)
              const savedEntry = stats.todayEntries[m.id]
              const topicVal = topicInputs[m.id] ?? savedEntry?.topic ?? ''
              const rec = lookupTopicHistory(data.daily.topicHistory, m.subject, topicVal)
              const priorDates = rec ? rec.dates.filter(d => d !== stats.today) : []
              const priorCount = priorDates.length
              const totalCount = rec?.count || 0
              const showError = topicErrorId === m.id && !topicVal.trim()

              return (
                <motion.article
                  key={m.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...SPRING_GENTLE, delay: idx * 0.05 }}
                  className={`mission-card-wrap ${checked ? 'done' : ''}`}
                >
                  <div className="mission-card-main">
                    <div className="mission-icon-box">
                      <SubjectIcon subject={m.subject} size={20} />
                    </div>

                    <div className="mission-body">
                      <div className="mission-tags">
                        <span className="mission-subject">{m.subject}</span>
                        <span className="xp-pill">+{m.xp} XP</span>
                      </div>
                      <h3>{m.title}</h3>
                      <p>{m.detail}</p>
                    </div>

                    <motion.button
                      type="button"
                      disabled={!isStudent}
                      whileTap={isStudent ? { scale: 0.9 } : undefined}
                      className={`mission-check-btn ${checked ? 'checked' : ''} ${!isStudent ? 'readonly' : ''}`}
                      onClick={() => handleNormalToggle(m)}
                      aria-label={checked ? `Unmark ${m.title}` : `Complete ${m.title}`}
                    >
                      <AnimatePresence>
                        {checked && (
                          <motion.span
                            initial={{ scale: 0, rotate: -45 }}
                            animate={{ scale: 1, rotate: 0 }}
                            exit={{ scale: 0 }}
                            transition={SPRING_SNAPPY}
                            style={{ display: 'grid', placeItems: 'center' }}
                          >
                            <CheckIcon size={18} />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  </div>

                  {/* Topic / Work Logger inside Card */}
                  {m.supportsTopic && (
                    <div className="mission-topic-box">
                      <input
                        type="text"
                        list={m.subject === 'Maths' || m.subject === 'Science' || m.subject === 'Social Science' ? `topics-${m.id}` : undefined}
                        disabled={!isStudent || checked}
                        value={topicVal}
                        onChange={e => {
                          setTopicInputs(prev => ({ ...prev, [m.id]: e.target.value }))
                          if (topicErrorId === m.id) setTopicErrorId('')
                        }}
                        placeholder={
                          m.subject === 'Maths'
                            ? 'Required: Enter Maths topic (e.g. Algebra Ex 3.1)...'
                            : m.subject === 'School'
                              ? 'Optional: Homework summary (e.g. Maths + Tamil notes)...'
                              : `Optional: Enter ${m.subject} topic / question...`
                        }
                        className={`topic-input ${showError ? 'input-err' : ''}`}
                      />
                      {data.syllabus[m.subject] && (
                        <datalist id={`topics-${m.id}`}>
                          {data.syllabus[m.subject].map(ch => (
                            <option key={ch} value={ch} />
                          ))}
                        </datalist>
                      )}

                      {showError && (
                        <p className="topic-warn danger">Please enter the Maths topic before marking complete.</p>
                      )}

                      {!checked && priorCount > 0 && (
                        <p className="topic-warn repeat">
                          ⚠️ Practised <b>{priorCount} time{priorCount > 1 ? 's' : ''}</b> earlier (last:{' '}
                          {priorDates[priorDates.length - 1]}) — both you & your brother can see repeat counts!
                        </p>
                      )}

                      {checked && topicVal && (
                        <p className={`topic-warn ${totalCount >= 2 ? 'repeat' : 'ok'}`}>
                          {totalCount >= 2
                            ? `⚠️ Logged "${topicVal}" — practised ${totalCount} times total (${rec?.dates.join(', ')})`
                            : `✓ Logged "${topicVal}" · 1st time practised`}
                        </p>
                      )}
                    </div>
                  )}
                </motion.article>
              )
            })}
          </section>

          {/* Optional Weakness Boost Missions */}
          {boostMissions.length > 0 && (
            <section className="boost-section">
              <p className="nav-caption">Bonus Weakness Detector Missions</p>
              <div className="missions-list">
                {boostMissions.map(m => {
                  const checked = stats.todayDoneIds.has(m.id)
                  return (
                    <motion.button
                      key={m.id}
                      type="button"
                      disabled={!isStudent}
                      whileTap={isStudent ? { scale: 0.98 } : undefined}
                      className={`mission-card boost ${checked ? 'done' : ''}`}
                      onClick={() => handleNormalToggle(m)}
                    >
                      <div className="mission-icon-box">
                        <ZapIcon size={20} />
                      </div>
                      <div className="mission-body">
                        <div className="mission-tags">
                          <span className="mission-subject">{m.subject}</span>
                          <span className="boost-tag">Weakness Detector</span>
                        </div>
                        <h3>{m.title}</h3>
                        <p>{m.detail}</p>
                      </div>
                      <span className={`mission-check ${checked ? 'checked' : ''}`}>
                        {checked && <CheckIcon size={18} />}
                      </span>
                    </motion.button>
                  )
                })}
              </div>
            </section>
          )}
        </>
      ) : (
        /* ================= EXAM DAY MODE ================= */
        <>
          <SpotlightCard className="missions-hero" spotlightColor="rgba(90, 169, 255, 0.24)">
            <div className="missions-hero-inner">
              <div className="missions-hero-left">
                <div className="mission-kicker-row">
                  <span className="kicker-badge sky-text">EXAM DAY CHECKLIST</span>
                  <span className="streak-pill">
                    <TargetIcon size={14} /> Lesson & Question Wise
                  </span>
                </div>

                {editingTitle && isStudent ? (
                  <form
                    className="inline-title-form"
                    onSubmit={async e => {
                      e.preventDefault()
                      await onUpdateExamTitle(titleDraft)
                      setEditingTitle(false)
                    }}
                  >
                    <input
                      value={titleDraft}
                      onChange={e => setTitleDraft(e.target.value)}
                      placeholder="Exam title..."
                    />
                    <button type="submit" className="mini-save-btn">
                      Save
                    </button>
                  </form>
                ) : (
                  <div className="exam-title-row">
                    <h2>{stats.examPrep.examTitle || 'Exam Revision'}</h2>
                    {isStudent && (
                      <button type="button" className="text-link" onClick={() => setEditingTitle(true)}>
                        Rename
                      </button>
                    )}
                  </div>
                )}

                <p className="muted-copy">
                  {examTotalQ === 0
                    ? 'Add the lessons for your upcoming exam and tick off each question as you finish!'
                    : `${examDoneQ} of ${examTotalQ} questions ready across ${examLessons.length} lesson(s).`}
                </p>
              </div>

              <ProgressRing
                value={examPct}
                size={88}
                stroke={8}
                color={examPct === 100 && examTotalQ > 0 ? '#39e58c' : '#5aa9ff'}
                label={`${examPct}%`}
                sub="ready"
              />
            </div>
          </SpotlightCard>

          {/* Add Exam Lesson Form */}
          {isStudent && (
            <form className="exam-form-card" onSubmit={submitAddLesson}>
              <h3>Add Exam Lesson to Tick List</h3>
              <div className="subject-strip">
                {stats.subjects.map(s => (
                  <button
                    key={s}
                    type="button"
                    className={`sub-pill ${examSubject === s ? 'active' : ''}`}
                    onClick={() => setExamSubject(s)}
                  >
                    <SubjectIcon subject={s} size={15} />
                    <span>{s === 'Social Science' ? 'Social' : s}</span>
                  </button>
                ))}
              </div>

              <div className="form-two-col">
                <div className="field">
                  <label htmlFor="exam-lesson-input">Lesson / Chapter Name</label>
                  <input
                    id="exam-lesson-input"
                    list="exam-lesson-suggestions"
                    value={examLesson}
                    onChange={e => setExamLesson(e.target.value)}
                    placeholder={`Pick or type ${examSubject} lesson...`}
                    required
                  />
                  <datalist id="exam-lesson-suggestions">
                    {(data.syllabus[examSubject] || []).map(ch => (
                      <option key={ch} value={ch} />
                    ))}
                  </datalist>
                </div>

                <div className="field">
                  <label>Question Checklist Format</label>
                  <div className="preset-toggle-row">
                    <button
                      type="button"
                      className={`chip ${questionPreset === 'standard' ? 'active' : ''}`}
                      onClick={() => setQuestionPreset('standard')}
                    >
                      1m / 2m / 5m / Diagrams
                    </button>
                    <button
                      type="button"
                      className={`chip ${questionPreset === 'numbered' ? 'active' : ''}`}
                      onClick={() => setQuestionPreset('numbered')}
                    >
                      Numbered (Q1..QN)
                    </button>
                    {questionPreset === 'numbered' && (
                      <input
                        type="number"
                        min={1}
                        max={25}
                        className="q-count-input"
                        value={questionCount}
                        onChange={e => setQuestionCount(e.target.value)}
                        aria-label="Number of questions"
                      />
                    )}
                  </div>
                </div>
              </div>

              <button type="submit" className="btn-gold-sm">
                <PlusIcon size={16} /> Add Lesson to Exam Checklist
              </button>
            </form>
          )}

          {/* Lesson-wise & Question-wise Tick Cards */}
          {examLessons.length === 0 ? (
            <div className="empty-state">
              <TrophyIcon size={28} />
              <p>No lessons added yet for Exam Day. Add your exam chapters above to start ticking off questions!</p>
            </div>
          ) : (
            <div className="exam-lessons-list">
              {examLessons.map(lesson => {
                const doneCount = lesson.questions.filter(q => q.done).length
                const totalQ = lesson.questions.length
                const complete = totalQ > 0 && doneCount === totalQ

                return (
                  <motion.article
                    key={lesson.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`exam-lesson-card ${complete ? 'complete' : ''}`}
                  >
                    <div className="exam-lesson-head">
                      <div className="mission-icon-box">
                        <SubjectIcon subject={lesson.subject} size={18} />
                      </div>
                      <div className="exam-lesson-titles">
                        <span className="mission-subject">{lesson.subject}</span>
                        <h3>{lesson.lesson}</h3>
                      </div>
                      <span className={`chapter-count ${complete ? 'full' : doneCount > 0 ? 'some' : 'none'}`}>
                        {doneCount}/{totalQ}
                      </span>
                      {isStudent && (
                        <button
                          type="button"
                          className="icon-btn-sm"
                          onClick={() => onDeleteExamLesson(lesson.id)}
                          aria-label={`Remove ${lesson.lesson}`}
                        >
                          <TrashIcon size={15} />
                        </button>
                      )}
                    </div>

                    <div className="exam-q-list">
                      {lesson.questions.map(q => (
                        <div key={q.id} className={`exam-q-row ${q.done ? 'checked' : ''}`}>
                          <label className={`task-row ${q.done ? 'checked' : ''} ${!isStudent ? 'readonly' : ''}`}>
                            <input
                              type="checkbox"
                              className="sr-checkbox"
                              checked={q.done}
                              disabled={!isStudent}
                              onChange={e => onToggleExamQuestion(lesson.id, q.id, e.target.checked)}
                            />
                            <span className="custom-check" aria-hidden="true">
                              {q.done && <CheckIcon size={14} />}
                            </span>
                            <span className="task-label">{q.label}</span>
                          </label>
                          {isStudent && (
                            <button
                              type="button"
                              className="q-del-btn"
                              onClick={() => onDeleteExamQuestion(lesson.id, q.id)}
                              aria-label={`Delete ${q.label}`}
                            >
                              <CloseIcon size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {isStudent && (
                      <form
                        className="add-q-inline"
                        onSubmit={async e => {
                          e.preventDefault()
                          const label = (newQuestions[lesson.id] || '').trim()
                          if (!label) return
                          await onAddExamQuestion(lesson.id, label)
                          setNewQuestions(prev => ({ ...prev, [lesson.id]: '' }))
                        }}
                      >
                        <input
                          value={newQuestions[lesson.id] || ''}
                          onChange={e => setNewQuestions(prev => ({ ...prev, [lesson.id]: e.target.value }))}
                          placeholder="+ Add question (e.g. Ex 3.4 Q5, Essay 2)..."
                        />
                        <button type="submit" className="mini-save-btn">
                          Add
                        </button>
                      </form>
                    )}
                  </motion.article>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* Shortcut to Syllabus Adventure */}
      <div className="mechanics-head" style={{ padding: '0 4px' }}>
        <span className="muted-copy">Full 2026–27 chapter engine</span>
        <button type="button" className="text-link" onClick={() => onNavigate('syllabus')}>
          Open Syllabus Adventure →
        </button>
      </div>
    </div>
  )
}
