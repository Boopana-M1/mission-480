export type Role = 'student' | 'guardian'

export type SectionId = 'profile' | 'missions' | 'exams' | 'syllabus' | 'trophies' | 'monitor'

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

export type DailyData = {
  completedDates: string[]
  missionsByDate: Record<string, string[]>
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
