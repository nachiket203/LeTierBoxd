import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, horizontalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import MoviePoster from './MoviePoster'
import { useTierStore } from '../../store/tierStore'
import { useMobile } from '../../hooks/useMobile'

const PRESET_COLORS = [
  '#ef4444','#f97316','#eab308','#22c55e',
  '#3b82f6','#8b5cf6','#ec4899','#6b7280','#ffffff',
]

function SortablePoster({ movie, disabled }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: movie.tmdbId, disabled })

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1,
      }}
      {...attributes}
      {...listeners}
    >
      <MoviePoster movie={movie} />
    </div>
  )
}

function ColorPicker({ tierId, onClose }) {
  const { changeTierColor } = useTierStore()
  return (
    <div className="absolute left-0 top-full mt-1 z-50 bg-gray-900 border border-gray-700 rounded p-2 flex flex-wrap gap-1 w-24">
      {PRESET_COLORS.map(color => (
        <button
          key={color}
          onClick={() => { changeTierColor(tierId, color); onClose() }}
          className="w-6 h-6 rounded border-2 border-transparent hover:border-white"
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  )
}

export default function TierRow({ tier }) {
  const {
    tierMovies,
    selectedMovieId,
    placeSelected,
    renameTier,
    removeTier,
    isEditing,
  } = useTierStore()
  const movies = tierMovies[tier.id] || []
  const { setNodeRef } = useDroppable({ id: tier.id })
  const isMobile = useMobile()

  const [editing, setEditing] = useState(false)
  const [labelValue, setLabelValue] = useState(tier.label)
  const [showColors, setShowColors] = useState(false)
  const [hovered, setHovered] = useState(false)

  function handleLabelBlur() {
    setEditing(false)
    if (labelValue.trim()) renameTier(tier.id, labelValue.trim())
    else setLabelValue(tier.label)
  }

  function handleRowClick() {
    if (!isEditing && isMobile && selectedMovieId) placeSelected(tier.id)
  }

  return (
    <div
      className={`flex min-h-[72px] border-b border-gray-800 relative transition-colors touch-manipulation ${
        isMobile && selectedMovieId ? 'bg-gray-800/50 cursor-pointer' : ''
      }`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => { setHovered(false); setShowColors(false) }}
      onClick={handleRowClick}
    >
      {/* Tier label — click to rename, right-click/long to pick color */}
      <div
        className="relative flex min-h-[72px] flex-shrink-0 select-none items-center justify-center text-sm font-bold text-white sm:text-base"
        style={{ width: 'clamp(92px, 20vw, 148px)', backgroundColor: tier.color }}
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
          <span className="w-full h-full flex items-center justify-center px-1 text-center leading-tight break-words">
            {tier.label}
          </span>
        )}

        {isEditing && showColors && (
          <ColorPicker
            tierId={tier.id}
            onClose={() => setShowColors(false)}
          />
        )}
      </div>

      {/* Movie drop zone */}
      <SortableContext
        items={movies.map(m => m.tmdbId)}
        strategy={horizontalListSortingStrategy}
      >
        <div
          ref={setNodeRef}
          className="flex min-h-[72px] flex-1 flex-row flex-nowrap gap-2 overflow-x-auto overflow-y-hidden p-2 sm:flex-wrap sm:overflow-x-visible"
        >
          {movies.map(movie => (
            <SortablePoster key={movie.tmdbId} movie={movie} disabled={isEditing} />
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