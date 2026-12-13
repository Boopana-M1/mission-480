import express from 'express'
import mongoose from 'mongoose'
import { createHash, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const { MONGODB_URI, STUDENT_PASSWORD, GUARDIAN_PASSWORD, PORT = 8080 } = process.env
if (!MONGODB_URI || !STUDENT_PASSWORD || !GUARDIAN_PASSWORD) {
  throw new Error('Set MONGODB_URI, STUDENT_PASSWORD and GUARDIAN_PASSWORD')
}

const file = name => new URL(name, import.meta.url)
const tasks = [
  'Understand concept',
  'Textbook practice',
  'Independent practice',
  'Chapter test',
  'Mistake correction',
  'Spaced revision',
]
const revisionIntervals = ['1d', '3d', '7d', '14d']
const syllabus = Object.fromEntries(
  readFileSync(file('./syllabus.txt'), 'utf8')
    .trim()
    .split('\n')
    .map(line => {
      const [subject, list] = line.trim().split('|')
      return [subject, list.split(';')]
    }),
)
const subjects = Object.keys(syllabus)
const photo = 'data:image/jpeg;base64,' + readFileSync(file('./photo.jpg'), 'base64')

const digest = value => createHash('sha256').update(String(value)).digest()
const users = { student: digest(STUDENT_PASSWORD), guardian: digest(GUARDIAN_PASSWORD) }

const Progress = mongoose.model(
  'Progress',
  new mongoose.Schema({ _id: String, done: Boolean }, { timestamps: true }),
)

const ChapterTest = mongoose.model(
  'ChapterTest',
  new mongoose.Schema(
    {
      _id: String,
      subject: String,
      chapter: String,
      score: { type: Number, min: 0, max: 100 },
      attempts: { type: [Number], default: [] },
    },
    { timestamps: true },
  ),
)

const ExamResult = mongoose.model(
  'ExamResult',
  new mongoose.Schema(
    {
      name: { type: String, required: true, trim: true },
      date: { type: String, required: true },
      marks: { type: mongoose.Schema.Types.Mixed, required: true },
    },
    { timestamps: true },
  ),
)

const DailyState = mongoose.model(
  'DailyState',
  new mongoose.Schema(
    {
      _id: String,
      completedDates: { type: [String], default: [] },
      missionsByDate: { type: mongoose.Schema.Types.Mixed, default: {} },
      missionEntriesByDate: { type: mongoose.Schema.Types.Mixed, default: {} },
      topicHistory: { type: mongoose.Schema.Types.Mixed, default: {} },
      dayMode: { type: String, enum: ['normal', 'exam'], default: 'normal' },
      examPrep: { type: mongoose.Schema.Types.Mixed, default: { examTitle: 'Exam Revision', lessons: [] } },
      guardianNote: { type: String, default: '' },
    },
    { timestamps: true },
  ),
)

await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 })

const authFailures = new Map()
const isRateLimited = ip => {
  const now = Date.now()
  const entry = authFailures.get(ip)
  if (!entry || now > entry.resetAt) return false
  return entry.count >= 25
}
const recordFailure = ip => {
  const now = Date.now()
  const entry = authFailures.get(ip)
  if (!entry || now > entry.resetAt) {
    authFailures.set(ip, { count: 1, resetAt: now + 60_000 })
  } else {
    entry.count += 1
  }
}

const app = express()
app.use(express.json({ limit: '1mb' }))

app.get('/healthz', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1
  res.status(dbReady ? 200 : 503).json({ ok: dbReady })
})

app.use('/api', (req, res, next) => {
  const ip = req.ip || 'unknown'
  if (isRateLimited(ip)) return res.status(429).json({ error: 'Too many login attempts. Wait a minute.' })

  const header = req.headers.authorization || ''
  if (!header.startsWith('Basic ')) {
    recordFailure(ip)
    return res.sendStatus(401)
  }
  const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8')
  const sep = decoded.indexOf(':')
  if (sep < 1) {
    recordFailure(ip)
    return res.sendStatus(401)
  }
  const name = decoded.slice(0, sep)
  const pass = decoded.slice(sep + 1)
  if (!Object.hasOwn(users, name) || !timingSafeEqual(users[name], digest(pass))) {
    recordFailure(ip)
    return res.sendStatus(401)
  }
  authFailures.delete(ip)
  req.role = name
  next()
})

app.get('/api/state', async (req, res, next) => {
  try {
    const [doneDocs, chapterTests, exams, dailyDoc] = await Promise.all([
      Progress.find({ done: true }).lean(),
      ChapterTest.find().lean(),
      ExamResult.find().sort({ date: 1, createdAt: 1 }).lean(),
      DailyState.findById('main').lean(),
    ])
    const done = doneDocs.map(p => p._id)
    const daily = {
      completedDates: dailyDoc?.completedDates || [],
      missionsByDate: dailyDoc?.missionsByDate || {},
      missionEntriesByDate: dailyDoc?.missionEntriesByDate || {},
      topicHistory: dailyDoc?.topicHistory || {},
      dayMode: dailyDoc?.dayMode === 'exam' ? 'exam' : 'normal',
      examPrep: dailyDoc?.examPrep || { examTitle: 'Exam Revision', lessons: [] },
      guardianNote: dailyDoc?.guardianNote || '',
    }
    const isPoll = req.query.poll === '1'
    res.json({
      role: req.role,
      tasks,
      revisionIntervals,
      done,
      chapterTests,
      exams: exams.map(e => ({ id: String(e._id), name: e.name, date: e.date, marks: e.marks })),
      daily,
      ...(isPoll ? {} : { syllabus, photo }),
    })
  } catch (e) {
    next(e)
  }
})

app.put('/api/tick', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  const { subject, chapter, task, interval, done } = req.body || {}
  if (!Object.hasOwn(syllabus, subject) || !syllabus[subject].includes(chapter) || typeof done !== 'boolean') {
    return res.sendStatus(400)
  }
  let id = ''
  if (typeof task === 'string' && tasks.includes(task)) {
    id = `${subject}|${chapter}|${task}`
  } else if (typeof interval === 'string' && revisionIntervals.includes(interval)) {
    id = `rev|${subject}|${chapter}|${interval}`
  } else {
    return res.sendStatus(400)
  }
  try {
    await Progress.updateOne({ _id: id }, { done }, { upsert: true })
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.put('/api/chapter-test', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  const { subject, chapter, score } = req.body || {}
  const num = Number(score)
  if (
    !Object.hasOwn(syllabus, subject) ||
    !syllabus[subject].includes(chapter) ||
    !Number.isFinite(num) ||
    num < 0 ||
    num > 100
  ) {
    return res.sendStatus(400)
  }
  const rounded = Math.round(num)
  const id = `${subject}|${chapter}`
  try {
    const existing = await ChapterTest.findById(id)
    const attempts = [...(existing?.attempts || []), rounded].slice(-10)
    await ChapterTest.updateOne(
      { _id: id },
      { subject, chapter, score: rounded, attempts },
      { upsert: true },
    )
    await Progress.updateOne({ _id: `${subject}|${chapter}|Chapter test` }, { done: true }, { upsert: true })
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.post('/api/exams', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  const { id, name, date, marks } = req.body || {}
  if (typeof name !== 'string' || !name.trim() || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.sendStatus(400)
  }
  if (!marks || typeof marks !== 'object') return res.sendStatus(400)
  const cleanMarks = {}
  for (const s of subjects) {
    if (marks[s] !== undefined && marks[s] !== null && marks[s] !== '') {
      const val = Number(marks[s])
      if (!Number.isFinite(val) || val < 0 || val > 100) return res.sendStatus(400)
      cleanMarks[s] = Math.round(val)
    }
  }
  if (Object.keys(cleanMarks).length === 0) return res.sendStatus(400)
  try {
    if (typeof id === 'string' && mongoose.isValidObjectId(id)) {
      await ExamResult.updateOne({ _id: id }, { name: name.trim().slice(0, 60), date, marks: cleanMarks })
    } else {
      await ExamResult.create({ name: name.trim().slice(0, 60), date, marks: cleanMarks })
    }
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.delete('/api/exams/:id', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  if (!mongoose.isValidObjectId(req.params.id)) return res.sendStatus(400)
  try {
    await ExamResult.deleteOne({ _id: req.params.id })
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

const normalizeTopicKey = (subject, topic) =>
  `${subject}::${topic.trim().toLowerCase().replace(/\s+/g, ' ')}`

app.put('/api/daily', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  const { date, missionId, done, allCompleted, subject, topic, note } = req.body || {}
  if (
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    typeof missionId !== 'string' ||
    !missionId.trim() ||
    typeof done !== 'boolean'
  ) {
    return res.sendStatus(400)
  }
  const cleanTopic = typeof topic === 'string' ? topic.trim().slice(0, 100) : ''
  const cleanNote = typeof note === 'string' ? note.trim().slice(0, 140) : ''
  const cleanSubject = typeof subject === 'string' ? subject.trim().slice(0, 40) : 'General'

  try {
    const doc = (await DailyState.findById('main')) || new DailyState({ _id: 'main' })
    const map = { ...(doc.missionsByDate || {}) }
    const list = new Set(Array.isArray(map[date]) ? map[date] : [])
    if (done) list.add(missionId)
    else list.delete(missionId)
    map[date] = [...list]

    // Update entries and anti-cheat topic repetition history
    const entriesMap = { ...(doc.missionEntriesByDate || {}) }
    const dayEntries = { ...(entriesMap[date] || {}) }
    const history = { ...(doc.topicHistory || {}) }
    const prevEntry = dayEntries[missionId]

    const removeDateFromTopic = (subj, top) => {
      if (!top) return
      const key = normalizeTopicKey(subj, top)
      const rec = history[key]
      if (!rec) return
      const nextDates = (rec.dates || []).filter(d => d !== date)
      if (nextDates.length === 0) delete history[key]
      else history[key] = { ...rec, dates: nextDates, count: nextDates.length }
    }

    if (prevEntry?.topic && (!done || prevEntry.topic.toLowerCase() !== cleanTopic.toLowerCase())) {
      removeDateFromTopic(prevEntry.subject || cleanSubject, prevEntry.topic)
    }

    if (done) {
      dayEntries[missionId] = { subject: cleanSubject, topic: cleanTopic, note: cleanNote }
      if (cleanTopic) {
        const key = normalizeTopicKey(cleanSubject, cleanTopic)
        const existing = history[key] || { subject: cleanSubject, topic: cleanTopic, dates: [], count: 0 }
        const dates = [...new Set([...(existing.dates || []), date])].sort()
        history[key] = {
          subject: cleanSubject,
          topic: existing.topic || cleanTopic,
          dates,
          count: dates.length,
        }
      }
    } else {
      delete dayEntries[missionId]
    }
    entriesMap[date] = dayEntries

    // Keep only recent 60 days in missionsByDate/entriesMap to stay lightweight
    const keys = Object.keys(map).sort()
    if (keys.length > 60) {
      for (const oldKey of keys.slice(0, keys.length - 60)) {
        delete map[oldKey]
        delete entriesMap[oldKey]
      }
    }

    const completedSet = new Set(doc.completedDates || [])
    if (allCompleted) completedSet.add(date)
    else completedSet.delete(date)

    doc.missionsByDate = map
    doc.missionEntriesByDate = entriesMap
    doc.topicHistory = history
    doc.completedDates = [...completedSet].sort()
    doc.markModified('missionsByDate')
    doc.markModified('missionEntriesByDate')
    doc.markModified('topicHistory')
    await doc.save()
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.put('/api/day-mode', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  const { mode } = req.body || {}
  if (mode !== 'normal' && mode !== 'exam') return res.sendStatus(400)
  try {
    await DailyState.updateOne({ _id: 'main' }, { dayMode: mode }, { upsert: true })
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.put('/api/exam-prep/title', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  const { examTitle } = req.body || {}
  if (typeof examTitle !== 'string' || !examTitle.trim()) return res.sendStatus(400)
  try {
    const doc = (await DailyState.findById('main')) || new DailyState({ _id: 'main' })
    const prep = { examTitle: examTitle.trim().slice(0, 60), lessons: doc.examPrep?.lessons || [] }
    doc.examPrep = prep
    doc.markModified('examPrep')
    await doc.save()
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.post('/api/exam-prep/lesson', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  const { subject, lesson, questions } = req.body || {}
  if (typeof subject !== 'string' || !subject.trim() || typeof lesson !== 'string' || !lesson.trim()) {
    return res.sendStatus(400)
  }
  const qLabels =
    Array.isArray(questions) && questions.length > 0
      ? questions.map(q => String(q).trim().slice(0, 80)).filter(Boolean).slice(0, 30)
      : ['Book Back 1-Marks', '2-Mark Questions', '5-Mark / Detail', 'Diagrams / Formulas']
  try {
    const doc = (await DailyState.findById('main')) || new DailyState({ _id: 'main' })
    const prep = doc.examPrep || { examTitle: 'Exam Revision', lessons: [] }
    const lessonId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const newLesson = {
      id: lessonId,
      subject: subject.trim().slice(0, 40),
      lesson: lesson.trim().slice(0, 100),
      questions: qLabels.map((label, idx) => ({
        id: `${lessonId}-q${idx}`,
        label,
        done: false,
      })),
    }
    doc.examPrep = {
      examTitle: prep.examTitle || 'Exam Revision',
      lessons: [...(prep.lessons || []), newLesson],
    }
    doc.markModified('examPrep')
    await doc.save()
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.post('/api/exam-prep/question', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  const { lessonId, label } = req.body || {}
  if (typeof lessonId !== 'string' || typeof label !== 'string' || !label.trim()) return res.sendStatus(400)
  try {
    const doc = await DailyState.findById('main')
    if (!doc) return res.sendStatus(404)
    const prep = doc.examPrep || { examTitle: 'Exam Revision', lessons: [] }
    const lessons = (prep.lessons || []).map(l =>
      l.id === lessonId
        ? {
            ...l,
            questions: [
              ...(l.questions || []),
              { id: `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, label: label.trim().slice(0, 80), done: false },
            ],
          }
        : l,
    )
    doc.examPrep = { ...prep, lessons }
    doc.markModified('examPrep')
    await doc.save()
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.put('/api/exam-prep/toggle', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  const { lessonId, questionId, done } = req.body || {}
  if (typeof lessonId !== 'string' || typeof questionId !== 'string' || typeof done !== 'boolean') {
    return res.sendStatus(400)
  }
  try {
    const doc = await DailyState.findById('main')
    if (!doc) return res.sendStatus(404)
    const prep = doc.examPrep || { examTitle: 'Exam Revision', lessons: [] }
    const lessons = (prep.lessons || []).map(l =>
      l.id === lessonId
        ? {
            ...l,
            questions: (l.questions || []).map(q => (q.id === questionId ? { ...q, done } : q)),
          }
        : l,
    )
    doc.examPrep = { ...prep, lessons }
    doc.markModified('examPrep')
    await doc.save()
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.delete('/api/exam-prep/lesson/:lessonId', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  try {
    const doc = await DailyState.findById('main')
    if (!doc) return res.sendStatus(404)
    const prep = doc.examPrep || { examTitle: 'Exam Revision', lessons: [] }
    const lessons = (prep.lessons || []).filter(l => l.id !== req.params.lessonId)
    doc.examPrep = { ...prep, lessons }
    doc.markModified('examPrep')
    await doc.save()
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.delete('/api/exam-prep/question/:lessonId/:questionId', async (req, res, next) => {
  if (req.role !== 'student') return res.sendStatus(403)
  try {
    const doc = await DailyState.findById('main')
    if (!doc) return res.sendStatus(404)
    const prep = doc.examPrep || { examTitle: 'Exam Revision', lessons: [] }
    const lessons = (prep.lessons || []).map(l =>
      l.id === req.params.lessonId
        ? { ...l, questions: (l.questions || []).filter(q => q.id !== req.params.questionId) }
        : l,
    )
    doc.examPrep = { ...prep, lessons }
    doc.markModified('examPrep')
    await doc.save()
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.put('/api/note', async (req, res, next) => {
  if (req.role !== 'guardian') return res.sendStatus(403)
  const { note } = req.body || {}
  if (typeof note !== 'string') return res.sendStatus(400)
  try {
    await DailyState.updateOne(
      { _id: 'main' },
      { guardianNote: note.trim().slice(0, 240) },
      { upsert: true },
    )
    res.sendStatus(204)
  } catch (e) {
    next(e)
  }
})

app.use(express.static(fileURLToPath(file('./client/dist'))))

app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ error: 'Internal server error' })
})

app.listen(PORT, () => console.log('Mission 480+ on port ' + PORT))
