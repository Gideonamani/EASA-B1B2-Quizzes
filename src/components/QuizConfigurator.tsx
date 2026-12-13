import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import type { QuizMode } from '../types'
import { EXAM_SPECS, MODULE_GROUPS, describeSet, groupSets, type ExamSpec, type ModuleGroupId } from '../utils/modules'
import { BookIcon, CardIcon, CheckIcon, ClockIcon, ListIcon, SearchIcon } from './icons'
import LoadingSpinner from './LoadingSpinner'

export interface QuizConfig {
  csvUrl: string
  mode: QuizMode
  timeLimitMinutes: number
  questionLimit?: number
  shuffle: boolean
  sourceLabel?: string
  questionLayout: 'single' | 'list'
  /** Set when the session copies a real Part-66 paper: its size, time and the 75% pass mark. */
  examSimulation?: { label: string }
}

export interface FeaturedQuestionSet {
  label: string
  url: string
  module?: string
  summary?: string
}

const DEFAULT_QUESTION_BANK_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRm9auFh31r-1f2cVzGlGTxxfonbH-m7eiGa_mKwYRZO4F0yuZRJob4BubJ8SH2y3a5Rb12Ccbf-axu/pubhtml'

const COUNT_PRESETS = [10, 25, 50, 100]
const TIME_PRESETS = [15, 30, 45, 60]
/** Show the search box once the list is long enough that scanning stops being practical. */
const SEARCH_THRESHOLD = 6

interface Props {
  loading: boolean
  lastError?: string | null
  defaultUrl?: string
  onStart(config: QuizConfig): void
  featuredSets?: FeaturedQuestionSet[]
  featuredSetsLoading?: boolean
  featuredSetsError?: string | null
}

interface ChipChoiceProps {
  label: string
  hint?: string
  unit: string
  presets: number[]
  value: number | ''
  allLabel?: string
  placeholder: string
  disabled?: boolean
  onChange(value: number | ''): void
}

/** A row of preset chips plus a free-entry box for custom values. */
const ChipChoice = ({ label, hint, unit, presets, value, allLabel, placeholder, disabled, onChange }: ChipChoiceProps) => {
  // The box keeps what the user typed so that e.g. typing "100" is not interrupted when "10" matches a preset.
  const [custom, setCustom] = useState('')

  const pick = (next: number | '') => {
    setCustom('')
    onChange(next)
  }

  return (
    <div className="field" role="group" aria-label={label}>
      <span className="field__label">{label}</span>
      <div className="chip-row">
        {allLabel && (
          <button
            type="button"
            className="filter-chip"
            aria-pressed={value === ''}
            disabled={disabled}
            onClick={() => pick('')}
          >
            {allLabel}
          </button>
        )}
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            className="filter-chip"
            aria-pressed={value === preset}
            disabled={disabled}
            onClick={() => pick(preset)}
          >
            {preset}
            {unit}
          </button>
        ))}
        <input
          className="input"
          type="number"
          inputMode="numeric"
          min={1}
          placeholder={placeholder}
          aria-label={`Custom ${label.toLowerCase()}`}
          value={custom}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value
            setCustom(next)
            onChange(next ? Number(next) : allLabel ? '' : presets[0])
          }}
        />
      </div>
      {hint && <p className="field__hint">{hint}</p>}
    </div>
  )
}

const QuizConfigurator = ({
  loading,
  lastError,
  defaultUrl = '',
  onStart,
  featuredSets = [],
  featuredSetsLoading = false,
  featuredSetsError = null,
}: Props) => {
  const [csvUrl, setCsvUrl] = useState(defaultUrl)
  const [mode, setMode] = useState<QuizMode>('learning')
  const [timeLimit, setTimeLimit] = useState<number | ''>(15)
  const [questionLimit, setQuestionLimit] = useState<number | ''>('')
  const [shuffle, setShuffle] = useState(true)
  const [sourceLabel, setSourceLabel] = useState<string | undefined>(undefined)
  const [selectedPresetUrl, setSelectedPresetUrl] = useState<string | null>(null)
  const [activeBankTab, setActiveBankTab] = useState<'quickstart' | 'custom'>('quickstart')
  const [questionLayout, setQuestionLayout] = useState<'single' | 'list'>('single')
  const [formError, setFormError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [groupFilter, setGroupFilter] = useState<ModuleGroupId | 'all'>('all')
  const [selectedModule, setSelectedModule] = useState<number | null>(null)

  const hasSource = Boolean(csvUrl.trim())

  const handleStartWithUrl = (url: string, label?: string) => {
    const minutes = typeof timeLimit === 'number' && timeLimit > 0 ? timeLimit : 15
    onStart({
      csvUrl: url,
      mode,
      timeLimitMinutes: minutes,
      questionLimit: questionLimit ? Number(questionLimit) : undefined,
      shuffle,
      sourceLabel: label,
      questionLayout,
    })
  }

  const examSpecs = selectedModule !== null ? EXAM_SPECS[selectedModule] ?? [] : []

  const handleExamStart = (spec: ExamSpec) => {
    if (!hasSource || selectedModule === null) {
      return
    }
    setFormError(null)
    onStart({
      csvUrl: csvUrl.trim(),
      mode: 'timed',
      timeLimitMinutes: spec.minutes,
      questionLimit: spec.questions,
      shuffle: true,
      sourceLabel,
      questionLayout: 'single',
      examSimulation: { label: `Module ${selectedModule} · ${spec.category}` },
    })
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!hasSource) {
      setFormError('Select a question set or paste a question bank URL before starting.')
      return
    }
    setFormError(null)
    handleStartWithUrl(csvUrl.trim(), sourceLabel)
  }

  const handleFeaturedSelect = (set: FeaturedQuestionSet) => {
    const info = describeSet(set)
    setCsvUrl(set.url)
    setSourceLabel(info.number !== null ? `Module ${info.number} · ${info.title}` : info.title)
    setSelectedPresetUrl(set.url)
    setSelectedModule(info.number)
    setFormError(null)
  }

  const handleUrlChange = (event: ChangeEvent<HTMLInputElement>) => {
    setCsvUrl(event.target.value)
    setSourceLabel(undefined)
    setSelectedPresetUrl(null)
    setSelectedModule(null)
    if (formError) {
      setFormError(null)
    }
  }

  const groups = useMemo(() => groupSets(featuredSets), [featuredSets])

  const visibleGroups = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return groups
      .filter((entry) => groupFilter === 'all' || entry.group.id === groupFilter)
      .map((entry) => ({
        ...entry,
        items: entry.items.filter(({ set, info }) => {
          if (!needle) return true
          const haystack = [
            set.label,
            set.module,
            set.summary,
            info.title,
            info.variant,
            info.number !== null ? `module ${info.number} m${info.number}` : '',
            entry.group.label,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          return haystack.includes(needle)
        }),
      }))
      .filter((entry) => entry.items.length > 0)
  }, [groups, groupFilter, query])

  const setCount = featuredSets.length
  const showSearch = setCount > SEARCH_THRESHOLD

  const selectedName = sourceLabel ?? (hasSource ? 'Custom link' : undefined)
  const countLabel = questionLimit ? `${questionLimit} questions` : 'All questions'
  const modeLabel = mode === 'learning' ? 'Learning' : `Timed · ${typeof timeLimit === 'number' && timeLimit > 0 ? timeLimit : 15} min`

  return (
    <form className="setup" onSubmit={handleSubmit} noValidate>
      <section className="card" aria-labelledby="step-source">
        <header className="section-head">
          <span className="step-badge" aria-hidden="true">
            1
          </span>
          <div>
            <h2 id="step-source">Choose your question set</h2>
            <p className="muted">Pick a module to practise, or paste your own published sheet.</p>
          </div>
        </header>

        <div className="tabs" role="tablist" aria-label="Question bank source">
          <button
            type="button"
            role="tab"
            aria-selected={activeBankTab === 'quickstart'}
            className="tab"
            onClick={() => setActiveBankTab('quickstart')}
          >
            Quick start
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeBankTab === 'custom'}
            className="tab"
            onClick={() => setActiveBankTab('custom')}
          >
            Custom link
          </button>
        </div>

        {activeBankTab === 'quickstart' ? (
          <div role="tabpanel">
            {featuredSetsLoading && (
              <div className="set-grid" aria-busy="true">
                <span className="visually-hidden" role="status">
                  Loading question sets
                </span>
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="skeleton" />
                ))}
              </div>
            )}

            {featuredSetsError && !featuredSetsLoading && <p className="alert alert--error">{featuredSetsError}</p>}

            {!featuredSetsLoading && !featuredSetsError && setCount === 0 && (
              <p className="empty">
                No curated sets are available right now. Switch to <strong>Custom link</strong> to paste your own CSV.
              </p>
            )}

            {!featuredSetsLoading && !featuredSetsError && setCount > 0 && (
              <>
                {showSearch && (
                  <div className="search">
                    <SearchIcon />
                    <input
                      className="input"
                      type="search"
                      placeholder="Search by name or number"
                      aria-label="Search question sets"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                    />
                  </div>
                )}

                {groups.length > 1 && (
                  <div className="filters" role="group" aria-label="Filter by module family">
                    <button
                      type="button"
                      className="filter-chip"
                      aria-pressed={groupFilter === 'all'}
                      onClick={() => setGroupFilter('all')}
                    >
                      All<small>{setCount}</small>
                    </button>
                    {MODULE_GROUPS.map((group) => {
                      const entry = groups.find((item) => item.group.id === group.id)
                      if (!entry) return null
                      return (
                        <button
                          key={group.id}
                          type="button"
                          className="filter-chip"
                          aria-pressed={groupFilter === group.id}
                          onClick={() => setGroupFilter(group.id)}
                        >
                          {group.short}
                          <small>{entry.items.length}</small>
                        </button>
                      )
                    })}
                  </div>
                )}

                {visibleGroups.length === 0 ? (
                  <p className="empty">No question sets match “{query}”.</p>
                ) : (
                  visibleGroups.map(({ group, items }) => (
                    <div className="group" key={group.id}>
                      <div className="group__head">
                        <h3>{group.label}</h3>
                        <span className="group__count">
                          {items.length} {items.length === 1 ? 'set' : 'sets'}
                        </span>
                      </div>
                      <div className="set-grid">
                        {items.map(({ set, info }) => {
                          const selected = selectedPresetUrl === set.url
                          return (
                            <button
                              type="button"
                              key={set.url}
                              className={`set-card ${selected ? 'set-card--selected' : ''}`}
                              aria-pressed={selected}
                              onClick={() => handleFeaturedSelect(set)}
                              disabled={loading}
                            >
                              <span className="set-card__badge" aria-hidden="true">
                                {info.badge}
                              </span>
                              <span className="set-card__body">
                                <span className="set-card__head">
                                  <span className="set-card__title">{info.title}</span>
                                  {info.variant && (
                                    <span className="chip chip--accent set-card__variant">{info.variant}</span>
                                  )}
                                </span>
                                {set.summary && <span className="set-card__summary">{set.summary}</span>}
                              </span>
                              {selected && (
                                <span className="set-card__check" aria-hidden="true">
                                  <CheckIcon />
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}
          </div>
        ) : (
          <div role="tabpanel">
            <label className="field">
              <span className="field__label">Google Sheets published URL</span>
              <input
                className="input"
                type="url"
                placeholder="https://docs.google.com/spreadsheets/d/…"
                value={csvUrl}
                onChange={handleUrlChange}
                disabled={loading}
              />
              <span className="field__hint">
                In Google Sheets: <em>File → Share → Publish to web → CSV</em>. Paste the link (or any CSV endpoint)
                here.
              </span>
            </label>

            <details className="csv-guidance">
              <summary>CSV format guide</summary>
              <p>
                Include a header row with <code>module</code>, <code>submodule</code>, <code>question</code>,{' '}
                <code>option_a</code>–<code>option_d</code>, <code>correct</code>, <code>explanation</code>,{' '}
                <code>difficulty</code> and <code>tags</code>. Each question needs a prompt, at least one option and
                the letter of the correct option (a–d).
              </p>
              <p>
                Need a reference?{' '}
                <a href={DEFAULT_QUESTION_BANK_URL} target="_blank" rel="noreferrer">
                  View our default question bank layout
                </a>
                .
              </p>
            </details>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="step-config">
        <header className="section-head">
          <span className="step-badge" aria-hidden="true">
            2
          </span>
          <div>
            <h2 id="step-config">Set up your session</h2>
            <p className="muted">Choose how you want to be tested.</p>
          </div>
        </header>

        {examSpecs.length > 0 && (
          <div className="exam-sim">
            <div>
              <span className="exam-sim__title">Exam simulation</span>
              <span className="exam-sim__desc">
                The real paper's question count and time, no feedback until you submit, 75% to pass.
              </span>
            </div>
            <div className="exam-sim__actions">
              {examSpecs.map((spec) => (
                <button
                  key={spec.category}
                  type="button"
                  className="btn btn--secondary exam-sim__btn"
                  onClick={() => handleExamStart(spec)}
                  disabled={loading}
                >
                  {examSpecs.length > 1 || spec.category !== 'B1/B2' ? `${spec.category} · ` : ''}
                  {spec.questions} questions · {spec.minutes} min
                </button>
              ))}
            </div>
          </div>
        )}

        <fieldset className="choice-grid">
          <legend className="visually-hidden">Quiz mode</legend>
          <label className="choice">
            <input
              className="visually-hidden"
              type="radio"
              name="mode"
              value="learning"
              checked={mode === 'learning'}
              onChange={() => setMode('learning')}
              disabled={loading}
            />
            <span className="choice__body">
              <span className="choice__icon">
                <BookIcon />
              </span>
              <span>
                <span className="choice__title">Learning practice</span>
                <span className="choice__desc">Instant feedback and an explanation after every answer.</span>
              </span>
            </span>
          </label>
          <label className="choice">
            <input
              className="visually-hidden"
              type="radio"
              name="mode"
              value="timed"
              checked={mode === 'timed'}
              onChange={() => setMode('timed')}
              disabled={loading}
            />
            <span className="choice__body">
              <span className="choice__icon">
                <ClockIcon />
              </span>
              <span>
                <span className="choice__title">Timed exam</span>
                <span className="choice__desc">Beat the clock. Answers stay editable and are revealed at the end.</span>
              </span>
            </span>
          </label>
        </fieldset>

        {mode === 'timed' && (
          <ChipChoice
            label="Time limit"
            unit=" min"
            presets={TIME_PRESETS}
            value={timeLimit}
            placeholder="Custom"
            disabled={loading}
            onChange={setTimeLimit}
          />
        )}

        <ChipChoice
          label="Number of questions"
          hint="A random subset is drawn when shuffle is on — handy for a quick drill."
          unit=""
          presets={COUNT_PRESETS}
          allLabel="All"
          value={questionLimit}
          placeholder="Custom"
          disabled={loading}
          onChange={setQuestionLimit}
        />

        <fieldset className="choice-grid">
          <legend className="visually-hidden">Question layout</legend>
          <label className="choice">
            <input
              className="visually-hidden"
              type="radio"
              name="layout"
              value="single"
              checked={questionLayout === 'single'}
              onChange={() => setQuestionLayout('single')}
              disabled={loading}
            />
            <span className="choice__body">
              <span className="choice__icon">
                <CardIcon />
              </span>
              <span>
                <span className="choice__title">One at a time</span>
                <span className="choice__desc">Stay focused on a single question.</span>
              </span>
            </span>
          </label>
          <label className="choice">
            <input
              className="visually-hidden"
              type="radio"
              name="layout"
              value="list"
              checked={questionLayout === 'list'}
              onChange={() => setQuestionLayout('list')}
              disabled={loading}
            />
            <span className="choice__body">
              <span className="choice__icon">
                <ListIcon />
              </span>
              <span>
                <span className="choice__title">Full list</span>
                <span className="choice__desc">Scroll through the whole set on one page.</span>
              </span>
            </span>
          </label>
        </fieldset>

        <label className="switch">
          <input
            className="visually-hidden"
            type="checkbox"
            checked={shuffle}
            onChange={() => setShuffle((value) => !value)}
            disabled={loading}
          />
          <span className="switch__track" aria-hidden="true" />
          <span className="switch__text">
            <strong>Shuffle questions</strong>
            <span>Mix up the order every run.</span>
          </span>
        </label>

        {(formError || lastError) && (
          <p className="alert alert--error alert--spaced" role="alert">
            {formError || lastError}
          </p>
        )}
      </section>

      <div className="start-bar">
        <div className="start-bar__inner">
          <div className="start-bar__summary">
            <strong>{selectedName ?? 'No question set selected'}</strong>
            <span>{selectedName ? `${modeLabel} · ${countLabel}${shuffle ? ' · shuffled' : ''}` : 'Pick a set above to begin'}</span>
          </div>
          <button type="submit" className="btn btn--primary btn--lg" disabled={loading || !hasSource}>
            {loading ? (
              <>
                <LoadingSpinner label="Loading questions" /> Loading…
              </>
            ) : (
              'Start quiz'
            )}
          </button>
        </div>
      </div>
    </form>
  )
}

export default QuizConfigurator
