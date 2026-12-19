import { NUMBERS, OPS, OP_INFO, choiceLabel, type Format, type Op, type OpChoice } from './facts'

export type StepKind = 'number' | 'review' | 'star'

/** A stretch of the path: one per operation, then Mix, then Missing Number. */
export type ChapterId = Op | 'mix' | 'missing'

export const CHAPTERS: { id: ChapterId; label: string }[] = [
  ...OPS.map((op) => ({ id: op, label: OP_INFO[op].label })),
  { id: 'mix', label: 'Mix' },
  { id: 'missing', label: 'Missing' },
]

/** The track draws the four operations on one row and the newer chapters below. */
export const CHAPTER_ROWS: ChapterId[][] = [OPS, ['mix', 'missing']]

export type Step = {
  id: string
  chapter: ChapterId
  op: OpChoice
  format: Format
  kind: StepKind
  numbers: number[]
  goal: number
}

/** Easy anchors first (2, 5, 10), then the rest in pairs, each group capped by a review. */
const GROUPS = [[2, 5, 10], [3, 4], [6, 7], [8, 9], [11, 12]]

/** Missing Number moves faster: kids already know these facts, so each step covers a few numbers. */
const MISSING_GROUPS = [[2, 5, 10], [3, 4, 6, 7], [8, 9, 11, 12]]

function buildSteps(): Step[] {
  const steps: Step[] = []

  // One chapter per operation, then the same shape with all four mixed.
  // Step ids for the four operations predate the newer chapters; keep them stable.
  for (const chapter of [...OPS, 'mix'] as const) {
    const base = { chapter, op: chapter, format: 'answer' } as const
    GROUPS.forEach((group, gi) => {
      for (const n of group) steps.push({ ...base, id: `${chapter}-${n}`, kind: 'number', numbers: [n], goal: 10 })
      if (gi < GROUPS.length - 1) {
        steps.push({ ...base, id: `${chapter}-review-${gi}`, kind: 'review', numbers: group, goal: 15 })
      }
    })
    steps.push({ ...base, id: `${chapter}-star`, kind: 'star', numbers: GROUPS.flat(), goal: 20 })
  }

  // Missing Number: each operation in a few steps plus a review, then a mixed all-star.
  const missing = { chapter: 'missing', format: 'missing' } as const
  for (const op of OPS) {
    MISSING_GROUPS.forEach((group, gi) => {
      steps.push({ ...missing, id: `missing-${op}-${gi}`, op, kind: 'number', numbers: group, goal: 10 })
    })
    steps.push({ ...missing, id: `missing-${op}-review`, op, kind: 'review', numbers: NUMBERS, goal: 15 })
  }
  steps.push({ ...missing, id: 'missing-star', op: 'mix', kind: 'star', numbers: NUMBERS, goal: 20 })

  return steps
}

export const STEPS = buildSteps()

export function stepsFor(chapter: ChapterId) {
  return STEPS.filter((s) => s.chapter === chapter)
}

export function currentStep(completed: string[]): Step | null {
  const done = new Set(completed)
  return STEPS.find((s) => !done.has(s.id)) ?? null
}

/** True for the first step of every chapter after the first. */
export function opensChapter(step: Step) {
  const i = STEPS.indexOf(step)
  return i > 0 && STEPS[i - 1].chapter !== step.chapter
}

export function stepTitle(step: Step) {
  const op = choiceLabel(step.op)
  if (step.format === 'missing') {
    if (step.kind === 'number') return `Missing · ${op} · ${step.numbers.join(', ')}`
    if (step.kind === 'review') return `Missing · ${op} · Review`
    return 'Missing · All-star mix'
  }
  if (step.kind === 'number') return `${op} · ${step.numbers[0]}`
  if (step.kind === 'review') return `${op} · Review ${step.numbers.join(', ')}`
  return `${op} · All-star mix`
}

export function stepSubtitle(step: Step) {
  return `${stepTitle(step)} — get ${step.goal} correct`
}
