import { useState } from 'react'
import { ModePicker, NumberPicker, OpCards } from '../components/Pickers'
import { NUMBERS, type OpChoice } from '../lib/facts'
import { GAME_INFO, sessionTitle, type FreeMode, type Game, type SessionConfig } from '../lib/session'
import { recordKey, updateProfile, useProfile, type GamePick } from '../lib/store'
import { BestNote } from './Picker'

type Props = {
  game: Game
  onStart: (config: SessionConfig) => void
}

const MISSING_OPS: OpChoice[] = ['times', 'divide', 'plus', 'minus', 'mix']

const DEFAULTS: Record<Game, GamePick> = {
  mix: { op: 'mix', numbers: NUMBERS, mode: 'endless' },
  missing: { op: 'plus', numbers: NUMBERS, mode: 'endless' },
}

export function GameSetup({ game, onStart }: Props) {
  const profile = useProfile()
  const last = profile.games?.[game] ?? DEFAULTS[game]
  const [op, setOp] = useState<OpChoice>(last.op)
  const [numbers, setNumbers] = useState<number[]>(last.numbers)
  const [mode, setMode] = useState<FreeMode>(last.mode)

  const format = game === 'missing' ? 'missing' : 'answer'
  const best = mode === 'endless' ? undefined : profile.records[recordKey(mode, op, numbers, format)]

  const start = () => {
    updateProfile((p) => {
      p.games = { ...p.games, [game]: { op, numbers, mode } }
    })
    onStart({ mode, op, numbers, format, title: sessionTitle(op, numbers, format) })
  }

  return (
    <main className="page">
      <header className="page-head">
        <p className="eyebrow">Math · New game</p>
        <h1 className="display">{GAME_INFO[game].label}</h1>
        <p className="page-lede">
          {game === 'missing' ? <MissingExample /> : GAME_INFO.mix.blurb}
        </p>
      </header>

      {game === 'missing' && <OpCards options={MISSING_OPS} value={op} onChange={setOp} />}
      <NumberPicker value={numbers} onChange={setNumbers} />
      <ModePicker value={mode} onChange={setMode} />

      <div className="start-row">
        <button className="btn btn-primary btn-xl" onClick={start}>
          Start
        </button>
        <BestNote mode={mode} best={best} />
      </div>
    </main>
  )
}

function MissingExample() {
  return (
    <>
      Find the number that’s hiding: <span className="lede-eq">3 + <span className="lede-blank">?</span> = 5</span>
    </>
  )
}
