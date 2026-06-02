import { useDroppable } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy } from '@dnd-kit/sortable'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import MoviePoster from './MoviePoster'
import { useTierStore } from '../../store/tierStore'
import { useMobile } from '../../hooks/useMobile'

function SortablePoster({ movie, disabled, hiddenMovieId }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: movie.tmdbId, disabled })
  const isHidden = hiddenMovieId === movie.tmdbId

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isHidden ? 0 : 1,
    scale: isHidden ? 0.82 : 1,
    zIndex: isDragging ? 20 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} className={isHidden ? 'pointer-events-none' : ''} {...attributes} {...listeners}>
      <MoviePoster movie={movie} />
    </div>
  )
}

export default function UnrankedPool({ movies, hiddenMovieId }) {
  const { setNodeRef } = useDroppable({ id: 'unranked' })
  // Pull in the missing functions
  const { selectedMovieId, selectMovie, isEditing, isLoading, tierMovies, unranked, moveMovie } = useTierStore()
  const isMobile = useMobile()
  const showLoadingTiles = isLoading && movies.length === 0
  
  const handleTapToPlace = () => {
    if (selectedMovieId && !isEditing) {
      // Find where it came from
      let sourceTier = unranked?.find(m => m.tmdbId === selectedMovieId) ? 'unranked' : null
      if (!sourceTier) {
        sourceTier = Object.keys(tierMovies || {}).find(t => (tierMovies[t] || []).find(m => m.tmdbId === selectedMovieId))
      }

      // Safely move it
      if (sourceTier && moveMovie) {
        moveMovie(selectedMovieId, sourceTier, 'unranked', unranked.length)
        selectMovie(null)
      }
    }
  }
 return (
    <div 
      ref={setNodeRef} 
      onClick={handleTapToPlace} 
      // FIX: Added `w-full sm:w-fit` to make the dashed border shrink-wrap around the posters
      className="mt-4 rounded-2xl border border-dashed border-white/8 bg-white/3 p-2 transition-colors w-full sm:w-fit"
    >
      <p className="text-gray-400 text-xs uppercase tracking-widest mb-2 px-1">
        Unranked — {movies.length} films
        {!isEditing && isMobile && selectedMovieId && (
          <span className="ml-2 text-white">← tap a tier to place</span>
        )}
      </p>

      <SortableContext
        items={movies.map((m) => m.tmdbId)}
        strategy={rectSortingStrategy}
      >
        <div className="flex min-h-24 flex-wrap gap-2">
          {showLoadingTiles
            ? Array.from({ length: 12 }).map((_, index) => (
                <div
                  key={`loading-poster-${index}`}
                  className="aspect-[2/3] animate-pulse rounded-lg border border-white/10 bg-white/5"
                  style={{ width: 'clamp(60px, 18vw, 88px)' }}
                />
              ))
            : movies.map((movie) => (
                <SortablePoster key={movie.tmdbId} movie={movie} disabled={isEditing} hiddenMovieId={hiddenMovieId} />
              ))}
        </div>
      </SortableContext>
    </div>
  )
}