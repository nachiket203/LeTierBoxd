import { useEffect, useRef, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, rectSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import MoviePoster from './MoviePoster'
import { useTierStore } from '../../store/tierStore'
import { useMobile } from '../../hooks/useMobile'

const PRESET_COLORS = [
  '#ef4444','#f97316','#eab308','#22c55e',
  '#3b82f6','#8b5cf6','#ec4899','#6b7280','#ffffff',
]

const MAX_POSTERS_PER_ROW = 10

function SortablePoster({ movie, disabled, hiddenMovieId }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: movie.tmdbId, disabled })
  const isHidden = hiddenMovieId === movie.tmdbId

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isHidden ? 0 : (isDragging ? 0.3 : 1),
        scale: isHidden ? 0.82 : 1,
      }}
      className={isHidden ? 'pointer-events-none' : ''}
      {...attributes}
      {...listeners}
    >
      <MoviePoster movie={movie} />
    </div>
  )
}

function ColorPicker({ tierId, currentColor, onClose }) {
  const { changeTierColor } = useTierStore()
  return (
    <div className="absolute left-full top-0 z-50 ml-2 flex w-48 flex-wrap gap-2 rounded-xl border border-gray-700 bg-gray-950 p-2 shadow-2xl shadow-black/40">
      {PRESET_COLORS.map(color => (
        <button
          key={color}
          type="button"
          onClick={() => { changeTierColor(tierId, color); onClose() }}
          className="h-7 w-7 rounded-md border border-white/10 hover:border-white/70"
          style={{ backgroundColor: color }}
        />
      ))}
      <div className="mt-2 flex items-center gap-2 border-t border-white/10 pt-2">
        <input
          type="color"
          value={currentColor}
          onChange={(e) => changeTierColor(tierId, e.target.value)}
          className="h-8 w-10 cursor-pointer rounded border border-white/10 bg-transparent p-0"
        />
        <button
          type="button"
          onClick={onClose}
          className="flex-1 rounded-lg border border-white/10 px-2 py-1 text-xs font-semibold text-gray-200 hover:bg-white/10"
        >
          Done
        </button>
      </div>
    </div>
  )
}

export default function TierRow({ tier, hiddenMovieId }) {
  const {
    tierMovies,
    selectedMovieId,
    placeSelected,
    placeSelectedAt,
    renameTier,
    removeTier,
    unranked,
    selectMovie,     // <-- ADDED
    moveMovie,
    isEditing,
  } = useTierStore()
  const movies = tierMovies[tier.id] || []
  const { setNodeRef, isOver } = useDroppable({ id: tier.id })
  const {
    attributes,
    listeners,
    setNodeRef: setSortableRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: tier.id, disabled: !isEditing })
  const isMobile = useMobile()
  const paletteRef = useRef(null)

  const [editing, setEditing] = useState(false)
  const [labelValue, setLabelValue] = useState(tier.label)
  const [showColors, setShowColors] = useState(false)
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    setLabelValue(tier.label)
  }, [tier.label])

  useEffect(() => {
    function handlePointerDown(event) {
      if (!showColors) return
      if (paletteRef.current && !paletteRef.current.contains(event.target)) {
        setShowColors(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => window.removeEventListener('pointerdown', handlePointerDown)
  }, [showColors])

  function handleLabelBlur() {
    setEditing(false)
    if (labelValue.trim()) renameTier(tier.id, labelValue.trim())
    else setLabelValue(tier.label)
  }

  function handleRowClick(e) {
    if (!isEditing && isMobile && selectedMovieId) {
      e.stopPropagation()

      // 1. Find exactly where the movie is currently sitting
      let sourceTier = unranked?.find(m => m.tmdbId === selectedMovieId) ? 'unranked' : null
      if (!sourceTier) {
        sourceTier = Object.keys(tierMovies || {}).find(t => (tierMovies[t] || []).find(m => m.tmdbId === selectedMovieId))
      }

      if (!sourceTier) return

      try {
        const el = e.target && e.target.closest && e.target.closest('[data-movie-id]')
        if (el) {
          const idAttr = el.getAttribute('data-movie-id')
          const beforeId = idAttr ? Number(idAttr) : null
          const idx = movies.findIndex(m => m.tmdbId === beforeId)
          
          if (idx >= 0) {
            // 2a. Safely move it to the specific index
            moveMovie(selectedMovieId, sourceTier, tier.id, idx)
            selectMovie(null)
            return
          }
        }
      } catch {}

      // 2b. Safely move to the end of the tier
      moveMovie(selectedMovieId, sourceTier, tier.id, movies.length)
      selectMovie(null)
    }
  }

  return (
    <div
      ref={setSortableRef}
      data-tier-row={tier.id}
      className={`flex min-h-[72px] border-b border-gray-800 relative transition-colors touch-manipulation ${
        isMobile && selectedMovieId ? 'bg-gray-800/50 cursor-pointer' : ''
      }`}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.7 : 1,
        zIndex: isDragging ? 20 : 0,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={handleRowClick}
    >
      {/* Tier label — click to rename, right-click/long to pick color */}
      <div
        className={`relative flex min-h-[72px] flex-shrink-0 select-none items-center justify-center text-sm font-bold text-white sm:text-base ${isEditing ? 'overflow-visible' : ''}`}
        style={{
  width: 'clamp(92px, 20vw, 148px)',
  background: `linear-gradient(
    180deg,
    ${tier.color},
    ${tier.color}dd
  )`,
  boxShadow:
    'inset 0 1px 0 rgba(255,255,255,.15), inset 0 -1px 0 rgba(0,0,0,.2)',
}}
      >
        {isEditing && editing ? (
          <input
            autoFocus
            value={labelValue}
            onChange={e => setLabelValue(e.target.value)}
            onBlur={handleLabelBlur}
            onKeyDown={e => e.key === 'Enter' && handleLabelBlur()}
            maxLength={32}
            className="w-full bg-transparent px-1 text-center text-white text-sm font-bold outline-none sm:text-base"
            onClick={e => e.stopPropagation()}
          />
        ) : isEditing ? (
          <span
            onDoubleClick={e => { e.stopPropagation(); setEditing(true) }}
            onClick={e => { e.stopPropagation(); setShowColors(v => !v) }}
            className="cursor-pointer w-full h-full flex items-center justify-center px-1 text-center leading-tight break-words"
            title="Click: change color · Double-click: rename"
          >
            {tier.label}
          </span>
        ) : (
          <div className="flex w-full items-center justify-center gap-2 px-1 text-center leading-tight break-words">
            <span
  className="px-2 text-center font-black uppercase tracking-wider"
  style={{
    textShadow: '0 2px 6px rgba(0,0,0,.35)',
  }}
>
  {tier.label}
</span>
          </div>
        )}

        {isEditing && showColors && (
          <div ref={paletteRef}>
            <ColorPicker tierId={tier.id} currentColor={tier.color} onClose={() => setShowColors(false)} />
          </div>
        )}

        {isEditing && !editing && (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            className="absolute left-1 top-1/2 -translate-y-1/2 cursor-grab rounded-md border border-white/10 bg-black/15 px-1.5 py-0.5 text-xs text-white/80 active:cursor-grabbing"
            title="Drag to reorder tier"
          >
            ⠿
          </button>
        )}
      </div>

      {/* Movie drop zone */}
      <SortableContext
  items={movies.map(m => m.tmdbId)}
  strategy={rectSortingStrategy}
>
       <div
  ref={setNodeRef}
  data-tier-track={tier.id}
  className={`flex min-h-[72px] flex-row gap-2 p-2 overflow-y-hidden
    flex-1 min-w-0 flex-nowrap overflow-x-auto
    sm:flex-wrap sm:overflow-x-visible
    ${isOver ? 'bg-white/5' : ''}`}
>
          {movies.map(movie => (
            <SortablePoster key={movie.tmdbId} movie={movie} disabled={isEditing} hiddenMovieId={hiddenMovieId} />
          ))}
        </div>
      </SortableContext>

      {/* Remove tier button */}
      {isEditing && (hovered || isMobile) && (
        <button
          onClick={e => { e.stopPropagation(); removeTier(tier.id) }}
          className="absolute right-1 top-1 text-gray-500 hover:text-red-400 text-xs px-1"
          title="Remove tier"
        >
          ✕
        </button>
      )}
    </div>
  )
}