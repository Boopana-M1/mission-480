import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CelebrationOverlay } from './components/Celebration'
import { SPRING_SNAPPY, ShimmerButton } from './components/MotionPrimitives'
import { LEVELS, computeAllStats } from './gamification'
import {
  ChartIcon,
  CompassIcon,
  EyeIcon,
  EyeOffIcon,
  FlameIcon,
  LogOutIcon,
  RefreshIcon,
  ShieldIcon,
  TargetIcon,
  TrophyIcon,
  UserIcon,
} from './icons'
import { ExamsSection } from './sections/ExamsSection'
import { MissionsSection } from './sections/MissionsSection'
import { MonitorSection } from './sections/MonitorSection'
import { ProfileSection } from './sections/ProfileSection'
import { SyllabusSection } from './sections/SyllabusSection'
import { TrophySection } from './sections/TrophySection'
import './style.css'
import type { CelebrationEvent, DayMode, MissionItem, SectionId, StateData } from './types'

const AUTH_STORAGE_KEY = 'mission480_auth'

const toBase64Utf8 = (str: string) => {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

const readStoredAuth = () => {
  try {
    return localStorage.getItem(AUTH_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

const writeStoredAuth = (value: string) => {
  try {
    if (value) localStorage.setItem(AUTH_STORAGE_KEY, value)
    else localStorage.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
}

const NAV_ITEMS: { id: SectionId; label: string; short: string; desc: string }[] = [
  { id: 'profile', label: 'Champion Profile', short: 'Profile', desc: 'Rank, target 480+ & status' },
  { id: 'missions', label: 'Daily Missions', short: 'Missions', desc: 'Today’s focus & streak' },
  { id: 'exams', label: 'My Exam Results', short: 'Exams', desc: 'Marks, graph & forecast' },
  { id: 'syllabus', label: 'Syllabus Adventure', short: 'Syllabus', desc: '5 subjects · 6-stage prep' },
  { id: 'trophies', label: 'Trophy Room', short: 'Trophies', desc: 'Daily streak & exam progress' },
  { id: 'monitor', label: "Brother's Progress", short: 'Monitor', desc: 'Guardian report & alerts' },
]

function NavIcon({ id, size = 19 }: { id: SectionId; size?: number }) {
  switch (id) {
    case 'profile':
      return <UserIcon size={size} />
    case 'missions':
      return <TargetIcon size={size} />
    case 'exams':
      return <ChartIcon size={size} />
    case 'syllabus':
      return <CompassIcon size={size} />
    case 'trophies':
      return <TrophyIcon size={size} />
    case 'monitor':
      return <ShieldIcon size={size} />
  }
}

function App() {
  const [auth, setAuth] = useState(readStoredAuth)
  const [data, setData] = useState<StateData | null>(null)
  const [section, setSection] = useState<SectionId>('missions')
  const [subject, setSubject] = useState('Maths')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(() => Boolean(readStoredAuth()))
  const [syncing, setSyncing] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null)
  const inFlight = useRef(0)
  const initializedRole = useRef(false)
  const celebTimer = useRef<number | null>(null)

  const celebrate = useCallback((title: string, xpText?: string, badgeTitle?: string) => {
    if (celebTimer.current) window.clearTimeout(celebTimer.current)
    setCelebration({ id: Date.now(), title, xpText, badgeTitle })
    celebTimer.current = window.setTimeout(() => setCelebration(null), 2600)
  }, [])

  const apiCall = useCallback(
    async (path: string, token: string, method = 'GET', body?: object) => {
      const res = await fetch('/api/' + path, {
        method,
        headers: { Authorization: token, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      })
      if (!res.ok) {
        if (res.status === 401) {
          writeStoredAuth('')
          throw new Error('Wrong name or password')
        }
        if (res.status === 403) throw new Error('Read-only account cannot edit progress.')
        if (res.status === 429) throw new Error('Too many login attempts. Wait a minute.')
        throw new Error('Could not reach the server. Try again.')
      }
      if (res.status === 204) return null
      return (await res.json()) as Partial<StateData>
    },
    [],
  )

  const load = useCallback(
    async (token = auth, options: { manual?: boolean; poll?: boolean } = {}) => {
      if (!token) return
      if (options.manual) setSyncing(true)
      try {
        const suffix = options.poll ? 'state?poll=1' : 'state'
        const incoming = await apiCall(suffix, token)
        if (!incoming) return
        setData(prev => {
          const merged: StateData = {
            role: incoming.role || prev?.role || 'student',
            tasks: incoming.tasks || prev?.tasks || [],
            revisionIntervals: incoming.revisionIntervals || prev?.revisionIntervals || ['1d', '3d', '7d', '14d'],
            syllabus: incoming.syllabus || prev?.syllabus || {},
            done: incoming.done || prev?.done || [],
            chapterTests: incoming.chapterTests || prev?.chapterTests || [],
            exams: incoming.exams || prev?.exams || [],
            daily: incoming.daily || prev?.daily || { completedDates: [], missionsByDate: {}, guardianNote: '' },
            photo: incoming.photo || prev?.photo || '',
          }
          if (!initializedRole.current) {
            initializedRole.current = true
            setSection(merged.role === 'guardian' ? 'monitor' : 'missions')
          }
          return merged
        })
        setAuth(token)
        writeStoredAuth(token)
        setErr('')
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Could not reach the server. Try again.'
        if (msg === 'Wrong name or password') {
          setAuth('')
          setData(null)
          initializedRole.current = false
        }
        setErr(msg)
      } finally {
        setLoading(false)
        setSyncing(false)
      }
    },
    [apiCall, auth],
  )

  useEffect(() => {
    if (auth && !data) load(auth)
  }, [auth, data, load])

  useEffect(() => {
    if (!auth || !data) return
    const timer = setInterval(() => {
      if (inFlight.current === 0) load(auth, { poll: true })
    }, 15000)
    return () => clearInterval(timer)
  }, [auth, data, load])

  const stats = useMemo(() => (data ? computeAllStats(data) : null), [data])

  const logout = () => {
    writeStoredAuth('')
    setAuth('')
    setData(null)
    setErr('')
    initializedRole.current = false
  }

  const navigate = (target: SectionId) => {
    setSection(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const toggleSyllabusKey = async (
    key: string,
    payload: { subject: string; chapter: string; task?: string; interval?: string; done: boolean },
    xpLabel: string,
  ) => {
    if (!data || data.role !== 'student') return
    setErr('')
    setData(prev => {
      if (!prev) return prev
      const set = new Set(prev.done)
      if (payload.done) set.add(key)
      else set.delete(key)
      return { ...prev, done: [...set] }
    })

    if (payload.done) celebrate('Stage Completed!', xpLabel)

    inFlight.current += 1
    let ok = false
    try {
      await apiCall('tick', auth, 'PUT', payload)
      ok = true
    } catch (e) {
      setData(prev => {
        if (!prev) return prev
        const set = new Set(prev.done)
        if (payload.done) set.delete(key)
        else set.add(key)
        return { ...prev, done: [...set] }
      })
      setErr(e instanceof Error ? e.message : 'Failed to save progress.')
    } finally {
      inFlight.current = Math.max(0, inFlight.current - 1)
      if (ok && inFlight.current === 0) load(auth, { poll: true })
    }
  }

  const handleToggleMission = async (
    mission: MissionItem,
    nextDone: boolean,
    allCompleted: boolean,
    meta?: { topic?: string; note?: string },
  ) => {
    if (!data || !stats || data.role !== 'student') return
    const date = stats.today
    setErr('')
    setData(prev => {
      if (!prev) return prev
      const map = { ...(prev.daily.missionsByDate || {}) }
      const set = new Set(map[date] || [])
      if (nextDone) set.add(mission.id)
      else set.delete(mission.id)
      map[date] = [...set]

      const dates = new Set(prev.daily.completedDates || [])
      if (allCompleted) dates.add(date)
      else dates.delete(date)
      return {
        ...prev,
        daily: { ...prev.daily, missionsByDate: map, completedDates: [...dates].sort() },
      }
    })

    if (nextDone) {
      celebrate(
        allCompleted ? 'Daily Challenge Cleared!' : 'Mission Accomplished!',
        `+${mission.xp} XP`,
        allCompleted ? 'Daily Champion' : undefined,
      )
    }

    inFlight.current += 1
    let ok = false
    try {
      await apiCall('daily', auth, 'PUT', {
        date,
        missionId: mission.id,
        done: nextDone,
        allCompleted,
        subject: mission.subject,
        topic: meta?.topic || '',
        note: meta?.note || '',
      })
      ok = true
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to update mission.')
      await load(auth, { poll: true })
    } finally {
      inFlight.current = Math.max(0, inFlight.current - 1)
      if (ok && inFlight.current === 0) load(auth, { poll: true })
    }
  }

  const handleSetDayMode = async (mode: DayMode) => {
    if (!data || data.role !== 'student') return
    setData(prev => (prev ? { ...prev, daily: { ...prev.daily, dayMode: mode } } : prev))
    await apiCall('day-mode', auth, 'PUT', { mode })
    await load(auth, { poll: true })
  }

  const handleAddExamLesson = async (payload: { subject: string; lesson: string; questions: string[] }) => {
    await apiCall('exam-prep/lesson', auth, 'POST', payload)
    await load(auth, { poll: true })
  }

  const handleAddExamQuestion = async (lessonId: string, label: string) => {
    await apiCall('exam-prep/question', auth, 'POST', { lessonId, label })
    await load(auth, { poll: true })
  }

  const handleToggleExamQuestion = async (lessonId: string, questionId: string, done: boolean) => {
    await apiCall('exam-prep/toggle', auth, 'PUT', { lessonId, questionId, done })
    if (done) celebrate('Question Revised!', '+10 XP')
    await load(auth, { poll: true })
  }

  const handleDeleteExamLesson = async (lessonId: string) => {
    await apiCall(`exam-prep/lesson/${lessonId}`, auth, 'DELETE')
    await load(auth, { poll: true })
  }

  const handleDeleteExamQuestion = async (lessonId: string, questionId: string) => {
    await apiCall(`exam-prep/question/${lessonId}/${questionId}`, auth, 'DELETE')
    await load(auth, { poll: true })
  }

  const handleUpdateExamTitle = async (examTitle: string) => {
    await apiCall('exam-prep/title', auth, 'PUT', { examTitle })
    await load(auth, { poll: true })
  }

  const handleSaveChapterTest = async (sub: string, chapter: string, score: number) => {
    if (!data || data.role !== 'student') return
    setErr('')
    await apiCall('chapter-test', auth, 'PUT', { subject: sub, chapter, score })
    celebrate(score === 100 ? 'CENTUM! 100/100!' : 'Chapter Test Logged!', '+15 XP', score === 100 ? 'Centum Hero' : undefined)
    await load(auth, { poll: true })
  }

  const handleSaveExam = async (payload: { name: string; date: string; marks: Record<string, number> }) => {
    await apiCall('exams', auth, 'POST', payload)
    const values = Object.values(payload.marks)
    const hasCentum = values.includes(100)
    celebrate(hasCentum ? 'CENTUM in Exam!' : 'Exam Marks Saved!', '+40 XP', hasCentum ? 'Centum Hero' : undefined)
    await load(auth, { poll: true })
  }

  const handleDeleteExam = async (id: string) => {
    await apiCall(`exams/${id}`, auth, 'DELETE')
    await load(auth, { poll: true })
  }

  const handleSaveNote = async (note: string) => {
    await apiCall('note', auth, 'PUT', { note })
    await load(auth, { poll: true })
  }

  if (loading && !data) {
    return (
      <div className="splash-screen">
        <div className="perspective-grid" aria-hidden="true" />
        <motion.div
          animate={{ scale: [1, 1.08, 1], rotate: [0, 3, -3, 0] }}
          transition={{ duration: 1.8, repeat: Infinity }}
          className="splash-badge"
        >
          <TrophyIcon size={36} />
        </motion.div>
        <p className="splash-title">Mission 480+</p>
        <p className="splash-sub">Preparing the Champion Arena...</p>
      </div>
    )
  }

  if (auth && !data) {
    return (
      <div className="login-shell">
        <div className="perspective-grid" aria-hidden="true" />
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="login-card"
        >
          <div className="login-emblem">
            <TrophyIcon size={32} />
          </div>
          <div className="login-head">
            <h1>Mission 480+</h1>
            <p>Connecting to your arena...</p>
          </div>
          {err && (
            <p className="alert-banner" role="alert">
              {err}
            </p>
          )}
          <ShimmerButton
            onClick={() => {
              setLoading(true)
              load(auth)
            }}
          >
            Try again
          </ShimmerButton>
          <button type="button" className="ghost-btn" onClick={logout}>
            <LogOutIcon size={16} />
            <span>Switch account</span>
          </button>
        </motion.div>
      </div>
    )
  }

  if (!data || !stats) {
    return (
      <div className="login-shell">
        <div className="perspective-grid" aria-hidden="true" />
        <div className="ambient-orbs" aria-hidden="true">
          <span className="orb orb-1" />
          <span className="orb orb-2" />
        </div>
        <motion.form
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={SPRING_SNAPPY}
          className="login-card"
          onSubmit={e => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const u = String(f.get('u') || '').trim()
            const p = String(f.get('p') || '')
            setLoading(true)
            load('Basic ' + toBase64Utf8(u + ':' + p))
          }}
        >
          <motion.div
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            className="login-emblem"
          >
            <TrophyIcon size={32} />
          </motion.div>
          <div className="login-head">
            <h1>Mission 480+</h1>
            <p>SSLC 2027 · Road to Centum & Victory</p>
          </div>
          <div className="field">
            <label htmlFor="login-user">Username</label>
            <input
              id="login-user"
              name="u"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="student or guardian"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="login-pass">Password</label>
            <div className="pw-wrap">
              <input
                id="login-pass"
                name="p"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter password"
                required
              />
              <button
                type="button"
                className="pw-toggle"
                onClick={() => setShowPw(v => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
              >
                {showPw ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
          </div>
          {err && (
            <p className="alert-banner" role="alert">
              {err}
            </p>
          )}
          <ShimmerButton type="submit" disabled={loading}>
            {loading ? 'Entering Arena...' : 'Enter the Arena'}
          </ShimmerButton>
        </motion.form>
      </div>
    )
  }

  const isStudent = data.role === 'student'

  return (
    <div className="app-shell">
      <div className="perspective-grid" aria-hidden="true" />
      <div className="ambient-orbs" aria-hidden="true">
        <span className="orb orb-1" />
        <span className="orb orb-2" />
        <span className="orb orb-3" />
      </div>

      <CelebrationOverlay event={celebration} />

      {/* Mobile Top Bar */}
      <header className="mobile-topbar">
        <button type="button" className="brand-mini" onClick={() => navigate('profile')}>
          <img src={data.photo} alt="Student" className="mini-avatar" />
          <div>
            <span className="brand-name">Mission 480+</span>
            <span className="brand-role">
              {isStudent ? `Lv ${stats.level + 1} · ${LEVELS[stats.level]}` : 'Guardian Dashboard'}
            </span>
          </div>
        </button>

        <div className="topbar-actions">
          <span className="topbar-streak">
            <FlameIcon size={14} /> {stats.streak}d
          </span>
          <button
            type="button"
            className={`icon-btn ${syncing ? 'spinning' : ''}`}
            onClick={() => load(auth, { manual: true })}
            aria-label="Sync progress"
          >
            <RefreshIcon size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={logout} aria-label="Sign out">
            <LogOutIcon size={17} />
          </button>
        </div>
      </header>

      {/* Desktop Left Sidebar with Motion layoutId */}
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="profile-card">
          <div className="profile-top">
            <div className="avatar-ring">
              <img src={data.photo} alt="Student" />
              <span className="level-badge">Lv {stats.level + 1}</span>
            </div>
            <div className="profile-meta">
              <h1>Mission 480+</h1>
              <p className="subtitle">Target 480+ · SSLC 2027</p>
              <span className="role-pill">
                {isStudent ? (
                  <>
                    <TrophyIcon size={13} /> {LEVELS[stats.level]}
                  </>
                ) : (
                  <>
                    <ShieldIcon size={13} /> Guardian View
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="xp-box">
            <div className="xp-row">
              <span className="xp-label">
                <FlameIcon size={14} /> {stats.streak}-day streak
              </span>
              <span className="xp-value">{stats.xp} XP</span>
            </div>
            <div className="meter-track">
              <motion.div
                className="meter-fill gold"
                animate={{ width: `${stats.levelProgress}%` }}
                transition={{ duration: 0.6 }}
              />
            </div>
          </div>

          <div className="sidebar-actions">
            <button type="button" className="ghost-btn" onClick={() => load(auth, { manual: true })}>
              <RefreshIcon size={15} className={syncing ? 'spin-svg' : ''} />
              <span>Sync</span>
            </button>
            <button type="button" className="ghost-btn" onClick={logout}>
              <LogOutIcon size={15} />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        <nav className="side-nav" aria-label="Sections">
          <p className="nav-caption">Arena Sections</p>
          {NAV_ITEMS.map(item => {
            const active = section === item.id
            return (
              <button
                key={item.id}
                type="button"
                className={`side-tab ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => navigate(item.id)}
              >
                {active && (
                  <motion.span
                    layoutId="desktopNavGlow"
                    transition={SPRING_SNAPPY}
                    className="side-tab-glow"
                    aria-hidden="true"
                  />
                )}
                <span className="tab-icon">
                  <NavIcon id={item.id} size={18} />
                </span>
                <span className="tab-body">
                  <span className="tab-title">{item.label}</span>
                  <span className="tab-sub">{item.desc}</span>
                </span>
                {item.id === 'missions' && (
                  <span className="tab-pct">
                    {stats.completedTodayCount}/{stats.totalCoreCount}
                  </span>
                )}
                {item.id === 'trophies' && (
                  <span className="tab-pct complete">{stats.streak}d</span>
                )}
              </button>
            )
          })}
        </nav>
      </aside>

      {/* Main Content with Cinematic Blur-Slide Page Transitions */}
      <main className="main-content">
        {!isStudent && section !== 'monitor' && (
          <div className="guardian-banner">
            <ShieldIcon size={16} />
            <span>Guardian mode is read-only. Switch to Monitor to send encouragement notes.</span>
          </div>
        )}

        {err && (
          <p className="alert-banner" role="alert">
            {err}
          </p>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={section}
            initial={{ opacity: 0, y: 14, filter: 'blur(5px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {section === 'profile' && <ProfileSection data={data} stats={stats} onNavigate={navigate} />}

            {section === 'missions' && (
              <MissionsSection
                data={data}
                stats={stats}
                onToggleMission={handleToggleMission}
                onSetDayMode={handleSetDayMode}
                onAddExamLesson={handleAddExamLesson}
                onAddExamQuestion={handleAddExamQuestion}
                onToggleExamQuestion={handleToggleExamQuestion}
                onDeleteExamLesson={handleDeleteExamLesson}
                onDeleteExamQuestion={handleDeleteExamQuestion}
                onUpdateExamTitle={handleUpdateExamTitle}
                onNavigate={navigate}
              />
            )}

            {section === 'exams' && (
              <ExamsSection
                data={data}
                stats={stats}
                onSaveExam={handleSaveExam}
                onDeleteExam={handleDeleteExam}
              />
            )}

            {section === 'syllabus' && (
              <SyllabusSection
                data={data}
                stats={stats}
                subject={subject}
                onSelectSubject={setSubject}
                onToggleTask={(sub, ch, t, d) =>
                  toggleSyllabusKey(`${sub}|${ch}|${t}`, { subject: sub, chapter: ch, task: t, done: d }, '+20 XP')
                }
                onToggleRevision={(sub, ch, iv, d) =>
                  toggleSyllabusKey(`rev|${sub}|${ch}|${iv}`, { subject: sub, chapter: ch, interval: iv, done: d }, '+10 XP')
                }
                onSaveChapterTest={handleSaveChapterTest}
              />
            )}

            {section === 'trophies' && <TrophySection data={data} stats={stats} onNavigate={navigate} />}

            {section === 'monitor' && (
              <MonitorSection
                data={data}
                stats={stats}
                onSaveNote={handleSaveNote}
                onInspectSubject={s => {
                  setSubject(s)
                  navigate('syllabus')
                }}
                onNavigate={navigate}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile 6-Tab Spring Dock */}
      <nav className="bottom-nav" aria-label="App sections">
        {NAV_ITEMS.map(item => {
          const active = section === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-tab ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => navigate(item.id)}
            >
              {active && (
                <motion.span
                  layoutId="mobileDockPill"
                  transition={SPRING_SNAPPY}
                  className="bottom-tab-pill"
                  aria-hidden="true"
                />
              )}
              <span className="bottom-tab-icon">
                <NavIcon id={item.id} size={19} />
                {item.id === 'missions' && stats.completedTodayCount < stats.totalCoreCount && (
                  <span className="alert-dot" aria-hidden="true" />
                )}
              </span>
              <span className="bottom-tab-label">{item.short}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
