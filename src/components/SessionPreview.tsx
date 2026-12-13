import { useMemo, useState } from 'react'
import Modal from './Modal'
import type { QuizQuestion } from '../types'

export interface SessionFilter {
  /** Topic keys (`module::submodule`) to include; `null` means every topic. */
  topics: string[] | null
  /** Only questions whose last saved attempt was wrong. */
  missedOnly: boolean
}

interface Props {
  questions: QuizQuestion[]
  questionLimit?: number
  missedIds: Set<string>
  mode: 'learning' | 'timed'
  timeLimitMinutes?: number
  sheetsLabel?: string
  shuffle: boolean
  questionLayout: 'single' | 'list'
  examLabel?: string
  onAdjust(): void
  onLaunch(filter: SessionFilter): void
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

const SessionPreview = ({
  questions,
  questionLimit,
  missedIds,
  mode,
  timeLimitMinutes,
  sheetsLabel,
  shuffle,
  questionLayout,
  examLabel,
  onAdjust,
  onLaunch,
}: Props) => {
  const layoutLabel = questionLayout === 'list' ? 'Full list' : 'One question at a time'

  const topics = useMemo(() => {
    const byKey = new Map<string, { key: string; module: string; submodule: string; count: number; missed: number }>()
    questions.forEach((question) => {
      const key = topicKey(question)
      const entry = byKey.get(key) ?? { key, module: question.module, submodule: question.submodule, count: 0, missed: 0 }
      entry.count += 1
      if (missedIds.has(question.id)) {
        entry.missed += 1
      }
      byKey.set(key, entry)
    })
    return Array.from(byKey.values())
  }, [questions, missedIds])

  const showModuleName = useMemo(() => new Set(topics.map((topic) => topic.module)).size > 1, [topics])
  const missedAvailable = useMemo(() => questions.filter((question) => missedIds.has(question.id)).length, [questions, missedIds])

  // Exam simulations always draw from the whole set, like the real paper.
  const canFilter = !examLabel && topics.length > 1
  const [selected, setSelected] = useState<Set<string>>(() => new Set(topics.map((topic) => topic.key)))
  const [missedOnly, setMissedOnly] = useState(false)

  const allSelected = selected.size === topics.length
  const filter: SessionFilter = {
    topics: examLabel || allSelected ? null : Array.from(selected),
    missedOnly: !examLabel && missedOnly,
  }
  const available = applySessionFilter(questions, filter, missedIds).length
  const questionCount = questionLimit ? Math.min(questionLimit, available) : available

  const toggleTopic = (key: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  return (
    <Modal
      title={examLabel ? 'Ready for the exam simulation' : 'Ready to launch'}
      onClose={onAdjust}
      actions={
        <>
          <button type="button" className="btn btn--secondary" onClick={onAdjust}>
            Adjust settings
          </button>
          <button type="button" className="btn btn--primary" onClick={() => onLaunch(filter)} disabled={!questionCount}>
            {examLabel ? 'Start exam' : 'Start quiz'}
          </button>
        </>
      }
    >
      <p className="muted">
        {examLabel
          ? 'No feedback until you submit. You need 75% to pass, as in the real exam.'
          : 'Double-check these settings before you dive in.'}
      </p>
      <dl className="preview-list">
        {sheetsLabel && (
          <>
            <dt>Set</dt>
            <dd>{sheetsLabel}</dd>
          </>
        )}
        {examLabel && (
          <>
            <dt>Exam</dt>
            <dd>{examLabel}</dd>
          </>
        )}
        <dt>Mode</dt>
        <dd>{mode === 'learning' ? 'Learning practice' : 'Timed exam'}</dd>
        {mode === 'timed' && timeLimitMinutes && (
          <>
            <dt>Time limit</dt>
            <dd>{timeLimitMinutes} minutes</dd>
          </>
        )}
        <dt>Questions</dt>
        <dd>
          {questionCount}
          {questionLimit && available < questionLimit && <span className="muted"> (only {available} in this selection)</span>}
        </dd>
        <dt>Layout</dt>
        <dd>{layoutLabel}</dd>
        <dt>Shuffle</dt>
        <dd>{shuffle ? 'On' : 'Off'}</dd>
      </dl>

      {canFilter && (
        <fieldset className="topic-picker">
          <legend>
            Topics
            <button
              type="button"
              className="link-button"
              onClick={() => setSelected(allSelected ? new Set() : new Set(topics.map((topic) => topic.key)))}
            >
              {allSelected ? 'Clear all' : 'Select all'}
            </button>
          </legend>
          <ul className="topic-picker__list">
            {topics.map((topic) => (
              <li key={topic.key}>
                <label className="topic-picker__item">
                  <input type="checkbox" checked={selected.has(topic.key)} onChange={() => toggleTopic(topic.key)} />
                  <span className="topic-picker__name">
                    {showModuleName && <span className="muted">{topic.module} · </span>}
                    {topic.submodule}
                  </span>
                  <span className="topic-picker__count">{topic.count}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {!examLabel && missedAvailable > 0 && (
        <label className="topic-picker__missed">
          <input type="checkbox" checked={missedOnly} onChange={(event) => setMissedOnly(event.target.checked)} />
          <span>
            Only questions I got wrong last time <span className="muted">({missedAvailable} in this set)</span>
          </span>
        </label>
      )}
    </Modal>
  )
}

export default SessionPreview
