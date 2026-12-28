import { useState } from 'react'
import Modal from './Modal'
import {
  REPORT_REASONS,
  addReport,
  copyText,
  formatReport,
  type ReportReason,
  type ReportableQuestion,
} from '../utils/reports'

export const FEEDBACK_FORM_URL = 'https://forms.gle/GRX5q3jSckqUL43d9'

interface Props {
  question: ReportableQuestion
  /** Called after a report is saved, e.g. to refresh a counter. */
  onReported?(): void
}

/** Small "Report a problem" link that saves a note about a bad question and copies it for the feedback form. */
const ReportQuestionButton = ({ question, onReported }: Props) => {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<ReportReason>('wrong-answer')
  const [note, setNote] = useState('')
  const [status, setStatus] = useState<'idle' | 'saved-copied' | 'saved'>('idle')

  const close = () => {
    setOpen(false)
    setStatus('idle')
    setNote('')
    setReason('wrong-answer')
  }

  const save = async () => {
    const report = addReport(question, reason, note)
    const copied = await copyText(formatReport(report))
    setStatus(copied ? 'saved-copied' : 'saved')
    onReported?.()
  }

  return (
    <>
      <button
        type="button"
        className="link-button report-link"
        onClick={(event) => {
          // Keep the click away from parent handlers such as card selection.
          event.stopPropagation()
          setOpen(true)
        }}
      >
        Report a problem with this question
      </button>

      {open && (
        <Modal
          title="Report a problem"
          onClose={close}
          actions={
            status === 'idle' ? (
              <>
                <button type="button" className="btn btn--secondary" onClick={close}>
                  Cancel
                </button>
                <button type="button" className="btn btn--primary" onClick={() => void save()}>
                  Save report
                </button>
              </>
            ) : (
              <button type="button" className="btn btn--primary" onClick={close}>
                Done
              </button>
            )
          }
        >
          {status === 'idle' ? (
            <>
              <p className="muted report-prompt">{question.prompt}</p>
              <fieldset className="report-reasons">
                <legend className="visually-hidden">What is wrong?</legend>
                {REPORT_REASONS.map((item) => (
                  <label key={item.id} className="report-reason">
                    <input
                      type="radio"
                      name="report-reason"
                      value={item.id}
                      checked={reason === item.id}
                      onChange={() => setReason(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </fieldset>
              <label className="field">
                <span className="field__label">Note (optional)</span>
                <textarea
                  className="input report-note"
                  rows={3}
                  placeholder="e.g. The answer should be C, see the ATA 24 notes."
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
            </>
          ) : (
            <p>
              Saved on this device{status === 'saved-copied' ? ' and copied to your clipboard' : ''}. You can paste it
              into the{' '}
              <a href={FEEDBACK_FORM_URL} target="_blank" rel="noreferrer">
                feedback form ↗
              </a>{' '}
              now, or copy all your reports later from the setup page.
            </p>
          )}
        </Modal>
      )}
    </>
  )
}

export default ReportQuestionButton
