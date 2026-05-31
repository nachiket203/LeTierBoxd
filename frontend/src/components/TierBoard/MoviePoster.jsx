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
      // ignore — keep broken image icon if fetch fails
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
  const { selectedMovieId, selectMovie, isEditing, placeSelectedAt, tierMovies } = useTierStore()
  const isMobile = useMobile()
  const isSelected = selectedMovieId === movie.tmdbId
  const ignoreNextClickRef = useRef(false)

  function handleClick(e) {
    if (!isMobile || isEditing) return

    e.stopPropagation() // don't bubble up to tier row

    if (ignoreNextClickRef.current) {
      ignoreNextClickRef.current = false
      return
    }

    if (typeof window !== 'undefined' && window.__LETIERBOXD_DEBUG) {
      // eslint-disable-next-line no-console
      console.log('MoviePoster.handleClick', { id: movie.tmdbId, selectedMovieId, isMobile, isEditing })
    }

    // If there's already a selected movie (we're placing), and the tapped poster
    // is different, try to place the selected movie before this poster.
    if (selectedMovieId && selectedMovieId !== movie.tmdbId) {
      try {
        // find which tier (if any) contains this poster
        let parentTier = null
        for (const tId of Object.keys(tierMovies || {})) {
          if ((tierMovies[tId] || []).find(m => m.tmdbId === movie.tmdbId)) {
            parentTier = tId
            break
          }
        }

        if (parentTier) {
          placeSelectedAt(parentTier, movie.tmdbId)
          return
        }
      } catch {}

      // fallback to selecting if we couldn't place
      selectMovie(movie.tmdbId)
      return
    }

    selectMovie(movie.tmdbId)
  }

  return (
    <div
      onClick={handleClick}
      onPointerDown={(e) => {
        // handle immediate touch interactions on mobile devices
        if (e.pointerType === 'touch') {
          ignoreNextClickRef.current = true
          handleClick(e)
        }
      }}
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

      {/* Show title on hover (desktop) */}
      {!isMobile && !isEditing && (
        <div className="absolute inset-0 bg-black/70 opacity-0 hover:opacity-100 transition-opacity rounded flex items-end p-1">
          <p className="text-white text-xs leading-tight line-clamp-2">{movie.title}</p>
        </div>
      )}

      {/* Show selected indicator on mobile */}
      {isMobile && isSelected && !isEditing && (
        <div className="absolute inset-0 bg-white/20 rounded flex items-center justify-center">
          <span className="text-white text-lg">✓</span>
        </div>
      )}
    </div>
  )
}