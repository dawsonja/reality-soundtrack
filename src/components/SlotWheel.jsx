import { useEffect, useRef, useState } from 'react'

export function SlotWheel({ label, options, value, onChange, spinTrigger }) {
  const [isSpinning, setIsSpinning] = useState(false)
  const intervalRef = useRef(null)
  const indexRef = useRef(options.indexOf(value))

  // External spin trigger (Spin All)
  useEffect(() => {
    if (spinTrigger > 0) startSpin()
  }, [spinTrigger])

  function startSpin() {
    if (isSpinning) return
    setIsSpinning(true)

    const totalTicks = 18 + Math.floor(Math.random() * 12)
    let count = 0

    clearInterval(intervalRef.current)
    intervalRef.current = setInterval(() => {
      indexRef.current = (indexRef.current + 1) % options.length
      onChange(options[indexRef.current])
      count++
      if (count >= totalTicks) {
        clearInterval(intervalRef.current)
        setIsSpinning(false)
      }
    }, 70)
  }

  function step(dir) {
    if (isSpinning) return
    const next = (indexRef.current + dir + options.length) % options.length
    indexRef.current = next
    onChange(options[next])
  }

  const currentIndex = options.indexOf(value)
  const prev = options[(currentIndex - 1 + options.length) % options.length]
  const next = options[(currentIndex + 1) % options.length]

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest px-1">
        {label}
      </span>

      <div className={`bg-white border border-gray-200 rounded-xl flex flex-col select-none${isSpinning ? ' is-spinning' : ''}`}>
        {/* Reel window */}
        <div className="relative flex flex-col items-center justify-center h-40 px-4 overflow-hidden">
          {/* Fade overlays */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-white to-transparent z-10" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white to-transparent z-10" />

          <span className="text-xs text-gray-300 mb-3 text-center leading-tight">{prev}</span>

          <span className="wheel-value text-sm font-semibold text-gray-900 text-center leading-snug transition-all">
            {value}
          </span>

          <span className="text-xs text-gray-300 mt-3 text-center leading-tight">{next}</span>
        </div>

        {/* Controls */}
        <div className="border-t border-gray-100 flex items-center">
          <button
            onClick={() => step(-1)}
            disabled={isSpinning}
            className="flex-1 py-2.5 text-gray-400 hover:text-gray-700 disabled:opacity-30 transition-colors text-sm"
          >
            ↑
          </button>
          <button
            onClick={startSpin}
            disabled={isSpinning}
            className="flex-1 py-2.5 text-xs font-medium text-gray-500 hover:text-gray-900 disabled:opacity-30 transition-colors border-x border-gray-100"
          >
            {isSpinning ? '···' : 'Spin'}
          </button>
          <button
            onClick={() => step(1)}
            disabled={isSpinning}
            className="flex-1 py-2.5 text-gray-400 hover:text-gray-700 disabled:opacity-30 transition-colors text-sm"
          >
            ↓
          </button>
        </div>
      </div>
    </div>
  )
}
