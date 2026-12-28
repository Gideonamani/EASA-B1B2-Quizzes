import { useState } from 'react'
import Modal from './Modal'
import { formatModuleLabel } from '../utils/modules'
import { clearProgress, missedQuestionIds, weakTopics, type ProgressStore } from '../utils/progress'
import { clearReports, copyText, formatAllReports, loadReports } from '../utils/reports'
import { FEEDBACK_FORM_URL } from './ReportQuestionButton'

interface Props {
  progress: ProgressStore
  onProgressChange(next: ProgressStore): void
}

const formatPercent = (value: number) => `${Math.round(value * 100)}%`

const formatWhen = (timestamp: number) => {
  const date = new Date(timestamp)
  const today = new Date()
  const sameDay = date.toDateString() === today.toDateString()
  return sameDay
    ? `Today ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** Study history kept on this device: recent sessions, weakest topics and saved question reports. */
const ProgressPanel = ({ progress, onProgressChange }: Props) => {
  const [reports, setReports] = useState(() => loadReports())
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [confirmClear, setConfirmClear] = useState(false)

  const sessions = progress.sessions.slice(0, 3)
  const weak = weakTopics(progress)
  const missedCount = missedQuestionIds(progress).size

  if (!progress.sessions.length && !reports.length) {
    return null
  }

  const copyReports = async () => {
    const latest = loadReports()
    setReports(latest)
    const ok = await copyText(formatAllReports(latest))
    setCopyState(ok ? 'copied' : 'failed')
  }

  return (
    <section className="card progress-panel" aria-labelledby="progress-title">
      <div className="progress-panel__head">
        <h2 className="card__title" id="progress-title">
          Your progress
        </h2>
        <span className="muted progress-panel__note">Saved on this device</span>
      </div>

      {sessions.length > 0 && (
        <ul className="progress-panel__sessions">
          {sessions.map((session) => (
            <li key={session.at}>
              <span className="progress-panel__when">{formatWhen(session.at)}</span>
              <span className="progress-panel__what">
                {session.exam ? `Exam · ${session.exam}` : session.label ?? (session.mode === 'timed' ? 'Timed' : 'Practice')}
              </span>
              <span
                className={`chip ${session.accuracy >= 0.75 ? 'chip--easy' : session.accuracy >= 0.5 ? 'chip--medium' : 'chip--hard'}`}
              >
                {formatPercent(session.accuracy)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {weak.length > 0 && (
        <div className="progress-panel__weak">
          <h3>Weakest topics</h3>
          <ul>
            {weak.map((topic) => (
              <li key={`${topic.module}::${topic.submodule}`}>
                <span>
                  {topic.submodule}
                  <small className="muted"> · {formatModuleLabel(topic.module)}</small>
                </span>
                <span className="progress-panel__pct">
                  {formatPercent(topic.accuracy)}
                  <small className="muted">
                    {' '}
                    {topic.correct}/{topic.attempts}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {missedCount > 0 && (
        <p className="muted progress-panel__hint">
          {missedCount} question{missedCount === 1 ? '' : 's'} to revisit. Pick their set below and tick “Only questions I
          got wrong last time” before you start.
        </p>
      )}

      <div className="progress-panel__actions">
        {reports.length > 0 && (
          <>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => void copyReports()}>
              Copy {reports.length} question report{reports.length === 1 ? '' : 's'}
            </button>
            {copyState === 'copied' && (
              <span className="muted">
                Copied. Paste into the{' '}
                <a href={FEEDBACK_FORM_URL} target="_blank" rel="noreferrer">
                  feedback form ↗
                </a>
              </span>
            )}
            {copyState === 'failed' && <span className="muted">Your browser blocked copying.</span>}
          </>
        )}
        <span className="action-bar__spacer" />
        <button type="button" className="link-button" onClick={() => setConfirmClear(true)}>
          Clear history
        </button>
      </div>

      {confirmClear && (
        <Modal
          title="Clear your saved progress?"
          onClose={() => setConfirmClear(false)}
          actions={
            <>
              <button type="button" className="btn btn--secondary" onClick={() => setConfirmClear(false)}>
                Keep it
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  onProgressChange(clearProgress())
                  setReports(clearReports())
                  setCopyState('idle')
                  setConfirmClear(false)
                }}
              >
                Clear everything
              </button>
            </>
          }
        >
          <p>This removes your session history, missed-question list and saved question reports from this device.</p>
        </Modal>
      )}
    </section>
  )
}

export default ProgressPanel
