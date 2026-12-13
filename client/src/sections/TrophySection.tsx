import { LEVELS, computeAllStats } from '../gamification'
import { AwardIcon, CheckIcon, FlameIcon, TrophyIcon } from '../icons'

type Stats = ReturnType<typeof computeAllStats>

export function TrophySection({ stats }: { stats: Stats }) {
  const milestones = stats.badges.filter(b => b.category !== 'subject')
  const subjectTrophies = stats.badges.filter(b => b.category === 'subject')

  return (
    <div className="section-stack">
      {/* Trophy Room Summary */}
      <section className="trophy-hero">
        <div className="trophy-hero-icon">
          <TrophyIcon size={32} />
        </div>
        <div className="trophy-hero-copy">
          <h2>Trophy Room</h2>
          <p>
            {stats.unlockedCount} of {stats.badges.length} badges unlocked · {stats.centumCount} Centums ·{' '}
            {stats.streak}-day streak
          </p>
        </div>
        <div className="trophy-counter">
          <strong>{stats.unlockedCount}</strong>
          <span>/ {stats.badges.length}</span>
        </div>
      </section>

      {/* Milestones & Centum Badges */}
      <section className="trophy-group">
        <div className="group-head">
          <h3>Streaks, Centums & Milestones</h3>
          <span>
            <FlameIcon size={14} /> Earn XP & unlock every medal
          </span>
        </div>
        <div className="badge-grid">
          {milestones.map((b, i) => (
            <article
              key={b.id}
              style={{ animationDelay: `${i * 45}ms` }}
              className={`badge-card ${b.accent} ${b.unlocked ? 'unlocked' : 'locked'}`}
            >
              <div className="badge-medal">
                {b.unlocked ? <TrophyIcon size={24} /> : <AwardIcon size={24} />}
              </div>
              <div className="badge-info">
                <div className="badge-title-row">
                  <h4>{b.title}</h4>
                  {b.unlocked && (
                    <span className="unlocked-tag">
                      <CheckIcon size={11} /> Earned
                    </span>
                  )}
                </div>
                <p>{b.desc}</p>
                <div className="meter-track compact">
                  <div
                    className={`meter-fill ${b.unlocked ? 'mint' : 'gold'}`}
                    style={{ width: `${b.progressPct}%` }}
                  />
                </div>
                <small>{b.progressText}</small>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Subject Mastery Trophies */}
      <section className="trophy-group">
        <div className="group-head">
          <h3>Subject Mastery Trophies</h3>
          <span>Complete 100% of a subject’s chapters</span>
        </div>
        <div className="badge-grid">
          {subjectTrophies.map((b, i) => (
            <article
              key={b.id}
              style={{ animationDelay: `${i * 50}ms` }}
              className={`badge-card gold ${b.unlocked ? 'unlocked' : 'locked'}`}
            >
              <div className="badge-medal">
                <TrophyIcon size={24} />
              </div>
              <div className="badge-info">
                <div className="badge-title-row">
                  <h4>{b.title}</h4>
                  {b.unlocked && (
                    <span className="unlocked-tag">
                      <CheckIcon size={11} /> Mastered
                    </span>
                  )}
                </div>
                <p>{b.desc}</p>
                <div className="meter-track compact">
                  <div
                    className={`meter-fill ${b.unlocked ? 'mint' : 'gold'}`}
                    style={{ width: `${b.progressPct}%` }}
                  />
                </div>
                <small>{b.progressText}</small>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Rank Ladder */}
      <section className="rank-ladder-card">
        <h3>Rank Ladder</h3>
        <div className="rank-ladder">
          {LEVELS.map((rank, idx) => {
            const reached = idx <= stats.level
            const current = idx === stats.level
            return (
              <div key={rank} className={`rank-step ${reached ? 'reached' : ''} ${current ? 'current' : ''}`}>
                <span className="rank-num">Lv {idx + 1}</span>
                <strong>{rank}</strong>
                <small>{idx * 500} XP</small>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
