import React from 'react' // FIX 1: Imported React for useMemo
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy } from '@dnd-kit/sortable'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import MoviePoster from './MoviePoster'
import { useTierStore } from '../../store/tierStore'
import { useMobile } from '../../hooks/useMobile'

const REWARD_MOVIES = [
  { file: '/bee-movie.mp4', title: 'Bee Movie (2007)' },
  { file: '/frozen.mp4', title: 'Frozen (2013)' },
  { file: '/lotr1.mp4', title: 'The Lord of the Rings: The Fellowship of the Ring (2001)' },
  { file: '/the-smol-lebowsk.mp4', title: 'The Big Lebowski (1998)' },
  { file: '/fight-club.mp4', title: 'Fight Club (1999)' },
  { file: '/gravity.mp4', title: 'Gravity (2013)' },
  { file: '/the-matrix.mp4', title: 'The Matrix (1999)' },
  { file: '/trip-to-the-moon.mp4', title: 'A Trip to the Moon (1902)' },
  { file: '/scott-pilgrim.mp4', title: 'Scott Pilgrim vs. the World (2010)' },
  { file: '/hot-fuzz.mp4', title: 'Hot Fuzz (2007)' },
  { file: '/eternal-sunshine.mp4', title: 'Eternal Sunshine of the Spotless Mind (2004)' },
  { file: '/princess-bride.mp4', title: 'The Princess Bride (1987)' },
  { file: '/shaun-of-dead.mp4', title: 'Shaun of the Dead (2004)' },
  { file: '/dark-knight.mp4', title: 'The Dark Knight (2008)' },
  { file: '/incredibles.mp4', title: 'The Incredibles (2004)' },
  { file: '/there-will-be-blood.mp4', title: 'There Will Be Blood (2007)' },
  { file: '/groundhog-day.mp4', title: 'Groundhog Day (1993)' }
];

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

// FIX 2: Added isShared to the props right here!
export default function UnrankedPool({ movies, hiddenMovieId, isShared,showFilmMail }) {
  const { setNodeRef } = useDroppable({ id: 'unranked' })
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

  const randomReward = React.useMemo(() => {
    return REWARD_MOVIES[Math.floor(Math.random() * REWARD_MOVIES.length)];
  }, []);

  // When the pool is empty...
  if (movies.length === 0) {
    
    // If it's a shared link, just hide the unranked pool entirely!
    if (isShared) {
      return null;
    }

    // Otherwise (they are the creator who just finished), show the glorious reward!
    return (
      <div 
        ref={setNodeRef}
        className="mt-4 flex w-full min-w-[280px] sm:min-w-[600px] lg:min-w-[1100px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/5 p-4 sm:p-8 text-center transition-all duration-700 animate-in fade-in zoom-in-95"
      >
        <p className="mb-4 sm:mb-6 text-sm sm:text-lg font-bold tracking-[0.1em] text-amber-300 uppercase drop-shadow-md">
          YAYY! YOU RANKED THEM ALL!! HERE IS YOUR REWARD :
        </p>
        
        <div className="relative w-full max-w-5xl overflow-hidden rounded-2xl border border-amber-300/40 shadow-[0_0_30px_rgba(251,191,36,0.2)] bg-slate-950">
          <video 
            src={randomReward.file} 
            autoPlay 
            loop 
            muted 
            playsInline
            className="w-full aspect-video object-cover opacity-90 mix-blend-screen"
            onLoadedMetadata={(e) => {
              try {
                const savedTime = window.localStorage.getItem(`letierboxd.time.${randomReward.file}`);
                if (savedTime) e.target.currentTime = parseFloat(savedTime);
              } catch {}
            }}
            onTimeUpdate={(e) => {
              try {
                window.localStorage.setItem(`letierboxd.time.${randomReward.file}`, e.target.currentTime);
              } catch {}
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
        </div>

        <p className="mt-5 text-sm sm:text-base font-serif italic text-slate-400">
          Now you can log <span className="font-semibold text-white">{randomReward.title}</span> in your diary. You're welcome.
        </p>
      </div>
    );
  }

return (
    <div 
      ref={setNodeRef} 
      onClick={handleTapToPlace} 
      className="mt-4 rounded-2xl border border-dashed border-white/8 bg-white/3 p-2 transition-colors w-full sm:w-fit"
    >
      {/* WRAP THE HEADER IN A FLEXBOX TO PUT THE TIP ON THE RIGHT */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-2 px-1 gap-2">
        <p className="text-gray-400 text-xs uppercase tracking-widest">
          Unranked — {movies.length} films
          {!isEditing && isMobile && selectedMovieId && (
            <span className="ml-2 text-white normal-case tracking-normal">← tap a tier to place</span>
          )}
        </p>

        {/* --- NEW: THE SUBTLE FILM MAIL TIP --- */}
        {!isShared && showFilmMail && movies.length > 0 && (
          <p className="text-amber-400/60 text-[10px] sm:text-[11px] italic pr-1">
            📬 Put a favorite in the Postbox on the top right.
          </p>
        )}
        {/* ------------------------------------ */}
      </div>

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