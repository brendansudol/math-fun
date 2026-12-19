import type { Fact } from './facts'

/**
 * Strategy hints for a stuck kid. Each problem gets the one strategy that fits
 * it best, written with its own numbers, in three levels: a nudge naming the
 * strategy, the steps, then a picture to count instead of fingers. Hints never
 * state the answer; the kid still does the last step.
 */

export type Tone = 'a' | 'b'

export type Visual =
  /** Ten-frames (rows of 5, up to 10 dots each). The last `crossed` dots are taken away. */
  | { kind: 'frames'; frames: Tone[][]; crossed: number; caption: string }
  /** One row per group. `tones` colors each row; the last `crossedRows` rows are taken away. */
  | { kind: 'array'; cols: number; tones: Tone[]; crossedRows: number; caption: string }

export type Hint = {
  /** The strategy's name, like "Make a 10". */
  title: string
  /** Level 1: a nudge toward the strategy. */
  nudge: string
  /** Level 2: the strategy worked through with this problem's numbers. */
  steps: string[]
  /** Level 3: something to count. */
  visual: Visual
}

export function hintFor(f: Fact): Hint {
  if (f.format === 'missing') return missingHint(f)
  switch (f.op) {
    case 'plus':
      return plusHint(f.a, f.b)
    case 'minus':
      return minusHint(f.a, f.b)
    case 'times':
      return timesHint(f.a, f.b)
    case 'divide':
      return divideHint(f.a, f.b)
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function chunk(dots: Tone[]): Tone[][] {
  const out: Tone[][] = []
  for (let i = 0; i < dots.length; i += 10) out.push(dots.slice(i, i + 10))
  return out
}

const fill = ([n, tone]: [number, Tone]) => Array<Tone>(n).fill(tone)

/** Each number starts its own ten-frame, so 8 shows as 5 on top and 3 below. */
function frames(parts: [number, Tone][], crossed: number, caption: string): Visual {
  return { kind: 'frames', frames: parts.flatMap((p) => chunk(fill(p))), crossed, caption }
}

/** Dots poured in one after another, so the first frame fills up to 10. */
function pour(parts: [number, Tone][], caption: string): Visual {
  return { kind: 'frames', frames: chunk(parts.flatMap(fill)), crossed: 0, caption }
}

function rows(bands: [number, Tone][], cols: number, caption: string, crossedRows = 0): Visual {
  return { kind: 'array', cols, tones: bands.flatMap(([n, tone]) => Array<Tone>(n).fill(tone)), crossedRows, caption }
}

/* ---------- Plus ---------- */

function doubleSteps(x: number): string[] {
  if (x <= 5) return [`Picture ${x} fingers on each hand.`, `Count by ${x}s two times.`]
  if (x < 10) return [`Split each ${x} into 5 and ${x - 5}.`, '5 + 5 = 10.', `${x - 5} + ${x - 5} = ${2 * (x - 5)}. Add that to 10.`]
  if (x === 10) return ['10 + 10 is 2 tens.']
  return [`Split each ${x} into 10 and ${x - 10}.`, '10 + 10 = 20.', `${x - 10} + ${x - 10} = ${2 * (x - 10)}. Add that to 20.`]
}

function plusHint(x: number, y: number): Hint {
  const big = Math.max(x, y)
  const small = Math.min(x, y)
  const picture = frames([[x, 'a'], [y, 'b']], 0, `${x} blue and ${y} orange`)
  const hint = (title: string, nudge: string, steps: string[], visual = picture): Hint => ({ title, nudge, steps, visual })

  if (x === y) return hint('Doubles', `${x} + ${x} is a double. Do you know it?`, doubleSteps(x))

  if (x === 10 || y === 10) {
    const o = x === 10 ? y : x
    return hint(
      'Adding 10',
      'Adding 10 is quick. The ones stay the same.',
      o < 10
        ? [`10 + ${o} is 1 ten and ${plural(o, 'one')}.`, `Write a 1 for the ten, then ${o} for the ones.`]
        : [`${o} is 1 ten and ${plural(o - 10, 'one')}.`, `Add one more ten. Now it's 2 tens and ${plural(o - 10, 'one')}.`],
    )
  }

  if (small <= 3) {
    return hint(
      'Count on',
      `Start at ${big} and count on ${small}.`,
      small === 1
        ? ['Adding 1 means the next number when you count.', `What comes right after ${big}?`]
        : [`Start with the bigger number, ${big}. Say it in your head.`, `Now count up ${small} more: ${big + 1}, …`],
    )
  }

  if (big <= 10 && big - small <= 2) {
    const more = big - small
    return hint('Near doubles', 'Use a double you know.', [
      `${small} + ${small} = ${2 * small}.`,
      `${big} is ${more} more than ${small}, so add ${more} more.`,
    ])
  }

  if (x === 9 || y === 9) {
    const o = x === 9 ? y : x
    return hint('Use 10', '9 is almost 10. Add 10, then fix it.', ['9 is 1 less than 10.', `${o} + 10 = ${o + 10}.`, 'Now take away 1.'])
  }

  if (big >= 11) {
    const t = x >= 11 && y >= 11 ? big : x >= 11 ? x : y
    const o = t === x ? y : x
    return hint('Use 10', `${t} is 10 and ${t - 10}. Add the 10 first.`, [
      `${t} is 10 and ${t - 10}.`,
      `${o} + 10 = ${o + 10}.`,
      `Now add ${t - 10} more.`,
    ])
  }

  // Both are 4–8 here and the sum is over 10: fill up a 10 first.
  const need = 10 - big
  const rest = small - need
  return hint(
    'Make a 10',
    `Can you make a 10? ${big} needs ${need} more.`,
    [`${big} needs ${need} more to make 10.`, `Split ${small} into ${need} and ${rest}.`, `${big} + ${need} = 10. Then add the ${rest} that's left.`],
    pour([[big, 'a'], [small, 'b']], `${big} blue and ${small} orange. Fill up the first 10!`),
  )
}

/* ---------- Minus ---------- */

function minusHint(a: number, b: number): Hint {
  const c = a - b
  const picture = frames([[a, 'a']], b, `${a} dots. Take away ${b}.`)
  const hint = (title: string, nudge: string, steps: string[]): Hint => ({ title, nudge, steps, visual: picture })
  const tens = Math.floor(a / 10)
  const ones = a % 10

  if (b === 10) {
    return hint('Taking away 10', 'Taking away 10 is quick. The ones stay the same.', [
      `${a} is ${plural(tens, 'ten')} and ${plural(ones, 'one')}.`,
      'Take away 1 ten. The ones stay the same.',
    ])
  }

  if (b <= 3) {
    return hint(
      'Count back',
      `Start at ${a} and count back ${b}.`,
      b === 1
        ? ['Taking away 1 means the number just before.', `What comes right before ${a}?`]
        : [`Count back ${b}: ${a - 1}, …`],
    )
  }

  if (c <= 3) {
    return hint('Count up', `${b} and ${a} are close. Count up from ${b}.`, [
      `${b} and ${a} are close together.`,
      `Start at ${b} and count up to ${a}.`,
      'How many numbers did you count?',
    ])
  }

  if (a === 2 * b) {
    return hint('Doubles', `${a} is a double. Which one?`, ['Think of a double.', `What number plus itself makes ${a}?`])
  }

  if (b === 9 || (b === 8 && a >= 20)) {
    return hint('Use 10', `${b} is almost 10. Take away 10, then fix it.`, [
      `${b} is ${10 - b} less than 10.`,
      `${a} − 10 = ${a - 10}.`,
      `You took away ${10 - b} too many, so add ${10 - b} back.`,
    ])
  }

  if (b >= 11) {
    return hint('Use 10', `${b} is 10 and ${b - 10}. Take away the 10 first.`, [
      `${b} is 10 and ${b - 10}.`,
      `${a} − 10 = ${a - 10}.`,
      `Now take away ${b - 10} more.`,
    ])
  }

  if (a > 10 && a < 20 && b > ones) {
    const rest = b - ones
    return hint('Back to 10', `Take away ${ones} first to land on 10.`, [
      `${a} − ${ones} = 10.`,
      `${b} is ${ones} and ${rest}, so you still need to take away ${rest}.`,
      `What is 10 − ${rest}?`,
    ])
  }

  if (a > 10 && a < 20) {
    return hint('Just the ones', `${a} is 10 and ${ones}. Take ${b} from the ${ones}.`, [
      `${a} is 10 and ${ones}.`,
      `${ones} − ${b} = ${ones - b}.`,
      'Keep the 10.',
    ])
  }

  return hint('Think plus', `What goes with ${b} to make ${a}?`, [
    'Minus is plus, backward.',
    `${b} + ? = ${a}`,
    `Count up from ${b} to ${a}. How many did you count?`,
  ])
}

/* ---------- Times ---------- */

/** Which factor to build the strategy on, easiest first. */
const TIMES_ORDER = [1, 10, 2, 5, 11, 4, 9, 3, 6, 12, 8, 7]

function timesHint(x: number, y: number): Hint {
  const f = TIMES_ORDER.find((v) => v === x || v === y) ?? x
  const g = f === x ? y : x
  const hint = (title: string, nudge: string, steps: string[], bands: [number, Tone][] = [[f, 'a']]): Hint => ({
    title,
    nudge,
    steps,
    visual: rows(bands, g, `${f} rows of ${g}`),
  })

  switch (f) {
    case 1:
      return hint('Times 1', 'Times 1 means just one group.', [`${g} × 1 is one group of ${g}.`])
    case 10:
      return hint('Times 10', 'Times 10: put a 0 on the end.', [`That's ${g} tens.`, `Write ${g}, then put a 0 after it.`])
    case 2:
      return hint('Doubles', `Times 2 is a double: ${g} + ${g}.`, [`${g} × 2 is the same as ${g} + ${g}.`, ...doubleSteps(g)], [
        [1, 'a'],
        [1, 'b'],
      ])
    case 5:
      return hint('Count by 5s', 'Count by 5s, or use times 10.', [
        `Count by 5s, ${g} times: 5, 10, …`,
        `Or: ${g} × 10 = ${10 * g}. Times 5 is half of that.`,
      ])
    case 11:
      return g <= 9
        ? hint('Times 11', 'For 1 to 9, times 11 writes the number twice.', [
            `Like 11 × ${g === 3 ? 4 : 3} = ${g === 3 ? 44 : 33}.`,
            `So write ${g} two times.`,
          ])
        : hint('Times 10, plus one more', 'Times 11 is times 10, plus one more group.', [`${g} × 10 = ${10 * g}.`, `Add one more ${g}.`], [
            [10, 'a'],
            [1, 'b'],
          ])
    case 4:
      return hint('Double, then double again', 'Times 4 is double, then double again.', [
        `${g} + ${g} = ${2 * g}.`,
        `Now double ${2 * g}.`,
      ], [
        [2, 'a'],
        [2, 'b'],
      ])
    case 9:
      return {
        title: 'Times 10, minus one group',
        nudge: 'Times 9 is one group less than times 10.',
        steps: [`${g} × 10 = ${10 * g}.`, `Take away one ${g}: ${10 * g} − ${g} = ?`],
        visual: rows([[10, 'a']], g, `10 rows of ${g}, then take away 1 row`, 1),
      }
    case 3:
      return hint('Double, plus one more', 'Times 3 is a double, plus one more group.', [
        `${g} × 2 = ${2 * g}.`,
        `Add one more ${g}: ${2 * g} + ${g} = ?`,
      ], [
        [2, 'a'],
        [1, 'b'],
      ])
    case 6:
      return hint('Times 5, plus one more', 'Times 6 is times 5, plus one more group.', [
        `${g} × 5 = ${5 * g}.`,
        `Add one more ${g}: ${5 * g} + ${g} = ?`,
      ], [
        [5, 'a'],
        [1, 'b'],
      ])
    case 12:
      return hint('Times 10, plus times 2', 'Times 12 is times 10 plus times 2.', [
        `${g} × 10 = ${10 * g}.`,
        `${g} × 2 = ${2 * g}.`,
        `Add them: ${10 * g} + ${2 * g} = ?`,
      ], [
        [10, 'a'],
        [2, 'b'],
      ])
    case 8:
      return hint('Double, double, double', 'Times 8 is double three times.', [
        `${g} + ${g} = ${2 * g}.`,
        `${2 * g} + ${2 * g} = ${4 * g}.`,
        `Now double ${4 * g}.`,
      ], [
        [4, 'a'],
        [4, 'b'],
      ])
    default:
      // 7: split into 5 and 2.
      return hint('Times 5, plus times 2', 'Times 7 is times 5 plus times 2.', [
        `${g} × 5 = ${5 * g}.`,
        `${g} × 2 = ${2 * g}.`,
        `Add them: ${5 * g} + ${2 * g} = ?`,
      ], [
        [5, 'a'],
        [2, 'b'],
      ])
  }
}

/* ---------- Divide ---------- */

/**
 * `fromTimes` skips "think times" when the kid is already looking at a times
 * problem (3 × ? = 24), where it would just repeat the question.
 */
function divideHint(a: number, b: number, fromTimes = false): Hint {
  const c = a / b
  const hint = (title: string, nudge: string, steps: string[]): Hint => ({
    title,
    nudge,
    steps,
    visual: rows([[c, 'a']], b, `${a} dots in rows of ${b}. How many rows?`),
  })

  if (b === 1) return hint('Groups of 1', 'Groups of 1: each dot is its own group.', [`How many 1s are in ${a}?`])
  if (a === b) return hint('Same number', `How many ${b}s fit in ${b}?`, [`${b} is just one group of ${b}.`])
  if (b === 10) return hint('Divide by 10', `${a} is how many tens?`, [`Take the 0 off the end of ${a}.`])
  if (b === 2) return hint('Half', `Divide by 2 means half.`, ['Split it into 2 equal parts.', `What number doubled makes ${a}?`])

  const thinkTimes = `Think times: ${b} × ? = ${a}.`

  // Start from a times fact most kids know (× 10, × 5, × 2) and count groups up or down.
  const anchor = [10, 5, 2]
    .filter((m) => m !== c)
    .map((m) => ({ m, d: c - m }))
    .sort((p, q) => Math.abs(p.d) - Math.abs(q.d) || q.d - p.d)[0]

  if ([2, 5, 10].includes(c) || Math.abs(anchor.d) > 2) {
    return hint(`Count by ${b}s`, fromTimes ? `Count by ${b}s until you get to ${a}.` : thinkTimes, [
      `Count by ${b}s: ${b}, ${2 * b}, … Stop at ${a}.`,
      'How many numbers did you say?',
      ...(c === 10 ? [`Tip: ${b} × 10 puts a 0 after ${b}.`] : []),
    ])
  }

  const { m, d } = anchor
  const near = b * m
  return hint('Start from one you know', fromTimes ? `Start from ${b} × ${m}, a fact you know.` : thinkTimes, [
    `${b} × ${m} = ${near}.`,
    d > 0
      ? `${a} is ${a - near} more. That's ${plural(d, 'more group')} of ${b}.`
      : `That's ${near - a} too many. Take away ${d === -1 ? 'one group' : `${-d} groups`} of ${b}.`,
    `So how many groups make ${a}?`,
  ])
}

/* ---------- Missing number ---------- */

/** Turn a missing-number problem into the regular problem that finds the hidden number. */
function missingHint(f: Fact): Hint {
  const { a, b, c } = f
  let lead: string
  let inner: Hint
  switch (f.op) {
    case 'plus': {
      const known = f.blank === 'a' ? b : a
      lead = `What goes with ${known} to make ${c}? That's ${c} − ${known}.`
      inner = minusHint(c, known)
      break
    }
    case 'minus':
      if (f.blank === 'a') {
        lead = `Taking away ${b} left ${c}. Put them back together: ${c} + ${b}.`
        inner = plusHint(c, b)
      } else {
        lead = `${a} − ? = ${c} is the same as ${a} − ${c}.`
        inner = minusHint(a, c)
      }
      break
    case 'times': {
      const known = f.blank === 'a' ? b : a
      lead = `How many ${known}s make ${c}? That's ${c} ÷ ${known}.`
      inner = divideHint(c, known, true)
      break
    }
    case 'divide':
      if (f.blank === 'a') {
        lead = `? ÷ ${b} = ${c} means ${c} groups of ${b}. That's ${c} × ${b}.`
        inner = timesHint(c, b)
      } else {
        lead = `${a} ÷ ? = ${c} is the same as ${a} ÷ ${c}.`
        inner = divideHint(a, c)
      }
      break
  }
  return { ...inner, nudge: lead, steps: [inner.nudge, ...inner.steps] }
}

/** Plain words for reading a hint out loud. */
export function speakable(text: string) {
  return text
    .replace(/×/g, ' times ')
    .replace(/÷/g, ' divided by ')
    .replace(/−/g, ' minus ')
    .replace(/\+/g, ' plus ')
    // A "?" standing alone is the hidden number; one at the end of a word ends a question.
    .replace(/(^|\s)\?(?=\s|$)/g, '$1what')
    .replace(/=/g, ' equals ')
    .replace(/…/g, ' and so on')
}
