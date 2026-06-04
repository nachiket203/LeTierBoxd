import React, { useRef, useState } from 'react'
import { useTierStore } from '../../store/tierStore'
import { useMobile } from '../../hooks/useMobile'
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

const MoviePoster = ({ movie, isOverlay = false }) =>  {
  // 1. Destructure moveMovie, tierMovies, and unranked
  const { selectedMovieId, selectMovie, isEditing, tierMovies, unranked, moveMovie, showRatings } = useTierStore()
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
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-black/10 opacity-0 hover:opacity-100 transition-opacity duration-200 rounded flex flex-col justify-end p-2 pb-1.5">
          <p className="text-white text-[11px] font-medium leading-tight line-clamp-2 drop-shadow-md">
            {movie.title}
          </p>
          
          {/* FIX: Look for user_rating (with the underscore) to match the Python backend! */}
          {showRatings && movie.user_rating && (
            <p className="text-amber-400 text-[12px] mt-0.5 tracking-[0.1em] drop-shadow-md">
              {'★'.repeat(Math.floor(movie.user_rating))}
              {movie.user_rating % 1 !== 0 ? '½' : ''}
            </p>
          )}
        </div>
      )}

      {isMobile && isSelected && !isEditing && (
        <div 
          data-export-ignore="true" 
          className="absolute inset-0 rounded overflow-hidden"
        >
          {/* 1. The selection tint and checkmark */}
          <div className="absolute inset-0 bg-white/20 flex items-center justify-center">
            <span className="text-white text-2xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">✓</span>
          </div>

          {/* 2. The stars at the bottom (if a rating exists) */}
          { showRatings && movie.user_rating && (
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent pt-6 pb-1.5 flex justify-center">
              <p className="text-amber-400 text-[12px] tracking-[0.1em] drop-shadow-md">
                {'★'.repeat(Math.floor(movie.user_rating))}
                {movie.user_rating % 1 !== 0 ? '½' : ''}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
export default React.memo(MoviePoster, (prevProps, nextProps) => {
  return prevProps.movie.tmdbId === nextProps.movie.tmdbId &&
         prevProps.isOverlay === nextProps.isOverlay;
})