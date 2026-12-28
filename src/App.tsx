import BalancedMock from './components/BalancedMock'
import { blueprint } from './utils/b2'
import { useEffect, useMemo, useState } from 'react'
import QuizConfigurator, { type FeaturedQuestionSet, type QuizConfig } from './components/QuizConfigurator'
import LearningQuiz from './components/LearningQuiz'
import TimedQuiz from './components/TimedQuiz'
import SummaryPanel from './components/SummaryPanel'
import SheetSelector from './components/SheetSelector'
import SessionPreview from './components/SessionPreview'
import ProgressPanel from './components/ProgressPanel'
import ListQuiz from './components/ListQuiz'
import { MoonIcon, SunIcon } from './components/icons'
import type { QuizMode, QuizQuestion, QuizSummary } from './types'
import { fetchQuestionsFromCsv } from './utils/csv'
import { shuffle } from './utils/shuffle'
import { loadProgress, missedQuestionIds, recordSession, type ProgressStore } from './utils/progress'
import { applySessionFilter, type SessionFilter } from './utils/sessionFilter'
import './App.css'
import {
  buildCsvUrl,
  fetchPublishedSheetList,
  needsSheetSelection,
  parseGoogleSheetLink,
  type SheetLinkInfo,
  type SheetOption,
} from './utils/googleSheets'
import {
  fetchSheetMetadata,
  normalizeSheetLabel,
  partitionSheetOptions,
  type SheetMetadataMap,
} from './utils/sheetConfig'

type View = 'config' | 'sheet-select' | 'quiz' | 'summary'

interface SheetSelectionState {
  linkInfo: SheetLinkInfo
  options: SheetOption[]
  config: QuizConfig
  metadata: SheetMetadataMap
}

interface PendingSession {
  questions: QuizQuestion[]
  config: QuizConfig
  sheetsLabel?: string
}

const FEATURED_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRm9auFh31r-1f2cVzGlGTxxfonbH-m7eiGa_mKwYRZO4F0yuZRJob4BubJ8SH2y3a5Rb12Ccbf-axu/pub?output=csv'
const BALANCED_URL = FEATURED_SHEET_URL + '&gid=132350188'
const FEEDBACK_FORM_URL = 'https://forms.gle/GRX5q3jSckqUL43d9'

const getInitialTheme = (): 'light' | 'dark' => {
  if (typeof window === 'undefined') {
    return 'light'
  }
  const stored = window.localStorage.getItem('ame-theme')
  if (stored === 'light' || stored === 'dark') {
    return stored
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function App() {
  const [view, setView] = useState<View>('config')
  const [mode, setMode] = useState<QuizMode>('learning')
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [summary, setSummary] = useState<QuizSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [configSnapshot, setConfigSnapshot] = useState<QuizConfig | null>(null)
  const [runKey, setRunKey] = useState(() => Date.now())
  const [sheetSelection, setSheetSelection] = useState<SheetSelectionState | null>(null)
  const [pendingSession, setPendingSession] = useState<PendingSession | null>(null)
  const [featuredSets, setFeaturedSets] = useState<FeaturedQuestionSet[]>([])
  const [featuredSetsLoading, setFeaturedSetsLoading] = useState(true)
  const [featuredSetsError, setFeaturedSetsError] = useState<string | null>(null)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getInitialTheme())
  const [progress, setProgress] = useState<ProgressStore>(() => loadProgress())
  const [sessionLabel, setSessionLabel] = useState<string | undefined>(undefined)
  const missedIds = useMemo(() => missedQuestionIds(progress), [progress])

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', theme === 'dark' ? '#070d1b' : '#f3f6fc')
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('ame-theme', theme)
    }
  }, [theme])

  useEffect(() => {
    const loadFeaturedSets = async () => {
      const linkInfo = parseGoogleSheetLink(FEATURED_SHEET_URL)
      setFeaturedSetsLoading(true)
      setFeaturedSetsError(null)

      try {
        if (linkInfo.kind === 'google-sheet') {
          const sheetOptions = await fetchPublishedSheetList(linkInfo)
          const { questionSheets, configSheet } = partitionSheetOptions(sheetOptions)
          let metadata: SheetMetadataMap = {}

          try {
            metadata = await fetchSheetMetadata(linkInfo, configSheet)
          } catch {
            metadata = {}
          }

          setFeaturedSets(
            questionSheets.map((option) => {
              const meta = metadata[normalizeSheetLabel(option.label)]
              return {
                label: option.label,
                url: buildCsvUrl(linkInfo, option.gid),
                module: meta?.module,
                summary: meta?.summary,
              }
            }),
          )
        } else {
          setFeaturedSets([
            {
              label: 'Question bank',
              url: buildCsvUrl(linkInfo),
            },
          ])
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load the featured question sets. Please try again later.'
        setFeaturedSetsError(message)
        setFeaturedSets([])
      } finally {
        setFeaturedSetsLoading(false)
      }
    }

    void loadFeaturedSets()
  }, [])

  const loadQuestionsFromSources = async (urls: string[]) => {
    const questionSets = await Promise.all(urls.map((url) => fetchQuestionsFromCsv(url)))
    // The same question can appear in two sets; keep ids unique so answers don't collide.
    const seen = new Set<string>()
    const merged = questionSets.flat().map((question) => {
      let id = question.id
      let suffix = 2
      while (seen.has(id)) {
        id = `${question.id}~${suffix}`
        suffix += 1
      }
      seen.add(id)
      return id === question.id ? question : { ...question, id }
    })
    if (!merged.length) {
      throw new Error('No questions were found in the selected sheets.')
    }
    // Shuffling and the question limit are applied at launch, after the topic filter.
    return merged
  }

  const openSessionPreview = (questions: QuizQuestion[], config: QuizConfig, sheetsLabel?: string) => {
    setPendingSession({ questions, config, sheetsLabel })
  }

  const handleStart = async (config: QuizConfig) => {
    setLoading(true)
    setError(null)
    setSummary(null)
    setPendingSession(null)

    try {
      const linkInfo = parseGoogleSheetLink(config.csvUrl)

      if (needsSheetSelection(linkInfo)) {
        const sheetOptions = await fetchPublishedSheetList(linkInfo)
        const { questionSheets, configSheet } = partitionSheetOptions(sheetOptions)

        let metadata: SheetMetadataMap = {}
        try {
          metadata = await fetchSheetMetadata(linkInfo, configSheet)
        } catch {
          metadata = {}
        }

        setSheetSelection({ linkInfo, options: questionSheets, config, metadata })
        setView('sheet-select')
        return
      }

      const questions = await loadQuestionsFromSources([buildCsvUrl(linkInfo)])
      openSessionPreview(questions, config, config.sourceLabel ?? 'This sheet')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong while loading the CSV.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const handleComplete = (quizSummary: QuizSummary) => {
    setProgress(
      recordSession(quizSummary, {
        label: sessionLabel,
        exam: configSnapshot?.examSimulation?.label,
      }),
    )
    setSummary(quizSummary)
    setView('summary')
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleRestart = () => {
    setView('config')
    setSheetSelection(null)
    setPendingSession(null)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleRetake = () => {
    if (!questions.length) {
      setView('config')
      return
    }
    setSummary(null)
    setRunKey(Date.now())
    setView('quiz')
  }

  const handleRetakeMissed = (questionIds: string[]) => {
    const wanted = new Set(questionIds)
    let subset = questions.filter((question) => wanted.has(question.id))
    if (!subset.length) {
      return
    }
    if (configSnapshot?.shuffle) {
      subset = shuffle(subset)
    }
    if (configSnapshot?.examSimulation) {
      // A retake of a few missed questions is practice, not an exam attempt.
      setConfigSnapshot({ ...configSnapshot, examSimulation: undefined })
    }
    setQuestions(subset)
    setSummary(null)
    setRunKey(Date.now())
    setView('quiz')
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleSheetConfirm = async (gids: string[]) => {
    if (!sheetSelection) {
      return
    }
    setLoading(true)
    setError(null)
    setPendingSession(null)
    try {
      const urls = gids.map((gid) => buildCsvUrl(sheetSelection.linkInfo, gid))
      const questions = await loadQuestionsFromSources(urls)
      const label = gids.length === sheetSelection.options.length
        ? 'All sets'
        : sheetSelection.options
            .filter((option) => gids.includes(option.gid))
            .map((option) => option.label)
            .join(', ')
      openSessionPreview(questions, sheetSelection.config, label)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong while loading the selected sheets.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const launchSession = (filter: SessionFilter) => {
    if (!pendingSession) {
      return
    }
    const { config } = pendingSession
    let selected = applySessionFilter(pendingSession.questions, filter, missedIds)
    if (!selected.length) {
      return
    }
    if (config.shuffle) {
      selected = shuffle(selected)
    }
    if (config.questionLimit) {
      selected = selected.slice(0, config.questionLimit)
    }
    setSessionLabel(pendingSession.sheetsLabel || config.sourceLabel)
    setQuestions(selected)
    setMode(pendingSession.config.mode)
    setConfigSnapshot(pendingSession.config)
    setRunKey(Date.now())
    setPendingSession(null)
    setSheetSelection(null)
    setView('quiz')
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <div className="app" data-view={view}>
      <header className="topbar">
        <div className="topbar__inner">
          <div className="brand">
            <img className="brand__logo" src={`${import.meta.env.BASE_URL}ame-mentor.svg`} alt="" width={32} height={32} />
            <div className="brand__text">
              <span className="brand__name">AME Mentor</span>
              <span className="brand__tag">EASA Part-66 · B1 / B2 study</span>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? <MoonIcon /> : <SunIcon />}
          </button>
        </div>
      </header>

      <main className="main">
        {view === 'config' && (
          <div className="hero">
            <p className="eyebrow">EASA B1/B2 self-study</p>
            <h1>Train with purpose. Pass with confidence.</h1>
            <p className="hero__lede">
              Practise any Part-66 module one question at a time, or sit a timed exam — then see exactly where to focus
              next.
            </p>
          </div>
        )}

      {view === 'config' && <ProgressPanel progress={progress} onProgressChange={setProgress} />}

      {view === 'config' && (
        <BalancedMock url={BALANCED_URL} disabled={loading || !!pendingSession}
          onChoose={(paper, label) => openSessionPreview(paper, {
            csvUrl: BALANCED_URL, mode: 'timed', timeLimitMinutes: blueprint.minutes,
            shuffle: true, questionLayout: 'single', sourceLabel: label,
            // Treat the balanced paper as an exam: no topic filter, Pass or Not a pass at 75%.
            examSimulation: { label },
          }, label)} />
      )}

      {view === 'config' && (
        <QuizConfigurator
          loading={loading}
          lastError={error}
          defaultUrl=""
          onStart={handleStart}
          featuredSets={featuredSets}
          featuredSetsLoading={featuredSetsLoading}
          featuredSetsError={featuredSetsError}
        />
      )}

      {view === 'sheet-select' && sheetSelection && (
        <SheetSelector
          sheets={sheetSelection.options}
          metadata={sheetSelection.metadata}
          loading={loading}
          onConfirm={handleSheetConfirm}
          onCancel={handleRestart}
        />
      )}

      {pendingSession && (
        <SessionPreview
          questions={pendingSession.questions}
          questionLimit={pendingSession.config.questionLimit}
          missedIds={missedIds}
          examLabel={pendingSession.config.examSimulation?.label}
          mode={pendingSession.config.mode}
          timeLimitMinutes={pendingSession.config.timeLimitMinutes}
          sheetsLabel={pendingSession.sheetsLabel || pendingSession.config.sourceLabel}
          shuffle={pendingSession.config.shuffle}
          questionLayout={pendingSession.config.questionLayout}
          onAdjust={() => setPendingSession(null)}
          onLaunch={launchSession}
        />
      )}

      {view === 'quiz' && !!questions.length && (
        <>
          {mode === 'learning' ? (
            configSnapshot?.questionLayout === 'list' ? (
              <ListQuiz
                key={runKey}
                mode="learning"
                questions={questions}
                onExit={handleRestart}
                onComplete={handleComplete}
              />
            ) : (
              <LearningQuiz key={runKey} questions={questions} onExit={handleRestart} onComplete={handleComplete} />
            )
          ) : configSnapshot?.questionLayout === 'list' ? (
            <ListQuiz
              key={runKey}
              mode="timed"
              timeLimitMinutes={configSnapshot?.timeLimitMinutes ?? 20}
              questions={questions}
              onExit={handleRestart}
              onComplete={handleComplete}
            />
          ) : (
            <TimedQuiz
              key={runKey}
              questions={questions}
              timeLimitMinutes={configSnapshot?.timeLimitMinutes ?? 20}
              onExit={handleRestart}
              onComplete={handleComplete}
            />
          )}
        </>
      )}

      {view === 'summary' && summary && (
        <SummaryPanel
          summary={summary}
          examLabel={configSnapshot?.examSimulation?.label}
          onRestart={handleRestart}
          onRetake={handleRetake}
          onRetakeMissed={configSnapshot?.csvUrl === BALANCED_URL && configSnapshot.sourceLabel?.startsWith('B2 Module 13') ? undefined : handleRetakeMissed}
        />
      )}
      </main>

      <footer className="app-footer">
        <p>
          Have comments or suggestions?{' '}
          <a href={FEEDBACK_FORM_URL} target="_blank" rel="noreferrer">
            Send us a quick note ↗
          </a>
        </p>
      </footer>
    </div>
  )
}

export default App
