import { useState, type CSSProperties } from 'react'
import { SUBJECT_COLORS } from '../gamification'
import type { ExamEntry } from '../types'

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
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="ring-arc"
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

export function ExamLineChart({
  exams,
  subjects,
}: {
  exams: ExamEntry[]
  subjects: string[]
}) {
  const [focusSub, setFocusSub] = useState<string>('ALL')
  const [selectedIdx, setSelectedIdx] = useState<number>(Math.max(0, exams.length - 1))

  if (exams.length === 0) return null

  const safeIdx = Math.min(selectedIdx, exams.length - 1)
  const w = 640
  const h = 260
  const padL = 38
  const padR = 20
  const padT = 22
  const padB = 38
  const plotW = w - padL - padR
  const plotH = h - padT - padB

  const allVals = exams.flatMap(e => subjects.map(s => e.marks[s]).filter((v): v is number => typeof v === 'number'))
  const minVal = Math.max(0, Math.floor((Math.min(...allVals, 70) - 10) / 10) * 10)
  const maxVal = 100

  const xAt = (i: number) => (exams.length === 1 ? padL + plotW / 2 : padL + (i / (exams.length - 1)) * plotW)
  const yAt = (v: number) => padT + ((maxVal - v) / (maxVal - minVal || 1)) * plotH

  const targetY = yAt(96)
  const gridTicks = [minVal, Math.round((minVal + 100) / 2), 96, 100].filter(
    (v, i, arr) => v >= minVal && v <= 100 && arr.indexOf(v) === i,
  )

  const activeSubjects = focusSub === 'ALL' ? subjects : [focusSub]
  const activeExam = exams[safeIdx]

  return (
    <div className="chart-card">
      <div className="chart-head">
        <div>
          <h3>Subject Improvement Graph</h3>
          <p>Tap any exam point or filter a subject below</p>
        </div>
        <span className="target-legend">Target 96 (480+)</span>
      </div>

      <div className="chart-filters">
        <button
          type="button"
          className={`chart-pill ${focusSub === 'ALL' ? 'active' : ''}`}
          onClick={() => setFocusSub('ALL')}
        >
          All Subjects
        </button>
        {subjects.map(s => (
          <button
            key={s}
            type="button"
            className={`chart-pill ${focusSub === s ? 'active' : ''}`}
            style={{ '--pill-color': SUBJECT_COLORS[s] || '#39e58c' } as CSSProperties}
            onClick={() => setFocusSub(prev => (prev === s ? 'ALL' : s))}
          >
            <i className="dot" style={{ background: SUBJECT_COLORS[s] || '#39e58c' }} />
            {s === 'Social Science' ? 'Social' : s}
          </button>
        ))}
      </div>

      <div className="svg-scroll">
        <svg viewBox={`0 0 ${w} ${h}`} className="line-chart-svg" role="img" aria-label="Subject improvement graph">
          {/* Grid lines */}
          {gridTicks.map(t => {
            const y = yAt(t)
            const isTarget = t === 96
            return (
              <g key={t}>
                <line
                  x1={padL}
                  x2={w - padR}
                  y1={y}
                  y2={y}
                  stroke={isTarget ? 'rgba(245, 200, 91, 0.55)' : 'rgba(255, 255, 255, 0.08)'}
                  strokeDasharray={isTarget ? '5 4' : '3 4'}
                  strokeWidth={isTarget ? 1.5 : 1}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill={isTarget ? '#f5c85b' : '#9bb5aa'}
                >
                  {t}
                </text>
              </g>
            )
          })}

          {/* Selected exam vertical guide */}
          <line
            x1={xAt(safeIdx)}
            x2={xAt(safeIdx)}
            y1={padT}
            y2={h - padB}
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.5"
          />

          {/* Subject lines */}
          {activeSubjects.map(s => {
            const color = SUBJECT_COLORS[s] || '#39e58c'
            const pts = exams
              .map((e, i) => (typeof e.marks[s] === 'number' ? { x: xAt(i), y: yAt(e.marks[s]), v: e.marks[s], i } : null))
              .filter((p): p is { x: number; y: number; v: number; i: number } => p !== null)

            if (pts.length === 0) return null
            const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')

            return (
              <g key={s}>
                {pts.length > 1 && (
                  <path
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={focusSub === s ? 3.5 : 2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="chart-line-path"
                  />
                )}
                {pts.map(p => (
                  <circle
                    key={p.i}
                    cx={p.x}
                    cy={p.y}
                    r={p.i === safeIdx ? 5.5 : 4}
                    fill={p.i === safeIdx ? '#071b17' : color}
                    stroke={color}
                    strokeWidth={p.i === safeIdx ? 3 : 1.5}
                  />
                ))}
              </g>
            )
          })}

          {/* X-axis exam labels & clickable columns */}
          {exams.map((e, i) => (
            <g key={e.id} className="chart-col-hit" onClick={() => setSelectedIdx(i)}>
              <rect
                x={xAt(i) - 24}
                y={padT}
                width="48"
                height={plotH + padB}
                fill="transparent"
              />
              <text
                x={xAt(i)}
                y={h - 12}
                textAnchor="middle"
                fontSize="11"
                fontWeight={i === safeIdx ? '700' : '500'}
                fill={i === safeIdx ? '#f5c85b' : '#9bb5aa'}
              >
                {e.name.length > 11 ? e.name.slice(0, 10) + '…' : e.name}
              </text>
            </g>
          ))}

          {/* Target label */}
          <text x={w - padR} y={targetY - 5} textAnchor="end" fontSize="10" fill="#f5c85b" fontWeight="700">
            96% Goal
          </text>
        </svg>
      </div>

      {activeExam && (
        <div className="chart-tooltip">
          <div className="tooltip-head">
            <strong>{activeExam.name}</strong>
            <span>{activeExam.date}</span>
          </div>
          <div className="tooltip-marks">
            {subjects.map(s => (
              <span key={s} className="tooltip-chip" style={{ borderColor: SUBJECT_COLORS[s] }}>
                <i className="dot" style={{ background: SUBJECT_COLORS[s] }} />
                {s === 'Social Science' ? 'Social' : s}:{' '}
                <b>{typeof activeExam.marks[s] === 'number' ? activeExam.marks[s] : '—'}</b>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
