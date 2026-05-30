import {
  DndContext, DragOverlay, PointerSensor, TouchSensor,
  useSensor, useSensors, pointerWithin, rectIntersection,
} from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useState } from 'react'
import { useTierStore } from '../../store/tierStore'
import TierRow from './TierRow'
import UnrankedPool from './UnrankedPool'
import MoviePoster from './MoviePoster'
import { useMobile } from '../../hooks/useMobile'

function customCollision(args) {
  const hits = pointerWithin(args)
  return hits.length > 0 ? hits : rectIntersection(args)
}

export default function TierBoard({ onShare, onSwitchTemplates, shareMessage, sharePromptOpen, onSharePromptChoice }) {
  const { tierList, tierMovies, unranked, moveMovie, reorderTiers, addTier, isEditing, toggleEditing } = useTierStore()
  const [activeMovie, setActiveMovie] = useState(null)
  const isMobile = useMobile()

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
    onShare && onShare()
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

        <div className="le-edit-controls mt-3 flex flex-wrap items-center justify-start gap-3">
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
          <button
            type="button"
            onClick={onSwitchTemplates}
            className="min-h-11 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
          >
            Switch templates
          </button>
        </div>

        <div className="unranked-pool">
          <UnrankedPool movies={unranked} />
        </div>

        <div className="le-share-controls mt-4 flex flex-col items-center gap-2">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleShareClick}
              className="rounded-xl border border-sky-400 bg-sky-400/10 px-5 py-2 text-sm font-semibold text-sky-100 hover:bg-sky-400/20"
            >
              Share your Tierbox!
            </button>
          </div>
          {shareMessage && (
            <p className="max-w-md text-center text-xs leading-5 text-emerald-100/90">
              {shareMessage}
            </p>
          )}

          {sharePromptOpen && (
            <div className="mt-1 w-full max-w-lg rounded-[1.4rem] border border-white/10 bg-slate-950/90 p-4 shadow-2xl shadow-black/30 ring-1 ring-white/5 backdrop-blur">
              <p className="text-center text-sm font-medium text-white">
                Download the Tierbox image as well, would you kindly?
              </p>
              <div className="mt-3 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onSharePromptChoice?.(true)}
                  className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
                >
                  Yes, please
                </button>
                <button
                  type="button"
                  onClick={() => onSharePromptChoice?.(false)}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
                >
                  No thanks
                </button>
              </div>
            </div>
          )}
        </div>

        <DragOverlay>
          {activeMovie && <MoviePoster movie={activeMovie} isOverlay />}
        </DragOverlay>
      </DndContext>
    </div>
  )
}