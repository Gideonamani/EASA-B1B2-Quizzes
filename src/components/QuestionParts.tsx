import type { QuizQuestion } from '../types'
import { formatModuleLabel } from '../utils/modules'
import { CheckIcon, CrossIcon } from './icons'

type Tone = 'easy' | 'medium' | 'hard' | 'neutral'

const difficultyTone = (value?: string): Tone => {
  const text = (value ?? '').toLowerCase()
  if (text.startsWith('easy')) return 'easy'
  if (text.startsWith('med')) return 'medium'
  if (text.startsWith('hard')) return 'hard'
  return 'neutral'
}

/** Difficulty + section chips shown above the prompt. */
export const QuestionMeta = ({ question }: { question: QuizQuestion }) => {
  const { difficulty, section } = question
  if (!difficulty && !section) {
    return null
  }
  return (
    <div className="question-meta">
      {difficulty && <span className={`chip chip--${difficultyTone(difficulty)}`}>{difficulty}</span>}
      {section && <span className="chip">{section.replace(/_+/g, ' ')}</span>}
    </div>
  )
}

/** Module + submodule context line used in quiz headers. */
export const QuestionContext = ({ question }: { question: QuizQuestion }) => (
  <div className="quiz-context__text">
    <p className="eyebrow">{formatModuleLabel(question.module)}</p>
    <p className="muted">{question.submodule}</p>
  </div>
)

interface OptionListProps {
  options: QuizQuestion['options']
  selected?: string
  /** Pass the correct option id only once the answer has been revealed. */
  correct?: string
  disabled?: boolean
  labelledBy?: string
  onSelect(optionId: string): void
}

/**
 * Answer options. Correct / incorrect are communicated with an icon and a screen-reader label as
 * well as colour, so the feedback is never colour-only.
 */
export const OptionList = ({ options, selected, correct, disabled, labelledBy, onSelect }: OptionListProps) => (
  <div className="options" role="group" aria-labelledby={labelledBy}>
    {options.map((option) => {
      const isSelected = selected === option.id
      const state = correct
        ? option.id === correct
          ? 'correct'
          : isSelected
            ? 'incorrect'
            : 'dim'
        : isSelected
          ? 'selected'
          : 'idle'

      return (
        <button
          key={option.id}
          type="button"
          className={`option option--${state}`}
          aria-pressed={isSelected}
          disabled={disabled}
          onClick={() => onSelect(option.id)}
        >
          <span className="option__key" aria-hidden="true">
            {option.id.toUpperCase()}
          </span>
          <span className="option__text">{option.label}</span>
          {state === 'correct' && (
            <span className="option__status">
              <CheckIcon />
              <span className="visually-hidden">Correct answer</span>
            </span>
          )}
          {state === 'incorrect' && (
            <span className="option__status">
              <CrossIcon />
              <span className="visually-hidden">Your answer, incorrect</span>
            </span>
          )}
        </button>
      )
    })}
  </div>
)

interface FeedbackProps {
  isCorrect: boolean
  correctId: string
  explanation?: string
}

export const Feedback = ({ isCorrect, correctId, explanation }: FeedbackProps) => {
  const fallback = isCorrect
    ? 'Great work — you nailed it.'
    : 'Review your notes for this topic and try again.'
  return (
    <div className={`feedback feedback--${isCorrect ? 'success' : 'danger'}`}>
      <span className="feedback__icon" aria-hidden="true">
        {isCorrect ? <CheckIcon /> : <CrossIcon />}
      </span>
      <div>
        <p className="feedback__title">
          {isCorrect ? 'Correct' : `Not quite — the answer is ${correctId.toUpperCase()}`}
        </p>
        <p className="feedback__body">{explanation || fallback}</p>
      </div>
    </div>
  )
}
