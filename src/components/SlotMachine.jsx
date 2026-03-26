import { useState } from 'react'
import { wheels, buildPrompt } from '../data/wheels.js'
import { SlotWheel } from './SlotWheel.jsx'

export function SlotMachine({ onGenerate, isGenerating }) {
  const [values, setValues] = useState(
    Object.fromEntries(wheels.map(w => [w.id, w.options[0]]))
  )
  const [spinTriggers, setSpinTriggers] = useState(
    Object.fromEntries(wheels.map(w => [w.id, 0]))
  )

  function setValue(id, val) {
    setValues(v => ({ ...v, [id]: val }))
  }

  function spinAll() {
    setSpinTriggers(t =>
      Object.fromEntries(Object.keys(t).map(k => [k, t[k] + 1]))
    )
  }

  function handleGenerate() {
    const prompt = buildPrompt(values)
    onGenerate({ values, prompt })
  }

  const summary = wheels.map(w => values[w.id]).join(' · ')

  return (
    <div className="flex flex-col gap-8">
      {/* Wheels */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {wheels.map(w => (
          <SlotWheel
            key={w.id}
            label={w.label}
            options={w.options}
            value={values[w.id]}
            onChange={val => setValue(w.id, val)}
            spinTrigger={spinTriggers[w.id]}
          />
        ))}
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-4">
        <button
          onClick={spinAll}
          className="self-center text-sm text-gray-400 hover:text-gray-700 transition-colors tracking-wide"
        >
          Spin all
        </button>

        {/* Combination summary */}
        <p className="text-center text-sm text-gray-400">{summary}</p>

        {/* Generate */}
        <button
          onClick={handleGenerate}
          disabled={isGenerating}
          className="w-full bg-gray-900 hover:bg-black disabled:bg-gray-300 text-white text-sm font-medium py-3.5 rounded-xl transition-colors"
        >
          {isGenerating ? 'Generating track…' : 'Generate track →'}
        </button>
      </div>
    </div>
  )
}
