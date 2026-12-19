import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from 'react'
import { HelpPanel } from '../components/HelpPanel'
import { Keypad } from '../components/Keypad'
import { OpIcon } from '../components/OpIcon'
import { Deck, OP_INFO, factKey, opsFor, type Fact } from '../lib/facts'
import { hintFor } from '../lib/hints'
import { TIME_TRIAL_SECONDS, type SessionConfig, type SessionResult } from '../lib/session'
import { POINTS, getProfile, recordAnswer, recordKey, submitRecord, updateProfile } from '../lib/store'

type Props = {
  config: SessionConfig
  onFinish: (result: SessionResult) => void
}

type Phase = 'countdown' | 'ask' | 'correct' | 'wrong' | 'over'

const FEEDBACK_MS = { correct: 280, wrong: 1700, wrongTimed: 1100, goal: 550, timeUp: 1100 }

/** How long a card sits unanswered before the help button starts to glow. */
const NUDGE_MS = 6000

/** After a miss, ignore "next" this long, so a double tap or held Enter can't skip the tip. */
const TIP_MIN_MS = 600

export function Session({ config, onFinish }: Props) {
  const { mode, goal = 10 } = config
  // Hints are for learning; Time Trial and Streak are about speed, so they go without.
  const helpOn = mode === 'guided' || mode === 'endless' || mode === 'bonus'
  const deck = useRef<Deck | null>(null)
  if (!deck.current) deck.current = new Deck(opsFor(config.op), config.numbers, config.format, getProfile().stats)

  const [fact, setFact] = useState<Fact>(() => deck.current!.next())
  const [cardId, setCardId] = useState(0)
  const [input, setInput] = useState('')
  const [phase, setPhaseState] = useState<Phase>(mode === 'timed' ? 'countdown' : 'ask')
  const [count, setCount] = useState(3)
  const [now, setNow] = useState(() => Date.now())
  const [, rerender] = useReducer((x: number) => x + 1, 0)
  /** 0: no hint open. 1–3: how much of the hint is showing. */
  const [help, setHelp] = useState(0)
  /** On touch screens the hint takes the keypad's place; "Got it" puts the keypad back. */
  const [helpHidden, setHelpHidden] = useState(false)
  const [nudge, setNudge] = useState(false)
  const hint = useMemo(() => hintFor(fact), [fact])

  const phaseRef = useRef(phase)
  const tally = useRef({ correct: 0, attempts: 0, streak: 0, bestStreak: 0, misses: [] as Fact[], answerMs: 0 })
  const askedAt = useRef(Date.now())
  const missedAt = useRef(0)
  const endsAt = useRef<number | null>(null)
  const timers = useRef<number[]>([])
  const done = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const coarse = useMemo(() => window.matchMedia('(pointer: coarse)').matches, [])
  const best = useMemo(
    () =>
      mode === 'timed' || mode === 'streak'
        ? getProfile().records[recordKey(mode, config.op, config.numbers, config.format)]
        : undefined,
    [mode, config.op, config.numbers, config.format],
  )

  const setPhase = (p: Phase) => {
    phaseRef.current = p
    setPhaseState(p)
  }
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Keep the answer box focused whenever a new card is up.
  useEffect(() => {
    if (phase === 'ask') inputRef.current?.focus({ preventScroll: true })
  }, [phase, cardId])

  // Glow the help button when a card has been up a while with no hint open.
  useEffect(() => {
    if (!helpOn || phase !== 'ask' || help > 0) return
    const id = window.setTimeout(() => setNudge(true), NUDGE_MS)
    return () => clearTimeout(id)
  }, [helpOn, phase, help, cardId])

  // 3-2-1-Go before a time trial.
  useEffect(() => {
    if (phase !== 'countdown') return
    if (count === 0) {
      const id = window.setTimeout(() => {
        endsAt.current = Date.now() + TIME_TRIAL_SECONDS * 1000
        askedAt.current = Date.now()
        setNow(Date.now())
        setPhase('ask')
      }, 550)
      return () => clearTimeout(id)
    }
    const id = window.setTimeout(() => setCount((c) => c - 1), 750)
    return () => clearTimeout(id)
  }, [phase, count])

  const finish = (goalReached: boolean, delay = 0) => {
    if (done.current) return
    done.current = true
    timers.current.forEach(clearTimeout)
    timers.current = []
    if (delay > 0 && mode === 'timed') setPhase('over')

    const t = tally.current
    let extra = 0
    if (goalReached && mode === 'guided' && config.stepId) {
      const id = config.stepId
      if (!getProfile().completed.includes(id)) {
        updateProfile((p) => {
          p.completed.push(id)
          p.points += POINTS.step
        })
        extra += POINTS.step
      }
    }
    if (goalReached && mode === 'bonus') {
      const daily = getProfile().daily
      if (daily && !daily.done) {
        updateProfile((p) => {
          p.daily!.done = true
          p.points += daily.bonus.points
        })
        extra += daily.bonus.points
      }
    }

    let record: SessionResult['record']
    if (mode === 'timed' || mode === 'streak') {
      const value = mode === 'timed' ? t.correct : t.bestStreak
      const prev = submitRecord(recordKey(mode, config.op, config.numbers, config.format), value)
      record = { value, prev, isNew: value > 0 && (prev === undefined || value > prev) }
    }

    const result: SessionResult = {
      config,
      correct: t.correct,
      attempts: t.attempts,
      bestStreak: t.bestStreak,
      ms: t.answerMs,
      misses: t.misses,
      finished: goalReached,
      pointsEarned: t.correct * POINTS.correct + extra,
      record,
    }
    if (delay > 0) later(() => onFinish(result), delay)
    else onFinish(result)
  }

  // Time trial clock.
  useEffect(() => {
    if (mode !== 'timed' || phase === 'countdown' || done.current) return
    const id = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (endsAt.current && t >= endsAt.current) finish(false, FEEDBACK_MS.timeUp)
    }, 100)
    return () => clearInterval(id)
    // finish only reads refs and props, so a stale copy is fine here.
  }, [mode, phase])

  const nextCard = () => {
    if (done.current) return
    setFact(deck.current!.next(factKey(fact)))
    setCardId((id) => id + 1)
    setInput('')
    setHelp(0)
    setHelpHidden(false)
    setNudge(false)
    askedAt.current = Date.now()
    setPhase('ask')
  }

  const leaveTip = () => {
    if (phaseRef.current === 'wrong' && Date.now() - missedAt.current >= TIP_MIN_MS) nextCard()
  }

  const openHelp = () => {
    setNudge(false)
    // Reopening a hidden hint picks up where it left off.
    if (help > 0 && helpHidden) setHelpHidden(false)
    else setHelp((h) => Math.min(3, Math.max(1, h + 1)))
  }

  const submit = (value: string) => {
    if (phaseRef.current !== 'ask' || value === '') return
    const ms = Date.now() - askedAt.current
    const ok = Number(value) === fact.answer
    const hinted = help > 0
    const t = tally.current
    t.attempts++
    t.answerMs += ms
    recordAnswer(fact, ok, ms, hinted)

    if (ok) {
      t.correct++
      t.streak++
      t.bestStreak = Math.max(t.bestStreak, t.streak)
      setPhase('correct')
      const reached = (mode === 'guided' && t.correct >= goal) || (mode === 'bonus' && t.streak >= goal)
      // A fact solved with a hint comes back a few cards later, to try on its own.
      if (hinted) deck.current!.missed(fact)
      if (reached) finish(true, FEEDBACK_MS.goal)
      else later(nextCard, FEEDBACK_MS.correct)
    } else {
      t.misses.push(fact)
      t.streak = 0
      deck.current!.missed(fact)
      missedAt.current = Date.now()
      setPhase('wrong')
      if (mode === 'streak') finish(false, FEEDBACK_MS.wrong)
      // With hints on, a miss shows a strategy and waits for "Next card".
      else if (!helpOn) later(nextCard, mode === 'timed' ? FEEDBACK_MS.wrongTimed : FEEDBACK_MS.wrong)
    }
    rerender()
  }

  const type = (raw: string) => {
    if (phaseRef.current !== 'ask') return
    const v = raw.replace(/\D/g, '').slice(0, 3)
    setInput(v)
    // A right answer counts as soon as it's typed; wrong ones wait for Enter.
    if (v === String(fact.answer)) submit(v)
  }

  // Let digits work even if focus wandered off the answer box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (el instanceof HTMLButtonElement && e.key === 'Enter') return
      if (/^\d$/.test(e.key)) {
        inputRef.current?.focus({ preventScroll: true })
        type(input + e.key)
        e.preventDefault()
      } else if (e.key === 'Backspace') {
        type(input.slice(0, -1))
      } else if (e.key === 'Enter') {
        if (phaseRef.current === 'wrong' && helpOn) leaveTip()
        else submit(input)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const t = tally.current
  const secondsLeft =
    mode !== 'timed' ? 0 : endsAt.current === null ? TIME_TRIAL_SECONDS : Math.max(0, Math.ceil((endsAt.current - now) / 1000))
  const timeFrac =
    mode !== 'timed' || endsAt.current === null ? 1 : Math.max(0, (endsAt.current - now) / (TIME_TRIAL_SECONDS * 1000))

  const showEquation = phase !== 'countdown' && !(phase === 'over' && mode === 'timed')
  const showTip = helpOn && phase === 'wrong'
  const showHelp = helpOn && (showTip || (help > 0 && !helpHidden))
  const helpPanel = showHelp && (
    <HelpPanel
      key={cardId}
      hint={hint}
      level={showTip ? Math.max(help, 2) : help}
      variant={showTip ? 'tip' : 'help'}
      onMore={() => setHelp((h) => Math.min(3, Math.max(showTip ? 2 : 1, h) + 1))}
      onNext={leaveTip}
      onClose={coarse && !showTip ? () => setHelpHidden(true) : undefined}
    />
  )
  const eqClass = config.op === 'mix' ? 'equation is-mix' : 'equation'

  const answerInput = (className: string) => (
    <input
      ref={inputRef}
      className={className}
      value={input}
      onChange={(e) => type(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') submit(e.currentTarget.value.replace(/\D/g, ''))
      }}
      inputMode={coarse ? 'none' : 'numeric'}
      autoComplete="off"
      aria-label={fact.format === 'missing' ? 'The missing number' : 'Your answer'}
      readOnly={phase !== 'ask'}
    />
  )

  // The box that stands in for the hidden number in a missing-number card.
  const slot = (
    <span className={phase === 'wrong' ? 'eq-slot is-reveal' : 'eq-slot'}>
      {phase === 'wrong' ? <strong>{fact.answer}</strong> : answerInput('slot-input')}
    </span>
  )

  return (
    <main className={showHelp ? 'page session is-helping' : 'page session'}>
      <div className="hud">
        {mode === 'guided' && <Progress value={t.correct} goal={goal} label={`${t.correct} of ${goal} correct`} />}
        {mode === 'bonus' && <Progress value={t.streak} goal={goal} label={`${t.streak} of ${goal} in a row`} />}
        {mode === 'timed' && (
          <>
            <div className={secondsLeft <= 10 && endsAt.current ? 'timer is-low' : 'timer'}>
              <span className="timer-fill" style={{ transform: `scaleX(${timeFrac})` }} />
              <span className="timer-text">0:{String(secondsLeft).padStart(2, '0')}</span>
            </div>
            <Stat label="Correct" value={t.correct} />
            {best !== undefined && <Stat label="Best" value={best} muted />}
          </>
        )}
        {mode === 'streak' && (
          <>
            <Stat label="Streak" value={t.streak} hot={t.streak >= 5} />
            {best !== undefined && <Stat label="Best" value={best} muted />}
          </>
        )}
        {mode === 'endless' && (
          <>
            <Stat label="Correct" value={t.correct} />
            <Stat label="In a row" value={t.streak} hot={t.streak >= 5} />
          </>
        )}
      </div>

      <div className="stage">
        <div className="card-stack">
          <div className="card-back back-1" />
          <div className="card-back back-2" />
          <div
            key={cardId}
            className={`flashcard${phase === 'correct' ? ' is-correct' : ''}${phase === 'wrong' ? ' is-wrong' : ''}`}
          >
            <span className="card-glow glow-a" />
            <span className="card-glow glow-b" />
            {/* Stays up through the "correct" flash so it doesn't blink out between cards. */}
            {helpOn && showEquation && (phase === 'ask' || phase === 'correct') && (help === 0 || helpHidden) && (
              <button
                type="button"
                className={nudge ? 'help-btn is-nudge' : 'help-btn'}
                disabled={phase !== 'ask'}
                onPointerDown={(e) => e.preventDefault()}
                onClick={openHelp}
              >
                <BulbIcon />
                {help === 0 ? 'Help' : 'Hint'}
              </button>
            )}
            {phase === 'countdown' && (
              <div key={count} className="countdown">
                {count || 'Go!'}
              </div>
            )}
            {phase === 'over' && mode === 'timed' && <div className="countdown is-final">Time’s up!</div>}
            {showEquation && fact.format === 'answer' && (
              <>
                <div className={eqClass} aria-label={`${fact.a} ${fact.op} ${fact.b}`}>
                  <span>{fact.a}</span>
                  <EqOp op={fact.op} />
                  <span>{fact.b}</span>
                </div>
                {phase === 'wrong' ? (
                  <div className="answer-box is-reveal" role="status">
                    <s>{input}</s>
                    <strong>{fact.answer}</strong>
                  </div>
                ) : (
                  answerInput('answer-box')
                )}
              </>
            )}
            {showEquation && fact.format === 'missing' && (
              <>
                <div
                  className={`${eqClass} is-missing`}
                  aria-label={missingLabel(fact)}
                  style={{ '--eq-em': missingWidth(fact) } as CSSProperties}
                >
                  {fact.blank === 'a' ? slot : <span>{fact.a}</span>}
                  <EqOp op={fact.op} />
                  {fact.blank === 'b' ? slot : <span>{fact.b}</span>}
                  <span className="eq-equals" aria-hidden="true">
                    <svg viewBox="0 0 48 48">
                      <path d="M10 17h28M10 31h28" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
                    </svg>
                  </span>
                  <span>{fact.c}</span>
                </div>
                <p className="reveal-note" role="status">
                  {phase === 'wrong' && (
                    <>
                      Not <s>{input}</s>
                    </>
                  )}
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {!coarse && helpPanel}

      <div className="session-foot">
        {coarse && showHelp ? (
          helpPanel
        ) : coarse ? (
          <Keypad
            disabled={phase !== 'ask'}
            onDigit={(d) => type(input + d)}
            onDelete={() => type(input.slice(0, -1))}
            onEnter={() => submit(input)}
          />
        ) : (
          <p className="hint">
            {config.format === 'missing' ? 'Type the missing number' : 'Type your answer'} · press Enter to check
          </p>
        )}
        {(mode === 'endless' || mode === 'streak') && (
          <button className="btn btn-soft" onClick={() => finish(false)} disabled={done.current}>
            {mode === 'streak' ? 'End my run' : 'I’m done'}
          </button>
        )}
      </div>
    </main>
  )
}

function BulbIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.2 1.1 2v.7h5v-.7c0-.8.4-1.5 1.1-2A6 6 0 0 0 12 3z"
        fill="currentColor"
      />
      <path d="M9.8 19h4.4M10.6 21.2h2.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function EqOp({ op }: { op: Fact['op'] }) {
  return (
    <span className={`eq-op op-${op}`}>
      <OpIcon op={op} size={96} />
    </span>
  )
}

function missingLabel(f: Fact) {
  const part = (key: 'a' | 'b') => (f.blank === key ? 'blank' : String(f[key]))
  return `${part('a')} ${OP_INFO[f.op].label.toLowerCase()} ${part('b')} equals ${f.c}`
}

/**
 * Roughly how many ems wide a missing-number equation is, so the card can size
 * its text to fit: digits, the answer slot, both symbols, gaps and a margin.
 */
function missingWidth(f: Fact) {
  const digits = (['a', 'b', 'c'] as const).reduce((n, key) => (f.blank === key ? n : n + String(f[key]).length), 0)
  return digits * 0.62 + 1.85 + 0.62 + 0.5 + 0.72 + 0.8
}

function Progress({ value, goal, label }: { value: number; goal: number; label: string }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={goal}>
      <div className="progress-dots">
        {Array.from({ length: goal }, (_, i) => (
          <span key={i} className={i < value ? 'pdot is-on' : 'pdot'} />
        ))}
      </div>
      <span className="progress-label">{label}</span>
    </div>
  )
}

function Stat({ label, value, muted, hot }: { label: string; value: number; muted?: boolean; hot?: boolean }) {
  return (
    <div className={`stat${muted ? ' is-muted' : ''}${hot ? ' is-hot' : ''}`}>
      <span key={value} className="stat-value">
        {value}
      </span>
      <span className="stat-label">{label}</span>
    </div>
  )
}
