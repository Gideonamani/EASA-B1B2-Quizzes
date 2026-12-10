import { useEffect, useMemo, useState } from 'react'
import type { SheetOption } from '../utils/googleSheets'
import type { SheetMetadataMap } from '../utils/sheetConfig'
import { normalizeSheetLabel } from '../utils/sheetConfig'
import { describeSet } from '../utils/modules'
import { ArrowLeftIcon, CheckIcon } from './icons'
import LoadingSpinner from './LoadingSpinner'

interface Props {
  sheets: SheetOption[]
  metadata?: SheetMetadataMap
  loading: boolean
  onConfirm(selectedGids: string[]): void
  onCancel(): void
}

const SheetSelector = ({ sheets, metadata, loading, onConfirm, onCancel }: Props) => {
  const [selection, setSelection] = useState<Set<string>>(new Set(sheets.map((sheet) => sheet.gid)))

  useEffect(() => {
    setSelection(new Set(sheets.map((sheet) => sheet.gid)))
  }, [sheets])

  const toggle = (gid: string) => {
    setSelection((prev) => {
      const next = new Set(prev)
      if (next.has(gid)) {
        next.delete(gid)
      } else {
        next.add(gid)
      }
      return next
    })
  }

  const handleSubmit = () => {
    if (!selection.size) {
      return
    }
    onConfirm(Array.from(selection))
  }

  const selectAll = () => setSelection(new Set(sheets.map((sheet) => sheet.gid)))
  const clearAll = () => setSelection(new Set())

  const selectionSummary = useMemo(() => {
    if (selection.size === sheets.length) {
      return 'All sets selected'
    }
    if (!selection.size) {
      return 'No sets selected'
    }
    return `${selection.size} of ${sheets.length} selected`
  }, [selection, sheets.length])

  return (
    <section className="card" aria-labelledby="sheet-select-title">
      <header className="section-head section-head--split">
        <div>
          <p className="eyebrow">Question sets detected</p>
          <h2 id="sheet-select-title">Select which sets to include</h2>
          <p className="muted">
            This workbook has several published sets. Choose one or more to build your quiz.{' '}
            <button type="button" className="link-button" onClick={selectAll}>
              Select all
            </button>{' '}
            ·{' '}
            <button type="button" className="link-button" onClick={clearAll}>
              Clear
            </button>
          </p>
        </div>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
          <ArrowLeftIcon /> Back
        </button>
      </header>

      <div className="pick-list">
        {sheets.map((sheet) => {
          const meta = metadata ? metadata[normalizeSheetLabel(sheet.label)] : undefined
          const info = describeSet({ label: sheet.label, module: meta?.module })
          return (
            <label key={sheet.gid} className="pick-card">
              <input
                className="visually-hidden"
                type="checkbox"
                checked={selection.has(sheet.gid)}
                onChange={() => toggle(sheet.gid)}
                disabled={loading}
              />
              <span className="pick-card__body">
                <span className="pick-card__box" aria-hidden="true">
                  <CheckIcon />
                </span>
                <span>
                  <span className="pick-card__title">{sheet.label}</span>
                  {meta?.module && <span className="pick-card__module">{info.title}</span>}
                  {meta?.summary && <span className="pick-card__summary">{meta.summary}</span>}
                </span>
              </span>
            </label>
          )
        })}
      </div>

      <footer className="sheet-actions">
        <p className="muted" aria-live="polite">
          {selectionSummary}
        </p>
        <button
          type="button"
          className="btn btn--primary"
          onClick={handleSubmit}
          disabled={!selection.size || loading}
        >
          {loading ? (
            <>
              <LoadingSpinner label="Building quiz" /> Building…
            </>
          ) : (
            'Build quiz'
          )}
        </button>
      </footer>
    </section>
  )
}

export default SheetSelector
