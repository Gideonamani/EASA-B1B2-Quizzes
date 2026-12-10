import Modal from './Modal'

interface Props {
  questionCount: number
  mode: 'learning' | 'timed'
  timeLimitMinutes?: number
  sheetsLabel?: string
  shuffle: boolean
  questionLayout: 'single' | 'list'
  onAdjust(): void
  onLaunch(): void
}

const SessionPreview = ({
  questionCount,
  mode,
  timeLimitMinutes,
  sheetsLabel,
  shuffle,
  questionLayout,
  onAdjust,
  onLaunch,
}: Props) => {
  const layoutLabel = questionLayout === 'list' ? 'Full list' : 'One question at a time'

  return (
    <Modal
      title="Ready to launch"
      onClose={onAdjust}
      actions={
        <>
          <button type="button" className="btn btn--secondary" onClick={onAdjust}>
            Adjust settings
          </button>
          <button type="button" className="btn btn--primary" onClick={onLaunch}>
            Start quiz
          </button>
        </>
      }
    >
      <p className="muted">Double-check these settings before you dive in.</p>
      <dl className="preview-list">
        {sheetsLabel && (
          <>
            <dt>Set</dt>
            <dd>{sheetsLabel}</dd>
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
        <dd>{questionCount}</dd>
        <dt>Layout</dt>
        <dd>{layoutLabel}</dd>
        <dt>Shuffle</dt>
        <dd>{shuffle ? 'On' : 'Off'}</dd>
      </dl>
    </Modal>
  )
}

export default SessionPreview
