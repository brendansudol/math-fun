import { OP_INFO } from '../lib/facts'
import { CHAPTERS, CHAPTER_ROWS, currentStep, stepSubtitle, stepsFor, type Step } from '../lib/path'

type Props = {
  completed: string[]
  onStep: (step: Step) => void
}

function nodeLabel(s: Step) {
  if (s.kind === 'star') return '★'
  if (s.kind === 'review') return ''
  // Missing-number steps cover several numbers, so label them by operation.
  if (s.format === 'missing' && s.op !== 'mix') return OP_INFO[s.op].symbol
  return s.numbers[0]
}

export function PathTrack({ completed, onStep }: Props) {
  const done = new Set(completed)
  const here = currentStep(completed)
  const activeChapter = here?.chapter ?? 'missing'

  return (
    <div className="path-scroll">
      <div className="path-rows">
        {CHAPTER_ROWS.map((row, ri) => (
          <div key={ri} className="path">
            {row.map((chapter) => {
              const steps = stepsFor(chapter)
              const doneCount = steps.filter((s) => done.has(s.id)).length
              const active = chapter === activeChapter
              return (
                <div key={chapter} className={active ? 'path-seg is-active' : 'path-seg'}>
                  <div className="path-label">{CHAPTERS.find((c) => c.id === chapter)!.label}</div>
                  <div className="path-bar">
                    <span style={{ width: `${(doneCount / steps.length) * 100}%` }} />
                  </div>
                  <ol className="path-nodes">
                    {steps.map((s) => {
                      const state = done.has(s.id) ? 'is-done' : s === here ? 'is-here' : 'is-locked'
                      return (
                        <li key={s.id}>
                          <button
                            className={`node node-${s.kind} ${state}`}
                            disabled={state === 'is-locked'}
                            onClick={() => onStep(s)}
                            title={stepSubtitle(s)}
                            aria-label={`${stepSubtitle(s)}${state === 'is-done' ? ' (done)' : ''}`}
                          >
                            <span className="node-shape" />
                            {active && <span className="node-label">{nodeLabel(s)}</span>}
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
