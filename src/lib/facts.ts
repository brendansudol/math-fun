export type Op = 'plus' | 'minus' | 'times' | 'divide'

/** What a kid can pick to practice: one operation, or all four mixed together. */
export type OpChoice = Op | 'mix'

/** "answer": 3 + 2 = ?. "missing": 3 + ? = 5 or ? + 2 = 5. */
export type Format = 'answer' | 'missing'

export const OPS: Op[] = ['plus', 'minus', 'times', 'divide']

export const OP_INFO: Record<Op, { label: string; symbol: string }> = {
  plus: { label: 'Plus', symbol: '+' },
  minus: { label: 'Minus', symbol: '−' },
  times: { label: 'Times', symbol: '×' },
  divide: { label: 'Divide', symbol: '÷' },
}

export function opsFor(choice: OpChoice): Op[] {
  return choice === 'mix' ? OPS : [choice]
}

export function choiceLabel(choice: OpChoice) {
  return choice === 'mix' ? 'Mix' : OP_INFO[choice].label
}

/** The numbers a kid can pick to practice ("Plus 3", "Times 7", …). */
export const NUMBERS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

/** Each fact set pairs the picked number with 1…12. */
export const PARTNERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

export type Fact = {
  op: Op
  format: Format
  /** The number being practiced. */
  n: number
  /** The partner number (1…12). */
  k: number
  /** The equation as shown: a op b = c. */
  a: number
  b: number
  c: number
  /** Which part the kid fills in. Always "c" for the answer format. */
  blank: 'a' | 'b' | 'c'
  answer: number
}

/** Stats key. Missing-number facts are tracked apart from regular ones. */
export function factKey(f: { op: Op; n: number; k: number; format?: Format }) {
  return `${f.format === 'missing' ? 'm:' : ''}${f.op}:${f.n}:${f.k}`
}

/**
 * Build a fact. Plus and times flip their operands at random so kids see both
 * 3 × 9 and 9 × 3; minus and divide always take the practiced number away.
 * Missing-number facts hide one side of the left-hand side at random.
 */
export function makeFact(op: Op, n: number, k: number, format: Format = 'answer'): Fact {
  const flip = Math.random() < 0.5
  let a: number, b: number, c: number
  switch (op) {
    case 'plus':
      ;[a, b, c] = flip ? [k, n, n + k] : [n, k, n + k]
      break
    case 'times':
      ;[a, b, c] = flip ? [k, n, n * k] : [n, k, n * k]
      break
    case 'minus':
      ;[a, b, c] = [n + k, n, k]
      break
    case 'divide':
      ;[a, b, c] = [n * k, n, k]
      break
  }
  const blank = format === 'missing' ? (Math.random() < 0.5 ? 'a' : 'b') : 'c'
  return { op, format, n, k, a, b, c, blank, answer: { a, b, c }[blank] }
}

export function numbersLabel(numbers: number[]) {
  const sorted = [...numbers].sort((x, y) => x - y)
  if (sorted.length === NUMBERS.length) return 'All'
  if (sorted.length <= 3) return sorted.join(', ')
  return `${sorted.length} numbers`
}

export function shuffle<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export type FactStat = {
  seen: number
  /** Correct without a hint. */
  correct: number
  ms: number
  /** Times a hint was opened on this fact. Older saves won't have it. */
  hints?: number
}

/**
 * A shuffled deck over the chosen fact sets. Missed facts come back a few
 * cards later, and facts a kid often misses get an extra copy in each pass.
 */
export class Deck {
  private queue: Fact[] = []
  private retry: { fact: Fact; dueIn: number }[] = []

  constructor(
    private ops: Op[],
    private numbers: number[],
    private format: Format = 'answer',
    private stats: Record<string, FactStat> = {},
  ) {}

  private pool(): Fact[] {
    const pool: Fact[] = []
    for (const op of this.ops) {
      for (const n of this.numbers) {
        for (const k of PARTNERS) {
          pool.push(makeFact(op, n, k, this.format))
          const s = this.stats[factKey({ op, n, k, format: this.format })]
          if (s && s.seen >= 2 && s.correct / s.seen < 0.7) pool.push(makeFact(op, n, k, this.format))
        }
      }
    }
    return shuffle(pool)
  }

  /** Draw the next card, never repeating `avoid` (the card on screen) back to back. */
  next(avoid?: string): Fact {
    for (const r of this.retry) r.dueIn--
    const dueIdx = this.retry.findIndex((r) => r.dueIn <= 0 && factKey(r.fact) !== avoid)
    if (dueIdx >= 0) {
      const { fact } = this.retry.splice(dueIdx, 1)[0]
      return makeFact(fact.op, fact.n, fact.k, fact.format)
    }
    if (this.queue.every((f) => factKey(f) === avoid)) this.queue = [...this.queue, ...this.pool()]
    // The top of the deck is the end of the array.
    let idx = this.queue.length - 1
    while (idx > 0 && factKey(this.queue[idx]) === avoid) idx--
    return this.queue.splice(idx, 1)[0]
  }

  missed(fact: Fact) {
    this.retry.push({ fact, dueIn: 2 + Math.floor(Math.random() * 3) })
  }
}
