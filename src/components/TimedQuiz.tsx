import { secondsRemaining } from '../utils/b2'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { AnswerMap, QuizQuestion, QuizSummary } from '../types'
import { buildSummary } from '../utils/summary'
import { ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon, ClockIcon } from './icons'
import Modal from './Modal'
import { OptionList, QuestionContext, QuestionMeta } from './QuestionParts'

interface Props {
  questions: QuizQuestion[]
  timeLimitMinutes: number
  onExit(): void
  onComplete(summary: QuizSummary): void
}

type Dialog = 'none' | 'submit' | 'abort'

const TimedQuiz = ({ questions, timeLimitMinutes, onExit, onComplete }: Props) => {
  const [answers, setAnswers] = useState<AnswerMap>({})
  const [index, setIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(timeLimitMinutes * 60)
  const [status, setStatus] = useState<'running' | 'finished'>('running')
  const [mapOpen, setMapOpen] = useState(false)
  const [dialog, setDialog] = useState<Dialog>('none')
  const [flagged, setFlagged] = useState<Set<string>>(() => new Set())
  const answersRef = useRef<AnswerMap>({})
  const headRef = useRef<HTMLElement>(null)
  const promptId = useId()
  const mapId = useId()

  const limitSeconds = timeLimitMinutes * 60

  useEffect(() => {
    answersRef.current = answers
  }, [answers])

  const [deadline] = useState(() => Date.now() + limitSeconds * 1000)
  const finished = useRef(false)
  const remaining = useCallback(() => secondsRemaining(deadline, Date.now()), [deadline])

  const finalize = useCallback(() => {
    if (finished.current) return
    finished.current = true
    setStatus('finished')
    onComplete(buildSummary(questions, answersRef.current, {
      mode: 'timed',
      timing: { elapsedSeconds: limitSeconds - remaining(), limitSeconds },
    }))
  }, [limitSeconds, onComplete, questions, remaining])

  useEffect(() => {
    if (status !== 'running') return
    const tick = () => {
      const left = remaining()
      setSecondsLeft(left)
      if (!left) finalize()
    }
    const id = window.setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [status, remaining, finalize])

  const handleSelect = (questionId: string, optionId: string) => {
    if (status !== 'running') {
      return
    }
    if (!remaining()) return finalize()
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }))
  }

  const handleClear = (questionId: string) => {
    if (!remaining()) return finalize()
    setAnswers((prev) => {
      const copy = { ...prev }
      delete copy[questionId]
      return copy
    })
  }

  const toggleFlag = (questionId: string) => {
    setFlagged((prev) => {
      const next = new Set(prev)
      if (next.has(questionId)) {
        next.delete(questionId)
      } else {
        next.add(questionId)
      }
      return next
    })
  }

  const question = questions[index]
  const total = questions.length
  const answeredCount = Object.keys(answers).length
  const unanswered = total - answeredCount
  const flaggedCount = flagged.size
  const isFlagged = flagged.has(question.id)

  const displayTime = useMemo(() => {
    const minutes = Math.floor(secondsLeft / 60)
    const seconds = secondsLeft % 60
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
  }, [secondsLeft])

  const goTo = (next: number) => setIndex(Math.min(Math.max(next, 0), total - 1))

  const previousIndex = useRef(index)
  useEffect(() => {
    if (previousIndex.current !== index) {
      previousIndex.current = index
      headRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }
  }, [index])

  const handleSubmit = () => {
    if (status !== 'running') {
      return
    }
    finalize()
  }

  const goToNextFlagged = () => {
    for (let step = 1; step <= total; step += 1) {
      const candidate = (index + step) % total
      if (flagged.has(questions[candidate].id)) {
        goTo(candidate)
        return
      }
    }
  }

  const requestSubmit = () => {
    if (unanswered > 0 || flaggedCount > 0) {
      setDialog('submit')
    } else {
      handleSubmit()
    }
  }

  return (
    <section className="quiz" aria-label="Timed exam">
      <header className="quiz-head" ref={headRef}>
        <div className="quiz-head__row">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => (answeredCount > 0 ? setDialog('abort') : onExit())}
          >
            <ArrowLeftIcon /> Abort
          </button>
          <p className="quiz-counter">
            {index + 1}
            <span> / {total}</span>
          </p>
          <span className={`timer ${secondsLeft < 60 ? 'timer--warn' : ''}`} role="timer" aria-label="Time remaining">
            <ClockIcon /> {displayTime}
          </span>
        </div>

        <div
          className="progress"
          role="progressbar"
          aria-label="Questions answered"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answeredCount}
        >
          <div className="progress__value" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>

        <QuestionContext question={question} />
      </header>

      <div>
        <button
          type="button"
          className="qmap__toggle"
          aria-expanded={mapOpen}
          aria-controls={mapId}
          onClick={() => setMapOpen((value) => !value)}
        >
          <span>Question map</span>
          <small>
            {answeredCount}/{total} answered
            {flaggedCount > 0 ? ` · ${flaggedCount} flagged` : ''} <ChevronDownIcon className="icon-inline" />
          </small>
        </button>
        {mapOpen && (
          <div className="qmap__grid" id={mapId}>
            {questions.map((item, questionIndex) => {
              const answered = Boolean(answers[item.id])
              const current = questionIndex === index
              const marked = flagged.has(item.id)
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`qmap__cell ${answered ? 'qmap__cell--answered' : ''} ${current ? 'qmap__cell--current' : ''} ${marked ? 'qmap__cell--flagged' : ''}`}
                  aria-label={`Question ${questionIndex + 1}${answered ? ', answered' : ''}${marked ? ', flagged' : ''}`}
                  aria-current={current ? 'true' : undefined}
                  onClick={() => goTo(questionIndex)}
                >
                  {questionIndex + 1}
                </button>
              )
            })}
          </div>
        )}
      </div>

      <article className="card question-card" key={question.id}>
        <QuestionMeta question={question} />
        <h2 className="question-prompt" id={promptId}>
          {question.prompt}
        </h2>
        <OptionList
          options={question.options}
          selected={answers[question.id]}
          labelledBy={promptId}
          onSelect={(optionId) => handleSelect(question.id, optionId)}
        />
      </article>

      <div className="action-bar">
        <div className="action-bar__inner">
          <button
            type="button"
            className="btn btn--secondary btn--icon"
            disabled={index === 0}
            onClick={() => goTo(index - 1)}
            aria-label="Previous question"
          >
            <ArrowLeftIcon />
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--icon"
            disabled={index === total - 1}
            onClick={() => goTo(index + 1)}
            aria-label="Next question"
          >
            <ArrowRightIcon />
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            disabled={!answers[question.id]}
            onClick={() => handleClear(question.id)}
          >
            Clear
          </button>
          <button
            type="button"
            className={`btn btn--ghost flag-btn ${isFlagged ? 'flag-btn--on' : ''}`}
            aria-pressed={isFlagged}
            onClick={() => toggleFlag(question.id)}
            title="Mark this question to come back to before you submit"
          >
            {isFlagged ? '⚑ Flagged' : '⚐ Flag'}
          </button>
          {flaggedCount > 0 && !(flaggedCount === 1 && isFlagged) && (
            <button type="button" className="btn btn--ghost" onClick={goToNextFlagged}>
              Next flagged
            </button>
          )}
          <span className="action-bar__spacer" />
          <button type="button" className="btn btn--primary" onClick={requestSubmit}>
            Submit{unanswered > 0 ? ` · ${unanswered} left` : ''}
          </button>
        </div>
      </div>

      {dialog === 'submit' && (
        <Modal
          title={unanswered > 0 ? 'Submit with unanswered questions?' : 'Submit with flagged questions?'}
          onClose={() => setDialog('none')}
          actions={
            <>
              <button type="button" className="btn btn--secondary" onClick={() => setDialog('none')}>
                Keep working
              </button>
              <button type="button" className="btn btn--primary" onClick={handleSubmit}>
                Submit anyway
              </button>
            </>
          }
        >
          {unanswered > 0 && (
            <p>
              You still have {unanswered} unanswered question{unanswered === 1 ? '' : 's'}. Unanswered questions count as
              skipped.
            </p>
          )}
          {flaggedCount > 0 && (
            <p>
              You flagged {flaggedCount} question{flaggedCount === 1 ? '' : 's'} to come back to.{' '}
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  setDialog('none')
                  const first = questions.findIndex((item) => flagged.has(item.id))
                  if (first >= 0) {
                    goTo(first)
                  }
                }}
              >
                Review flagged questions
              </button>
            </p>
          )}
          <p className="muted">The clock keeps running while this dialog is open.</p>
        </Modal>
      )}

      {dialog === 'abort' && (
        <Modal
          title="Abort this exam?"
          onClose={() => setDialog('none')}
          actions={
            <>
              <button type="button" className="btn btn--secondary" onClick={() => setDialog('none')}>
                Keep going
              </button>
              <button type="button" className="btn btn--primary" onClick={onExit}>
                Abort and lose progress
              </button>
            </>
          }
        >
          <p>Aborting discards your answers and returns you to setup. No results will be shown.</p>
        </Modal>
      )}
    </section>
  )
}

export default TimedQuiz
