import { useState } from 'react'
import type { QuizQuestion } from '../types'
import { blueprint, inspectBank, drawPapers, paperSize, passCount } from '../utils/b2'
import { fetchQuestionsFromCsv } from '../utils/csv'

interface Props {
  url: string
  disabled: boolean
  onChoose(questions: QuizQuestion[], label: string): void
}

export default function BalancedMock({url, disabled, onChoose}: Props) {
  const [pools, setPools] = useState<ReturnType<typeof inspectBank>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [seed, setSeed] = useState(1)
  const [excluded, setExcluded] = useState(0)
  const count = pools ? Math.min(3, ...pools.map(p => Math.floor(p.items.length / p.quota))) : 0

  async function load() {
    setBusy(true)
    setError('')
    setPools(undefined)
    try {
      const bank = await fetchQuestionsFromCsv(url)
      const checked = inspectBank(bank)
      setExcluded(bank.length - checked.reduce((n,p) => n + p.items.length, 0))
      setPools(checked)
    } catch {
      setError('Could not load Module 13 Balanced. Check the connection and published tab, then retry.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="b2-mock" aria-label="Module 13 mock">
    <div className="b2-actions">
      <div><strong>B2 · Module 13 mock exam</strong>
        <p>{paperSize} questions · {blueprint.minutes} minutes · Pass at {passCount}/{paperSize}</p>
      </div>
      <button className="btn btn--ghost" disabled={busy || disabled} onClick={load}>
        {busy ? 'Checking bank…' : pools ? 'Refresh bank' : 'Choose paper'}
      </button>
    </div>
    {error && <p role="alert">{error}</p>}
    {pools && <>
      {count > 0 && <>
        <p>Keep the same set number for non-overlapping papers from the same bank. Changing it reshuffles membership.</p>
        <div className="b2-actions">
          <label>Set <select value={seed} onChange={e => setSeed(Number(e.target.value))}>
            {Array.from({length: 10}, (_, i) => <option key={i}>{i + 1}</option>)}
          </select></label>
          {['A','B','C'].slice(0, count).map((letter,i) =>
            <button className="btn btn--primary" key={letter} disabled={disabled}
              onClick={() => onChoose(drawPapers(pools, count, seed)[i], 'B2 Module 13 · Set ' + seed + ' · Paper ' + letter)}>
              Paper {letter}
            </button>)}
        </div>
      </>}
      {count < 3 && <p role="alert">Shortages for paper {count + 1}: {pools.filter(p => p.items.length < (count+1)*p.quota)
        .map(p => p.code + ' needs ' + ((count+1)*p.quota - p.items.length)).join(', ')}</p>}
      <details><summary>Question coverage · {excluded} excluded after import</summary>
        <table><thead><tr><th>Topic</th><th>Valid</th><th>Per paper</th><th>Missing for 3</th></tr></thead>
        <tbody>{pools.map(p => <tr key={p.code}><td>{p.code}</td><td>{p.items.length}</td>
          <td>{p.quota}</td><td>{Math.max(0, 3*p.quota-p.items.length)}</td></tr>)}</tbody></table>
      </details>
    </>}
  </section>
}