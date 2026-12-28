import type { QuizQuestion } from '../types'

export interface SessionFilter {
  /** Topic keys (`module::submodule`) to include; `null` means every topic. */
  topics: string[] | null
  /** Only questions whose last saved attempt was wrong. */
  missedOnly: boolean
}

export const topicKey = (question: Pick<QuizQuestion, 'module' | 'submodule'>) =>
  `${question.module}::${question.submodule}`

/** Applies a topic and missed-only filter to a question list. */
export const applySessionFilter = (questions: QuizQuestion[], filter: SessionFilter, missedIds: Set<string>) => {
  const topics = filter.topics ? new Set(filter.topics) : null
  return questions.filter(
    (question) => (!topics || topics.has(topicKey(question))) && (!filter.missedOnly || missedIds.has(question.id)),
  )
}
