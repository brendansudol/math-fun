import { useEffect, type PointerEvent } from 'react'
import { speakable, type Hint, type Visual } from '../lib/hints'

type Props = {
  hint: Hint
  /** 1: nudge. 2: + steps. 3: + picture. */
  level: number
  /** "help": the kid asked for a hint. "tip": shown after a miss, with a Next button. */
  variant: 'help' | 'tip'
  onMore: () => void
  onNext?: () => void
  /** Touch screens: hide the hint and bring the keypad back. */
  onClose?: () => void
}

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

function speak(text: string) {
  if (!canSpeak) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(speakable(text))
  u.rate = 0.92
  window.speechSynthesis.speak(u)
}

// Tapping hint buttons shouldn't pull focus off the answer box, so a keyboard keeps working.
const keepFocus = (e: PointerEvent) => e.preventDefault()

export function HelpPanel({ hint, level, variant, onMore, onNext, onClose }: Props) {
  // Stop reading when the card moves on.
  useEffect(() => () => void (canSpeak && window.speechSynthesis.cancel()), [])

  const lines = [hint.title, hint.nudge, ...(level >= 2 ? hint.steps : [])]

  return (
    <section className={`help-panel${variant === 'tip' ? ' is-tip' : ''}`} aria-live="polite">
      <header className="help-head">
        <span className="help-badge">{variant === 'tip' ? 'A trick for this one' : 'Hint'}</span>
        <h2 className="help-title">{hint.title}</h2>
        {canSpeak && (
          <button
            type="button"
            className="help-speak"
            onPointerDown={keepFocus}
            onClick={() => speak(lines.join('. '))}
            aria-label="Read it to me"
            title="Read it to me"
          >
            <SpeakerIcon />
          </button>
        )}
      </header>

      <p className="help-nudge">{hint.nudge}</p>

      {level >= 2 && (
        <ol className="help-steps">
          {hint.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      )}

      {level >= 3 && <HintVisual v={hint.visual} />}

      <div className="help-actions">
        {level < 3 && (
          <button type="button" className="btn btn-soft btn-sm" onPointerDown={keepFocus} onClick={onMore}>
            {level === 1 ? 'Show me how' : 'Show me a picture'}
          </button>
        )}
        {onClose && (
          <button type="button" className="btn btn-primary btn-sm" onPointerDown={keepFocus} onClick={onClose}>
            Got it
          </button>
        )}
        {variant === 'tip' && (
          <button type="button" className="btn btn-primary btn-sm help-next" onPointerDown={keepFocus} onClick={onNext}>
            Next card
          </button>
        )}
      </div>
    </section>
  )
}

/** Dots to count instead of fingers: ten-frames for plus and minus, rows of groups for times and divide. */
function HintVisual({ v }: { v: Visual }) {
  if (v.kind === 'frames') {
    const total = v.frames.reduce((n, fr) => n + fr.length, 0)
    const goneFrom = total - v.crossed
    let seen = 0
    return (
      <figure className="hv" role="img" aria-label={v.caption}>
        <div className="hv-frames">
          {v.frames.map((frame, fi) => {
            const start = seen
            seen += frame.length
            return (
              <div key={fi} className="hv-frame">
                {Array.from({ length: 10 }, (_, ci) => {
                  const tone = frame[ci]
                  const cls = !tone ? 'is-empty' : `tone-${tone}${start + ci >= goneFrom ? ' is-gone' : ''}`
                  return <span key={ci} className={`hv-dot ${cls}`} />
                })}
              </div>
            )
          })}
        </div>
        <figcaption className="hv-caption">{v.caption}</figcaption>
      </figure>
    )
  }

  const goneFrom = v.tones.length - v.crossedRows
  return (
    <figure className="hv" role="img" aria-label={v.caption}>
      <div className={`hv-array${v.cols > 8 || v.tones.length > 8 ? ' is-small' : ''}`}>
        {v.tones.map((tone, r) => (
          <div key={r} className={`hv-row tone-${tone}${r >= goneFrom ? ' is-gone' : ''}`}>
            {Array.from({ length: v.cols }, (_, c) => (
              <span key={c} className="hv-dot" />
            ))}
          </div>
        ))}
      </div>
      <figcaption className="hv-caption">{v.caption}</figcaption>
    </figure>
  )
}

function SpeakerIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  )
}
