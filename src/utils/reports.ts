/**
 * "Report a bad question" notes, kept in localStorage so the question bank owner can copy them
 * out in one go and fix the sheet.
 */

const STORAGE_KEY = 'ame-reports-v1'
const MAX_REPORTS = 200

export type ReportReason = 'wrong-answer' | 'typo' | 'unclear' | 'other'

export const REPORT_REASONS: Array<{ id: ReportReason; label: string }> = [
  { id: 'wrong-answer', label: 'The marked answer looks wrong' },
  { id: 'typo', label: 'Typo or formatting problem' },
  { id: 'unclear', label: 'Question or options are unclear' },
  { id: 'other', label: 'Something else' },
]

export interface ReportableQuestion {
  module: string
  submodule: string
  prompt: string
  options: Array<{ id: string; label: string }>
  correctOption: string
}

export interface QuestionReport {
  at: number
  reason: ReportReason
  note?: string
  module: string
  submodule: string
  prompt: string
  markedAnswer: string
  options: string[]
}

const hasStorage = () => typeof window !== 'undefined' && Boolean(window.localStorage)

export const loadReports = (): QuestionReport[] => {
  if (!hasStorage()) {
    return []
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? (parsed as QuestionReport[]) : []
  } catch {
    return []
  }
}

const saveReports = (reports: QuestionReport[]) => {
  if (!hasStorage()) {
    return
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports))
  } catch {
    // ignore storage errors
  }
}

export const addReport = (question: ReportableQuestion, reason: ReportReason, note?: string): QuestionReport => {
  const report: QuestionReport = {
    at: Date.now(),
    reason,
    note: note?.trim() || undefined,
    module: question.module,
    submodule: question.submodule,
    prompt: question.prompt,
    markedAnswer: question.options.find((option) => option.id === question.correctOption)?.label ?? '',
    options: question.options.map((option) => option.label),
  }
  saveReports([report, ...loadReports()].slice(0, MAX_REPORTS))
  return report
}

export const clearReports = (): QuestionReport[] => {
  saveReports([])
  return []
}

const reasonLabel = (reason: ReportReason) => REPORT_REASONS.find((item) => item.id === reason)?.label ?? reason

export const formatReport = (report: QuestionReport): string =>
  [
    `Module: ${report.module} · ${report.submodule}`,
    `Question: ${report.prompt}`,
    `Options: ${report.options.join(' | ')}`,
    `Marked answer: ${report.markedAnswer}`,
    `Problem: ${reasonLabel(report.reason)}`,
    report.note ? `Note: ${report.note}` : '',
  ]
    .filter(Boolean)
    .join('\n')

export const formatAllReports = (reports: QuestionReport[]): string =>
  reports.map((report, index) => `#${index + 1}\n${formatReport(report)}`).join('\n\n')

export const copyText = async (text: string): Promise<boolean> => {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through
  }
  return false
}
