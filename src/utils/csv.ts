import Papa, { type ParseResult } from 'papaparse'
import type { QuizQuestion } from '../types'
import { buildCsvUrl, parseGoogleSheetLink } from './googleSheets'
import { shuffle } from './shuffle'

interface CsvQuestionRow {
  module?: string
  submodule?: string
  section?: string
  question?: string
  option_a?: string
  option_b?: string
  option_c?: string
  option_d?: string
  correct?: string
  explanation?: string
  difficulty?: string
  tags?: string
}

const OPTION_KEYS = ['option_a', 'option_b', 'option_c', 'option_d'] as const
const LETTER_TO_KEY: Record<string, (typeof OPTION_KEYS)[number]> = {
  a: 'option_a',
  b: 'option_b',
  c: 'option_c',
  d: 'option_d',
}

const sanitize = (value?: string) => value?.trim() ?? ''

const normalizeTags = (raw?: string) =>
  sanitize(raw)
    .split(/[,;]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)

/**
 * FNV-1a hash of a string, as 8 hex characters. Used for question ids so that the same question
 * keeps the same id across sessions and reloads, which saved progress relies on.
 */
const hashText = (text: string) => {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

const normalizeForId = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').trim()

/** Stable id from the question's module, submodule, prompt and its options in sheet order. */
export const stableQuestionId = (parts: { module: string; submodule: string; prompt: string; options: string[] }) =>
  'q' +
  hashText(
    [parts.module, parts.submodule, parts.prompt, ...parts.options].map(normalizeForId).join('\u241f'),
  )

const pickOptions = (row: CsvQuestionRow) =>
  OPTION_KEYS.map((key) => {
    const value = sanitize(row[key])
    if (!value) {
      return null
    }
    return { sourceId: key, label: value }
  }).filter(Boolean) as Array<{ sourceId: (typeof OPTION_KEYS)[number]; label: string }>

const mapRowToQuestion = (row: CsvQuestionRow): QuizQuestion | null => {
  const prompt = sanitize(row.question)
  if (!prompt) {
    return null
  }

  let options = pickOptions(row)
  if (!options.length) {
    return null
  }

  const module = sanitize(row.module) || 'General'
  const submodule = sanitize(row.submodule) || 'Core'
  const id = stableQuestionId({ module, submodule, prompt, options: options.map((option) => option.label) })

  const correctLetter = sanitize(row.correct).toLowerCase()
  const correctKey = LETTER_TO_KEY[correctLetter] ?? options[0].sourceId

  options = shuffle(options)

  let resolvedCorrect = 'a'
  const finalOptions = options.map((option, index) => {
    const id = String.fromCharCode(97 + index)
    if (option.sourceId === correctKey) {
      resolvedCorrect = id
    }
    return { id, label: option.label }
  })

  return {
    id,
    module,
    submodule,
    section: sanitize(row.section),
    prompt,
    options: finalOptions,
    correctOption: resolvedCorrect,
    // Preserve practice fallback but exclude these rows from formal mocks.
    invalidKey: !options.some(o => o.sourceId === LETTER_TO_KEY[correctLetter]),
    explanation: sanitize(row.explanation),
    difficulty: sanitize(row.difficulty),
    tags: normalizeTags(row.tags),
  }
}

export const fetchQuestionsFromCsv = async (rawUrl: string): Promise<QuizQuestion[]> => {
  const linkInfo = parseGoogleSheetLink(rawUrl)
  const url = buildCsvUrl(linkInfo)
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Unable to download CSV (${response.status})`)
  }
  const csvText = await response.text()

  return await new Promise<QuizQuestion[]>((resolve, reject) => {
    Papa.parse<CsvQuestionRow>(csvText, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data }: ParseResult<CsvQuestionRow>) => {
        const seen = new Map<string, number>()
        const questions = data
          .map((row) => mapRowToQuestion(row))
          .filter((question): question is QuizQuestion => Boolean(question))
          .map((question) => {
            // Identical rows in one tab would share an id; give repeats a numbered suffix.
            const count = seen.get(question.id) ?? 0
            seen.set(question.id, count + 1)
            return count ? { ...question, id: `${question.id}-${count + 1}` } : question
          })

        if (!questions.length) {
          reject(new Error('No valid questions were found in the CSV file.'))
        } else {
          resolve(questions)
        }
      },
      error: (error: Error) => reject(error),
    })
  })
}
