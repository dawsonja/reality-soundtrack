import { useEffect, useState } from 'react'
import { getInitialValues } from './data/wheels.js'
import { SlotMachine } from './components/SlotMachine.jsx'
import { Gallery } from './components/Gallery.jsx'
import {
  deleteTrackFromDB,
  loadAllTracks,
  saveTrackToDB,
} from './utils/storage.js'

export default function App() {
  const [reelValues, setReelValues] = useState(getInitialValues)
  const [tracks, setTracks] = useState([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [editingTrackId, setEditingTrackId] = useState(null)
  const [playingTrackId, setPlayingTrackId] = useState(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    loadAllTracks().then(setTracks)
  }, [])

  function handleChangeReelValue(id, value) {
    setReelValues(prev => ({ ...prev, [id]: value }))
  }

  async function pollJob(jobId) {
    const deadline = Date.now() + 310_000
    while (Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 1500))
      const res = await fetch(`/api/jobs/${jobId}`)
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to check generation status')
      }
      if (data.status === 'done') return data
      if (data.status === 'error') {
        throw new Error(data.error || 'Lyria 4 generation failed')
      }
    }
    throw new Error('Lyria 4 timed out while mastering the track. Please try again.')
  }

  async function handleGenerate({ values, prompt, duration, vocals, format, directorNote }) {
    setIsGenerating(true)
    setError(null)

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, format }),
      })

      const initial = await res.json()

      if (!res.ok) {
        throw new Error(initial.error || 'Generation failed')
      }

      const data = initial.jobId ? await pollJob(initial.jobId) : initial

      const track = {
        id: crypto.randomUUID(),
        values,
        prompt,
        duration,
        vocals,
        directorNote,
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/mpeg',
        interactionId: data.interactionId || null,
        songPlan: data.songPlan || '',
        model: data.model || 'lyria-4',
        takeNumber: 1,
        timestamp: Date.now(),
      }

      setTracks(prev => [track, ...prev])
      saveTrackToDB(track)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsGenerating(false)
    }
  }

  async function handleEditTrack(sourceTrack, instruction) {
    if (!sourceTrack.interactionId) return
    setEditingTrackId(sourceTrack.id)
    setError(null)

    try {
      const format = sourceTrack.mimeType?.includes('wav') ? 'wav' : 'mp3'
      const res = await fetch('/api/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previousInteractionId: sourceTrack.interactionId,
          instruction,
          format,
        }),
      })

      const initial = await res.json()

      if (!res.ok) {
        throw new Error(initial.error || 'Track remix failed')
      }

      const data = initial.jobId ? await pollJob(initial.jobId) : initial

      const newTrack = {
        ...sourceTrack,
        id: crypto.randomUUID(),
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || sourceTrack.mimeType || 'audio/mpeg',
        interactionId: data.interactionId || sourceTrack.interactionId,
        songPlan: data.songPlan || sourceTrack.songPlan || '',
        takeNumber: (sourceTrack.takeNumber || 1) + 1,
        editInstruction: instruction,
        timestamp: Date.now(),
      }

      setTracks(prev => [newTrack, ...prev])
      saveTrackToDB(newTrack)
      setPlayingTrackId(newTrack.id)
    } catch (err) {
      setError(err.message)
    } finally {
      setEditingTrackId(null)
    }
  }

  function handleLoadReels(values) {
    setReelValues({ ...values })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleDeleteTrack(id) {
    if (playingTrackId === id) setPlayingTrackId(null)
    setTracks(prev => prev.filter(t => t.id !== id))
    deleteTrackFromDB(id)
  }

  return (
    <div className="studio-shell">
      {/* Industrial Hardware Masthead */}
      <header className="studio-masthead">
        <div className="masthead-left">
          <div className="masthead-model-row">
            <span className="model-code">RS-04</span>
            <span className="model-sub">Reality TV Cue Sampler</span>
          </div>
          <h1 className="masthead-title">reality soundtrack</h1>
          <p className="masthead-subtitle">
            Four-reel mechanical cue generator powered by Google DeepMind Lyria 4 in 48 kHz stereo.
          </p>
        </div>

        <div className="masthead-meta">
          <div className="spec-readout" aria-label="Audio engine specification">
            <span>LYRIA 4</span>
            <span className="spec-divider" />
            <span>48 KHZ</span>
          </div>

          <button
            type="button"
            id="toggle-sound-fx"
            className="sound-toggle"
            data-active={soundEnabled ? 'true' : 'false'}
            onClick={() => setSoundEnabled(v => !v)}
            aria-pressed={soundEnabled}
            title="Toggle mechanical reel click sounds"
          >
            <span className="led-dot" data-on={soundEnabled ? 'true' : 'false'} />
            <span>{soundEnabled ? 'Clicks On' : 'Clicks Off'}</span>
          </button>
        </div>
      </header>

      <main className="flex flex-col gap-8">
        {/* 4-Reel Aluminum Sampler Unit */}
        <SlotMachine
          values={reelValues}
          onChangeValue={handleChangeReelValue}
          onGenerate={handleGenerate}
          isGenerating={isGenerating}
          soundEnabled={soundEnabled}
        />

        {/* Error Display */}
        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="error-dismiss"
              onClick={() => setError(null)}
            >
              Close
            </button>
          </div>
        )}

        {/* Tape Archive Library */}
        <Gallery
          tracks={tracks}
          playingTrackId={playingTrackId}
          editingTrackId={editingTrackId}
          onRequestPlay={id => setPlayingTrackId(id)}
          onStopPlay={id => setPlayingTrackId(curr => (curr === id ? null : curr))}
          onEditTrack={handleEditTrack}
          onLoadReels={handleLoadReels}
          onDeleteTrack={handleDeleteTrack}
        />
      </main>

      <footer className="studio-footer">
        <span>RS-04 // GOOGLE DEEPMIND LYRIA 4 · INTERACTIONS API</span>
        <span>48 KHZ STEREO · SYNTHID + C2PA PROVENANCE</span>
      </footer>
    </div>
  )
}
