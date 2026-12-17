import { useEffect, useState } from 'react'
import { wheels, DURATION_OPTIONS, buildPrompt } from '../data/wheels.js'
import { SlotWheel } from './SlotWheel.jsx'

const MASTERING_STAGES = [
  'Drafting timestamped Lyria 4 cue sheet…',
  'Scoring orchestration & dramatic transitions…',
  'Balancing stems & broadcast dynamics…',
  'Mastering 48 kHz stereo audio…',
]

function formatElapsed(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function SlotMachine({
  values,
  onChangeValue,
  onGenerate,
  isGenerating,
  soundEnabled,
}) {
  const [locks, setLocks] = useState(
    Object.fromEntries(wheels.map(w => [w.id, false]))
  )
  const [spinTriggers, setSpinTriggers] = useState(
    Object.fromEntries(wheels.map(w => [w.id, 0]))
  )
  const [duration, setDuration] = useState(60)
  const [vocals, setVocals] = useState(false)
  const [format, setFormat] = useState('mp3')
  const [directorNote, setDirectorNote] = useState('')
  const [elapsedSec, setElapsedSec] = useState(0)

  const lockedCount = Object.values(locks).filter(Boolean).length
  const allLocked = lockedCount === wheels.length

  useEffect(() => {
    if (!isGenerating) {
      setElapsedSec(0)
      return
    }
    const timer = setInterval(() => setElapsedSec(s => s + 1), 1000)
    return () => clearInterval(timer)
  }, [isGenerating])

  function spinAll() {
    if (isGenerating || allLocked) return
    setSpinTriggers(prev =>
      Object.fromEntries(
        Object.keys(prev).map(k => [k, locks[k] ? prev[k] : prev[k] + 1])
      )
    )
  }

  // Spacebar spins unlocked reels when not typing in an input
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.code !== 'Space') return
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return
      e.preventDefault()
      spinAll()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  function toggleLock(id) {
    setLocks(prev => ({ ...prev, [id]: !prev[id] }))
  }

  function handleGenerate() {
    const prompt = buildPrompt({
      ...values,
      duration,
      vocals,
      directorNote,
    })
    onGenerate({
      values: { ...values },
      prompt,
      duration,
      vocals,
      format,
      directorNote: directorNote.trim(),
    })
  }

  const stageIndex = Math.min(
    MASTERING_STAGES.length - 1,
    Math.floor(elapsedSec / 7)
  )

  return (
    <section className="console-deck" aria-label="Soundtrack roulette sampler">
      {/* Hardware top rail */}
      <div className="console-rail">
        <div className="console-brand">
          <span className="tally-dot" data-live={isGenerating ? 'true' : 'false'} />
          <span>{isGenerating ? 'REC // MASTERING AUDIO' : 'ROULETTE MATRIX // 4-REEL'}</span>
        </div>
        <div className="console-hint">
          {lockedCount > 0 && (
            <span className="held-counter">
              {lockedCount}/{wheels.length} HELD
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <span className="kbd-cap">SPACE</span>
            <span>SPIN</span>
          </span>
        </div>
      </div>

      {/* Four recessed mechanical drums */}
      <div className="reels-bay">
        {wheels.map((w, idx) => (
          <SlotWheel
            key={w.id}
            id={w.id}
            reelCode={w.reelCode}
            reelIndex={idx}
            label={w.label}
            options={w.options}
            value={values[w.id]}
            locked={locks[w.id]}
            soundEnabled={soundEnabled}
            onToggleLock={() => toggleLock(w.id)}
            onChange={val => onChangeValue(w.id, val)}
            spinTrigger={spinTriggers[w.id]}
            disabled={isGenerating}
          />
        ))}
      </div>

      {/* Embedded Black OLED Readout Screen */}
      <div className="oled-display">
        <div className="oled-top">
          <span className="oled-kicker">ACTIVE CUE PATCH</span>
          <div className="oled-specs">
            <span className="oled-spec-hi">{duration}S</span>
            <span>/</span>
            <span>{vocals ? 'VOCAL' : 'INST'}</span>
            <span>/</span>
            <span>{format.toUpperCase()}</span>
          </div>
        </div>

        <div className="oled-readout-row" aria-live="polite">
          {wheels.map((w, idx) => (
            <span key={w.id} className="oled-token">
              <span className="enc-dot" data-enc={idx} aria-hidden="true" />
              <span>{values[w.id]}</span>
              {idx < wheels.length - 1 && (
                <span className="oled-sep" aria-hidden="true">/</span>
              )}
            </span>
          ))}
        </div>

        {isGenerating && (
          <div className="oled-mastering" role="status" aria-live="polite">
            <div className="oled-mastering-top">
              <span className="oled-stage-label">
                <span className="tally-dot" data-live="true" />
                <span>{MASTERING_STAGES[stageIndex]}</span>
              </span>
              <span className="oled-timer">{formatElapsed(elapsedSec)}</span>
            </div>
            <div className="oled-meter">
              <div className="oled-meter-fill" />
            </div>
          </div>
        )}
      </div>

      {/* Lyria 4 Parameter Switches */}
      <div className="studio-controls-row">
        <div className="control-group">
          <span className="control-label">Len</span>
          <div className="segmented-control" role="group" aria-label="Track duration">
            {DURATION_OPTIONS.map(opt => (
              <button
                key={opt.value}
                type="button"
                id={`duration-${opt.value}`}
                className="seg-btn"
                data-active={duration === opt.value ? 'true' : 'false'}
                aria-pressed={duration === opt.value}
                onClick={() => setDuration(opt.value)}
                disabled={isGenerating}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <span className="control-label">Mode</span>
          <div className="segmented-control" role="group" aria-label="Arrangement style">
            <button
              type="button"
              id="style-instrumental"
              className="seg-btn"
              data-active={!vocals ? 'true' : 'false'}
              aria-pressed={!vocals}
              onClick={() => setVocals(false)}
              disabled={isGenerating}
            >
              Inst
            </button>
            <button
              type="button"
              id="style-vocals"
              className="seg-btn"
              data-active={vocals ? 'true' : 'false'}
              aria-pressed={vocals}
              onClick={() => setVocals(true)}
              disabled={isGenerating}
            >
              Vocal
            </button>
          </div>
        </div>

        <div className="control-group">
          <span className="control-label">Out</span>
          <div className="segmented-control" role="group" aria-label="Audio format">
            <button
              type="button"
              id="format-mp3"
              className="seg-btn"
              data-active={format === 'mp3' ? 'true' : 'false'}
              aria-pressed={format === 'mp3'}
              onClick={() => setFormat('mp3')}
              disabled={isGenerating}
            >
              MP3
            </button>
            <button
              type="button"
              id="format-wav"
              className="seg-btn"
              data-active={format === 'wav' ? 'true' : 'false'}
              aria-pressed={format === 'wav'}
              onClick={() => setFormat('wav')}
              disabled={isGenerating}
            >
              WAV
            </button>
          </div>
        </div>

        <div className="director-note-wrap">
          <input
            id="director-note-input"
            type="text"
            className="director-note-input"
            value={directorNote}
            onChange={e => setDirectorNote(e.target.value)}
            placeholder="NOTE // cello drop, brass sting..."
            disabled={isGenerating}
            maxLength={180}
          />
        </div>
      </div>

      {/* Primary Hardware Transport Keys */}
      <div className="console-actions">
        <button
          type="button"
          id="spin-all-btn"
          className="btn-spin-all"
          onClick={spinAll}
          disabled={isGenerating || allLocked}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" strokeLinecap="square" />
            <path d="M21 3v6h-6" strokeLinecap="square" />
          </svg>
          <span>{lockedCount > 0 ? 'Spin Unlocked' : 'Spin Reels'}</span>
        </button>

        <button
          type="button"
          id="generate-track-btn"
          className="btn-generate"
          onClick={handleGenerate}
          disabled={isGenerating}
        >
          <span className="rec-dot" aria-hidden="true" />
          <span>{isGenerating ? 'Mastering with Lyria 4...' : 'Score Scene'}</span>
        </button>
      </div>
    </section>
  )
}
