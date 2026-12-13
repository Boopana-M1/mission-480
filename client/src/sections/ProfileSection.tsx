import { motion } from 'framer-motion'
import { ProgressRing } from '../components/Charts'
import {
  AnimatedNumber,
  KineticMarquee,
  SPRING_GENTLE,
  SPRING_SNAPPY,
  ShimmerButton,
  SpotlightCard,
  TextReveal,
} from '../components/MotionPrimitives'
import { LEVELS, MOTIVATIONAL_QUOTES, computeAllStats } from '../gamification'
import { AwardIcon, FlameIcon, TargetIcon, TrophyCupArt, TrophyIcon, ZapIcon } from '../icons'
import type { SectionId, StateData } from '../types'

type Stats = ReturnType<typeof computeAllStats>

export function ProfileSection({
  data,
  stats,
  onNavigate,
}: {
  data: StateData
  stats: Stats
  onNavigate: (s: SectionId) => void
}) {
  const quoteIdx = Math.abs(stats.taskDoneCount + stats.completedTodayCount) % MOTIVATIONAL_QUOTES.length
  const quote = MOTIVATIONAL_QUOTES[quoteIdx]
  const latestExam = stats.examAnalytics.latest
  const estimated = stats.examAnalytics.estimatedScore

  return (
    <div className="section-stack">
      <KineticMarquee
        items={[
          'TARGET 480+ / 500',
          'CENTUM MINDSET',
          'VICTORY IN PROGRESS',
          'SSLC 2027 CHAMPION',
          'CONSISTENCY WINS',
        ]}
      />

      {/* Awwwards + Aceternity Champion Hero Stage */}
      <SpotlightCard className="champion-stage" spotlightColor="rgba(245, 200, 91, 0.24)">
        <div
          className="stage-photo-bg"
          style={{ backgroundImage: `url(${data.photo})` }}
          aria-hidden="true"
        />
        <div className="stage-vignette" aria-hidden="true" />
        <div className="stage-rays" aria-hidden="true" />
        <div className="holo-sheen" aria-hidden="true" />

        <div className="stage-floating-words" aria-hidden="true">
          <span className="float-word w1">CENTUM</span>
          <span className="float-word w2">VICTORY</span>
          <span className="float-word w3">480+</span>
          <span className="float-word w4">CHAMPION</span>
        </div>

        <div className="stage-content">
          <div className="stage-top-badges">
            <motion.span
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={SPRING_SNAPPY}
              className="goal-pill"
            >
              <TargetIcon size={14} /> Target: 480+ / 500
            </motion.span>
            <motion.span
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={SPRING_SNAPPY}
              className="streak-pill"
            >
              <FlameIcon size={14} /> <AnimatedNumber value={stats.streak} />-day streak
            </motion.span>
          </div>

          <div className="stage-centerpiece">
            <motion.div
              className="champion-portrait-wrap"
              whileHover={{ scale: 1.05 }}
              transition={SPRING_SNAPPY}
            >
              <div className="portrait-halo" />
              <img src={data.photo} alt="Champion student" className="champion-portrait" />
              <motion.div
                className="cup-overlay"
                animate={{ y: [0, -7, 0], rotate: [-3, 3, -3] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                title="Mission 480+ Champion Cup"
              >
                <TrophyCupArt size={78} />
              </motion.div>
              <span className="rank-chip-float">Lv {stats.level + 1}</span>
            </motion.div>

            <div className="stage-identity">
              <p className="stage-kicker">SSLC 2027 · CLASS 10 ARENA</p>
              <h1>
                <TextReveal text={LEVELS[stats.level]} />
              </h1>
              <p className="stage-sub">
                <AnimatedNumber value={stats.xp} suffix=" XP" /> · {stats.unlockedCount}/{stats.badges.length} Badges
                Unlocked
              </p>

              <div className="stage-xp-bar">
                <div className="xp-row">
                  <span>Level {stats.level + 1} Progress</span>
                  <strong>
                    {stats.xpToNext > 0 ? `${stats.xpToNext} XP to next rank` : 'Max Rank!'}
                  </strong>
                </div>
                <div className="meter-track">
                  <motion.div
                    className="meter-fill gold shimmer"
                    initial={{ width: 0 }}
                    animate={{ width: `${stats.levelProgress}%` }}
                    transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
              </div>

              <div className="stage-cta-row">
                <ShimmerButton onClick={() => onNavigate('missions')}>
                  <ZapIcon size={16} />
                  <span>Launch Today’s Missions</span>
                </ShimmerButton>
              </div>
            </div>
          </div>

          <div className="stage-kpi-grid">
            <motion.div className="stage-kpi" whileHover={{ y: -3 }} transition={SPRING_SNAPPY}>
              <span>Latest Score</span>
              <strong>{latestExam ? <AnimatedNumber value={latestExam.scaled500} /> : '—'}</strong>
              <small>{latestExam ? latestExam.name : 'No exam yet'}</small>
            </motion.div>
            <motion.div className="stage-kpi" whileHover={{ y: -3 }} transition={SPRING_SNAPPY}>
              <span>Est. Board Score</span>
              <strong className="mint-text">
                {estimated !== null ? <AnimatedNumber value={estimated} /> : '—'}
              </strong>
              <small>{estimated !== null ? 'Trend estimate' : 'Add exam marks'}</small>
            </motion.div>
            <motion.div className="stage-kpi" whileHover={{ y: -3 }} transition={SPRING_SNAPPY}>
              <span>Syllabus</span>
              <strong>
                <AnimatedNumber value={stats.overallPct} decimals={0} suffix="%" />
              </strong>
              <small>{stats.chaptersMastered} chapters mastered</small>
            </motion.div>
            <motion.div className="stage-kpi" whileHover={{ y: -3 }} transition={SPRING_SNAPPY}>
              <span>Centums</span>
              <strong className="gold-text">
                <AnimatedNumber value={stats.centumCount} />
              </strong>
              <small>100/100 scores</small>
            </motion.div>
          </div>
        </div>
      </SpotlightCard>

      {/* Motivational Quote + Guardian Message */}
      <section className="motivation-grid">
        <SpotlightCard className="quote-card" spotlightColor="rgba(245, 200, 91, 0.14)" delay={0.05}>
          <span className="quote-tag">{quote.word}</span>
          <p>“{quote.quote}”</p>
        </SpotlightCard>

        {data.daily.guardianNote && (
          <SpotlightCard
            className="guardian-note-card"
            spotlightColor="rgba(90, 169, 255, 0.18)"
            delay={0.1}
          >
            <div className="note-head">
              <TrophyIcon size={16} />
              <strong>Message from your Brother</strong>
            </div>
            <p>“{data.daily.guardianNote}”</p>
          </SpotlightCard>
        )}
      </section>

      {/* Quick Action Hub */}
      <section className="quick-hub">
        <motion.button
          type="button"
          whileHover={{ y: -3, scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          transition={SPRING_GENTLE}
          className="hub-card primary"
          onClick={() => onNavigate('missions')}
        >
          <ProgressRing
            value={Math.round((100 * stats.completedTodayCount) / Math.max(1, stats.totalCoreCount))}
            size={62}
            stroke={6}
            color="#f5c85b"
            label={`${stats.completedTodayCount}/${stats.totalCoreCount}`}
          />
          <div className="hub-text">
            <h3>{stats.dayMode === 'exam' ? 'Exam Day Checklist' : 'Today’s Missions'}</h3>
            <p>
              {stats.dayMode === 'exam'
                ? `${stats.examPrep.lessons.length} exam lesson(s) queued — tap to tick questions.`
                : stats.completedTodayCount === stats.totalCoreCount
                  ? 'All 4 daily targets cleared! Daily Champion unlocked.'
                  : 'Maths 2 sums, Social 1Q, Science 1Q & School Homework.'}
            </p>
          </div>
          <ZapIcon size={20} className="hub-arrow" />
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -3, scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          transition={SPRING_GENTLE}
          className="hub-card"
          onClick={() => onNavigate('trophies')}
        >
          <ProgressRing
            value={Math.min(100, Math.round((100 * stats.streak) / 7))}
            size={62}
            stroke={6}
            color="#39e58c"
            label={`${stats.streak}d`}
            sub="streak"
          />
          <div className="hub-text">
            <h3>Trophy Room</h3>
            <p>Visual daily to-do streak calendar & exam progress line chart.</p>
          </div>
          <AwardIcon size={20} className="hub-arrow" />
        </motion.button>
      </section>
    </div>
  )
}
