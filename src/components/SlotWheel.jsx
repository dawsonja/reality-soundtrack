import { useEffect, useRef, useState } from 'react'
import { playDetentClick, playReelLock } from '../utils/soundFx.js'

export function SlotWheel({
  id,
  reelCode,
  reelIndex,
  label,
  options,
  value,
  locked,
  soundEnabled,
  onToggleLock,
  onChange,
  spinTrigger,
  disabled,
}) {
  const [isSpinning, setIsSpinning] = useState(false)
  const [justLanded, setJustLanded] = useState(false)
  const timeoutRef = useRef(null)
  const landTimerRef = useRef(null)
  const viewportRef = useRef(null)
  const indexRef = useRef(Math.max(0, options.indexOf(value)))
  const wheelThrottleRef = useRef(0)
  const stateRef = useRef({ isSpinning, locked, disabled, soundEnabled, options, onChange, reelIndex })
  stateRef.current = { isSpinning, locked, disabled, soundEnabled, options, onChange, reelIndex }

  // Keep indexRef synchronized if value is changed externally (e.g., Load Reels)
  useEffect(() => {
    const idx = options.indexOf(value)
    if (idx !== -1) indexRef.current = idx
  }, [value, options])

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      clearTimeout(timeoutRef.current)
      clearTimeout(landTimerRef.current)
    }
  }, [])

  // Non-passive wheel listener so preventDefault works cleanly without console warnings
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    function onWheel(e) {
      const s = stateRef.current
      if (s.isSpinning || s.locked || s.disabled) return
      e.preventDefault()
      const now = Date.now()
      if (now - wheelThrottleRef.current < 130) return
      wheelThrottleRef.current = now
      const dir = e.deltaY > 0 ? 1 : -1
      const next = (indexRef.current + dir + s.options.length) % s.options.length
      indexRef.current = next
      s.onChange(s.options[next])
      if (s.soundEnabled) playDetentClick(640 + s.reelIndex * 35, 0.035)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // External Spin All trigger (respects lock state)
  useEffect(() => {
    if (spinTrigger > 0 && !locked && !disabled) {
      startSpin(reelIndex * 5)
    }
  }, [spinTrigger])

  function startSpin(staggerExtraTicks = 0) {
    if (isSpinning || locked || disabled) return
    setIsSpinning(true)
    setJustLanded(false)

    const totalTicks = 15 + Math.floor(Math.random() * 9) + staggerExtraTicks
    let tick = 0

    clearTimeout(timeoutRef.current)
    clearTimeout(landTimerRef.current)

    function runStep() {
      indexRef.current = (indexRef.current + 1) % options.length
      onChange(options[indexRef.current])
      tick++

      if (tick >= totalTicks) {
        setIsSpinning(false)
        setJustLanded(true)
        if (soundEnabled) playReelLock(reelIndex)
        landTimerRef.current = setTimeout(() => setJustLanded(false), 300)
        return
      }

      // Smooth cubic deceleration curve: fast launch (~42ms) tapering down (~210ms)
      const progress = tick / totalTicks
      const delay = Math.round(42 + Math.pow(progress, 2.7) * 185)

      if (soundEnabled && (progress > 0.45 || tick % 2 === 0)) {
        playDetentClick(540 + reelIndex * 45 + (1 - progress) * 180, 0.025)
      }

      timeoutRef.current = setTimeout(runStep, delay)
    }

    timeoutRef.current = setTimeout(runStep, 35)
  }

  function step(dir) {
    if (isSpinning || locked || disabled) return
    const next = (indexRef.current + dir + options.length) % options.length
    indexRef.current = next
    onChange(options[next])
    if (soundEnabled) playDetentClick(640 + reelIndex * 35, 0.035)
  }

  const currentIndex = Math.max(0, options.indexOf(value))
  const prev = options[(currentIndex - 1 + options.length) % options.length]
  const next = options[(currentIndex + 1) % options.length]

  return (
    <div className="reel-unit" id={`reel-${id}`}>
      <div className="reel-header">
        <span className="reel-label">
          <span className="enc-dot" data-enc={reelIndex} aria-hidden="true" />
          <span className="reel-code">{reelCode}</span>
          <span>{label}</span>
        </span>

        <button
          type="button"
          id={`lock-${id}`}
          className="reel-lock-btn"
          data-locked={locked ? 'true' : 'false'}
          onClick={() => {
            onToggleLock()
            if (soundEnabled) playDetentClick(locked ? 440 : 780, 0.03)
          }}
          disabled={isSpinning || disabled}
          aria-pressed={locked}
          title={locked ? `Unlock ${label} reel` : `Lock ${label} reel`}
        >
          <span className="led-dot" data-on={locked ? 'true' : 'false'} />
          <span>{locked ? 'Held' : 'Hold'}</span>
        </button>
      </div>

      <div
        className="drum-housing"
        data-spinning={isSpinning ? 'true' : 'false'}
        data-locked={locked ? 'true' : 'false'}
        data-landed={justLanded ? 'true' : 'false'}
      >
        <div
          ref={viewportRef}
          className="drum-viewport"
          title={locked ? 'Reel is held' : 'Scroll or click top/bottom to nudge'}
        >
          <div className="drum-center-band" aria-hidden="true" />
          <div className="drum-notch-left" aria-hidden="true" />
          <div className="drum-notch-right" aria-hidden="true" />

          <button
            type="button"
            className="drum-zone-prev"
            onClick={() => step(-1)}
            disabled={isSpinning || locked || disabled}
            tabIndex={-1}
          >
            {prev}
          </button>

          <div className="drum-active-value" aria-live="polite">
            {value}
          </div>

          <button
            type="button"
            className="drum-zone-next"
            onClick={() => step(1)}
            disabled={isSpinning || locked || disabled}
            tabIndex={-1}
          >
            {next}
          </button>
        </div>

        <div className="drum-controls">
          <button
            type="button"
            id={`prev-${id}`}
            className="drum-ctrl-btn"
            onClick={() => step(-1)}
            disabled={isSpinning || locked || disabled}
            aria-label={`Previous ${label}`}
          >
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M2.5 7.5L6 4l3.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            id={`spin-${id}`}
            className="drum-ctrl-btn drum-ctrl-spin"
            onClick={() => startSpin(0)}
            disabled={isSpinning || locked || disabled}
          >
            {isSpinning ? '···' : locked ? 'Held' : 'Spin'}
          </button>
          <button
            type="button"
            id={`next-${id}`}
            className="drum-ctrl-btn"
            onClick={() => step(1)}
            disabled={isSpinning || locked || disabled}
            aria-label={`Next ${label}`}
          >
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M2.5 4.5L6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
