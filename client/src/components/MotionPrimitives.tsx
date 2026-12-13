import { animate, motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'

export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 380, damping: 28, mass: 0.8 }
export const SPRING_GENTLE = { type: 'spring' as const, stiffness: 220, damping: 24, mass: 0.9 }

/**
 * Aceternity + Motion Primitives style 3D Tilt + Radial Spotlight Card
 */
export function SpotlightCard({
  children,
  className = '',
  tilt = true,
  spotlightColor = 'rgba(245, 200, 91, 0.18)',
  delay = 0,
}: {
  children: ReactNode
  className?: string
  tilt?: boolean
  spotlightColor?: string
  delay?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const [pos, setPos] = useState({ x: '50%', y: '50%', active: false })

  const sx = useSpring(mx, { stiffness: 260, damping: 24 })
  const sy = useSpring(my, { stiffness: 260, damping: 24 })
  const rotateX = useTransform(sy, [0, 1], tilt ? [5, -5] : [0, 0])
  const rotateY = useTransform(sx, [0, 1], tilt ? [-6, 6] : [0, 0])

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    mx.set(px)
    my.set(py)
    setPos({ x: `${Math.round(px * 100)}%`, y: `${Math.round(py * 100)}%`, active: true })
  }

  const handleLeave = () => {
    mx.set(0.5)
    my.set(0.5)
    setPos(prev => ({ ...prev, active: false }))
  }

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ ...SPRING_GENTLE, delay }}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 900,
      }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`spotlight-card ${pos.active ? 'is-lit' : ''} ${className}`}
    >
      <div
        className="spotlight-glow"
        style={{
          background: `radial-gradient(320px circle at ${pos.x} ${pos.y}, ${spotlightColor}, transparent 70%)`,
          opacity: pos.active ? 1 : 0,
        }}
        aria-hidden="true"
      />
      <div className="spotlight-inner">{children}</div>
    </motion.div>
  )
}

/**
 * Motion Primitives AnimatedNumber counter
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  suffix = '',
  prefix = '',
}: {
  value: number
  decimals?: number
  suffix?: string
  prefix?: string
}) {
  const [display, setDisplay] = useState(value)
  const prevRef = useRef(0)

  useEffect(() => {
    const controls = animate(prevRef.current, value, {
      duration: 0.75,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: v => setDisplay(v),
    })
    prevRef.current = value
    return () => controls.stop()
  }, [value])

  return (
    <span>
      {prefix}
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display)}
      {suffix}
    </span>
  )
}

/**
 * Motion Primitives Blur-Slide Text Reveal
 */
export function TextReveal({
  text,
  className = '',
  delay = 0,
}: {
  text: string
  className?: string
  delay?: number
}) {
  const words = text.split(' ')
  return (
    <span className={`text-reveal ${className}`}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.42, delay: delay + idx * 0.055, ease: [0.22, 1, 0.36, 1] }}
          className="reveal-word"
        >
          {word}
          {idx < words.length - 1 ? '\u00A0' : ''}
        </motion.span>
      ))}
    </span>
  )
}

/**
 * Awwwards-style Infinite Kinetic Marquee
 */
export function KineticMarquee({ items }: { items: string[] }) {
  const track = [...items, ...items]
  return (
    <div className="kinetic-marquee" aria-hidden="true">
      <div className="marquee-track">
        {track.map((item, idx) => (
          <span key={idx} className="marquee-item">
            <i>★</i> {item}
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * Uiverse + Awwwards Shimmer Action Button with spring bounce
 */
export function ShimmerButton({
  children,
  onClick,
  className = '',
  type = 'button',
  disabled = false,
}: {
  children: ReactNode
  onClick?: () => void
  className?: string
  type?: 'button' | 'submit'
  disabled?: boolean
}) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      whileHover={{ scale: 1.025, y: -1 }}
      whileTap={{ scale: 0.96 }}
      transition={SPRING_SNAPPY}
      className={`uiverse-shimmer-btn ${className}`}
    >
      <span className="shimmer-sweep" aria-hidden="true" />
      <span className="shimmer-content">{children}</span>
    </motion.button>
  )
}
