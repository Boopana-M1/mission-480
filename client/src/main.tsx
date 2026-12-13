import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  EyeIcon,
  EyeOffIcon,
  LogOutIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  SubjectIcon,
  TrophyIcon,
} from './icons'
import './style.css'

const LEVELS = ['Beginner', 'Explorer', 'Apprentice', 'Scholar', 'Expert', 'Master', 'Champion', 'SSLC Legend']
const SHORT_SUBJECT: Record<string, string> = { 'Social Science': 'Social' }
const AUTH_STORAGE_KEY = 'mission480_auth'

type StateData = {
  role: 'student' | 'guardian'
  tasks: string[]
  syllabus: Record<string, string[]>
  done: string[]
  photo: string
}

type FilterMode = 'all' | 'todo' | 'done'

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
    // Ignore storage errors in restricted browsing modes
  }
}

function App() {
  const [auth, setAuth] = useState(readStoredAuth)
  const [data, setData] = useState<StateData | null>(null)
  const [sub, setSub] = useState('Maths')
  const [filter, setFilter] = useState<FilterMode>('all')
  const [query, setQuery] = useState('')
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({})
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(() => Boolean(readStoredAuth()))
  const [syncing, setSyncing] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const inFlightTicks = useRef(0)

  const call = useCallback(async (path: string, token: string, body?: object) => {
    const res = await fetch('/api/' + path, {
      method: body ? 'PUT' : 'GET',
      headers: { Authorization: token, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!res.ok) {
      if (res.status === 401) {
        writeStoredAuth('')
        throw new Error('Wrong name or password')
      }
      throw new Error('Could not reach the server. Try again.')
    }
    return body ? null : ((await res.json()) as StateData)
  }, [])

  const load = useCallback(
    async (token = auth, manual = false) => {
      if (!token) return
      if (manual) setSyncing(true)
      try {
        const d = await call('state', token)
        if (!d) return
        setData(d)
        setAuth(token)
        writeStoredAuth(token)
        setErr('')
        setSub(prev => (d.syllabus[prev] ? prev : Object.keys(d.syllabus)[0] || prev))
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Could not reach the server. Try again.'
        if (msg === 'Wrong name or password') {
          setAuth('')
          setData(null)
        }
        setErr(msg)
      } finally {
        setLoading(false)
        setSyncing(false)
      }
    },
    [auth, call],
  )

  useEffect(() => {
    if (auth && !data) {
      load(auth)
    }
  }, [auth, data, load])

  useEffect(() => {
    if (!auth || !data) return
    const t = setInterval(() => {
      if (inFlightTicks.current === 0) load(auth)
    }, 15000)
    return () => clearInterval(t)
  }, [auth, data, load])

  const logout = () => {
    writeStoredAuth('')
    setAuth('')
    setData(null)
    setErr('')
    setQuery('')
    setFilter('all')
    setOpenMap({})
  }

  const toggleTask = async (subject: string, chapter: string, task: string, nextDone: boolean) => {
    if (!data || data.role !== 'student') return
    const key = `${subject}|${chapter}|${task}`
    setErr('')
    setData(prev => {
      if (!prev) return prev
      const set = new Set(prev.done)
      if (nextDone) set.add(key)
      else set.delete(key)
      return { ...prev, done: [...set] }
    })

    inFlightTicks.current += 1
    let succeeded = false
    try {
      await call('tick', auth, { subject, chapter, task, done: nextDone })
      succeeded = true
    } catch (e) {
      setData(prev => {
        if (!prev) return prev
        const set = new Set(prev.done)
        if (nextDone) set.delete(key)
        else set.add(key)
        return { ...prev, done: [...set] }
      })
      setErr(e instanceof Error ? e.message : 'Could not save progress. Try again.')
    } finally {
      inFlightTicks.current = Math.max(0, inFlightTicks.current - 1)
      if (succeeded && inFlightTicks.current === 0) {
        load(auth)
      }
    }
  }

  const stats = useMemo(() => {
    if (!data) return null
    const done = new Set(data.done)
    const n = data.tasks.length
    const xp = done.size * 20
    const level = Math.min(7, Math.floor(xp / 500))
    const levelFloor = level * 500
    const levelProgress = level === 7 ? 100 : Math.min(100, Math.round(((xp - levelFloor) / 500) * 100))
    const xpToNext = level === 7 ? 0 : (level + 1) * 500 - xp
    const subjects = Object.keys(data.syllabus)
    const total = subjects.reduce((acc, s) => acc + data.syllabus[s].length * n, 0)
    const overallPct = total ? (100 * done.size) / total : 0

    const bySubject = Object.fromEntries(
      subjects.map(s => {
        const chapters = data.syllabus[s]
        const subTotal = chapters.length * n
        let doneCount = 0
        let chaptersDone = 0
        for (const c of chapters) {
          let k = 0
          for (const t of data.tasks) {
            if (done.has(`${s}|${c}|${t}`)) k += 1
          }
          doneCount += k
          if (n > 0 && k === n) chaptersDone += 1
        }
        const pct = subTotal ? Math.round((100 * doneCount) / subTotal) : 0
        return [s, { doneCount, subTotal, pct, chaptersDone, chaptersTotal: chapters.length }]
      }),
    )

    return { done, n, xp, level, levelProgress, xpToNext, subjects, total, overallPct, bySubject }
  }, [data])

  if (loading && !data) {
    return (
      <div className="splash-screen">
        <div className="splash-badge">
          <TrophyIcon size={34} />
        </div>
        <p className="splash-title">Mission 480+</p>
        <p className="splash-sub">Loading your arena...</p>
      </div>
    )
  }

  if (auth && !data) {
    return (
      <div className="login-shell">
        <div className="login-card">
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
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setLoading(true)
              load(auth)
            }}
          >
            Try again
          </button>
          <button type="button" className="ghost-btn" onClick={logout}>
            <LogOutIcon size={16} />
            <span>Switch account</span>
          </button>
        </div>
      </div>
    )
  }

  if (!data || !stats) {
    return (
      <div className="login-shell">
        <form
          className="login-card"
          onSubmit={e => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const u = String(f.get('u') || '').trim()
            const p = String(f.get('p') || '')
            setLoading(true)
            load('Basic ' + btoa(u + ':' + p))
          }}
        >
          <div className="login-emblem">
            <TrophyIcon size={32} />
          </div>
          <div className="login-head">
            <h1>Mission 480+</h1>
            <p>SSLC 2027 · Class 10 Study Arena</p>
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
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Entering...' : 'Enter the arena'}
          </button>
        </form>
      </div>
    )
  }

  const activeChapters = data.syllabus[sub] || []
  const activeStats = stats.bySubject[sub]
  const normalizedQuery = query.trim().toLowerCase()

  const chapterItems = activeChapters.map(c => {
    const k = data.tasks.filter(t => stats.done.has(`${sub}|${c}|${t}`)).length
    return { name: c, k }
  })

  const todoCount = chapterItems.filter(c => c.k < stats.n).length
  const doneCount = chapterItems.filter(c => stats.n > 0 && c.k === stats.n).length

  const visibleChapters = chapterItems.filter(item => {
    if (filter === 'todo' && item.k === stats.n) return false
    if (filter === 'done' && item.k < stats.n) return false
    if (normalizedQuery && !item.name.toLowerCase().includes(normalizedQuery)) return false
    return true
  })

  const selectSubject = (s: string) => {
    setSub(s)
    setQuery('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const toggleChapter = (chapter: string) => {
    const id = `${sub}|${chapter}`
    setOpenMap(prev => ({ ...prev, [id]: !prev[id] }))
  }

  const isStudent = data.role === 'student'

  return (
    <div className="app-shell">
      {/* Mobile App Top Bar */}
      <header className="mobile-topbar">
        <div className="brand-mini">
          <span className="brand-icon">
            <TrophyIcon size={18} />
          </span>
          <div>
            <span className="brand-name">Mission 480+</span>
            <span className="brand-role">{isStudent ? 'Student' : 'Guardian View'}</span>
          </div>
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className={`icon-btn ${syncing ? 'spinning' : ''}`}
            onClick={() => load(auth, true)}
            aria-label="Refresh progress"
            title="Refresh"
          >
            <RefreshIcon size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={logout}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOutIcon size={18} />
          </button>
        </div>
      </header>

      {/* Desktop Left Sidebar */}
      <aside className="sidebar" aria-label="Profile and subjects">
        <div className="profile-card">
          <div className="profile-top">
            <div className="avatar-ring">
              <img src={data.photo} alt="Student" />
              <span className="level-badge">Lv {stats.level + 1}</span>
            </div>
            <div className="profile-meta">
              <h1>Mission 480+</h1>
              <p className="subtitle">SSLC 2027 · Class 10</p>
              <div className="role-pill">
                {isStudent ? (
                  <>
                    <TrophyIcon size={13} />
                    <span>{LEVELS[stats.level]}</span>
                  </>
                ) : (
                  <>
                    <ShieldIcon size={13} />
                    <span>Guardian · Read-only</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="xp-box">
            <div className="xp-row">
              <span className="xp-label">{LEVELS[stats.level]}</span>
              <span className="xp-value">{stats.xp} XP</span>
            </div>
            <div className="meter-track">
              <div className="meter-fill gold" style={{ width: `${stats.levelProgress}%` }} />
            </div>
            <p className="xp-hint">
              {stats.xpToNext > 0 ? `${stats.xpToNext} XP to Level ${stats.level + 2}` : 'Max rank achieved!'}
            </p>
          </div>

          <div className="overall-box">
            <div className="overall-row">
              <span>Syllabus covered</span>
              <strong>{stats.overallPct.toFixed(1)}%</strong>
            </div>
            <div className="meter-track">
              <div className="meter-fill mint" style={{ width: `${stats.overallPct}%` }} />
            </div>
            <p className="overall-sub">
              {stats.done.size} of {stats.total} tasks completed
            </p>
          </div>

          <div className="sidebar-actions">
            <button type="button" className="ghost-btn" onClick={() => load(auth, true)}>
              <RefreshIcon size={15} className={syncing ? 'spin-svg' : ''} />
              <span>Sync</span>
            </button>
            <button type="button" className="ghost-btn" onClick={logout}>
              <LogOutIcon size={15} />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        <nav className="side-nav" aria-label="Subjects">
          <p className="nav-caption">Subjects</p>
          {stats.subjects.map(s => {
            const st = stats.bySubject[s]
            const active = s === sub
            return (
              <button
                key={s}
                type="button"
                className={`side-tab ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => selectSubject(s)}
              >
                <span className="tab-icon">
                  <SubjectIcon subject={s} size={18} />
                </span>
                <span className="tab-body">
                  <span className="tab-title">{s}</span>
                  <span className="tab-sub">
                    {st.chaptersDone}/{st.chaptersTotal} chapters
                  </span>
                </span>
                <span className={`tab-pct ${st.pct === 100 ? 'complete' : ''}`}>{st.pct}%</span>
              </button>
            )
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {/* Mobile Profile & Overall Progress Hero */}
        <section className="mobile-hero" aria-label="Student progress summary">
          <div className="mobile-hero-top">
            <div className="avatar-ring">
              <img src={data.photo} alt="Student" />
              <span className="level-badge">Lv {stats.level + 1}</span>
            </div>
            <div className="mobile-hero-info">
              <div className="hero-title-row">
                <h1>{LEVELS[stats.level]}</h1>
                <span className="xp-chip">{stats.xp} XP</span>
              </div>
              <p className="subtitle">SSLC 2027 · Class 10</p>
              <div className="meter-track compact">
                <div className="meter-fill gold" style={{ width: `${stats.levelProgress}%` }} />
              </div>
            </div>
          </div>

          <div className="mobile-overall">
            <div className="overall-row">
              <span>Overall syllabus</span>
              <strong>
                {stats.overallPct.toFixed(1)}% <em>({stats.done.size}/{stats.total})</em>
              </strong>
            </div>
            <div className="meter-track">
              <div className="meter-fill mint" style={{ width: `${stats.overallPct}%` }} />
            </div>
          </div>
        </section>

        {!isStudent && (
          <div className="guardian-banner">
            <ShieldIcon size={16} />
            <span>Guardian view is read-only. Log in as student to tick tasks.</span>
          </div>
        )}

        {err && (
          <p className="alert-banner" role="alert">
            {err}
          </p>
        )}

        {/* Active Subject Hero */}
        <section className="subject-hero">
          <div className="subject-hero-head">
            <div className="subject-icon-lg">
              <SubjectIcon subject={sub} size={24} />
            </div>
            <div className="subject-titles">
              <h2>{sub}</h2>
              <p>
                {activeStats.chaptersDone} of {activeStats.chaptersTotal} chapters mastered
              </p>
            </div>
            <div className="subject-pct-pill">{activeStats.pct}%</div>
          </div>
          <div className="meter-track">
            <div className="meter-fill mint" style={{ width: `${activeStats.pct}%` }} />
          </div>
        </section>

        {/* Filter Chips + Chapter Search */}
        <section className="toolbar" aria-label="Filter and search chapters">
          <div className="filter-pills" role="tablist" aria-label="Chapter status filter">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              className={`chip ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All <span>{chapterItems.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'todo'}
              className={`chip ${filter === 'todo' ? 'active' : ''}`}
              onClick={() => setFilter('todo')}
            >
              To Do <span>{todoCount}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'done'}
              className={`chip ${filter === 'done' ? 'active' : ''}`}
              onClick={() => setFilter('done')}
            >
              Done <span>{doneCount}</span>
            </button>
          </div>

          <div className="search-box">
            <SearchIcon size={16} className="search-icon" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={`Search ${sub} chapters...`}
              aria-label={`Search ${sub} chapters`}
            />
            {query && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                <CloseIcon size={14} />
              </button>
            )}
          </div>
        </section>

        {/* Chapters List / Grid */}
        {visibleChapters.length === 0 ? (
          <div className="empty-state">
            <p>No chapters match your current filter.</p>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => {
                setFilter('all')
                setQuery('')
              }}
            >
              Show all chapters
            </button>
          </div>
        ) : (
          <div className="chapters-grid">
            {visibleChapters.map(({ name: c, k }) => {
              const id = `${sub}|${c}`
              const isOpen = Boolean(openMap[id])
              const status = stats.n > 0 && k === stats.n ? 'full' : k > 0 ? 'some' : 'none'
              const pct = stats.n ? Math.round((100 * k) / stats.n) : 0

              return (
                <article key={id} className={`chapter-card ${status} ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="chapter-trigger"
                    aria-expanded={isOpen}
                    onClick={() => toggleChapter(c)}
                  >
                    <div className="chapter-main">
                      <span className="chapter-name">{c}</span>
                      <span className="chapter-bar">
                        <span className="chapter-bar-fill" style={{ width: `${pct}%` }} />
                      </span>
                    </div>
                    <div className="chapter-right">
                      <span className={`chapter-count ${status}`}>
                        {status === 'full' ? (
                          <>
                            <CheckIcon size={13} /> Done
                          </>
                        ) : (
                          `${k}/${stats.n}`
                        )}
                      </span>
                      <ChevronDownIcon size={18} className="chevron" />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="task-list">
                      {data.tasks.map(t => {
                        const checked = stats.done.has(`${sub}|${c}|${t}`)
                        return (
                          <label key={t} className={`task-row ${checked ? 'checked' : ''} ${!isStudent ? 'readonly' : ''}`}>
                            <input
                              type="checkbox"
                              className="sr-checkbox"
                              checked={checked}
                              disabled={!isStudent}
                              onChange={e => toggleTask(sub, c, t, e.target.checked)}
                            />
                            <span className="custom-check" aria-hidden="true">
                              {checked && <CheckIcon size={14} />}
                            </span>
                            <span className="task-label">{t}</span>
                            {!checked && isStudent && <span className="xp-tag">+20 XP</span>}
                          </label>
                        )
                      })}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </main>

      {/* Mobile Bottom App Tab Bar */}
      <nav className="bottom-nav" aria-label="Subject navigation">
        {stats.subjects.map(s => {
          const st = stats.bySubject[s]
          const active = s === sub
          return (
            <button
              key={s}
              type="button"
              className={`bottom-tab ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => selectSubject(s)}
            >
              <span className="bottom-tab-icon">
                <SubjectIcon subject={s} size={20} />
                {st.pct === 100 && <span className="done-dot" aria-hidden="true" />}
              </span>
              <span className="bottom-tab-label">{SHORT_SUBJECT[s] || s}</span>
              <span className="bottom-tab-pct">{st.pct}%</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
