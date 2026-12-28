import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { AnswerMap, QuizQuestion, QuizSummary } from '../types'
import { buildSummary } from '../utils/summary'
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, CrossIcon } from './icons'
import Modal from './Modal'
import { Feedback, OptionList, QuestionContext, QuestionMeta } from './QuestionParts'
import ReportQuestionButton from './ReportQuestionButton'

interface Props {
  questions: QuizQuestion[]
  onExit(): void
  onComplete(summary: QuizSummary): void
}

type Dialog = 'none' | 'finish' | 'leave'

const LearningQuiz = ({ questions, onExit, onComplete }: Props) => {
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<AnswerMap>({})
  const [dialog, setDialog] = useState<Dialog>('none')
  const headRef = useRef<HTMLElement>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)
  const justAnswered = useRef(false)
  const promptId = useId()

  const question = questions[index]
  const total = questions.length
  const isLast = index === total - 1
  const selected = answers[question.id]
  const answered = Boolean(selected)
  const isCorrect = selected === question.correctOption

  const { attempted, right, wrong } = useMemo(() => {
    let correctCount = 0
    let attemptedCount = 0
    for (const item of questions) {
      const choice = answers[item.id]
      if (choice) {
        attemptedCount += 1
        if (choice === item.correctOption) correctCount += 1
      }
    }
    return { attempted: attemptedCount, right: correctCount, wrong: attemptedCount - correctCount }
  }, [answers, questions])

  const unattempted = total - attempted

  const handleAnswer = (optionId: string) => {
    if (answered) return
    justAnswered.current = true
    setAnswers((prev) => ({ ...prev, [question.id]: optionId }))
  }

  const goTo = (next: number) => setIndex(Math.min(Math.max(next, 0), total - 1))
  const handleNext = () => goTo(index + 1)
  const handlePrev = () => goTo(index - 1)

  const handleFinish = () => onComplete(buildSummary(questions, answers, { mode: 'learning' }))

  const requestExit = () => (attempted > 0 ? setDialog('leave') : onExit())

  // Bring the new question into view — on a phone the previous explanation may have scrolled us far down.
  const previousIndex = useRef(index)
  useEffect(() => {
    if (previousIndex.current !== index) {
      previousIndex.current = index
      headRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }
  }, [index])

  // After answering, make sure the explanation is not hidden below the fold.
  useEffect(() => {
    if (answered && justAnswered.current) {
      justAnswered.current = false
      feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [answered])

  // Keyboard: A–D / 1–4 answer, → or Enter next, ← previous.
  const stateRef = useRef({ question, answered, isLast, dialog, index })
  useEffect(() => {
    stateRef.current = { question, answered, isLast, dialog, index }
  })

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const state = stateRef.current
      if (state.dialog !== 'none' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
      // Leave keys alone while any dialog is open, such as the report form.
      if (document.querySelector('.modal-overlay')) return

      const key = event.key.toLowerCase()
      const optionIndex = 'abcd'.indexOf(key) !== -1 ? 'abcd'.indexOf(key) : '1234'.indexOf(key)
      if (key.length === 1 && optionIndex !== -1) {
        const option = state.question.options[optionIndex]
        if (option && !state.answered) {
          justAnswered.current = true
          setAnswers((prev) => ({ ...prev, [state.question.id]: option.id }))
        }
        return
      }
      if (key === 'arrowright' || (key === 'enter' && !target?.closest('button, a'))) {
        if (state.answered && !state.isLast) {
          setIndex((value) => Math.min(value + 1, questions.length - 1))
        }
      } else if (key === 'arrowleft') {
        setIndex((value) => Math.max(value - 1, 0))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [questions.length])

  return (
    <section className="quiz" aria-label="Learning mode">
      <header className="quiz-head" ref={headRef}>
        <div className="quiz-head__row">
          <button type="button" className="btn btn--ghost btn--sm" onClick={requestExit}>
            <ArrowLeftIcon /> Setup
          </button>
          <p className="quiz-counter">
            {index + 1}
            <span> / {total}</span>
          </p>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setDialog('finish')}>
            End session
          </button>
        </div>

        <div
          className="progress"
          role="progressbar"
          aria-label="Questions answered"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={attempted}
        >
          <div className="progress__value" style={{ width: `${(attempted / total) * 100}%` }} />
        </div>

        <div className="quiz-context">
          <QuestionContext question={question} />
          <div className="tally" role="group" aria-label={`${right} correct, ${wrong} incorrect`}>
            <span className="tally__item tally__item--ok">
              <CheckIcon /> {right}
            </span>
            <span className="tally__item tally__item--bad">
              <CrossIcon /> {wrong}
            </span>
          </div>
        </div>
      </header>

      <article className="card question-card" key={question.id}>
        <QuestionMeta question={question} />
        <h2 className="question-prompt" id={promptId}>
          {question.prompt}
        </h2>

        <OptionList
          options={question.options}
          selected={selected}
          correct={answered ? question.correctOption : undefined}
          disabled={answered}
          labelledBy={promptId}
          onSelect={handleAnswer}
        />

        <div className="feedback-slot" aria-live="polite" ref={feedbackRef}>
          {answered && (
            <>
              <Feedback isCorrect={isCorrect} correctId={question.correctOption} explanation={question.explanation} />
              <ReportQuestionButton question={question} />
            </>
          )}
        </div>
      </article>

      <p className="kbd-hint">
        <kbd>A</kbd>–<kbd>D</kbd> answer · <kbd>Enter</kbd> next · <kbd>←</kbd> previous
      </p>

      <div className="action-bar">
        <div className="action-bar__inner">
          <button
            type="button"
            className="btn btn--secondary btn--icon btn--icon-label"
            disabled={index === 0}
            onClick={handlePrev}
            aria-label="Previous question"
          >
            <ArrowLeftIcon />
            <span className="btn__label-sm">Previous</span>
          </button>
          {!isLast && (
            <button type="button" className="btn btn--ghost" onClick={handleNext}>
              Skip
            </button>
          )}
          <span className="action-bar__spacer" />
          {isLast ? (
            <button type="button" className="btn btn--primary btn--grow" onClick={handleFinish}>
              Finish session <CheckIcon />
            </button>
          ) : (
            <button type="button" className="btn btn--primary btn--grow" disabled={!answered} onClick={handleNext}>
              Next question <ArrowRightIcon />
            </button>
          )}
        </div>
      </div>

      {dialog === 'finish' && (
        <Modal
          title="Submit for assessment?"
          onClose={() => setDialog('none')}
          actions={
            <>
              <button type="button" className="btn btn--secondary" onClick={() => setDialog('none')}>
                Keep practising
              </button>
              <button type="button" className="btn btn--primary" onClick={handleFinish}>
                View summary
              </button>
            </>
          }
        >
          {unattempted > 0 ? (
            <p>
              You still have {unattempted} unattempted question{unattempted === 1 ? '' : 's'}. Ending now will grade
              only the {attempted} you completed.
            </p>
          ) : (
            <p>All questions have been attempted. Submit now to review your performance.</p>
          )}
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
            You have answered {attempted} question{attempted === 1 ? '' : 's'}. Going back to setup discards this
            session — use <strong>End session</strong> instead if you want to see your results.
          </p>
        </Modal>
      )}
    </section>
  )
}

export default LearningQuiz
