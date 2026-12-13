import { useMemo, useState } from 'react'
import type { QuestionResult, QuizSummary } from '../types'
import { formatModuleLabel } from '../utils/modules'
import { ArrowLeftIcon, CheckIcon, CrossIcon } from './icons'
import ReportQuestionButton from './ReportQuestionButton'

interface Props {
  summary: QuizSummary
  /** Set when this session was an exam simulation, e.g. `Module 13 · B2`. */
  examLabel?: string
  onRestart(): void
  onRetake(): void
  /** Re-run only the questions that were answered wrongly or skipped. */
  onRetakeMissed?(questionIds: string[]): void
}

/** Part-66 module exams are passed at 75%. */
const PASS_MARK = 0.75
const RING_RADIUS = 52
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const formatPercent = (value: number) => `${Math.round(value * 100)}%`

const verdict = (accuracy: number) => {
  if (accuracy >= 0.9) return 'Outstanding'
  if (accuracy >= PASS_MARK) return 'Exam-ready'
  if (accuracy >= 0.5) return 'Getting there'
  return 'Needs focus'
}

const optionLabel = (item: QuestionResult, id?: string) => item.options.find((option) => option.id === id)?.label

type Filter = 'all' | 'missed'

const statusOf = (item: QuestionResult) => (item.wasCorrect ? 'ok' : item.selected ? 'bad' : 'skip')

const SummaryPanel = ({ summary, examLabel, onRestart, onRetake, onRetakeMissed }: Props) => {
  const { correct, total, incorrect, skipped, accuracy } = summary
  const [filter, setFilter] = useState<Filter>('all')

  const missed = useMemo(() => summary.questions.filter((item) => !item.wasCorrect), [summary.questions])
  const visibleQuestions = filter === 'missed' ? missed : summary.questions

  // Weakest areas first — that's where the next study session should start.
  const submodules = useMemo(
    () => [...summary.bySubmodule].sort((a, b) => a.accuracy - b.accuracy || b.total - a.total),
    [summary.bySubmodule],
  )

  const ringClass = accuracy >= PASS_MARK ? 'score-ring--pass' : accuracy < 0.5 ? 'score-ring--low' : ''
  const elapsedMinutes = summary.timing ? Math.max(1, Math.round(summary.timing.elapsedSeconds / 60)) : null
  const limitMinutes = summary.timing?.limitSeconds ? Math.round(summary.timing.limitSeconds / 60) : null
  const passed = accuracy >= PASS_MARK

  return (
    <section className="summary" aria-label="Session results">
      <div className="card summary-hero">
        <div
          className={`score-ring ${ringClass}`}
          role="img"
          aria-label={`Score ${formatPercent(accuracy)}, ${correct} of ${total} correct`}
        >
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="score-ring__track" cx="60" cy="60" r={RING_RADIUS} fill="none" strokeWidth="10" />
            <circle
              className="score-ring__value"
              cx="60"
              cy="60"
              r={RING_RADIUS}
              fill="none"
              strokeWidth="10"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - accuracy)}
            />
          </svg>
          <div className="score-ring__label" aria-hidden="true">
            <strong>{formatPercent(accuracy)}</strong>
            <span>
              {correct} / {total}
            </span>
          </div>
        </div>

        <div className="summary-hero__text">
          <p className="eyebrow">{examLabel ? `Exam simulation · ${examLabel}` : 'Session complete'}</p>
          <h2>{examLabel ? (passed ? 'Pass' : 'Not a pass yet') : verdict(accuracy)}</h2>
          {examLabel && (
            <p className={`exam-result ${passed ? 'exam-result--pass' : 'exam-result--fail'}`}>
              {passed
                ? `You scored ${formatPercent(accuracy)}, at or above the 75% pass mark.`
                : `You scored ${formatPercent(accuracy)}. The pass mark is 75%, so ${Math.max(1, Math.ceil(total * PASS_MARK) - correct)} more correct answers were needed.`}
            </p>
          )}
          <p className="muted">
            {examLabel ? null : accuracy >= PASS_MARK
              ? 'You are above the 75% Part-66 exam pass mark.'
              : `The Part-66 exam pass mark is 75% — you need ${Math.max(1, Math.ceil(total * PASS_MARK) - correct)} more correct on this set.`}
            {elapsedMinutes !== null && (
              <>
                {' '}
                Time used: {elapsedMinutes} min{limitMinutes ? ` of ${limitMinutes}` : ''}.
              </>
            )}
          </p>
          <div className="summary-actions">
            <button type="button" className="btn btn--primary" onClick={onRetake}>
              Retake all
            </button>
            {onRetakeMissed && missed.length > 0 && (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => onRetakeMissed(missed.map((item) => item.questionId))}
              >
                Retry {missed.length} missed
              </button>
            )}
            <button type="button" className="btn btn--ghost" onClick={onRestart}>
              <ArrowLeftIcon /> Back to setup
            </button>
          </div>
        </div>
      </div>

      <div className="stat-row">
        <div className="stat-tile stat-tile--ok">
          <strong>{correct}</strong>
          <span>Correct</span>
        </div>
        <div className="stat-tile stat-tile--bad">
          <strong>{incorrect}</strong>
          <span>Incorrect</span>
        </div>
        <div className="stat-tile stat-tile--skip">
          <strong>{skipped}</strong>
          <span>Skipped</span>
        </div>
      </div>

      <div className="insights">
        <article className="card insight">
          <h3>Went well</h3>
          {summary.strengths.length ? (
            <ul>
              {summary.strengths.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">Complete another run to surface consistent strengths.</p>
          )}
        </article>

        <article className="card insight">
          <h3>Focus next</h3>
          {summary.focus.length ? (
            <ul>
              {summary.focus.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">No critical gaps detected — consider raising the difficulty.</p>
          )}
        </article>
      </div>

      <section className="card" aria-labelledby="by-submodule">
        <h3 className="card__title" id="by-submodule">
          Performance by topic
        </h3>
        <p className="muted">Weakest topics first.</p>
        <div className="bars">
          {submodules.map((stat) => {
            const tone = stat.accuracy >= PASS_MARK ? '' : stat.accuracy >= 0.5 ? 'bar-row--mid' : 'bar-row--low'
            return (
              <div key={`${stat.module}-${stat.submodule ?? stat.label}`} className={`bar-row ${tone}`}>
                <div className="bar-row__head">
                  <span className="bar-row__name">
                    {stat.submodule ?? stat.label}
                    {stat.module && <small>{formatModuleLabel(stat.module)}</small>}
                  </span>
                  <span className="bar-row__pct">
                    {formatPercent(stat.accuracy)}
                    <small>
                      {stat.correct}/{stat.total}
                    </small>
                  </span>
                </div>
                <div
                  className="progress"
                  role="progressbar"
                  aria-label={`${stat.submodule ?? stat.label} accuracy`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(stat.accuracy * 100)}
                >
                  <div className="progress__value" style={{ width: `${Math.max(stat.accuracy * 100, 2)}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="review-title">
        <div className="review-head">
          <h3 className="card__title" id="review-title">
            Question review
          </h3>
          <div className="filters filters--inline" role="group" aria-label="Filter review">
            <button type="button" className="filter-chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
              All<small>{summary.questions.length}</small>
            </button>
            <button
              type="button"
              className="filter-chip"
              aria-pressed={filter === 'missed'}
              onClick={() => setFilter('missed')}
            >
              Missed<small>{missed.length}</small>
            </button>
          </div>
        </div>

        {visibleQuestions.length === 0 ? (
          <p className="empty">Nothing missed — every question was answered correctly. 🎉</p>
        ) : (
          <div className="review-list">
            {visibleQuestions.map((item) => {
              const status = statusOf(item)
              const yourAnswer = optionLabel(item, item.selected)
              const rightAnswer = optionLabel(item, item.correctAnswer)
              return (
                <article key={item.questionId} className={`review-card review-card--${status}`}>
                  <div className="review-card__meta">
                    <span className={`chip ${status === 'ok' ? 'chip--easy' : status === 'bad' ? 'chip--hard' : 'chip--medium'}`}>
                      {status === 'ok' ? <CheckIcon /> : status === 'bad' ? <CrossIcon /> : null}
                      {status === 'ok' ? 'Correct' : status === 'bad' ? 'Incorrect' : 'Skipped'}
                    </span>
                    <span>
                      {formatModuleLabel(item.module)} · {item.submodule}
                    </span>
                  </div>
                  <h4>{item.prompt}</h4>

                  <div className="answer-lines">
                    {status !== 'ok' && (
                      <div className={`answer-line answer-line--${status}`}>
                        <b>Your answer</b>
                        <span>
                          {item.selected ? `${item.selected.toUpperCase()}. ${yourAnswer ?? ''}` : 'No answer given'}
                        </span>
                      </div>
                    )}
                    <div className="answer-line answer-line--ok">
                      <b>{status === 'ok' ? 'Your answer' : 'Correct'}</b>
                      <span>
                        {item.correctAnswer.toUpperCase()}. {rightAnswer ?? ''}
                      </span>
                    </div>
                  </div>

                  {item.explanation && <p className="review-card__explain">{item.explanation}</p>}
                  <ReportQuestionButton
                    question={{
                      module: item.module,
                      submodule: item.submodule,
                      prompt: item.prompt,
                      options: item.options,
                      correctOption: item.correctAnswer,
                    }}
                  />
                </article>
              )
            })}
          </div>
        )}
      </section>
    </section>
  )
}

export default SummaryPanel
