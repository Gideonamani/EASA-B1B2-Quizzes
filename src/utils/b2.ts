import type { QuizQuestion } from '../types'
import { shuffle } from './shuffle.ts'

// EASA AMC Appendix II, ED Decision 2023/019/R, corrected B2 table, 13.1–13.22.
export const blueprint = {
  version: '2023-019-R-corr2',
  minutes: 235,
  quotas: [4,8,24,27,13,5,12,20,7,5,8,3,9,11,6,7,2,6,2,3,3,3],
}
export const paperSize = blueprint.quotas.reduce((sum, n) => sum + n, 0)
export const passCount = Math.ceil(paperSize * 0.75)
export const secondsRemaining = (end: number, now: number) => Math.max(0, Math.ceil((end - now) / 1000))
const normalize = (s: string) => s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')

export function inspectBank(bank: QuizQuestion[]) {
  const seen = new Set<string>()
  const pools = blueprint.quotas.map((quota, i) => ({
    code: '13.' + (i + 1), quota, items: [] as QuizQuestion[],
  }))
  for (const q of bank) {
    const code = q.submodule.trim().match(/^13\.([1-9]\d?)\b/)?.[1]
    const pool = pools[Number(code) - 1]
    const key = normalize(q.prompt)
    const labels = q.options.map(o => normalize(o.label))
    if (!pool || !/^(?:module\s*)?13\b/i.test(q.module) || !key || seen.has(key) ||
        q.invalidKey || labels.length !== 3 || labels.includes('') || new Set(labels).size !== 3 ||
        !q.options.some(o => o.id === q.correctOption)) continue
    seen.add(key)
    pool.items.push(q)
  }
  return pools
}

// Assign all forms together. The same bank and set number reproduce membership
// across visits. Option order and presentation order remain random.
export function drawPapers(pools: ReturnType<typeof inspectBank>, count: number, seed: number) {
  if (!Number.isInteger(count) || count < 1 || count > 3) throw Error('Select 1–3 papers.')
  const papers = Array.from({length: count}, (): QuizQuestion[] => [])
  for (const {code, quota, items} of pools) {
    if (items.length < quota * count) throw Error(code + ' needs ' + (quota * count - items.length) + ' more questions.')
    const copy = [...items].sort((a,b) => a.prompt < b.prompt ? -1 : a.prompt > b.prompt ? 1 : 0)
    for (let i = copy.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const j = Math.floor((seed / 4294967296) * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    papers.forEach((paper, i) => paper.push(...copy.slice(i * quota, (i + 1) * quota)))
  }
  return papers.map(p => shuffle(p))
}