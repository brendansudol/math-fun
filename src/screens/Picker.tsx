import { useState } from 'react'
import { NumberPicker, OpCards } from '../components/Pickers'
import type { Op } from '../lib/facts'
import { MODE_INFO, sessionTitle, type FreeMode, type SessionConfig } from '../lib/session'
import { recordKey, updateProfile, useProfile } from '../lib/store'

type Props = {
  mode: FreeMode
  onStart: (config: SessionConfig) => void
}

const PICKER_OPS: Op[] = ['times', 'divide', 'plus', 'minus']

export function Picker({ mode, onStart }: Props) {
  const profile = useProfile()
  const [op, setOp] = useState<Op>(profile.lastPick.op)
  const [numbers, setNumbers] = useState<number[]>(profile.lastPick.numbers)

  const best = mode === 'endless' ? undefined : profile.records[recordKey(mode, op, numbers)]

  const start = () => {
    updateProfile((p) => {
      p.lastPick = { op, numbers }
    })
    onStart({ mode, op, numbers, title: sessionTitle(op, numbers) })
  }

  return (
    <main className="page">
      <header className="page-head">
        <p className="eyebrow">Math · {MODE_INFO[mode].label}</p>
        <h1 className="display">Practice facts</h1>
      </header>

      <OpCards options={PICKER_OPS} value={op} onChange={setOp} />
      <NumberPicker value={numbers} onChange={setNumbers} />

      <div className="start-row">
        <button className="btn btn-primary btn-xl" onClick={start}>
          Start
        </button>
        <BestNote mode={mode} best={best} />
      </div>
    </main>
  )
}

export function BestNote({ mode, best }: { mode: FreeMode; best?: number }) {
  if (best === undefined) return null
  return (
    <p className="best-note">
      Best {mode === 'timed' ? 'score' : 'streak'} here: <strong>{best}</strong>
    </p>
  )
}
