import { describe, expect, it } from 'vitest'
import { NUMBERS, OPS, PARTNERS, makeFact, type Fact } from './facts'
import { hintFor, speakable } from './hints'

/** Every problem the app can show: each op, number and partner, both formats, and both hidden sides. */
function allFacts(): Fact[] {
  const out: Fact[] = []
  for (const op of OPS) {
    for (const n of NUMBERS) {
      for (const k of PARTNERS) {
        const base = makeFact(op, n, k)
        // makeFact flips plus and times at random, so build both orders by hand.
        const orders = op === 'plus' || op === 'times' ? [base, { ...base, a: base.b, b: base.a }] : [base]
        for (const f of orders) {
          out.push({ ...f, format: 'answer', blank: 'c', answer: f.c })
          out.push({ ...f, format: 'missing', blank: 'a', answer: f.a })
          out.push({ ...f, format: 'missing', blank: 'b', answer: f.b })
        }
      }
    }
  }
  return out
}

const show = (f: Fact) => {
  const part = (key: 'a' | 'b' | 'c') => (f.blank === key ? '?' : f[key])
  return `${part('a')} ${f.op} ${part('b')} = ${part('c')}`
}

const apply = (x: number, op: string, y: number) =>
  op === '+' ? x + y : op === '−' ? x - y : op === '×' ? x * y : x / y

const facts = allFacts()

describe('hintFor', () => {
  it('covers every problem with a title, nudge, steps and a picture', () => {
    for (const f of facts) {
      const h = hintFor(f)
      expect(h.title, show(f)).toBeTruthy()
      expect(h.nudge, show(f)).toBeTruthy()
      expect(h.steps.length, show(f)).toBeGreaterThan(0)
      expect(h.steps.every(Boolean), show(f)).toBe(true)
    }
  })

  it('only writes true math', () => {
    for (const f of facts) {
      const h = hintFor(f)
      for (const line of [h.nudge, ...h.steps]) {
        for (const m of line.matchAll(/(\d+) ([+−×÷]) (\d+) = (\d+)/g)) {
          const [, x, op, y, z] = m
          expect(apply(Number(x), op, Number(y)), `${show(f)}: "${line}"`).toBe(Number(z))
        }
      }
    }
  })

  it('never gives away the answer', () => {
    for (const f of facts) {
      const h = hintFor(f)
      const gives = new RegExp(`=\\s*${f.answer}(?!\\d)`)
      for (const line of [h.nudge, ...h.steps]) {
        // Restating the problem ("4 − ? = 2") is fine even when a shown number matches the answer.
        const said = line.replace(/[\d?]+ [+−×÷] [\d?]+ = [\d?]+/g, (eq) => (eq.includes('?') ? '' : eq))
        expect(gives.test(said), `${show(f)}: "${line}"`).toBe(false)
      }
    }
  })

  it('draws a picture that matches the problem', () => {
    for (const f of facts) {
      const v = hintFor(f).visual
      if (v.kind === 'frames') {
        // A plus picture holds both numbers; a minus picture holds the whole and takes some away.
        const dots = v.frames.flat().length
        expect(v.frames.every((fr) => fr.length > 0 && fr.length <= 10), show(f)).toBe(true)
        expect(dots, show(f)).toBeLessThanOrEqual(30)
        expect(v.crossed, show(f)).toBeLessThanOrEqual(dots)
        expect(dots - v.crossed, show(f)).toBeGreaterThan(0)
      } else {
        expect(v.cols, show(f)).toBeGreaterThan(0)
        expect(v.cols, show(f)).toBeLessThanOrEqual(12)
        expect(v.tones.length, show(f)).toBeLessThanOrEqual(12)
        expect(v.crossedRows, show(f)).toBeLessThan(v.tones.length)
      }
    }
  })

  it('picks the strategies a teacher would', () => {
    const answer = (op: Fact['op'], a: number, b: number) => {
      const f = makeFact(op, b, 1)
      const c = op === 'plus' ? a + b : op === 'minus' ? a - b : op === 'times' ? a * b : a / b
      return hintFor({ ...f, a, b, c, format: 'answer', blank: 'c', answer: c }).title
    }
    expect(answer('plus', 8, 5)).toBe('Make a 10')
    expect(answer('plus', 6, 7)).toBe('Near doubles')
    expect(answer('plus', 7, 7)).toBe('Doubles')
    expect(answer('plus', 9, 6)).toBe('Use 10')
    expect(answer('plus', 2, 8)).toBe('Count on')
    expect(answer('minus', 13, 5)).toBe('Back to 10')
    expect(answer('minus', 12, 9)).toBe('Count up')
    expect(answer('minus', 15, 9)).toBe('Use 10')
    expect(answer('times', 7, 8)).toBe('Double, double, double')
    expect(answer('times', 9, 6)).toBe('Times 10, minus one group')
    expect(answer('times', 6, 7)).toBe('Times 5, plus one more')
    expect(answer('divide', 24, 4)).toBe('Start from one you know')
  })
})

describe('speakable', () => {
  it('reads symbols and blanks as words', () => {
    expect(speakable('3 × ? = 24')).toBe('3  times  what  equals  24')
    expect(speakable('What goes with 4 to make 12?')).toBe('What goes with 4 to make 12?')
    expect(speakable('20 ÷ 4 = ?')).toBe('20  divided by  4  equals  what')
  })
})
