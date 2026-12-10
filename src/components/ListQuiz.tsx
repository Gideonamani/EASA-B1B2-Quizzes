import { useEffect, useMemo, useRef, useState } from 'react'
import type { AnswerMap, QuizMode, QuizQuestion, QuizSummary } from '../types'
import { buildSummary } from '../utils/summary'
import { ArrowLeftIcon, ClockIcon } from './icons'
import Modal from './Modal'
import { Feedback, OptionList, QuestionMeta } from './QuestionParts'
import { formatModuleLabel } from '../utils/modules'

interface Props {
  questions: QuizQuestion[]
  mode: QuizMode
  timeLimitMinutes?: number
  onExit(): void
  onComplete(summary: QuizSummary): void
}

const ListQuiz = ({ questions, mode, timeLimitMinutes = 20, onExit, onComplete }: Props) => {
  const [answers, setAnswers] = useState<AnswerMap>({})
  const [status, setStatus] = useState<'idle' | 'running' | 'finished'>(mode === 'timed' ? 'running' : 'idle')
  const limitSeconds = mode === 'timed' ? Math.max(1, timeLimitMinutes) * 60 : null
  const [secondsLeft, setSecondsLeft] = useState(limitSeconds ?? 0)
  const [dialog, setDialog] = useState<'none' | 'submit' | 'leave'>('none')
  const answersRef = useRef<AnswerMap>({})

  const total = questions.length
  const attempted = useMemo(() => questions.filter((question) => answers[question.id]).length, [answers, questions])
  const progressPercent = total ? (attempted / total) * 100 : 0
  const progressLabel = `${attempted}/${total} answered`
  const completionLabel = `${Math.round(progressPercent)}% complete`
  const unanswered = total - attempted

  const displayTime = useMemo(() => {
    if (mode !== 'timed' || !limitSeconds) {
      return null
    }
    const minutes = Math.floor(secondsLeft / 60)
    const seconds = secondsLeft % 60
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
  }, [mode, secondsLeft, limitSeconds])

  useEffect(() => {
    answersRef.current = answers
  }, [answers])

  const finalize = (auto = false) => {
    if (mode === 'timed') {
      setStatus('finished')
    }
    const summary = buildSummary(questions, answersRef.current, {
      mode,
      ...(mode === 'timed' && limitSeconds
        ? {
            timing: {
              elapsedSeconds: auto ? limitSeconds : limitSeconds - secondsLeft,
              limitSeconds,
            },
          }
        : {}),
    })
    onComplete(summary)
  }

  useEffect(() => {
    if (mode !== 'timed' || !limitSeconds || status !== 'running') {
      return
    }

    const id = window.setInterval(() => {
      setSecondsLeft((value) => {
        if (value <= 1) {
          window.clearInterval(id)
          finalize(true)
          return 0
        }
        return value - 1
      })
    }, 1000)

    return () => window.clearInterval(id)
  }, [mode, status, limitSeconds])

  const handleSelect = (questionId: string, optionId: string) => {
    setAnswers((prev) => {
      if (mode === 'learning' && prev[questionId]) {
        return prev
      }
      return { ...prev, [questionId]: optionId }
    })
  }

  const handleSubmit = () => {
    if (mode === 'timed' && status !== 'running') {
      return
    }
    finalize(false)
  }

  const requestSubmit = () => {
    if (mode === 'timed' && status !== 'running') {
      return
    }
    if (mode === 'timed' && unanswered > 0) {
      setDialog('submit')
      return
    }
    handleSubmit()
  }

  const requestExit = () => (attempted > 0 ? setDialog('leave') : onExit())

  return (
    <section className="quiz" aria-label={mode === 'timed' ? 'Timed exam, list view' : 'Learning mode, list view'}>
      <header className="quiz-head">
        <div className="quiz-head__row">
          <button type="button" className="btn btn--ghost btn--sm" onClick={requestExit}>
            <ArrowLeftIcon /> {mode === 'timed' ? 'Abort' : 'Setup'}
          </button>
          <p className="eyebrow">{mode === 'timed' ? 'Timed exam · list' : 'Learning · list'}</p>
          {mode === 'timed' && displayTime ? (
            <span className={`timer ${secondsLeft < 60 ? 'timer--warn' : ''}`} role="timer" aria-label="Time remaining">
              <ClockIcon /> {displayTime}
            </span>
          ) : (
            <span className="quiz-counter">
              {total}
              <span> questions</span>
            </span>
          )}
        </div>
      </header>

      <div className="list-progress" aria-live="polite">
        <div className="list-progress__meta">
          <span>{progressLabel}</span>
          <span className="muted">{completionLabel}</span>
        </div>
        <div
          className="progress"
          role="progressbar"
          aria-label="Questions answered"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={attempted}
        >
          <div className="progress__value" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <div className="question-list">
        {questions.map((question, index) => {
          const selected = answers[question.id]
          const revealed = mode === 'learning' && Boolean(selected)
          const promptId = `list-q-${question.id}`

          return (
            <article key={question.id} className="card question-card">
              <div className="question-card__top">
                <span className="question-card__num" aria-hidden="true">
                  {index + 1}
                </span>
                <p className="eyebrow">{formatModuleLabel(question.module)}</p>
                <span className="muted question-card__sub">{question.submodule}</span>
              </div>
              <QuestionMeta question={question} />
              <h2 className="question-prompt" id={promptId}>
                {question.prompt}
              </h2>

              <OptionList
                options={question.options}
                selected={selected}
                correct={revealed ? question.correctOption : undefined}
                disabled={revealed}
                labelledBy={promptId}
                onSelect={(optionId) => handleSelect(question.id, optionId)}
              />

              <div className="feedback-slot" aria-live="polite">
                {revealed && (
                  <Feedback
                    isCorrect={selected === question.correctOption}
                    correctId={question.correctOption}
                    explanation={question.explanation}
                  />
                )}
              </div>
            </article>
          )
        })}
      </div>

      <div className="action-bar">
        <div className="action-bar__inner">
          <button type="button" className="btn btn--ghost" onClick={requestExit}>
            {mode === 'timed' ? 'Abort' : 'Cancel'}
          </button>
          <span className="action-bar__spacer" />
          <button
            type="button"
            className="btn btn--primary"
            onClick={requestSubmit}
            disabled={mode === 'timed' ? status !== 'running' : !questions.length}
          >
            {mode === 'timed' ? `Submit · ${unanswered} left` : 'Submit for assessment'}
          </button>
        </div>
      </div>

      {dialog === 'submit' && (
        <Modal
          title="Submit with unanswered questions?"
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
          <p>
            You still have {unanswered} unanswered question{unanswered === 1 ? '' : 's'}. Unanswered questions count as
            skipped. The clock keeps running while this dialog is open.
          </p>
        </Modal>
      )}

      {dialog === 'leave' && (
        <Modal
          title="Leave this session?"
          onClose={() => setDialog('none')}
          actions={
            <>
              <button type="button" className="btn btn--secondary" onClick={() => setDialog('none')}>
                Stay
              </button>
              <button type="button" className="btn btn--primary" onClick={onExit}>
                Leave and lose progress
              </button>
            </>
          }
        >
          <p>
            You have answered {attempted} question{attempted === 1 ? '' : 's'}. Leaving discards this session without
            showing results.
          </p>
        </Modal>
      )}
    </section>
  )
}

export default ListQuiz
