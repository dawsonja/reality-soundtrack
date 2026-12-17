import { TrackCard } from './TrackCard.jsx'

export function Gallery({
  tracks,
  playingTrackId,
  editingTrackId,
  onRequestPlay,
  onStopPlay,
  onEditTrack,
  onLoadReels,
  onDeleteTrack,
}) {
  return (
    <section className="library-section" aria-label="Recorded soundtrack takes">
      <div className="library-header">
        <h2 className="library-title">tape archive</h2>
        <span className="library-count">
          {String(tracks.length).padStart(2, '0')} {tracks.length === 1 ? 'TAKE' : 'TAKES'}
        </span>
      </div>

      {tracks.length === 0 ? (
        <div className="empty-library">
          <span className="empty-library-code">SLOT 00 // EMPTY</span>
          <h3 className="empty-library-title">No takes recorded yet</h3>
          <p className="empty-library-desc">
            Spin the four reels above—hold any parameter you want to lock—and press{' '}
            <strong>Score Scene</strong> to render a 48 kHz stereo track with Lyria 4.
          </p>
        </div>
      ) : (
        <div className="cue-list">
          {tracks.map(track => (
            <TrackCard
              key={track.id}
              track={track}
              isPlaying={playingTrackId === track.id}
              isEditing={editingTrackId === track.id}
              onRequestPlay={onRequestPlay}
              onStopPlay={onStopPlay}
              onEditTrack={onEditTrack}
              onLoadReels={onLoadReels}
              onDelete={onDeleteTrack}
            />
          ))}
        </div>
      )}
    </section>
  )
}
