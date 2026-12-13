import type { BadgeDef, ChapterTestDoc, ExamEntry, MissionItem, StateData, WeakChapter } from './types'

export const LEVELS = [
  'Beginner',
  'Explorer',
  'Apprentice',
  'Scholar',
  'Expert',
  'Master',
  'Champion',
  'SSLC Legend',
]

export const SUBJECT_COLORS: Record<string, string> = {
  Tamil: '#ff8a65',
  English: '#5aa9ff',
  Maths: '#f5c85b',
  Science: '#39e58c',
  'Social Science': '#b388ff',
}

export const MOTIVATIONAL_QUOTES = [
  { word: 'CENTUM', quote: 'Every formula mastered today is a 100 waiting on exam day.' },
  { word: 'VICTORY', quote: 'Champions are built in daily 30-minute focus blocks.' },
  { word: '480+', quote: 'Consistency beats intensity. Show up, tick one box, win the day.' },
  { word: 'UNSTOPPABLE', quote: 'Mistakes corrected today become your strongest marks tomorrow.' },
  { word: 'DISCIPLINE', quote: 'Aim for mastery, and 480+ follows automatically.' },
]

export const getTodayKey = () => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const shiftDate = (iso: string, deltaDays: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + deltaDays)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export const computeStreak = (completedDates: string[], today: string) => {
  const set = new Set(completedDates)
  let cursor = set.has(today) ? today : shiftDate(today, -1)
  if (!set.has(cursor)) return 0
  let streak = 0
  while (set.has(cursor)) {
    streak += 1
    cursor = shiftDate(cursor, -1)
  }
  return streak
}

export const detectWeakChapters = (
  chapterTests: ChapterTestDoc[],
  syllabus: Record<string, string[]>,
): WeakChapter[] => {
  const weak: WeakChapter[] = []
  for (const ct of chapterTests) {
    if (!syllabus[ct.subject]?.includes(ct.chapter)) continue
    const attempts = ct.attempts?.length ? ct.attempts : [ct.score]
    const lowCount = attempts.filter(s => s < 75).length
    const declining =
      attempts.length >= 2 && attempts[attempts.length - 1] < attempts[attempts.length - 2] && ct.score < 85
    if (ct.score < 75 || lowCount >= 2 || declining) {
      weak.push({
        subject: ct.subject,
        chapter: ct.chapter,
        score: ct.score,
        attempts,
        reason:
          ct.score < 60
            ? `Needs core revision (${ct.score}/100)`
            : declining
              ? `Score dipped to ${ct.score}/100`
              : `Below 75% target (${ct.score}/100)`,
      })
    }
  }
  return weak.sort((a, b) => a.score - b.score)
}

export const normalizeTopicKey = (subject: string, topic: string) =>
  `${subject}::${topic.trim().toLowerCase().replace(/\s+/g, ' ')}`

export const lookupTopicHistory = (
  topicHistory: Record<string, { subject: string; topic: string; dates: string[]; count: number }> | undefined,
  subject: string,
  topic: string,
) => {
  if (!topicHistory || !topic.trim()) return null
  return topicHistory[normalizeTopicKey(subject, topic)] || null
}

export const buildDailyMissions = (weakChapters: WeakChapter[]): MissionItem[] => {
  const base: MissionItem[] = [
    {
      id: 'maths-2sums',
      subject: 'Maths',
      title: 'Maths: 2 Sums Practice',
      detail: 'Practise 2 sums & record the topic (tracks repeats)',
      minutes: 25,
      xp: 30,
      requiresTopic: true,
      supportsTopic: true,
    },
    {
      id: 'social-1para',
      subject: 'Social Science',
      title: 'Social: Read & Write 1 Paragraph / Q',
      detail: 'Read 1 paragraph or question and write it neatly',
      minutes: 25,
      xp: 30,
      supportsTopic: true,
    },
    {
      id: 'science-1para',
      subject: 'Science',
      title: 'Science: Read & Write 1 Paragraph / Q',
      detail: 'Read 1 lesson question/diagram and write it out',
      minutes: 25,
      xp: 30,
      supportsTopic: true,
    },
    {
      id: 'school-hw',
      subject: 'School',
      title: 'Did All School Homework',
      detail: 'Finished all school classwork & homework for today',
      minutes: 30,
      xp: 25,
      supportsTopic: true,
    },
  ]

  // Weakness Detector automatically adds up to 2 optional recovery boosts
  for (const w of weakChapters.slice(0, 2)) {
    base.push({
      id: `weak-${w.subject}-${w.chapter}`,
      subject: w.subject,
      title: `Weakness Boost: ${w.chapter}`,
      detail: `${w.reason} — extra practice + mistake check`,
      minutes: 20,
      xp: 35,
      isWeaknessBoost: true,
    })
  }

  return base
}

export const computeExamAnalytics = (exams: ExamEntry[], subjects: string[]) => {
  const enriched = exams.map((exam, idx) => {
    let total = 0
    let count = 0
    for (const s of subjects) {
      if (typeof exam.marks[s] === 'number') {
        total += exam.marks[s]
        count += 1
      }
    }
    const maxTotal = count * 100
    const pct = maxTotal ? (100 * total) / maxTotal : 0
    const scaled500 = count ? Math.round((total / maxTotal) * 500) : 0
    const prev = idx > 0 ? exams[idx - 1] : null
    let prevScaled500: number | null = null
    if (prev) {
      let pTotal = 0
      let pCount = 0
      for (const s of subjects) {
        if (typeof prev.marks[s] === 'number') {
          pTotal += prev.marks[s]
          pCount += 1
        }
      }
      if (pCount) prevScaled500 = Math.round((pTotal / (pCount * 100)) * 500)
    }
    return {
      ...exam,
      total,
      maxTotal,
      pct,
      scaled500,
      delta: prevScaled500 !== null ? scaled500 - prevScaled500 : null,
    }
  })

  const latest = enriched[enriched.length - 1] || null

  const subjectAverages = subjects.map(s => {
    const vals = exams.map(e => e.marks[s]).filter((v): v is number => typeof v === 'number')
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
    const latestMark = vals.length ? vals[vals.length - 1] : null
    const prevMark = vals.length >= 2 ? vals[vals.length - 2] : null
    return {
      subject: s,
      avg,
      latestMark,
      delta: latestMark !== null && prevMark !== null ? latestMark - prevMark : null,
    }
  })

  const withLatest = subjectAverages.filter(x => x.latestMark !== null)
  const weakestSubject = withLatest.length
    ? [...withLatest].sort((a, b) => (a.latestMark ?? 100) - (b.latestMark ?? 100))[0]
    : null
  const strongestSubject = withLatest.length
    ? [...withLatest].sort((a, b) => (b.latestMark ?? 0) - (a.latestMark ?? 0))[0]
    : null

  // Weighted trend estimate based on up to last 3 exams (clearly shown as an estimate)
  let estimatedScore: number | null = null
  if (enriched.length === 1) {
    estimatedScore = enriched[0].scaled500
  } else if (enriched.length >= 2) {
    const recent = enriched.slice(-3)
    const weights = recent.map((_, i) => i + 1)
    const weightSum = weights.reduce((a, b) => a + b, 0)
    const weightedAvg = recent.reduce((acc, item, i) => acc + item.scaled500 * weights[i], 0) / weightSum
    const lastDelta = recent[recent.length - 1].scaled500 - recent[recent.length - 2].scaled500
    const trendBoost = Math.max(-15, Math.min(18, Math.round(lastDelta * 0.4)))
    estimatedScore = Math.max(0, Math.min(500, Math.round(weightedAvg + trendBoost)))
  }

  return {
    enriched,
    latest,
    subjectAverages,
    weakestSubject,
    strongestSubject,
    estimatedScore,
  }
}

export const computeAllStats = (data: StateData) => {
  const doneSet = new Set(data.done)
  const subjects = Object.keys(data.syllabus)
  const n = data.tasks.length
  const today = getTodayKey()
  const streak = computeStreak(data.daily.completedDates, today)
  const weakChapters = detectWeakChapters(data.chapterTests, data.syllabus)
  const dailyMissions = buildDailyMissions(weakChapters)
  const coreMissions = dailyMissions.filter(m => !m.isWeaknessBoost)
  const todayDoneIds = new Set(data.daily.missionsByDate[today] || [])
  const completedTodayCount = coreMissions.filter(m => todayDoneIds.has(m.id)).length
  const totalCoreCount = coreMissions.length
  const todayEntries = data.daily.missionEntriesByDate?.[today] || {}
  const topicRecords = Object.values(data.daily.topicHistory || {}).sort((a, b) => b.count - a.count)
  const repeatedTopics = topicRecords.filter(r => r.count >= 2)
  const dayMode = data.daily.dayMode === 'exam' ? 'exam' : 'normal'
  const examPrep = data.daily.examPrep || { examTitle: 'Exam Revision', lessons: [] }

  // Total XP = syllabus tasks (20 XP) + spaced intervals (10 XP) + daily missions completed across dates (25 XP avg) + exam logs (40 XP)
  let taskDoneCount = 0
  let revisionChecks = 0
  let mistakeChecks = 0
  let chaptersMastered = 0

  const bySubject = Object.fromEntries(
    subjects.map(s => {
      const chapters = data.syllabus[s]
      const subTotal = chapters.length * n
      let doneCount = 0
      let mastered = 0
      for (const c of chapters) {
        let k = 0
        for (const t of data.tasks) {
          if (doneSet.has(`${s}|${c}|${t}`)) {
            k += 1
            taskDoneCount += 1
            if (t === 'Mistake correction') mistakeChecks += 1
            if (t === 'Spaced revision') revisionChecks += 1
          }
        }
        for (const iv of data.revisionIntervals || []) {
          if (doneSet.has(`rev|${s}|${c}|${iv}`)) revisionChecks += 1
        }
        doneCount += k
        if (n > 0 && k === n) {
          mastered += 1
          chaptersMastered += 1
        }
      }
      const pct = subTotal ? Math.round((100 * doneCount) / subTotal) : 0
      return [s, { doneCount, subTotal, pct, chaptersDone: mastered, chaptersTotal: chapters.length }]
    }),
  )

  const totalTasks = subjects.reduce((acc, s) => acc + data.syllabus[s].length * n, 0)
  const overallPct = totalTasks ? (100 * taskDoneCount) / totalTasks : 0

  const dailyMissionTicks = Object.values(data.daily.missionsByDate || {}).reduce(
    (acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0),
    0,
  )
  const xp =
    taskDoneCount * 20 +
    dailyMissionTicks * 25 +
    data.exams.length * 40 +
    data.chapterTests.length * 15
  const level = Math.min(7, Math.floor(xp / 500))
  const levelFloor = level * 500
  const levelProgress = level === 7 ? 100 : Math.min(100, Math.round(((xp - levelFloor) / 500) * 100))
  const xpToNext = level === 7 ? 0 : (level + 1) * 500 - xp

  const examAnalytics = computeExamAnalytics(data.exams, subjects)

  // Centum count across formal exams & chapter tests
  let centumCount = 0
  for (const e of data.exams) {
    for (const s of subjects) {
      if (e.marks[s] === 100) centumCount += 1
    }
  }
  for (const ct of data.chapterTests) {
    if (ct.score === 100) centumCount += 1
  }

  const maxExam500 = examAnalytics.enriched.reduce((m, e) => Math.max(m, e.scaled500), 0)

  const badges: BadgeDef[] = [
    {
      id: 'first-spark',
      title: 'First Spark',
      desc: 'Complete your first study step or daily mission',
      category: 'milestone',
      accent: 'gold',
      unlocked: taskDoneCount + dailyMissionTicks >= 1,
      progressPct: Math.min(100, (taskDoneCount + dailyMissionTicks) * 100),
      progressText: taskDoneCount + dailyMissionTicks >= 1 ? 'Unlocked' : '0 / 1 action',
    },
    {
      id: 'daily-champ',
      title: 'Daily Champion',
      desc: 'Complete all daily missions in a single day',
      category: 'milestone',
      accent: 'mint',
      unlocked: data.daily.completedDates.length >= 1,
      progressPct: data.daily.completedDates.length >= 1
        ? 100
        : Math.round((100 * completedTodayCount) / Math.max(1, totalCoreCount)),
      progressText:
        data.daily.completedDates.length >= 1
          ? `${data.daily.completedDates.length} day(s) cleared`
          : `${completedTodayCount} / ${totalCoreCount} today`,
    },
    {
      id: 'streak-7',
      title: '7-Day Streak',
      desc: 'Keep your study momentum alive for 7 days straight',
      category: 'milestone',
      accent: 'coral',
      unlocked: streak >= 7,
      progressPct: Math.min(100, Math.round((100 * streak) / 7)),
      progressText: `${Math.min(streak, 7)} / 7 days`,
    },
    {
      id: 'centum-hero',
      title: 'Centum Hero',
      desc: 'Score 100/100 in any subject exam or chapter test',
      category: 'centum',
      accent: 'gold',
      unlocked: centumCount >= 1,
      progressPct: centumCount >= 1 ? 100 : 0,
      progressText: centumCount >= 1 ? `${centumCount} Centum(s)` : '0 / 1 Centum',
    },
    {
      id: 'centum-hattrick',
      title: 'Centum Legend',
      desc: 'Achieve 3 or more Centums across subjects & tests',
      category: 'centum',
      accent: 'gold',
      unlocked: centumCount >= 3,
      progressPct: Math.min(100, Math.round((100 * centumCount) / 3)),
      progressText: `${Math.min(centumCount, 3)} / 3 Centums`,
    },
    {
      id: 'club-480',
      title: '480+ Club',
      desc: 'Reach 480+ out of 500 in an exam',
      category: 'centum',
      accent: 'mint',
      unlocked: maxExam500 >= 480,
      progressPct: Math.min(100, Math.round((100 * maxExam500) / 480)),
      progressText: maxExam500 ? `Best: ${maxExam500} / 480` : 'Log an exam',
    },
    {
      id: 'mistake-slayer',
      title: 'Mistake Slayer',
      desc: 'Complete 10 mistake correction reviews',
      category: 'milestone',
      accent: 'sky',
      unlocked: mistakeChecks >= 10,
      progressPct: Math.min(100, Math.round((100 * mistakeChecks) / 10)),
      progressText: `${Math.min(mistakeChecks, 10)} / 10 reviews`,
    },
    {
      id: 'revision-warrior',
      title: 'Revision Warrior',
      desc: 'Complete 15 spaced revision checkpoints',
      category: 'milestone',
      accent: 'violet',
      unlocked: revisionChecks >= 15,
      progressPct: Math.min(100, Math.round((100 * revisionChecks) / 15)),
      progressText: `${Math.min(revisionChecks, 15)} / 15 revisions`,
    },
    {
      id: 'chapter-master-10',
      title: 'Chapter Conqueror',
      desc: 'Master 10 full chapters across all 6 stages',
      category: 'milestone',
      accent: 'mint',
      unlocked: chaptersMastered >= 10,
      progressPct: Math.min(100, Math.round((100 * chaptersMastered) / 10)),
      progressText: `${Math.min(chaptersMastered, 10)} / 10 chapters`,
    },
    ...subjects.map(s => {
      const st = bySubject[s]
      return {
        id: `subject-${s.toLowerCase().replaceAll(' ', '-')}`,
        title: `${s} Trophy`,
        desc: `Master 100% of the ${s} syllabus`,
        category: 'subject' as const,
        accent: 'gold' as const,
        unlocked: st.pct === 100 && st.chaptersTotal > 0,
        progressPct: st.pct,
        progressText: `${st.chaptersDone} / ${st.chaptersTotal} chapters`,
      }
    }),
  ]

  return {
    doneSet,
    subjects,
    n,
    today,
    streak,
    weakChapters,
    dailyMissions,
    coreMissions,
    todayDoneIds,
    completedTodayCount,
    totalCoreCount,
    todayEntries,
    topicRecords,
    repeatedTopics,
    dayMode,
    examPrep,
    bySubject,
    taskDoneCount,
    totalTasks,
    overallPct,
    chaptersMastered,
    centumCount,
    xp,
    level,
    levelProgress,
    xpToNext,
    examAnalytics,
    badges,
    unlockedCount: badges.filter(b => b.unlocked).length,
  }
}
