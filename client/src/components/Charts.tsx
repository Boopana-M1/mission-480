import { motion } from 'framer-motion'
import { useId, useState } from 'react'
import { SUBJECT_COLORS } from '../gamification'
import type { ExamEntry } from '../types'
import { SPRING_SNAPPY, SpotlightCard } from './MotionPrimitives'

export function ProgressRing({
  value,
  size = 72,
  stroke = 7,
  color = '#39e58c',
  label,
  sub,
}: {
  value: number
  size?: number
  stroke?: number
  color?: string
  label?: string
  sub?: string
}) {
  const clamped = Math.max(0, Math.min(100, value))
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (clamped / 100) * circ

  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ring-svg">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {(label || sub) && (
        <div className="ring-center">
          {label && <strong>{label}</strong>}
          {sub && <span>{sub}</span>}
        </div>
      )}
    </div>
  )
}

type ChartPoint = {
  id: string
  label: string
  date: string
  value: number
}

function MetricAreaChartCard({
  title,
  subtitle,
  goalValue,
  goalLabel,
  maxValue,
  unitSuffix,
  color,
  points,
}: {
  title: string
  subtitle: string
  goalValue: number
  goalLabel: string
  maxValue: number
  unitSuffix: string
  color: string
  points: ChartPoint[]
}) {
  const gradId = useId().replace(/:/g, '')
  const [activeIdx, setActiveIdx] = useState(Math.max(0, points.length - 1))

  if (points.length === 0) {
    return (
      <SpotlightCard className="chart-card" tilt={false}>
        <div className="chart-head">
          <div>
            <h3>{title}</h3>
            <p>{subtitle}</p>
          </div>
          <span className="target-legend">{goalLabel}</span>
        </div>
        <p className="muted-copy">No marks entered for this subject yet.</p>
      </SpotlightCard>
    )
  }

  const safeIdx = Math.min(activeIdx, points.length - 1)
  const latest = points[points.length - 1]
  const prev = points.length >= 2 ? points[points.length - 2] : null
  const delta = prev ? latest.value - prev.value : null

  const w = 480
  const h = 210
  const padL = 44
  const padR = 26
  const padT = 28
  const padB = 34
  const plotW = w - padL - padR
  const plotH = h - padT - padB

  const step = maxValue === 500 ? 50 : 10
  const minVal = Math.max(
    0,
    Math.floor((Math.min(...points.map(p => p.value), goalValue - step * 2) - step) / step) * step,
  )

  const xAt = (i: number) => (points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW)
  const yAt = (v: number) => padT + ((maxValue - v) / (maxValue - minVal || 1)) * plotH

  const pts = points.map((p, i) => ({ ...p, x: xAt(i), y: yAt(p.value), i }))
  const linePath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const areaPath =
    pts.length > 1
      ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(h - padB).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(h - padB).toFixed(1)} Z`
      : ''

  const yGoal = yAt(goalValue)
  const ticks = [minVal, Math.round((minVal + maxValue) / 2), goalValue, maxValue].filter(
    (v, i, arr) => v >= minVal && v <= maxValue && arr.indexOf(v) === i,
  )
  const active = pts[safeIdx]

  return (
    <SpotlightCard className="chart-card" spotlightColor={`${color}26`} tilt={false}>
      <div className="chart-head">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <span className="chart-score-pill" style={{ borderColor: `${color}66`, color }}>
          {latest.value}
          {unitSuffix}
          {delta !== null && (
            <em className={delta >= 0 ? 'mint-text' : 'danger-text'}>
              {' '}
              ({delta >= 0 ? `+${delta}` : delta})
            </em>
          )}
        </span>
      </div>

      <div className="svg-scroll">
        <svg viewBox={`0 0 ${w} ${h}`} className="mini-chart-svg" role="img" aria-label={title}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.32" />
              <stop offset="100%" stopColor={color} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {ticks.map(t => {
            const y = yAt(t)
            const isGoal = t === goalValue
            return (
              <g key={t}>
                <line
                  x1={padL}
                  x2={w - padR}
                  y1={y}
                  y2={y}
                  stroke={isGoal ? 'rgba(245, 200, 91, 0.58)' : 'rgba(255, 255, 255, 0.08)'}
                  strokeDasharray={isGoal ? '5 4' : '3 4'}
                  strokeWidth={isGoal ? 1.4 : 1}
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
              fill={`url(#${gradId})`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6 }}
            />
          )}

          {pts.length === 1 && (
            <line
              x1={padL}
              x2={pts[0].x}
              y1={pts[0].y}
              y2={pts[0].y}
              stroke={color}
              strokeWidth="2.5"
              strokeDasharray="4 4"
            />
          )}

          {pts.length > 1 && (
            <motion.path
              d={linePath}
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            />
          )}

          {pts.map(p => (
            <g key={p.id} className="chart-col-hit" onClick={() => setActiveIdx(p.i)}>
              <rect x={p.x - 24} y={padT} width="48" height={plotH + padB} fill="transparent" />
              <motion.circle
                cx={p.x}
                cy={p.y}
                animate={{ r: p.i === safeIdx ? 6.5 : 4.2 }}
                transition={SPRING_SNAPPY}
                fill={p.value >= goalValue ? '#f5c85b' : '#071b17'}
                stroke={p.value >= goalValue ? '#f5c85b' : color}
                strokeWidth="2.8"
              />
              <text
                x={p.x}
                y={p.y - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill={p.i === safeIdx ? '#f5c85b' : '#f4f5f0'}
              >
                {p.value}
              </text>
              <text
                x={p.x}
                y={h - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight={p.i === safeIdx ? '700' : '500'}
                fill={p.i === safeIdx ? '#f5c85b' : '#9bb5aa'}
              >
                {p.label.length > 11 ? p.label.slice(0, 10) + '…' : p.label}
              </text>
            </g>
          ))}

          <text x={w - padR} y={yGoal - 5} textAnchor="end" fontSize="10" fill="#f5c85b" fontWeight="700">
            {goalLabel}
          </text>
        </svg>
      </div>

      {active && (
        <div className="total-chart-footer">
          <strong>{active.label}</strong>
          <span>
            {active.value}
            {unitSuffix} · {active.date}
          </span>
        </div>
      )}
    </SpotlightCard>
  )
}

export function TotalExamChart({
  enriched,
}: {
  enriched: { id: string; name: string; date: string; scaled500: number }[]
}) {
  return (
    <MetricAreaChartCard
      title="Total Score (Out of 500)"
      subtitle="Overall progress across all exams"
      goalValue={480}
      goalLabel="480+ Goal"
      maxValue={500}
      unitSuffix=" / 500"
      color="#39e58c"
      points={enriched.map(e => ({
        id: e.id,
        label: e.name,
        date: e.date,
        value: e.scaled500,
      }))}
    />
  )
}

export function SubjectExamChart({
  subject,
  exams,
}: {
  subject: string
  exams: ExamEntry[]
}) {
  const pts: ChartPoint[] = []
  for (const e of exams) {
    if (typeof e.marks[subject] === 'number') {
      pts.push({
        id: e.id,
        label: e.name,
        date: e.date,
        value: e.marks[subject],
      })
    }
  }

  return (
    <MetricAreaChartCard
      title={subject}
      subtitle="Individual subject progress (out of 100)"
      goalValue={96}
      goalLabel="96 Goal"
      maxValue={100}
      unitSuffix=" / 100"
      color={SUBJECT_COLORS[subject] || '#39e58c'}
      points={pts}
    />
  )
}
