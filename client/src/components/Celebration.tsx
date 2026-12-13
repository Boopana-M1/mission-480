import type { CSSProperties } from 'react'
import { TrophyIcon } from '../icons'
import type { CelebrationEvent } from '../types'

const PARTICLES = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * 360
  const dist = 65 + (i % 4) * 28
  const colors = ['#f5c85b', '#39e58c', '#5aa9ff', '#ff8a65', '#b388ff']
  return {
    id: i,
    tx: `${Math.round(Math.cos((angle * Math.PI) / 180) * dist)}px`,
    ty: `${Math.round(Math.sin((angle * Math.PI) / 180) * dist - 20)}px`,
    color: colors[i % colors.length],
    delay: `${(i % 5) * 0.03}s`,
  }
})

export function CelebrationOverlay({ event }: { event: CelebrationEvent | null }) {
  if (!event) return null

  return (
    <div key={event.id} className="celebration-layer" aria-live="polite">
      <div className="confetti-burst">
        {PARTICLES.map(p => (
          <span
            key={p.id}
            className="confetti-dot"
            style={
              {
                '--tx': p.tx,
                '--ty': p.ty,
                '--c': p.color,
                animationDelay: p.delay,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="celebration-toast">
        <span className="celebration-icon">
          <TrophyIcon size={18} />
        </span>
        <div>
          <strong>{event.title}</strong>
          {(event.xpText || event.badgeTitle) && (
            <p>{event.badgeTitle ? `Badge progress: ${event.badgeTitle}` : event.xpText}</p>
          )}
        </div>
      </div>
    </div>
  )
}
