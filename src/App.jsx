import { useState, useEffect } from 'react'
import { SlotMachine } from './components/SlotMachine.jsx'
import { Gallery } from './components/Gallery.jsx'

const STORAGE_KEY = 'reality-soundtrack-gallery'

function loadTracks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []
  } catch {
    return []
  }
}

function saveTracks(tracks) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tracks))
}

export default function App() {
  const [tracks, setTracks] = useState(loadTracks)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    saveTracks(tracks)
  }, [tracks])

  async function handleGenerate({ values, prompt }) {
    setIsGenerating(true)
    setError(null)

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Generation failed')
      }

      const track = {
        id: crypto.randomUUID(),
        values,
        prompt,
        audioBase64: data.audioBase64,
        mimeType: data.mimeType,
        timestamp: Date.now(),
      }

      setTracks(prev => [track, ...prev])
    } catch (err) {
      setError(err.message)
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-4 py-12 flex flex-col gap-12">
        {/* Header */}
        <div className="flex flex-col gap-1.5">
          <h1 className="text-xl font-semibold text-gray-900 tracking-tight">Reality Soundtrack</h1>
          <p className="text-sm text-gray-400">
            Generate the perfect music for any reality TV moment.
          </p>
        </div>

        {/* Slot machine */}
        <SlotMachine onGenerate={handleGenerate} isGenerating={isGenerating} />

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Gallery */}
        <Gallery tracks={tracks} />
      </div>
    </div>
  )
}
