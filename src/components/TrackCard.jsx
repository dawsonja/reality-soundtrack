import { useEffect, useRef, useState } from 'react'
import { wheels } from '../data/wheels.js'

export function TrackCard({ track }) {
  const { values, audioBase64, mimeType, timestamp } = track
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const audioRef = useRef(null)

  useEffect(() => {
    const src = `data:${mimeType};base64,${audioBase64}`
    const audio = new Audio(src)
    audioRef.current = audio

    audio.addEventListener('timeupdate', () => {
      setProgress(audio.currentTime)
    })
    audio.addEventListener('loadedmetadata', () => {
      setDuration(audio.duration)
    })
    audio.addEventListener('ended', () => {
      setPlaying(false)
      setProgress(0)
    })

    return () => audio.pause()
  }, [audioBase64, mimeType])

  function toggle() {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
    } else {
      audio.play()
    }
    setPlaying(!playing)
  }

  function seek(e) {
    const audio = audioRef.current
    if (!audio || !duration) return
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = (e.clientX - rect.left) / rect.width
    audio.currentTime = ratio * duration
  }

  const summary = wheels.map(w => values[w.id]).join(' · ')
  const date = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const pct = duration ? (progress / duration) * 100 : 0

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col gap-3">
      {/* Play button + info */}
      <div className="flex items-start gap-3">
        <button
          onClick={toggle}
          className="mt-0.5 shrink-0 w-8 h-8 rounded-full bg-gray-900 hover:bg-black text-white flex items-center justify-center transition-colors"
        >
          {playing ? (
            <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor">
              <rect x="0" y="0" width="3.5" height="12" rx="1" />
              <rect x="6.5" y="0" width="3.5" height="12" rx="1" />
            </svg>
          ) : (
            <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor">
              <path d="M0 0l10 6-10 6z" />
            </svg>
          )}
        </button>

        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-gray-900 leading-snug line-clamp-2">{summary}</p>
          <p className="text-xs text-gray-400 mt-0.5">{date}</p>
        </div>
      </div>

      {/* Progress bar */}
      <div
        className="h-1 bg-gray-100 rounded-full cursor-pointer overflow-hidden"
        onClick={seek}
      >
        <div
          className="h-full bg-gray-900 rounded-full transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
