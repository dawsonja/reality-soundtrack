import { useEffect, useMemo, useRef, useState } from 'react'
import { EDIT_PRESETS, parseSongPlan, wheels } from '../data/wheels.js'

const BAR_COUNT = 52

function formatTime(sec) {
  if (!sec || Number.isNaN(sec)) return '0:00'
  const total = Math.floor(sec)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function generateFallbackBars(seedStr) {
  let hash = 2166136261
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const bars = []
  for (let i = 0; i < BAR_COUNT; i++) {
    hash = Math.imul(hash ^ (i + 1), 16777619)
    const norm = ((hash >>> 0) % 1000) / 1000
    const envelope = Math.sin((i / (BAR_COUNT - 1)) * Math.PI) * 0.45 + 0.55
    bars.push(Math.max(0.18, Math.min(1, (0.28 + norm * 0.72) * envelope)))
  }
  return bars
}

function base64ToUint8Array(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

export function TrackCard({
  track,
  isPlaying,
  isEditing,
  onRequestPlay,
  onStopPlay,
  onEditTrack,
  onLoadReels,
  onDelete,
}) {
  const {
    id,
    values,
    audioBase64,
    mimeType = 'audio/mpeg',
    timestamp,
    songPlan,
    interactionId,
    takeNumber,
    editInstruction,
    model = 'lyria-4',
    vocals,
  } = track

  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [showPlan, setShowPlan] = useState(false)
  const [showRemix, setShowRemix] = useState(false)
  const [customEdit, setCustomEdit] = useState('')
  const [bars, setBars] = useState(() => generateFallbackBars(id))

  const audioRef = useRef(null)
  const blobUrlRef = useRef(null)
  const parsedPlan = useMemo(() => parseSongPlan(songPlan), [songPlan])

  // Build Blob URL for clean playback + extract real waveform peaks
  useEffect(() => {
    let cancelled = false
    const bytes = base64ToUint8Array(audioBase64)
    const blob = new Blob([bytes], { type: mimeType })
    const url = URL.createObjectURL(blob)
    blobUrlRef.current = url

    const audio = new Audio(url)
    audioRef.current = audio

    const handleTime = () => setProgress(audio.currentTime)
    const handleMeta = () => setDuration(audio.duration || 0)
    const handleEnded = () => {
      setProgress(0)
      onStopPlay(id)
    }

    audio.addEventListener('timeupdate', handleTime)
    audio.addEventListener('loadedmetadata', handleMeta)
    audio.addEventListener('ended', handleEnded)

    // Decode waveform peaks asynchronously via Web Audio API
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (AudioContextClass) {
      const ctx = new AudioContextClass()
      ctx
        .decodeAudioData(bytes.buffer.slice(0))
        .then(buffer => {
          if (cancelled) return
          const channel = buffer.getChannelData(0)
          const blockSize = Math.max(1, Math.floor(channel.length / BAR_COUNT))
          const rawPeaks = []
          let maxPeak = 0.01
          for (let i = 0; i < BAR_COUNT; i++) {
            let sum = 0
            const start = i * blockSize
            const step = Math.max(1, Math.floor(blockSize / 120))
            let samples = 0
            for (let j = 0; j < blockSize; j += step) {
              sum += Math.abs(channel[start + j] || 0)
              samples++
            }
            const avg = samples ? sum / samples : 0
            rawPeaks.push(avg)
            if (avg > maxPeak) maxPeak = avg
          }
          setBars(rawPeaks.map(p => Math.max(0.14, Math.min(1, p / maxPeak))))
        })
        .catch(() => {
          // Keep deterministic fallback waveform if browser cannot decode
        })
        .finally(() => {
          ctx.close().catch(() => {})
        })
    }

    return () => {
      cancelled = true
      audio.pause()
      audio.removeEventListener('timeupdate', handleTime)
      audio.removeEventListener('loadedmetadata', handleMeta)
      audio.removeEventListener('ended', handleEnded)
      URL.revokeObjectURL(url)
    }
  }, [audioBase64, mimeType, id])

  // Sync play/pause with parent coordinator so only one track plays at once
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (isPlaying) {
      audio.play().catch(() => onStopPlay(id))
    } else {
      audio.pause()
    }
  }, [isPlaying, id])

  function togglePlay() {
    if (isPlaying) {
      onStopPlay(id)
    } else {
      onRequestPlay(id)
    }
  }

  function handleSeek(e) {
    const audio = audioRef.current
    if (!audio || !duration) return
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    audio.currentTime = ratio * duration
    setProgress(audio.currentTime)
  }

  function handleDownload() {
    const ext = mimeType.includes('wav') ? 'wav' : 'mp3'
    const slug = `${values.show}-${values.situation}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    const a = document.createElement('a')
    a.href = blobUrlRef.current || `data:${mimeType};base64,${audioBase64}`
    a.download = `${slug || 'reality-soundtrack'}.${ext}`
    a.click()
  }

  function submitRemix(instruction) {
    const trimmed = instruction.trim()
    if (!trimmed || isEditing) return
    onEditTrack(track, trimmed)
    setCustomEdit('')
    setShowRemix(false)
  }

  const title = parsedPlan?.title || `${values.situation} — ${values.show}`
  const timeStr = new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
  const pct = duration ? progress / duration : 0
  const extLabel = mimeType.includes('wav') ? 'WAV' : 'MP3'
  const isLyria4 = model === 'lyria-4'

  return (
    <article className="cue-card" data-playing={isPlaying ? 'true' : 'false'}>
      {/* Identity + Specs */}
      <div className="cue-card-top">
        <div className="cue-identity">
          <div className="cue-title-row">
            <h3 className="cue-title">{title}</h3>
            {takeNumber > 1 && (
              <span className="cue-take-badge" data-accent="orange">Take {takeNumber}</span>
            )}
            {vocals && <span className="cue-take-badge">Vocal</span>}
          </div>

          <div className="cue-tags">
            {wheels.map(w => (
              <span key={w.id} className="cue-tag">
                {values[w.id]}
              </span>
            ))}
          </div>

          {editInstruction && (
            <p className="cue-edit-note">
              EDIT // {editInstruction}
            </p>
          )}
        </div>

        <div className="cue-meta-right">
          <span>{isLyria4 ? 'LYRIA 4' : 'LYRIA 3'}</span>
          <span>·</span>
          <span>{isLyria4 ? '48 kHz' : '44.1 kHz'} {extLabel}</span>
          {parsedPlan?.bpm && (
            <>
              <span>·</span>
              <span>{parsedPlan.bpm} BPM</span>
            </>
          )}
          <span>·</span>
          <span>{timeStr}</span>
        </div>
      </div>

      {/* Studio Transport + Waveform Scrubber */}
      <div className="cue-player">
        <button
          type="button"
          className="transport-btn"
          onClick={togglePlay}
          aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
        >
          {isPlaying ? (
            <svg width="13" height="14" viewBox="0 0 12 14" fill="currentColor" aria-hidden="true">
              <rect x="1" y="1" width="3.5" height="12" rx="1" />
              <rect x="7.5" y="1" width="3.5" height="12" rx="1" />
            </svg>
          ) : (
            <svg width="13" height="14" viewBox="0 0 12 14" fill="currentColor" aria-hidden="true">
              <path d="M2 1.2l9.5 5.8L2 12.8V1.2z" />
            </svg>
          )}
        </button>

        <div
          className="waveform-track"
          onClick={handleSeek}
          role="slider"
          aria-label="Seek track position"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(progress)}
          tabIndex={0}
        >
          {bars.map((height, idx) => {
            const barPos = (idx + 0.5) / bars.length
            return (
              <span
                key={idx}
                className="wave-bar"
                data-played={barPos <= pct ? 'true' : 'false'}
                style={{ height: `${Math.round(height * 100)}%` }}
              />
            )
          })}
        </div>

        <span className="cue-timecode">
          {formatTime(progress)} / {formatTime(duration)}
        </span>
      </div>

      {/* Card Actions */}
      <div className="cue-actions-row">
        <div className="cue-actions-left">
          {parsedPlan && (parsedPlan.sections.length > 0 || parsedPlan.summary) && (
            <button
              type="button"
              className="cue-btn"
              data-active={showPlan ? 'true' : 'false'}
              onClick={() => setShowPlan(v => !v)}
            >
              <span>{showPlan ? 'Hide Cue Sheet' : 'Song Plan'}</span>
            </button>
          )}

          {interactionId && (
            <button
              type="button"
              className="cue-btn"
              data-active={showRemix ? 'true' : 'false'}
              onClick={() => setShowRemix(v => !v)}
              disabled={isEditing}
            >
              <span>{isEditing ? 'Remixing…' : 'Remix with Lyria 4'}</span>
            </button>
          )}
        </div>

        <div className="cue-actions-right">
          <button
            type="button"
            className="cue-btn"
            onClick={() => onLoadReels(values)}
            title="Load these 4 reel selections back into the console"
          >
            Load Reels
          </button>

          <button
            type="button"
            className="cue-btn"
            onClick={handleDownload}
            title={`Download original ${extLabel} with SynthID & C2PA metadata`}
          >
            Download {extLabel}
          </button>

          <button
            type="button"
            className="cue-btn cue-btn-danger"
            onClick={() => onDelete(id)}
            aria-label={`Delete ${title}`}
          >
            Remove
          </button>
        </div>
      </div>

      {/* Expandable Lyria 4 Song Plan */}
      {showPlan && parsedPlan && (
        <div className="song-plan-drawer">
          {parsedPlan.summary && (
            <p className="song-plan-summary">{parsedPlan.summary}</p>
          )}
          {parsedPlan.sections.length > 0 && (
            <div className="song-plan-sections">
              {parsedPlan.sections.map((sec, idx) => (
                <div key={idx} className="plan-section-item">
                  <div className="plan-section-head">
                    <span className="plan-section-name">{sec.name}</span>
                    {sec.timestamp && (
                      <span className="plan-section-time">[{sec.timestamp}]</span>
                    )}
                  </div>
                  {sec.direction.length > 0 && (
                    <p className="plan-section-dir">{sec.direction.join(' ')}</p>
                  )}
                  {sec.lyrics.length > 0 && (
                    <p className="plan-section-lyrics">{sec.lyrics.join('\n')}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Multi-turn Lyria 4 Remix Tray */}
      {showRemix && interactionId && (
        <div className="remix-drawer">
          <div className="remix-head">
            <span className="remix-kicker">Lyria 4 Co-Producer · Multi-Turn Edit</span>
            <span className="remix-note">
              Locks untouched sections while editing one musical change
            </span>
          </div>

          <div className="remix-presets">
            {EDIT_PRESETS.map(preset => (
              <button
                key={preset.id}
                type="button"
                className="remix-chip"
                onClick={() => submitRemix(preset.instruction)}
                disabled={isEditing}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form
            className="remix-form"
            onSubmit={e => {
              e.preventDefault()
              submitRemix(customEdit)
            }}
          >
            <input
              type="text"
              className="remix-input"
              value={customEdit}
              onChange={e => setCustomEdit(e.target.value)}
              placeholder="Custom edit — e.g. Between 0:25 and 0:40, swap strings for tense cello pizzicato…"
              disabled={isEditing}
            />
            <button
              type="submit"
              className="remix-submit"
              disabled={isEditing || !customEdit.trim()}
            >
              {isEditing ? 'Remixing…' : 'Render Take'}
            </button>
          </form>
        </div>
      )}
    </article>
  )
}
