export type Role = 'student' | 'guardian'

export type SectionId = 'profile' | 'missions' | 'exams' | 'syllabus' | 'trophies' | 'monitor'

export type DayMode = 'normal' | 'exam'

export type ChapterTestDoc = {
  _id?: string
  subject: string
  chapter: string
  score: number
  attempts?: number[]
  updatedAt?: string
}

export type ExamEntry = {
  id: string
  name: string
  date: string
  marks: Record<string, number>
}

export type MissionEntry = {
  subject?: string
  topic?: string
  note?: string
}

export type TopicHistoryRecord = {
  subject: string
  topic: string
  dates: string[]
  count: number
}

export type ExamPrepQuestion = {
  id: string
  label: string
  done: boolean
}

export type ExamPrepLesson = {
  id: string
  subject: string
  lesson: string
  questions: ExamPrepQuestion[]
}

export type ExamPrepState = {
  examTitle: string
  lessons: ExamPrepLesson[]
}

export type DailyData = {
  completedDates: string[]
  missionsByDate: Record<string, string[]>
  missionEntriesByDate?: Record<string, Record<string, MissionEntry>>
  topicHistory?: Record<string, TopicHistoryRecord>
  dayMode?: DayMode
  examPrep?: ExamPrepState
  guardianNote: string
}

export type StateData = {
  role: Role
  tasks: string[]
  revisionIntervals: string[]
  syllabus: Record<string, string[]>
  done: string[]
  chapterTests: ChapterTestDoc[]
  exams: ExamEntry[]
  daily: DailyData
  photo: string
}

export type MissionItem = {
  id: string
  subject: string
  title: string
  detail: string
  minutes: number
  xp: number
  requiresTopic?: boolean
  supportsTopic?: boolean
  isWeaknessBoost?: boolean
}

export type WeakChapter = {
  subject: string
  chapter: string
  score: number
  attempts: number[]
  reason: string
}

export type BadgeDef = {
  id: string
  title: string
  desc: string
  category: 'milestone' | 'centum' | 'subject'
  accent: 'gold' | 'mint' | 'sky' | 'coral' | 'violet'
  unlocked: boolean
  progressPct: number
  progressText: string
}

export type CelebrationEvent = {
  id: number
  title: string
  xpText?: string
  badgeTitle?: string
}
