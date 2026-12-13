import { motion } from 'framer-motion'
import { useState } from 'react'
import { TotalExamChart } from '../components/Charts'
import { AnimatedNumber, SPRING_GENTLE, SpotlightCard, TextReveal } from '../components/MotionPrimitives'
import { computeAllStats } from '../gamification'
import { ChartIcon, CheckIcon, FlameIcon, TrophyIcon } from '../icons'
import type { SectionId, StateData } from '../types'

type Stats = ReturnType<typeof computeAllStats>

const buildLast28Days = (todayIso: string) => {
  const [y, m, d] = todayIso.split('-').map(Number)
  const base = new Date(y, m - 1, d)
  const days: { iso: string; shortLabel: string; dayNum: number }[] = []
  for (let offset = 27; offset >= 0; offset--) {
    const dt = new Date(base)
    dt.setDate(base.getDate() - offset)
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
    const shortLabel = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    days.push({ iso, shortLabel, dayNum: dt.getDate() })
  }
  return days
}

export function TrophySection({
  data,
  stats,
  onNavigate,
}: {
  data: StateData
  stats: Stats
  onNavigate: (s: SectionId) => void
}) {
  const days28 = buildLast28Days(stats.today)
  const completedSet = new Set(data.daily.completedDates || [])
  const [selectedDay, setSelectedDay] = useState(stats.today)

  const selectedList = data.daily.missionsByDate[selectedDay] || []
  const selectedEntries = data.daily.missionEntriesByDate?.[selectedDay] || {}
  const selectedLabel = days28.find(d => d.iso === selectedDay)?.shortLabel || selectedDay

  return (
    <div className="section-stack">
      {/* 1. Creative Daily Streak of Ticking To-Do List */}
      <SpotlightCard className="streak-visual-card" spotlightColor="rgba(255, 138, 101, 0.22)">
        <div className="streak-visual-head">
          <div className="streak-flame-orb">
            <motion.div
              animate={{ scale: [1, 1.14, 1], rotate: [-4, 4, -4] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            >
              <FlameIcon size={32} />
            </motion.div>
          </div>
          <div className="streak-title-block">
            <span className="kicker-badge">DAILY TO-DO STREAK</span>
            <h2>
              <TextReveal text={`${stats.streak}-Day Streak`} />
            </h2>
            <p className="muted-copy">
              <AnimatedNumber value={data.daily.completedDates.length} /> full day(s) cleared · Today:{' '}
              {stats.completedTodayCount}/{stats.totalCoreCount} targets ticked
            </p>
          </div>
          <div className="streak-big-num">
            <strong>
              <AnimatedNumber value={stats.streak} />
            </strong>
            <span>DAYS</span>
          </div>
        </div>

        {/* Today's 4-Target Connected Streak Chain */}
        <div className="todo-chain" aria-label="Today's to-do chain">
          {stats.coreMissions.map((m, idx) => {
            const done = stats.todayDoneIds.has(m.id)
            const shortName =
              m.subject === 'Maths'
                ? 'Maths 2 Sums'
                : m.subject === 'Social Science'
                  ? 'Social 1Q'
                  : m.subject === 'Science'
                    ? 'Science 1Q'
                    : 'School HW'
            return (
              <div key={m.id} className="chain-step-wrap">
                {idx > 0 && <span className={`chain-wire ${done ? 'lit' : ''}`} aria-hidden="true" />}
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ ...SPRING_GENTLE, delay: idx * 0.06 }}
                  className={`chain-node ${done ? 'done' : ''}`}
                >
                  <span className="chain-dot">{done ? <CheckIcon size={14} /> : <span>{idx + 1}</span>}</span>
                  <span className="chain-label">{shortName}</span>
                </motion.div>
              </div>
            )
          })}
        </div>

        {/* 28-Day Streak Calendar Heatmap */}
        <div className="heatmap-block">
          <div className="heatmap-head">
            <span>Last 28 Days Activity</span>
            <div className="heatmap-legend">
              <span>Less</span>
              <i className="hm-box lv0" />
              <i className="hm-box lv1" />
              <i className="hm-box lv2" />
              <i className="hm-box lv4" />
              <span>All Done</span>
            </div>
          </div>

          <div className="heatmap-grid">
            {days28.map((day, idx) => {
              const ticked = (data.daily.missionsByDate[day.iso] || []).length
              const full = completedSet.has(day.iso)
              const level = full || ticked >= 4 ? 'lv4' : ticked >= 2 ? 'lv2' : ticked >= 1 ? 'lv1' : 'lv0'
              const isToday = day.iso === stats.today
              const isSelected = day.iso === selectedDay

              return (
                <motion.button
                  key={day.iso}
                  type="button"
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: idx * 0.012 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setSelectedDay(day.iso)}
                  className={`hm-cell ${level} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                  title={`${day.shortLabel}: ${ticked}/${stats.totalCoreCount} ticked`}
                >
                  <span>{day.dayNum}</span>
                </motion.button>
              )
            })}
          </div>

          <div className="heatmap-detail">
            <strong>{selectedLabel}</strong>
            <span>
              {selectedList.length === 0
                ? 'No targets ticked on this day'
                : `${selectedList.length} target(s) ticked${
                    Object.values(selectedEntries)
                      .map(e => e.topic)
                      .filter(Boolean).length > 0
                      ? ` · Topics: ${Object.values(selectedEntries)
                          .map(e => e.topic)
                          .filter(Boolean)
                          .join(', ')}`
                      : ''
                  }`}
            </span>
          </div>
        </div>
      </SpotlightCard>

      {/* 2. ONLY the Out of 500 Exam Progress Card in Trophy Room */}
      {stats.examAnalytics.enriched.length === 0 ? (
        <SpotlightCard className="empty-state" tilt={false}>
          <ChartIcon size={32} />
          <h3>Total Score Progress (Out of 500)</h3>
          <p>
            This graph syncs automatically with <b>My Exam Results</b>. Once marks are entered there, your
            out-of-500 progress chart appears here!
          </p>
          <button type="button" className="btn-gold-sm" onClick={() => onNavigate('exams')}>
            <TrophyIcon size={15} /> Go to My Exam Results
          </button>
        </SpotlightCard>
      ) : (
        <TotalExamChart enriched={stats.examAnalytics.enriched} />
      )}
    </div>
  )
}
