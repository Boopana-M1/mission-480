import { motion } from 'framer-motion'
import { useState } from 'react'
import { ExamLineChart } from '../components/Charts'
import { AnimatedNumber, SPRING_GENTLE, SPRING_SNAPPY, SpotlightCard, TextReveal } from '../components/MotionPrimitives'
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

function TotalExamAreaChart({
  enriched,
}: {
  enriched: ReturnType<typeof computeAllStats>['examAnalytics']['enriched']
}) {
  const [activeIdx, setActiveIdx] = useState(Math.max(0, enriched.length - 1))
  if (enriched.length === 0) return null

  const safeIdx = Math.min(activeIdx, enriched.length - 1)
  const w = 640
  const h = 230
  const padL = 42
  const padR = 22
  const padT = 22
  const padB = 36
  const plotW = w - padL - padR
  const plotH = h - padT - padB

  const minScore = Math.max(0, Math.floor((Math.min(...enriched.map(e => e.scaled500), 300) - 40) / 50) * 50)
  const maxScore = 500

  const xAt = (i: number) => (enriched.length === 1 ? padL + plotW / 2 : padL + (i / (enriched.length - 1)) * plotW)
  const yAt = (v: number) => padT + ((maxScore - v) / (maxScore - minScore || 1)) * plotH

  const pts = enriched.map((e, i) => ({ x: xAt(i), y: yAt(e.scaled500), e, i }))
  const linePath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const areaPath =
    pts.length > 1
      ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(h - padB).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(h - padB).toFixed(1)} Z`
      : ''

  const yTarget = yAt(480)
  const ticks = [minScore, Math.round((minScore + 500) / 2), 480, 500].filter(
    (v, i, arr) => v >= minScore && v <= 500 && arr.indexOf(v) === i,
  )
  const active = enriched[safeIdx]

  return (
    <SpotlightCard className="chart-card" spotlightColor="rgba(57, 229, 140, 0.16)">
      <div className="chart-head">
        <div>
          <h3>Total Exam Score Progress (Out of 500)</h3>
          <p>Live trajectory from the exam marks you entered</p>
        </div>
        <span className="target-legend">480+ Target</span>
      </div>

      <div className="svg-scroll">
        <svg viewBox={`0 0 ${w} ${h}`} className="line-chart-svg" role="img" aria-label="Total exam score progress chart">
          <defs>
            <linearGradient id="totalAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#39e58c" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#39e58c" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {ticks.map(t => {
            const y = yAt(t)
            const isGoal = t === 480
            return (
              <g key={t}>
                <line
                  x1={padL}
                  x2={w - padR}
                  y1={y}
                  y2={y}
                  stroke={isGoal ? 'rgba(245, 200, 91, 0.6)' : 'rgba(255, 255, 255, 0.08)'}
                  strokeDasharray={isGoal ? '5 4' : '3 4'}
                  strokeWidth={isGoal ? 1.5 : 1}
                />
                <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill={isGoal ? '#f5c85b' : '#9bb5aa'}>
                  {t}
                </text>
              </g>
            )
          })}

          {areaPath && (
            <motion.path
              d={areaPath}
              fill="url(#totalAreaGrad)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7 }}
            />
          )}

          {pts.length === 1 && (
            <line
              x1={padL}
              x2={pts[0].x}
              y1={pts[0].y}
              y2={pts[0].y}
              stroke="#39e58c"
              strokeWidth="2.5"
              strokeDasharray="4 4"
            />
          )}

          {pts.length > 1 && (
            <motion.path
              d={linePath}
              fill="none"
              stroke="#39e58c"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
            />
          )}

          {pts.map(p => (
            <g key={p.e.id} className="chart-col-hit" onClick={() => setActiveIdx(p.i)}>
              <rect x={p.x - 24} y={padT} width="48" height={plotH + padB} fill="transparent" />
              <motion.circle
                cx={p.x}
                cy={p.y}
                animate={{ r: p.i === safeIdx ? 7 : 4.5 }}
                transition={SPRING_SNAPPY}
                fill={p.e.scaled500 >= 480 ? '#f5c85b' : '#071b17'}
                stroke={p.e.scaled500 >= 480 ? '#f5c85b' : '#39e58c'}
                strokeWidth="3"
              />
              <text
                x={p.x}
                y={p.y - 11}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill={p.i === safeIdx ? '#f5c85b' : '#f4f5f0'}
              >
                {p.e.scaled500}
              </text>
              <text
                x={p.x}
                y={h - 11}
                textAnchor="middle"
                fontSize="11"
                fontWeight={p.i === safeIdx ? '700' : '500'}
                fill={p.i === safeIdx ? '#f5c85b' : '#9bb5aa'}
              >
                {p.e.name.length > 11 ? p.e.name.slice(0, 10) + '…' : p.e.name}
              </text>
            </g>
          ))}

          <text x={w - padR} y={yTarget - 5} textAnchor="end" fontSize="10" fill="#f5c85b" fontWeight="700">
            480+ Goal
          </text>
        </svg>
      </div>

      {active && (
        <div className="total-chart-footer">
          <strong>{active.name}</strong>
          <span>
            {active.scaled500} / 500 ({active.pct.toFixed(1)}%)
            {active.delta !== null && (
              <em className={active.delta >= 0 ? 'mint-text' : 'danger-text'}>
                {' '}
                · {active.delta >= 0 ? `+${active.delta}` : active.delta} vs previous
              </em>
            )}
          </span>
        </div>
      )}
    </SpotlightCard>
  )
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
  const selectedLabel =
    days28.find(d => d.iso === selectedDay)?.shortLabel || selectedDay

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
                  <span className="chain-dot">
                    {done ? <CheckIcon size={14} /> : <span>{idx + 1}</span>}
                  </span>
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

      {/* 2. Exam Progress Line Charts (Driven by Entered Exam Marks) */}
      {stats.examAnalytics.enriched.length === 0 ? (
        <SpotlightCard className="empty-state" tilt={false}>
          <ChartIcon size={32} />
          <h3>Exam Progress Line Chart</h3>
          <p>
            This chart syncs automatically with <b>My Exam Results</b>. Once marks are entered there, your
            progress graph appears here live!
          </p>
          <button type="button" className="btn-gold-sm" onClick={() => onNavigate('exams')}>
            <TrophyIcon size={15} /> Go to My Exam Results
          </button>
        </SpotlightCard>
      ) : (
        <>
          <TotalExamAreaChart enriched={stats.examAnalytics.enriched} />
          <ExamLineChart exams={data.exams} subjects={stats.subjects} />
        </>
      )}
    </div>
  )
}
