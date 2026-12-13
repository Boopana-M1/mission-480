import { LEVELS, MOTIVATIONAL_QUOTES, computeAllStats } from '../gamification'
import { AwardIcon, FlameIcon, TargetIcon, TrophyCupArt, TrophyIcon, ZapIcon } from '../icons'
import type { SectionId, StateData } from '../types'
import { ProgressRing } from '../components/Charts'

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
      {/* Champion Hero Stage with Photo Backdrop, Trophy Cup & Floating Words */}
      <section className="champion-stage">
        <div
          className="stage-photo-bg"
          style={{ backgroundImage: `url(${data.photo})` }}
          aria-hidden="true"
        />
        <div className="stage-vignette" aria-hidden="true" />
        <div className="stage-rays" aria-hidden="true" />

        <div className="stage-floating-words" aria-hidden="true">
          <span className="float-word w1">CENTUM</span>
          <span className="float-word w2">VICTORY</span>
          <span className="float-word w3">480+</span>
          <span className="float-word w4">CHAMPION</span>
        </div>

        <div className="stage-content">
          <div className="stage-top-badges">
            <span className="goal-pill">
              <TargetIcon size={14} /> Target: 480+ / 500
            </span>
            <span className="streak-pill">
              <FlameIcon size={14} /> {stats.streak}-day streak
            </span>
          </div>

          <div className="stage-centerpiece">
            <div className="champion-portrait-wrap">
              <div className="portrait-halo" />
              <img src={data.photo} alt="Champion student" className="champion-portrait" />
              <div className="cup-overlay" title="Mission 480+ Champion Cup">
                <TrophyCupArt size={76} />
              </div>
              <span className="rank-chip-float">Lv {stats.level + 1}</span>
            </div>

            <div className="stage-identity">
              <p className="stage-kicker">SSLC 2027 · CLASS 10 ARENA</p>
              <h1>{LEVELS[stats.level]}</h1>
              <p className="stage-sub">
                {stats.xp} XP · {stats.unlockedCount}/{stats.badges.length} Badges Unlocked
              </p>

              <div className="stage-xp-bar">
                <div className="xp-row">
                  <span>Level {stats.level + 1} Progress</span>
                  <strong>
                    {stats.xpToNext > 0 ? `${stats.xpToNext} XP to next rank` : 'Max Rank!'}
                  </strong>
                </div>
                <div className="meter-track">
                  <div className="meter-fill gold shimmer" style={{ width: `${stats.levelProgress}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="stage-kpi-grid">
            <div className="stage-kpi">
              <span>Latest Score</span>
              <strong>{latestExam ? `${latestExam.scaled500}` : '—'}</strong>
              <small>{latestExam ? latestExam.name : 'No exam yet'}</small>
            </div>
            <div className="stage-kpi">
              <span>Est. Board Score</span>
              <strong className="mint-text">{estimated !== null ? `${estimated}` : '—'}</strong>
              <small>{estimated !== null ? 'Trend estimate' : 'Add exam marks'}</small>
            </div>
            <div className="stage-kpi">
              <span>Syllabus</span>
              <strong>{stats.overallPct.toFixed(0)}%</strong>
              <small>{stats.chaptersMastered} chapters mastered</small>
            </div>
            <div className="stage-kpi">
              <span>Centums</span>
              <strong className="gold-text">{stats.centumCount}</strong>
              <small>100/100 scores</small>
            </div>
          </div>
        </div>
      </section>

      {/* Motivational Quote + Guardian Message */}
      <section className="motivation-grid">
        <article className="quote-card">
          <span className="quote-tag">{quote.word}</span>
          <p>“{quote.quote}”</p>
        </article>

        {data.daily.guardianNote && (
          <article className="guardian-note-card">
            <div className="note-head">
              <TrophyIcon size={16} />
              <strong>Message from your Brother</strong>
            </div>
            <p>“{data.daily.guardianNote}”</p>
          </article>
        )}
      </section>

      {/* Quick Action Cards */}
      <section className="quick-hub">
        <button type="button" className="hub-card primary" onClick={() => onNavigate('missions')}>
          <ProgressRing
            value={Math.round((100 * stats.completedTodayCount) / Math.max(1, stats.dailyMissions.length))}
            size={62}
            stroke={6}
            color="#f5c85b"
            label={`${stats.completedTodayCount}/${stats.dailyMissions.length}`}
          />
          <div className="hub-text">
            <h3>Today’s Missions</h3>
            <p>
              {stats.completedTodayCount === stats.dailyMissions.length
                ? 'All daily missions cleared! Daily Champion unlocked.'
                : 'Complete today’s focused missions to build your streak.'}
            </p>
          </div>
          <ZapIcon size={20} className="hub-arrow" />
        </button>

        <button type="button" className="hub-card" onClick={() => onNavigate('trophies')}>
          <ProgressRing
            value={Math.round((100 * stats.unlockedCount) / Math.max(1, stats.badges.length))}
            size={62}
            stroke={6}
            color="#39e58c"
            label={`${stats.unlockedCount}`}
            sub="badges"
          />
          <div className="hub-text">
            <h3>Trophy Room</h3>
            <p>View unlocked Centum badges, streaks & subject trophies.</p>
          </div>
          <AwardIcon size={20} className="hub-arrow" />
        </button>
      </section>
    </div>
  )
}
