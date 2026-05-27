import { useTierStore } from '../../store/tierStore'
import { useMobile } from '../../hooks/useMobile'
import { useEffect, useState } from 'react'

function PosterImage({ movie, isOverlay = false }) {
  const baseSrc = `https://image.tmdb.org/t/p/w185${movie.posterPath}`
  const [src, setSrc] = useState(baseSrc)
  const [triedInline, setTriedInline] = useState(false)

  useEffect(() => {
    setSrc(baseSrc)
    setTriedInline(false)
  }, [movie.posterPath])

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
  const { selectedMovieId, selectMovie, isEditing } = useTierStore()
  const isMobile = useMobile()
  const isSelected = selectedMovieId === movie.tmdbId

  function handleClick(e) {
    if (!isMobile || isEditing) return
    e.stopPropagation() // don't bubble up to tier row
    selectMovie(movie.tmdbId)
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
        <PosterImage movie={movie} isOverlay={isOverlay} />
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