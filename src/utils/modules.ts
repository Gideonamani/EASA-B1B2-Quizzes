import { blueprint, paperSize } from './b2'

/**
 * EASA Part-66 module catalogue.
 *
 * Question sets are published as one Google Sheet tab per set (e.g. `Mod15_Highlights`).
 * This file maps the module number found in a tab name / module column to the official
 * Part-66 module title and to a "family" used to group the Quick start list.
 *
 * Adding a tab such as `Mod14_Practice` or `Mod16_Review` to the workbook is all that is
 * needed for it to show up under "Propulsion & powerplant" — no code change required.
 */

export type ModuleGroupId = 'fundamentals' | 'practices' | 'airframe' | 'powerplant' | 'other'

export interface ModuleGroup {
  id: ModuleGroupId
  label: string
  /** Short chip label used in the filter row. */
  short: string
}

export const MODULE_GROUPS: ModuleGroup[] = [
  { id: 'fundamentals', label: 'Science & electrical fundamentals', short: 'Fundamentals' },
  { id: 'practices', label: 'Practices, human factors & law', short: 'Practices' },
  { id: 'airframe', label: 'Aerodynamics, structures & systems', short: 'Airframe' },
  { id: 'powerplant', label: 'Propulsion & powerplant', short: 'Powerplant' },
  { id: 'other', label: 'Other question sets', short: 'Other' },
]

interface ModuleInfo {
  title: string
  group: ModuleGroupId
}

/** Official Part-66 Appendix I module titles. */
export const PART66_MODULES: Record<number, ModuleInfo> = {
  1: { title: 'Mathematics', group: 'fundamentals' },
  2: { title: 'Physics', group: 'fundamentals' },
  3: { title: 'Electrical Fundamentals', group: 'fundamentals' },
  4: { title: 'Electronic Fundamentals', group: 'fundamentals' },
  5: { title: 'Digital Techniques / Electronic Instrument Systems', group: 'fundamentals' },
  6: { title: 'Materials and Hardware', group: 'practices' },
  7: { title: 'Maintenance Practices', group: 'practices' },
  8: { title: 'Basic Aerodynamics', group: 'airframe' },
  9: { title: 'Human Factors', group: 'practices' },
  10: { title: 'Aviation Legislation', group: 'practices' },
  11: { title: 'Turbine Aeroplane Aerodynamics, Structures and Systems', group: 'airframe' },
  12: { title: 'Helicopter Aerodynamics, Structures and Systems', group: 'airframe' },
  13: { title: 'Aircraft Aerodynamics, Structures and Systems', group: 'airframe' },
  14: { title: 'Propulsion', group: 'powerplant' },
  15: { title: 'Gas Turbine Engine', group: 'powerplant' },
  16: { title: 'Piston Engine', group: 'powerplant' },
  17: { title: 'Propeller', group: 'powerplant' },
}

/** Pulls a module number out of a sheet tab name such as `Mod06_Review` or `Few Module08_Highlights`. */
const fromSheetLabel = (label: string): number | null => {
  const match = label.match(/mod(?:ule)?[\s_-]*0*(\d{1,2})(?!\d)/i)
  return match ? Number(match[1]) : null
}

/** Pulls a module number out of a module column value such as `15 Turbine Engine`, `Module 6` or `11`. */
const fromModuleValue = (value: string): number | null => {
  const match = value.trim().match(/^(?:module\s*)?0*(\d{1,2})(?!\d)/i)
  return match ? Number(match[1]) : null
}

export const extractModuleNumber = (label?: string, moduleValue?: string): number | null => {
  const fromLabel = label ? fromSheetLabel(label) : null
  if (fromLabel !== null) {
    return fromLabel
  }
  return moduleValue ? fromModuleValue(moduleValue) : null
}

const VARIANT_PATTERN = /(highlights?|review|practice)/i

/** Chip text for each tab-name suffix, keyed by its first four letters. */
const VARIANT_LABELS: Record<string, string> = {
  high: 'Highlights',
  revi: 'Review',
  prac: 'Practice',
}

export interface SetLike {
  label: string
  module?: string
  summary?: string
}

export interface SetDescription {
  number: number | null
  title: string
  /** Text shown in the card badge: the module number, or initials for non-Part-66 sets. */
  badge: string
  variant?: string
  group: ModuleGroupId
}

const initials = (text: string) =>
  text
    .replace(/[_-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

export const describeSet = (set: SetLike): SetDescription => {
  const number = extractModuleNumber(set.label, set.module)
  const known = number !== null ? PART66_MODULES[number] : undefined
  const variantMatch = set.label.match(VARIANT_PATTERN)
  const variant = variantMatch ? VARIANT_LABELS[variantMatch[1].toLowerCase().slice(0, 4)] : undefined

  const title = set.module?.trim() || known?.title || set.label
  return {
    number,
    title,
    badge: number !== null ? String(number) : initials(set.label) || '•',
    variant,
    group: known?.group ?? 'other',
  }
}

export interface GroupedSets<T> {
  group: ModuleGroup
  items: Array<{ set: T; info: SetDescription }>
}

/** Groups sets by module family, ordered by module number inside each group. */
export const groupSets = <T extends SetLike>(sets: T[]): Array<GroupedSets<T>> => {
  const described = sets.map((set) => ({ set, info: describeSet(set) }))
  return MODULE_GROUPS.map((group) => ({
    group,
    items: described
      .filter((item) => item.info.group === group.id)
      .sort((a, b) => {
        const byNumber = (a.info.number ?? 999) - (b.info.number ?? 999)
        return byNumber !== 0 ? byNumber : a.set.label.localeCompare(b.set.label)
      }),
  })).filter((entry) => entry.items.length > 0)
}

/** `11` → `Module 11`, `15 Turbine Engine` → `Module 15 · Turbine Engine`, anything else is returned as-is. */
export const formatModuleLabel = (raw: string): string => {
  const value = raw.trim()
  const bare = value.match(/^(?:module\s*)?0*(\d{1,2})$/i)
  if (bare) {
    return `Module ${Number(bare[1])}`
  }
  const withTitle = value.match(/^(?:module\s*)?0*(\d{1,2})[\s:–-]+(.+)$/i)
  if (withTitle) {
    return `Module ${Number(withTitle[1])} · ${withTitle[2].trim()}`
  }
  return value
}

export interface ExamSpec {
  /** Licence category the paper is for: `B1`, `B2`, or `B1/B2` when both sit the same paper. */
  category: string
  questions: number
  minutes: number
}

/**
 * Multiple-choice paper size per module, from Part-66 Appendix II (questions and time allowed).
 * Used for the "Exam simulation" preset. Modules 4 and 12 are left out until their numbers are
 * checked; add them here and the preset appears for those sets too.
 */
export const EXAM_SPECS: Record<number, ExamSpec[]> = {
  1: [{ category: 'B1/B2', questions: 32, minutes: 40 }],
  2: [{ category: 'B1/B2', questions: 52, minutes: 65 }],
  3: [{ category: 'B1/B2', questions: 52, minutes: 65 }],
  5: [
    { category: 'B1', questions: 40, minutes: 50 },
    { category: 'B2', questions: 72, minutes: 90 },
  ],
  6: [
    { category: 'B1', questions: 72, minutes: 90 },
    { category: 'B2', questions: 60, minutes: 75 },
  ],
  7: [
    { category: 'B1', questions: 80, minutes: 100 },
    { category: 'B2', questions: 60, minutes: 75 },
  ],
  8: [{ category: 'B1/B2', questions: 20, minutes: 25 }],
  9: [{ category: 'B1/B2', questions: 20, minutes: 25 }],
  10: [{ category: 'B1/B2', questions: 40, minutes: 50 }],
  11: [{ category: 'B1', questions: 140, minutes: 175 }],
  // Same as the balanced B2 paper in utils/b2.ts (ED Decision 2023/019/R, corrected table).
  13: [{ category: 'B2', questions: paperSize, minutes: blueprint.minutes }],
  14: [{ category: 'B2', questions: 24, minutes: 30 }],
  15: [{ category: 'B1', questions: 92, minutes: 115 }],
  16: [{ category: 'B1', questions: 72, minutes: 90 }],
  17: [{ category: 'B1', questions: 32, minutes: 40 }],
}

/** Pass mark for every Part-66 multiple-choice paper. */
export const PASS_MARK = 0.75
