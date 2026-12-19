import { NUMBERS, choiceLabel, type OpChoice } from '../lib/facts'
import { MODE_INFO, type FreeMode } from '../lib/session'
import { OpIcon } from './OpIcon'

export function OpCards<T extends OpChoice>({
  options,
  value,
  onChange,
}: {
  options: T[]
  value: T
  onChange: (op: T) => void
}) {
  return (
    <div className={`op-grid op-grid-${options.length}`} role="radiogroup" aria-label="Operation">
      {options.map((o) => (
        <button
          key={o}
          role="radio"
          aria-checked={o === value}
          className={o === value ? 'op-card is-on' : 'op-card'}
          onClick={() => onChange(o)}
        >
          <span className="op-inner">
            <OpIcon op={o} size={56} />
            <span className="op-label">{choiceLabel(o)}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

export function NumberPicker({ value, onChange }: { value: number[]; onChange: (numbers: number[]) => void }) {
  const all = value.length === NUMBERS.length

  const toggle = (n: number) => {
    // From "All", tapping a number narrows straight down to it.
    if (all) return onChange([n])
    if (value.includes(n)) {
      if (value.length > 1) onChange(value.filter((x) => x !== n))
    } else {
      onChange([...value, n].sort((a, b) => a - b))
    }
  }

  return (
    <section className="panel numbers-panel">
      <h2 className="panel-heading">Pick numbers</h2>
      <div className="num-grid">
        <button className={all ? 'num is-on' : 'num'} aria-pressed={all} onClick={() => onChange(NUMBERS)}>
          All
        </button>
        {NUMBERS.map((n) => {
          const on = !all && value.includes(n)
          return (
            <button key={n} className={on ? 'num is-on' : 'num'} aria-pressed={on} onClick={() => toggle(n)}>
              {n}
            </button>
          )
        })}
      </div>
    </section>
  )
}

const FREE_MODES: FreeMode[] = ['endless', 'timed', 'streak']
const MODE_SHORT: Record<FreeMode, string> = {
  endless: 'As long as you like',
  timed: 'One minute, go fast',
  streak: 'Until you miss one',
}

export function ModePicker({ value, onChange }: { value: FreeMode; onChange: (mode: FreeMode) => void }) {
  return (
    <section className="panel numbers-panel">
      <h2 className="panel-heading">How to play</h2>
      <div className="mode-pick" role="radiogroup" aria-label="How to play">
        {FREE_MODES.map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={m === value}
            className={m === value ? 'mode-chip is-on' : 'mode-chip'}
            onClick={() => onChange(m)}
          >
            <span className="mode-chip-title">{MODE_INFO[m].label}</span>
            <span className="mode-chip-blurb">{MODE_SHORT[m]}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
