import type { QuizMode, QuizSummary } from '../types'

/**
 * Study history kept in this browser's localStorage, so progress carries over between sessions
 * without an account. Only questions that were actually answered are recorded.
 */

const STORAGE_KEY = 'ame-progress-v1'
const MAX_SESSIONS = 30

export interface QuestionRecord {
  attempts: number
  correct: number
  lastCorrect: boolean
  lastSeen: number
  module: string
  submodule: string
}

export interface SessionRecord {
  at: number
  mode: QuizMode
  label?: string
  /** Set when the session was an exam simulation, e.g. `Module 13 · B2`. */
  exam?: string
  total: number
  answered: number
  correct: number
  accuracy: number
}

export interface ProgressStore {
  version: 1
  questions: Record<string, QuestionRecord>
  sessions: SessionRecord[]
}

export interface TopicStat {
  module: string
  submodule: string
  attempts: number
  correct: number
  accuracy: number
}

const emptyStore = (): ProgressStore => ({ version: 1, questions: {}, sessions: [] })

const hasStorage = () => typeof window !== 'undefined' && Boolean(window.localStorage)

export const loadProgress = (): ProgressStore => {
  if (!hasStorage()) {
    return emptyStore()
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return emptyStore()
    }
    const parsed = JSON.parse(raw) as Partial<ProgressStore> | null
    if (parsed && parsed.version === 1 && parsed.questions && Array.isArray(parsed.sessions)) {
      return parsed as ProgressStore
    }
  } catch {
    // Corrupt or unreadable data: start again rather than break the app.
  }
  return emptyStore()
}

const saveProgress = (store: ProgressStore) => {
  if (!hasStorage()) {
    return
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Storage may be full or blocked (private browsing); history is a nice-to-have.
  }
}

export const recordSession = (
  summary: QuizSummary,
  details: { label?: string; exam?: string } = {},
): ProgressStore => {
  const store = loadProgress()
  const now = Date.now()

  summary.questions.forEach((item) => {
    if (!item.selected) {
      return
    }
    const previous = store.questions[item.questionId]
    store.questions[item.questionId] = {
      attempts: (previous?.attempts ?? 0) + 1,
      correct: (previous?.correct ?? 0) + (item.wasCorrect ? 1 : 0),
      lastCorrect: item.wasCorrect,
      lastSeen: now,
      module: item.module,
      submodule: item.submodule,
    }
  })

  const session: SessionRecord = {
    at: now,
    mode: summary.mode,
    label: details.label,
    exam: details.exam,
    total: summary.total,
    answered: summary.total - summary.skipped,
    correct: summary.correct,
    accuracy: summary.accuracy,
  }
  store.sessions = [session, ...store.sessions].slice(0, MAX_SESSIONS)

  saveProgress(store)
  return store
}

export const clearProgress = (): ProgressStore => {
  if (hasStorage()) {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }
  return emptyStore()
}

/** Questions whose most recent attempt was wrong: the "missed before" deck. */
export const missedQuestionIds = (store: ProgressStore): Set<string> =>
  new Set(
    Object.entries(store.questions)
      .filter(([, record]) => !record.lastCorrect)
      .map(([id]) => id),
  )

export const topicStats = (store: ProgressStore): TopicStat[] => {
  const byTopic = new Map<string, TopicStat>()
  Object.values(store.questions).forEach((record) => {
    const key = `${record.module}::${record.submodule}`
    const stat = byTopic.get(key) ?? {
      module: record.module,
      submodule: record.submodule,
      attempts: 0,
      correct: 0,
      accuracy: 0,
    }
    stat.attempts += record.attempts
    stat.correct += record.correct
    stat.accuracy = stat.attempts ? stat.correct / stat.attempts : 0
    byTopic.set(key, stat)
  })
  return Array.from(byTopic.values())
}

/** Topics below the 75% pass mark with enough attempts to be meaningful, weakest first. */
export const weakTopics = (store: ProgressStore, minAttempts = 3, limit = 5): TopicStat[] =>
  topicStats(store)
    .filter((stat) => stat.attempts >= minAttempts && stat.accuracy < 0.75)
    .sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts)
    .slice(0, limit)
