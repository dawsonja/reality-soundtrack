import { TrackCard } from './TrackCard.jsx'

export function Gallery({ tracks }) {
  if (!tracks.length) return null

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-semibold text-gray-900">Gallery</h2>
        <span className="text-xs text-gray-400">{tracks.length} track{tracks.length !== 1 ? 's' : ''}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {tracks.map(t => (
          <TrackCard key={t.id} track={t} />
        ))}
      </div>
    </div>
  )
}
