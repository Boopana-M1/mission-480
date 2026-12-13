import express from 'express'
import mongoose from 'mongoose'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const { MONGODB_URI, STUDENT_PASSWORD, GUARDIAN_PASSWORD, PORT = 8080 } = process.env
if (!MONGODB_URI || !STUDENT_PASSWORD || !GUARDIAN_PASSWORD) throw new Error('Set MONGODB_URI, STUDENT_PASSWORD and GUARDIAN_PASSWORD')

const file = name => new URL(name, import.meta.url)
const tasks = ['Read and understand', 'Textbook exercises', 'Chapter test', 'Correct mistakes', 'Revision']
const syllabus = Object.fromEntries(readFileSync(file('./syllabus.txt'), 'utf8').trim().split('\n')
  .map(line => { const [subject, list] = line.trim().split('|'); return [subject, list.split(';')] }))
const photo = 'data:image/jpeg;base64,' + readFileSync(file('./photo.jpg'), 'base64')
const users = { student: STUDENT_PASSWORD, guardian: GUARDIAN_PASSWORD }

const Progress = mongoose.model('Progress', new mongoose.Schema({ _id: String, done: Boolean }, { timestamps: true }))
await mongoose.connect(MONGODB_URI)

const app = express()
app.use(express.json())
app.use('/api', (req, res, next) => {
  const [name, ...rest] = Buffer.from((req.headers.authorization || '').slice(6), 'base64').toString().split(':')
  if (!Object.hasOwn(users, name) || users[name] !== rest.join(':')) return res.sendStatus(401)
  req.role = name
  next()
})
app.get('/api/state', async (req, res, next) => {
  try {
    const done = (await Progress.find({ done: true })).map(p => p._id)
    res.json({ role: req.role, tasks, syllabus, done, photo })
  } catch (e) { next(e) }
})
app.put('/api/tick', async (req, res, next) => {
  const { subject, chapter, task, done } = req.body
  if (req.role !== 'student') return res.sendStatus(403)
  if (!Object.hasOwn(syllabus, subject) || !syllabus[subject].includes(chapter) || !tasks.includes(task) || typeof done !== 'boolean') return res.sendStatus(400)
  try {
    await Progress.updateOne({ _id: `${subject}|${chapter}|${task}` }, { done }, { upsert: true })
    res.sendStatus(204)
  } catch (e) { next(e) }
})
app.use(express.static(fileURLToPath(file('./client/dist'))))
app.listen(PORT, () => console.log('Mission 480+ on port ' + PORT))
