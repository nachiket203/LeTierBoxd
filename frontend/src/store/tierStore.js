import { create } from 'zustand'
import { arrayMove } from '@dnd-kit/sortable'

const TIER_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899']

function buildTierList(labels) {
  return labels.map((label, index) => ({
    id: `tier-${index + 1}`,
    label,
    color: TIER_COLORS[index % TIER_COLORS.length],
  }))
}

const DEFAULT_TIERS = buildTierList(['S', 'A', 'B', 'C', 'D'])

function getList(state, id) {
  return id === 'unranked' ? state.unranked : (state.tierMovies[id] || [])
}

export const useTierStore = create((set) => ({
  isEditing: false,
  toggleEditing: () => set((state) => ({ isEditing: !state.isEditing })),
  showRatings: false, // Default to false for more fun!
  toggleRatings: () => set((state) => ({ showRatings: !state.showRatings })),
  tierList: DEFAULT_TIERS,
  tierMovies: Object.fromEntries(DEFAULT_TIERS.map(t => [t.id, []])),
  unranked: [],
  isLoading: false,
  error: null,
  selectedMovieId: null,

  initMovies: (movies) =>
    set((state) => ({
      tierMovies: Object.fromEntries(state.tierList.map(t => [t.id, []])),
      unranked: movies,
      error: null,
      selectedMovieId: null,
    })),

  appendMovies: (movies) =>
    set((state) => {
      const seenIds = new Set(state.unranked.map((movie) => movie.tmdbId))
      const freshMovies = movies.filter((movie) => !seenIds.has(movie.tmdbId))

      if (freshMovies.length === 0) {
        return state
      }

      return {
        unranked: [...state.unranked, ...freshMovies],
        error: null,
      }
    }),

  applyTemplate: (labels, options = {}) =>
    set((state) => {
      const tierList = buildTierList(labels)

      if (!options.preserveBoard) {
        return {
          isEditing: false,
          tierList,
          tierMovies: Object.fromEntries(tierList.map(t => [t.id, []])),
          selectedMovieId: null,
        }
      }

      const nextTierMovies = Object.fromEntries(
        tierList.map((tier, index) => {
          const previousTier = state.tierList[index]
          const previousMovies = previousTier ? state.tierMovies[previousTier.id] || [] : []
          return [tier.id, [...previousMovies] ]
        })
      )

      const overflowMovies = state.tierList
        .slice(tierList.length)
        .flatMap((tier) => state.tierMovies[tier.id] || [])

      return {
        isEditing: false,
        tierList,
        tierMovies: nextTierMovies,
        unranked: [...state.unranked, ...overflowMovies],
        selectedMovieId: null,
      }
    }),

  resetBoard: () =>
    set({
      isEditing: false,
      tierList: DEFAULT_TIERS,
      tierMovies: Object.fromEntries(DEFAULT_TIERS.map(t => [t.id, []])),
      unranked: [],
      selectedMovieId: null,
      error: null,
    }),

  addTier: () =>
    set((state) => {
      const id = `tier-${Date.now()}`
      return {
        tierList: [...state.tierList, { id, label: 'New', color: '#6b7280' }],
        tierMovies: { ...state.tierMovies, [id]: [] },
      }
    }),

  removeTier: (tierId) =>
    set((state) => {
      const movies = state.tierMovies[tierId] || []
      const newTierMovies = { ...state.tierMovies }
      delete newTierMovies[tierId]
      return {
        tierList: state.tierList.filter(t => t.id !== tierId),
        tierMovies: newTierMovies,
        unranked: [...state.unranked, ...movies],
      }
    }),

  reorderTiers: (activeTierId, overTierId) =>
    set((state) => {
      const oldIndex = state.tierList.findIndex((tier) => tier.id === activeTierId)
      const newIndex = state.tierList.findIndex((tier) => tier.id === overTierId)

      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
        return state
      }

      return {
        tierList: arrayMove(state.tierList, oldIndex, newIndex),
      }
    }),

  renameTier: (tierId, label) =>
    set((state) => ({
      tierList: state.tierList.map(t => t.id === tierId ? { ...t, label } : t),
    })),

  changeTierColor: (tierId, color) =>
    set((state) => ({
      tierList: state.tierList.map(t => t.id === tierId ? { ...t, color } : t),
    })),

  selectMovie: (movieId) =>
    set((state) => ({
      selectedMovieId: state.selectedMovieId === movieId ? null : movieId,
    })),

  placeSelected: (toId) =>
    set((state) => {
      const { selectedMovieId, tierMovies, unranked, tierList } = state
      if (!selectedMovieId) return state

      let from = null
      if (unranked.find(m => m.tmdbId === selectedMovieId)) {
        from = 'unranked'
      } else {
        for (const t of tierList) {
          if (tierMovies[t.id]?.find(m => m.tmdbId === selectedMovieId)) {
            from = t.id
            break
          }
        }
      }

      if (!from || from === toId) return { ...state, selectedMovieId: null }

      const fromList = getList(state, from)
      const movie = fromList.find(m => m.tmdbId === selectedMovieId)
      const newFrom = fromList.filter(m => m.tmdbId !== selectedMovieId)
      const toList = getList(state, toId)

      return {
        ...state,
        unranked: from === 'unranked' ? newFrom : toId === 'unranked' ? [...unranked, movie] : unranked,
        tierMovies: {
          ...tierMovies,
          ...(from !== 'unranked' ? { [from]: newFrom } : {}),
          ...(toId !== 'unranked' ? { [toId]: [...toList, movie] } : {}),
        },
        selectedMovieId: null,
      }
    }),

  // Place the selected movie into `toId` before the movie with tmdbId `beforeMovieId`.
  // If `beforeMovieId` is not found, append to the end.
  placeSelectedAt: (toId, beforeMovieId) =>
    set((state) => {
      const { selectedMovieId, tierMovies, unranked, tierList } = state
      if (!selectedMovieId) return state

      let from = null
      if (unranked.find(m => m.tmdbId === selectedMovieId)) {
        from = 'unranked'
      } else {
        for (const t of tierList) {
          if (tierMovies[t.id]?.find(m => m.tmdbId === selectedMovieId)) {
            from = t.id
            break
          }
        }
      }

      if (!from || from === toId) return { ...state, selectedMovieId: null }

      const fromList = getList(state, from)
      const movie = fromList.find(m => m.tmdbId === selectedMovieId)
      const newFrom = fromList.filter(m => m.tmdbId !== selectedMovieId)
      const toList = [...getList(state, toId)]

      // find the index to insert before
      const beforeIndex = beforeMovieId ? toList.findIndex(m => m.tmdbId === beforeMovieId) : -1
      const insertAt = beforeIndex >= 0 ? beforeIndex : toList.length

      toList.splice(insertAt, 0, movie)

      return {
        ...state,
        unranked:
          from === 'unranked' ? newFrom
          : toId === 'unranked' ? toList
          : state.unranked,
        tierMovies: {
          ...state.tierMovies,
          ...(from !== 'unranked' ? { [from]: newFrom } : {}),
          ...(toId !== 'unranked' ? { [toId]: toList } : {}),
        },
        selectedMovieId: null,
      }
    }),

  moveMovie: (movieId, from, to, toIndex) =>
    set((state) => {
      const fromList = [...getList(state, from)]
      const movie = fromList.find(m => m.tmdbId === movieId)
      if (!movie) return state

      if (from === to) {
        const oldIndex = fromList.findIndex(m => m.tmdbId === movieId)
        const idx = toIndex === -1 ? fromList.length - 1 : toIndex
        const sorted = arrayMove(fromList, oldIndex, idx)
        return {
          ...state,
          unranked: from === 'unranked' ? sorted : state.unranked,
          tierMovies: from !== 'unranked' ? { ...state.tierMovies, [from]: sorted } : state.tierMovies,
        }
      }

      const newFrom = fromList.filter(m => m.tmdbId !== movieId)
      const toList = [...getList(state, to)]
      toList.splice(toIndex === -1 ? toList.length : toIndex, 0, movie)

      return {
        ...state,
        unranked:
          from === 'unranked' ? newFrom
          : to === 'unranked' ? toList
          : state.unranked,
        tierMovies: {
          ...state.tierMovies,
          ...(from !== 'unranked' ? { [from]: newFrom } : {}),
          ...(to !== 'unranked' ? { [to]: toList } : {}),
        },
      }
    }),

  setLoading: (val) => set({ isLoading: val }),
  setError: (msg) => set({ error: msg }),
}))