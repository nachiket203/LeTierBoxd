import {
  DndContext, DragOverlay, PointerSensor, TouchSensor,
  useSensor, useSensors, pointerWithin, rectIntersection,
} from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTierStore } from '../../store/tierStore'
import TierRow from './TierRow'
import UnrankedPool from './UnrankedPool'
import MoviePoster from './MoviePoster'
import { useMobile } from '../../hooks/useMobile'
import { FilmMailLauncher, FilmMailMailboxModal, FilmMailPassModal, FilmMailPreviewModal } from '../FilmMail/FilmMail'

function customCollision(args) {
  const hits = pointerWithin(args)
  return hits.length > 0 ? hits : rectIntersection(args)
}

export default function TierBoard({
  onShare,
  onSwitchTemplates,
  shareMessage,
  sharePromptOpen,
  onSharePromptChoice,
  showFilmMail = true,
  sourceMode, // <-- ADD THIS LINE HERE
  isShared, // <-- ADD IT HERE
  filmMailSurface,
  filmMailLoading,
  filmMailError,
  filmMailPassError,
  filmMailMailboxError,
  filmMailPreviewOpen,
  onOpenPreview,
  onOpenPassForward,
  onClosePreview,
  onOpenMailbox,
  filmMailPassOpen,
  filmMailMailboxOpen,
  filmMailMailboxItems,
  filmMailMailboxIndex,
  onMailboxNext,
  onMailboxPrev,
  filmMailSelectedMovie,
  filmMailMessage,
  onFilmMailMessageChange,
  onFilmMailMovieDrop,
  onFilmMailSubmit,
  onClosePassForward,
  onCloseMailbox,
  onClearFilmMailMovie,
  filmMailSubmitting,
  replacementMatchesCurrentSlot,
  filmMailPreviewFallbackRecommendation,
  filmMailDropFlashMovie,
  filmMailHiddenMovieId,
}) {
  const { tierList, tierMovies, unranked, moveMovie, reorderTiers, addTier, showRatings, toggleRatings, isEditing, toggleEditing } = useTierStore()
  const { selectedMovieId } = useTierStore()
  const [activeMovie, setActiveMovie] = useState(null)
  const [filmMailDraggingMovieId, setFilmMailDraggingMovieId] = useState(null)
  const [boardWidth, setBoardWidth] = useState(null)
  const filmMailDropMovieRef = useRef(null)
  const filmMailDropHoverRef = useRef(false)
  const boardSurfaceRef = useRef(null)
  const isMobile = useMobile()
  // replace the useSensors block
const sensors = useSensors(
  useSensor(PointerSensor, {
    activationConstraint: { distance: isMobile ? 10000 : 8 },
  }),
  useSensor(TouchSensor, {
    activationConstraint: { delay: isMobile ? 10000 : 200, tolerance: 8 },
  })
)

  const tierIds = tierList.map((tier) => tier.id)
  const allContainerIds = [...tierIds, 'unranked']

  function isTierId(id) {
    return tierIds.includes(id)
  }

  function findContainer(id) {
    if (allContainerIds.includes(id)) return id
    for (const tierId of tierIds) {
      if (tierMovies[tierId]?.find(m => m.tmdbId === id)) return tierId
    }
    if (unranked.find(m => m.tmdbId === id)) return 'unranked'
    return null
  }

  function handleDragStart({ active }) {
    if (isTierId(active.id)) return
    if (isEditing) return
    const all = [...tierList.flatMap(t => tierMovies[t.id] || []), ...unranked]
    const movie = all.find(m => m.tmdbId === active.id) || null
    setActiveMovie(movie)
    setFilmMailDraggingMovieId(null)
    filmMailDropMovieRef.current = movie
    filmMailDropHoverRef.current = false
  }

  function handleDragOver({ active, over }) {
    const isFilmMailHover = Boolean(over && over.id === 'film-mail-dropzone' && !isEditing && !isTierId(active.id))
    filmMailDropHoverRef.current = isFilmMailHover
    setFilmMailDraggingMovieId(isFilmMailHover ? active.id : null)
  }

  function handleDragEnd({ active, over }) {
    const filmMailMovie = filmMailDropMovieRef.current
    filmMailDropMovieRef.current = null
    const filmMailHovered = filmMailDropHoverRef.current
    filmMailDropHoverRef.current = false
    setFilmMailDraggingMovieId(null)
    setActiveMovie(null)

    if (filmMailHovered && filmMailMovie) {
      const movie = filmMailMovie
      if (movie) {
        onFilmMailMovieDrop?.(movie)
      }
      return
    }

    if (!over) return

    if (isEditing && isTierId(active.id) && isTierId(over.id)) {
      reorderTiers(active.id, over.id)
      return
    }

    if (isEditing || isTierId(active.id)) return

    const from = findContainer(active.id)
    const to = findContainer(over.id)
    if (!from || !to) return
    const toList = to === 'unranked' ? unranked : (tierMovies[to] || [])
    const toIndex = toList.findIndex(m => m.tmdbId === over.id)
    moveMovie(active.id, from, to, toIndex)
  }

  function handleShareClick() {
    onShare && onShare()
  }

  // useLayoutEffect(() => {
  //   const surface = boardSurfaceRef.current
  //   if (!surface) return

  //   let frame = 0
  //   let observer = null

  //   const measure = () => {
  //     const rows = Array.from(surface.querySelectorAll('[data-tier-row]'))
  //     let widest = 0

  //     rows.forEach((row) => {
  //       const track = row.querySelector('[data-tier-track]')
  //       const label = row.firstElementChild
  //       const labelWidth = Math.ceil(label?.getBoundingClientRect?.().width || label?.offsetWidth || 0) || 0
  //       const trackWidth = Math.ceil(track?.scrollWidth || track?.getBoundingClientRect?.().width || 0) || 0
  //       widest = Math.max(widest, labelWidth + trackWidth)
  //     })

  //     if (widest > 0) {
  //       setBoardWidth(`${Math.ceil(widest)}px`)
  //     }
  //   }

  //   frame = window.requestAnimationFrame(measure)
  //   if (window.ResizeObserver) {
  //     observer = new ResizeObserver(() => measure())
  //     observer.observe(surface)
  //   }

  //   return () => {
  //     if (frame) window.cancelAnimationFrame(frame)
  //     observer?.disconnect()
  //   }
  // }, [tierList, tierMovies, unranked, isEditing, filmMailDraggingMovieId, filmMailHiddenMovieId])
// Find the highest number of movies in any single tier
  const maxMovies = Math.max(0, ...tierList.map(t => (tierMovies[t.id] || []).length))
  
  // Cap it at 10 columns (so it wraps cleanly after 10, adjusting the board width to match)
  const columns = Math.max(1, Math.min(maxMovies, 10))
  const POSTERS_PER_ROW = 10
  // Calculate exact desktop pixel width: 
  // Label(148) + Track Padding(16) + Posters(88*cols) + Gaps(8*(cols-1)) + Border(2)
  // const exactDesktopWidth = 148 + 16 + (columns * 88) + ((columns - 1) * 8) + 2
const exactTrackWidth = 16 + (POSTERS_PER_ROW * 88) + ((POSTERS_PER_ROW - 1) * 8)
  
  // 2. The total board width adds the label (148) and borders (2)
  const exactDesktopWidth = 148 + exactTrackWidth + 2
  return (
    <div>
      <DndContext
        sensors={sensors}
        collisionDetection={customCollision}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <FilmMailLauncher
          hidden={!showFilmMail}
          recommendation={filmMailSurface?.recommendation}
          loading={filmMailLoading}
          error={filmMailError}
          mailboxCount={filmMailSurface?.mailboxCount || 0}
          filmMailSelectedMovie={filmMailSelectedMovie}
          selectedMovieId={selectedMovieId}
          dropFlashMovie={filmMailDropFlashMovie}
          hiddenMovieId={filmMailHiddenMovieId}
          onOpenPreview={onOpenPreview}
          onOpenPassForward={onOpenPassForward}
          onHoverChange={(isOver) => {
            filmMailDropHoverRef.current = isOver
          }}
        />

       <SortableContext items={tierIds} strategy={verticalListSortingStrategy}>
          <div
            ref={boardSurfaceRef}
            className="overflow-hidden rounded-2xl border border-gray-800 bg-gray-900/40 shadow-2xl shadow-black/20"
            // FIX: Lock the board to the exact desktop width permanently
            style={!isMobile ? { width: `${exactDesktopWidth}px` } : { width: '100%' }}
          >
            {tierList.map(tier => (
              <TierRow key={tier.id} tier={tier} hiddenMovieId={filmMailHiddenMovieId || filmMailDraggingMovieId}
              // isShared={isShared} // <-- AND ADD IT HERE
              />
              
            ))}
          </div>
        </SortableContext>
        {isEditing && (
          <button
            onClick={addTier}
            className="mt-3 min-h-11 w-full rounded-xl border border-dashed border-gray-700 py-3 text-sm text-gray-400 transition-colors hover:border-gray-500 hover:text-white"
          >
            + Add Tier
          </button>
        )}

        {isMobile && !isEditing && (
          <p data-export-ignore="true" className="le-mobile-export-tip mt-3 text-sm text-gray-400">Tap a movie, then tap a tier name to place it.</p>
        )}

        {/* <div className="le-edit-controls mt-3 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start">
          <button
            onClick={toggleEditing}
            className={`min-h-11 w-full rounded-xl border px-4 py-2 text-sm font-semibold transition-colors sm:w-auto ${isEditing
                ? 'bg-green-600 border-green-500 text-white'
                : 'border-gray-600 text-gray-300 hover:text-white hover:border-gray-400'
              }`}
          >
            {isEditing ? '✓ Done' : '✏️ Edit Tiers'}
          </button>
          <button
            type="button"
            onClick={onSwitchTemplates}
            className="min-h-11 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10 sm:w-auto"
          >
            Switch templates
          </button>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <button
              type="button"
              onClick={toggleRatings}
              className={`min-h-11 w-full rounded-xl border px-4 py-2 text-sm font-semibold transition-colors sm:w-auto ${showRatings ? 'border-amber-400/50 bg-amber-400/10 text-amber-300' : 'border-white/15 bg-white/5 text-slate-100 hover:bg-white/10'}`}
            >
              {showRatings ? '⭐ Hide Ratings' : '⭐ Show Ratings'}
            </button>
            <span className="text-xs text-slate-400 text-center sm:text-left">
              (Tip: Keep 'em hidden. It's more fun that way!)
            </span>
          </div>
        </div> */}
        <div className="le-edit-controls mt-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-3">
          
          {/* Row of 3 buttons forced horizontal on mobile */}
          <div className="flex flex-row items-center gap-2 w-full sm:w-auto">
            <button
              onClick={toggleEditing}
              className={`flex-1 sm:flex-none min-h-11 rounded-xl border px-2 py-2 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${isEditing
                  ? 'bg-green-600 border-green-500 text-white'
                  : 'border-gray-600 text-gray-300 hover:text-white hover:border-gray-400'
                }`}
            >
              {isEditing ? '✓ Done' : '✏️ Edit Tiers'}
            </button>
            
            <button
              type="button"
              onClick={onSwitchTemplates}
              className="flex-1 sm:flex-none min-h-11 rounded-xl border border-white/15 bg-white/5 px-2 py-2 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap text-slate-100 transition hover:bg-white/10"
            >
              Templates
            </button>

            {/* WRAP THE BUTTON IN THIS CHECK */}
           {sourceMode === 'export' && (
              <button
                type="button"
                onClick={toggleRatings}
                className="group flex flex-1 sm:flex-none items-center justify-center gap-3 min-h-11 rounded-xl border border-white/15 bg-white/5 px-3 py-2 sm:px-4 transition-all hover:bg-white/10"
                aria-pressed={showRatings}
              >
                <span className={`text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-300 ${showRatings ? 'text-amber-300' : 'text-slate-200'}`}>
                  Your ratings
                </span>
                
                {/* The visual toggle switch */}
                <div
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-300 ${
                    showRatings ? 'bg-amber-400' : 'bg-slate-600/60 group-hover:bg-slate-500/80'
                  }`}
                >
                  <span
                    className={`flex items-center justify-center h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-300 ${
                      showRatings ? 'translate-x-[18px]' : 'translate-x-[2px]'
                    }`}
                  >
                    {/* The Star Icon inside the slider */}
                    <svg 
                      viewBox="0 0 20 20" 
                      fill="currentColor" 
                      className={`h-2.5 w-2.5 transition-colors duration-300 ${showRatings ? 'text-amber-500' : 'text-slate-400'}`}
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  </span>
                </div>
              </button>
            )}
          </div>

          {/* The tip text sits neatly underneath on mobile, inline on desktop */}
          {sourceMode === 'export' && (
            <span className="text-xs text-slate-400 text-center sm:text-left mt-1 sm:mt-0">
              (Tip: Keep 'em hidden. It's more fun that way!)
            </span>
          )}
        </div>

        <div 
          className="unranked-pool sm:w-fit"
          // FIX: Limit the pool's max width to match the board perfectly
          style={!isMobile ? { maxWidth: `${exactDesktopWidth}px` } : {}}
        >
<UnrankedPool movies={unranked} hiddenMovieId={filmMailHiddenMovieId || filmMailDraggingMovieId}
isShared={isShared} showFilmMail={showFilmMail} /* <--- ADD IT RIGHT HERE! */
/>        </div>
        <div className="le-share-controls mt-4 flex flex-col items-stretch gap-2 sm:items-center">
          <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleShareClick}
              className="min-h-11 rounded-xl border border-sky-400 bg-sky-400/10 px-5 py-3 text-sm font-semibold text-sky-100 hover:bg-sky-400/20 sm:py-2"
            >
              <span className="flex items-end justify-center gap-2">
                <span className="flex flex-col leading-tight text-left">
                  <span>Share your</span>
                  <span>Tierbox</span>
                </span>

                <img
    src="/lb.png"
    alt="Tierbox"
    className="h-8 w-8 shrink-0"
  />
              </span>
            </button>
          </div>
          {shareMessage && (
            <p className="max-w-md text-center text-xs leading-5 text-emerald-100/90">
              {shareMessage}
            </p>
          )}

          {/* {sharePromptOpen && (
            <div className="mt-1 w-full max-w-lg rounded-[1.4rem] border border-white/10 bg-slate-950/90 p-4 shadow-2xl shadow-black/30 ring-1 ring-white/5 backdrop-blur">
              <p className="text-center text-sm font-medium text-white">
                Download the Tierbox image as well, would you kindly?
              </p>
              <div className="mt-3 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => onSharePromptChoice?.(true)}
                  className="min-h-11 rounded-xl bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300 sm:py-2"
                >
                  Yes, please
                </button>
                <button
                  type="button"
                  onClick={() => onSharePromptChoice?.(false)}
                  className="min-h-11 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:bg-white/10 sm:py-2"
                >
                  No thanks
                </button>
              </div>
            </div>
          )} */}
        </div>

        <DragOverlay>
          {activeMovie && <MoviePoster movie={activeMovie} isOverlay />}
        </DragOverlay>
      </DndContext>
            {sharePromptOpen && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">

    {/* Background */}
    <div
      className="absolute inset-0 bg-cover bg-center blur-sm scale-110 opacity-70"
      style={{
        backgroundImage: "url('/Would_You_Kindly.png')",
      }}
    />

    <div className="absolute inset-0 bg-black/70" />

    {/* Modal */}
    <div
      className="relative w-full max-w-lg overflow-hidden rounded-lg border-2 p-8 shadow-2xl"
      style={{
        background:
          "linear-gradient(180deg, #2f2318 0%, #1a120c 100%)",
        borderColor: "#9c7a42",
        boxShadow:
          "0 0 0 1px rgba(255,215,130,.2), 0 25px 60px rgba(0,0,0,.7)",
      }}
    >
      <div
        className="absolute inset-0 bg-cover bg-center opacity-15"
        style={{
          backgroundImage: "url('/Would_You_Kindly.png')",
        }}
      />

      <div className="relative">
        <h3
          className="text-center text-5xl font-bold tracking-wider"
          style={{
            color: "#d8b56a",
            fontFamily: "Georgia, serif",
          }}
        >
          WOULD YOU KINDLY
        </h3>

        <div className="mx-auto mt-4 mb-5 h-px w-48 bg-amber-400/40" />

        <p className="text-center text-xl text-amber-100/90 drop-shadow-md">
          Download the Tierbox image to put on your Instagram story.
        </p>
        
        <p className="mt-4 text-center text-xs font-bold uppercase tracking-[0.2em] text-amber-500/60">
          ✓ Link copied to clipboard
        </p>

          {/* --- NEW: MINI TIERBOX PREVIEW --- */}
        <div 
          className="mx-auto mt-6 w-full max-w-[280px] -rotate-1 cursor-pointer overflow-hidden rounded-md border border-[#9c7a42]/40 bg-[#050816] shadow-[0_10px_30px_rgba(0,0,0,0.8)] transition-transform duration-300 hover:rotate-0 hover:scale-105"
          onClick={() => onSharePromptChoice?.(true)}
          title="Download Image"
        >
          {/* Header */}
          <div className="flex items-center gap-2 bg-[#050816] px-2 py-1.5 text-white">
            <img src="/lb.png" alt="" className="h-4 w-4 rounded-[3px] object-contain" />
            <div className="text-[8px] font-bold leading-none">Your Tierbox</div>
          </div>
          
          {/* Tiers Mini-Map */}
          {tierList.slice(0, 6).map(tier => {
            const moviesInTier = tierMovies[tier.id] || []
            return (
              <div key={tier.id} className="flex h-7 w-full border-t border-white/10 bg-slate-900/50">
                <div
                  className="flex w-12 shrink-0 items-center justify-center text-[6px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                  style={{
                    background: `linear-gradient(180deg, ${tier.color}, ${tier.color}dd)`
                  }}
                >
                  <span className="truncate px-1 uppercase drop-shadow-md">{tier.label}</span>
                </div>
                <div className="flex flex-1 items-center gap-1 overflow-hidden bg-white/5 px-1 py-0.5">
                  {moviesInTier.slice(0, 9).map(m => (
                    <img
                      key={m.tmdbId}
                      src={m.posterPath ? `https://image.tmdb.org/t/p/w92${m.posterPath}` : ''}
                      alt=""
                      className="h-5 w-[14px] shrink-0 rounded-[2px] object-cover shadow-sm"
                    />
                  ))}
                  {moviesInTier.length > 9 && (
                    <span className="text-[7px] font-semibold text-white/50">+{moviesInTier.length - 9}</span>
                  )}
                </div>
              </div>
            )
          })}
          
          {/* Overflow Indicator */}
          {tierList.length > 6 && (
            <div className="flex h-4 items-center justify-center border-t border-white/10 bg-white/5 text-[7px] font-semibold text-white/40">
              +{tierList.length - 6} more tiers
            </div>
          )}
        </div>
        {/* ----------------------------------- */}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => onSharePromptChoice?.(true)}
            className="flex-1 rounded-lg bg-amber-400 px-4 py-3 font-semibold text-slate-950 transition hover:bg-amber-300"
          >
            Download It
          </button>

          <button
            type="button"
            onClick={() => onSharePromptChoice?.(false)}
            className="flex-1 rounded-lg border border-amber-400/20 bg-black/20 px-4 py-3 font-semibold text-amber-100 transition hover:bg-black/40"
          >
            Maybe Later
          </button>
        </div>
      </div>
    </div>

  </div>
)}
      <FilmMailPreviewModal
        open={filmMailPreviewOpen}
        recommendation={filmMailSurface?.recommendation}
        fallbackRecommendation={filmMailPreviewFallbackRecommendation}
        loading={filmMailLoading}
        error={filmMailError}
        mailboxCount={filmMailSurface?.mailboxCount || 0}
        onBrowseMailbox={onOpenMailbox}
        onPassForward={onOpenPassForward}
        onClose={onClosePreview}
      />

      <FilmMailPassModal
        open={filmMailPassOpen}
        selectedMovie={filmMailSelectedMovie}
        message={filmMailMessage}
        onMessageChange={onFilmMailMessageChange}
        onClose={onClosePassForward}
        onSubmit={onFilmMailSubmit}
        submitDisabled={!filmMailSelectedMovie || !filmMailMessage.trim()}
        submitting={filmMailSubmitting}
        warningText="You may update this recommendation later. Only your latest recommendation for this month/year will be kept."
        onClearMovie={onClearFilmMailMovie}
        error={filmMailPassError}
        replacementRecommendation={filmMailSurface?.currentRecommendation}
        replacementMatchesCurrentSlot={replacementMatchesCurrentSlot}
      />

      <FilmMailMailboxModal
        open={filmMailMailboxOpen}
        items={filmMailMailboxItems}
        index={filmMailMailboxIndex}
        onPrev={onMailboxPrev}
        onNext={onMailboxNext}
        onClose={onCloseMailbox}
        error={filmMailMailboxError}
      />
    </div>
  )
}