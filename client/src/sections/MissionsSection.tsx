import { computeAllStats } from '../gamification'
import { CheckIcon, FlameIcon, SubjectIcon, TargetIcon, TrophyIcon, ZapIcon } from '../icons'
import type { MissionItem, SectionId, StateData } from '../types'
import { ProgressRing } from '../components/Charts'

type Stats = ReturnType<typeof computeAllStats>

export function MissionsSection({
  data,
  stats,
  onToggleMission,
  onNavigate,
}: {
  data: StateData
  stats: Stats
  onToggleMission: (mission: MissionItem, nextDone: boolean, allCompleted: boolean) => void
  onNavigate: (s: SectionId) => void
}) {
  const isStudent = data.role === 'student'
  const total = stats.dailyMissions.length
  const doneCount = stats.completedTodayCount
  const pct = total ? Math.round((100 * doneCount) / total) : 0
  const allCleared = total > 0 && doneCount === total

  return (
    <div className="section-stack">
      {/* Daily Missions Hero */}
      <section className="missions-hero">
        <div className="missions-hero-left">
          <div className="mission-kicker-row">
            <span className="kicker-badge">TODAY’S MISSIONS</span>
            <span className="streak-pill">
              <FlameIcon size={14} /> {stats.streak}-day streak
            </span>
          </div>
          <h2>
            {doneCount} / {total} Missions Completed
          </h2>
          <p className="muted-copy">
            {allCleared
              ? 'Victory! You conquered every mission today and earned the Daily Champion badge.'
              : stats.streak === 0
                ? 'Fresh start today! Pick any mission below—every step earns XP.'
                : `Awesome momentum! Clear ${total - doneCount} more to extend your ${stats.streak}-day streak.`}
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
      </section>

      {/* Today's Challenge Banner */}
      <section className={`challenge-banner ${allCleared ? 'cleared' : ''}`}>
        <div className="challenge-icon">
          {allCleared ? <TrophyIcon size={22} /> : <TargetIcon size={22} />}
        </div>
        <div className="challenge-copy">
          <strong>Today’s Challenge</strong>
          <p>
            {allCleared
              ? 'Daily Champion badge unlocked for today! Keep shining.'
              : `Complete all ${total} missions today to unlock the Daily Champion badge!`}
          </p>
        </div>
      </section>

      {/* Mission Cards */}
      <section className="missions-list" aria-label="Daily mission checklist">
        {stats.dailyMissions.map((m, idx) => {
          const checked = stats.todayDoneIds.has(m.id)
          const nextDoneCount = checked ? doneCount - 1 : doneCount + 1
          const willCompleteAll = !checked && nextDoneCount === total

          return (
            <button
              key={m.id}
              type="button"
              disabled={!isStudent}
              style={{ animationDelay: `${idx * 55}ms` }}
              className={`mission-card ${checked ? 'done' : ''} ${m.isWeaknessBoost ? 'boost' : ''} ${!isStudent ? 'readonly' : ''}`}
              onClick={() => onToggleMission(m, !checked, willCompleteAll)}
            >
              <div className="mission-icon-box">
                {m.isWeaknessBoost ? <ZapIcon size={20} /> : <SubjectIcon subject={m.subject} size={20} />}
              </div>

              <div className="mission-body">
                <div className="mission-tags">
                  <span className="mission-subject">{m.subject}</span>
                  {m.isWeaknessBoost && <span className="boost-tag">Weakness Detector</span>}
                </div>
                <h3>{m.title}</h3>
                <p>{m.detail}</p>
                <div className="mission-meta">
                  <span>{m.minutes} minutes</span>
                  <span className="xp-pill">+{m.xp} XP</span>
                </div>
              </div>

              <span className={`mission-check ${checked ? 'checked' : ''}`} aria-hidden="true">
                {checked && <CheckIcon size={18} />}
              </span>
            </button>
          )
        })}
      </section>

      {/* Reward Mechanics Guide */}
      <section className="mechanics-card">
        <div className="mechanics-head">
          <h3>How Rewards Work</h3>
          <button type="button" className="text-link" onClick={() => onNavigate('syllabus')}>
            Open Syllabus Adventure →
          </button>
        </div>
        <div className="mechanics-grid">
          <div className="mech-item">
            <b>+20 XP</b>
            <span>Each syllabus study stage completed</span>
          </div>
          <div className="mech-item">
            <b>+15 XP</b>
            <span>Timed chapter test logged</span>
          </div>
          <div className="mech-item">
            <b>🔥 7 Days</b>
            <span>Unlocks the 7-Day Streak badge</span>
          </div>
          <div className="mech-item">
            <b>💯 100/100</b>
            <span>Unlocks Centum Hero & Legend badges</span>
          </div>
        </div>
      </section>
    </div>
  )
}
