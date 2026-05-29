import {
  DndContext, DragOverlay, PointerSensor, TouchSensor,
  useSensor, useSensors, pointerWithin, rectIntersection,
} from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useEffect, useRef, useState } from 'react'
import { useTierStore } from '../../store/tierStore'
import TierRow from './TierRow'
import UnrankedPool from './UnrankedPool'
import MoviePoster from './MoviePoster'
import { useMobile } from '../../hooks/useMobile'

function customCollision(args) {
  const hits = pointerWithin(args)
  return hits.length > 0 ? hits : rectIntersection(args)
}

export default function TierBoard({ onShare, onSave }) {
  const { tierList, tierMovies, unranked, moveMovie, reorderTiers, addTier, isEditing, toggleEditing } = useTierStore()
  const [activeMovie, setActiveMovie] = useState(null)
  const [showSaveButton, setShowSaveButton] = useState(false)
  const saveRevealTimerRef = useRef(null)
  const isMobile = useMobile()

  useEffect(() => () => {
    if (saveRevealTimerRef.current) {
      clearTimeout(saveRevealTimerRef.current)
    }
  }, [])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } })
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
    setActiveMovie(all.find(m => m.tmdbId === active.id) || null)
  }

  function handleDragEnd({ active, over }) {
    setActiveMovie(null)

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
    if (saveRevealTimerRef.current) {
      clearTimeout(saveRevealTimerRef.current)
    }

    onShare && onShare()
    saveRevealTimerRef.current = setTimeout(() => {
      setShowSaveButton(true)
    }, 5000)
  }

  return (
    <div>
      <DndContext
        sensors={sensors}
        collisionDetection={customCollision}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={tierIds} strategy={verticalListSortingStrategy}>
          <div className="overflow-hidden rounded-2xl border border-gray-800 bg-gray-900/40 shadow-2xl shadow-black/20">
            {tierList.map(tier => (
              <TierRow key={tier.id} tier={tier} />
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
          <p className="mt-3 text-sm text-gray-400">Tap a movie, then tap a tier name to place it.</p>
        )}

        {/* Edit Tiers button placed between the tier rows and the unranked pool */}
        <div className="le-edit-controls mt-3 flex items-center justify-start">
          <button
            onClick={toggleEditing}
            className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
              isEditing
                ? 'bg-green-600 border-green-500 text-white'
                : 'border-gray-600 text-gray-300 hover:text-white hover:border-gray-400'
            }`}
          >
            {isEditing ? '✓ Done' : '✏️ Edit Tiers'}
          </button>
        </div>

        <div className="unranked-pool">
          <UnrankedPool movies={unranked} />
        </div>

        {/* Share and save buttons below the pool */}
        <div className="le-share-controls mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleShareClick}
            className="rounded-xl border border-sky-400 bg-sky-400/10 px-5 py-2 text-sm font-semibold text-sky-100 hover:bg-sky-400/20"
          >
            Share
          </button>
          {showSaveButton && (
            <button
              type="button"
              onClick={() => onSave && onSave()}
              className="rounded-xl border border-white/15 bg-white/5 px-5 py-2 text-sm font-semibold text-slate-100 hover:bg-white/10"
            >
              Save image
            </button>
          )}
        </div>

        <DragOverlay>
          {activeMovie && <MoviePoster movie={activeMovie} isOverlay />}
        </DragOverlay>
      </DndContext>
    </div>
  )
}