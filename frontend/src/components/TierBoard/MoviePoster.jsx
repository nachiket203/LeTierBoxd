import { useTierStore } from '../../store/tierStore'
import { useMobile } from '../../hooks/useMobile'
import { useRef, useState } from 'react'

function PosterImage({ movie, isOverlay = false }) {
  const baseSrc = `https://image.tmdb.org/t/p/w185${movie.posterPath}`
  const [src, setSrc] = useState(baseSrc)
  const [triedInline, setTriedInline] = useState(false)

  async function handleError() {
    if (triedInline) return
    setTriedInline(true)
    try {
      
      const res = await fetch(baseSrc, { mode: 'cors', cache: 'force-cache' })
      if (!res.ok) return
      const blob = await res.blob()
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onloadend = () => resolve(reader.result)
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })
      setSrc(dataUrl)
    } catch {
      // ignore
    }
  }

  return (
    <img
      src={src}
      alt={movie.title}
      loading={isOverlay ? 'eager' : 'lazy'}
      decoding="async"
      onError={handleError}
      className="w-full rounded-lg shadow-md shadow-black/20"
      style={{ aspectRatio: '2/3', objectFit: 'cover' }}
    />
  )
}

export default function MoviePoster({ movie, isOverlay = false }) {
  // 1. Destructure moveMovie, tierMovies, and unranked
  const { selectedMovieId, selectMovie, isEditing, tierMovies, unranked, moveMovie } = useTierStore()
  const isMobile = useMobile()
  const isSelected = selectedMovieId === movie.tmdbId

  function handleClick(e) {
    if (!isMobile || isEditing) return

    // 2. ALWAYS stop propagation. We don't want dnd-kit or the background
    // row swallowing or double-firing the click.
    e.stopPropagation()

    // 3. If we are already holding a movie, and we tap a DIFFERENT movie...
    if (selectedMovieId && selectedMovieId !== movie.tmdbId) {
      try {
        // Find destination container (where the movie we just tapped lives)
        let targetTier = unranked?.find(m => m.tmdbId === movie.tmdbId) ? 'unranked' : null
        if (!targetTier) {
          targetTier = Object.keys(tierMovies || {}).find(t => (tierMovies[t] || []).find(m => m.tmdbId === movie.tmdbId))
        }

        // Find source container (where the held movie lives)
        let sourceTier = unranked?.find(m => m.tmdbId === selectedMovieId) ? 'unranked' : null
        if (!sourceTier) {
          sourceTier = Object.keys(tierMovies || {}).find(t => (tierMovies[t] || []).find(m => m.tmdbId === selectedMovieId))
        }

        // Execute the precise index swap using the robust moveMovie function
        if (sourceTier && targetTier && moveMovie) {
          const targetList = targetTier === 'unranked' ? unranked : (tierMovies[targetTier] || [])
          const toIndex = targetList.findIndex(m => m.tmdbId === movie.tmdbId)

          moveMovie(selectedMovieId, sourceTier, targetTier, toIndex)
          selectMovie(null) // Deselect after moving
          return
        }
      } catch {}
    }

    // 4. Otherwise, normal selection toggle (pick up or drop the same movie)
    selectMovie(isSelected ? null : movie.tmdbId)
  }

  return (
    <div
      onClick={handleClick}
      data-movie-id={movie.tmdbId}
      className={`movie-poster relative flex-shrink-0 select-none touch-manipulation transition-all duration-150 ${
        !isEditing ? 'cursor-pointer' : 'cursor-default'
      } ${
        isSelected && !isEditing ? 'ring-2 ring-white scale-105 z-10' : ''
      } ${isOverlay ? 'rotate-2 shadow-2xl' : ''}`}
      style={{ width: 'clamp(60px, 18vw, 88px)' }}
    >
      {movie.posterPath ? (
        <PosterImage key={`${movie.tmdbId}-${movie.posterPath}`} movie={movie} isOverlay={isOverlay} />
      ) : (
        <div
          className="flex w-full items-center justify-center rounded-lg bg-gray-700 p-2 text-center text-xs text-gray-400 shadow-md shadow-black/20"
          style={{ aspectRatio: '2/3' }}
        >
          {movie.title}
        </div>
      )}

      {!isMobile && !isEditing && (
        <div className="absolute inset-0 bg-black/70 opacity-0 hover:opacity-100 transition-opacity rounded flex items-end p-1">
          <p className="text-white text-xs leading-tight line-clamp-2">{movie.title}</p>
        </div>
      )}

      {isMobile && isSelected && !isEditing && (
        <div 
          data-export-ignore="true" 
          className="absolute inset-0 bg-white/20 rounded flex items-center justify-center"
        >
          <span className="text-white text-lg">✓</span>
        </div>
      )}
    </div>
  )
}