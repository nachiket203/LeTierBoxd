import { useEffect, useRef, useState } from 'react'
import { streamTierList } from './lib/api'
import { useTierStore } from './store/tierStore'
import TierBoard from './components/TierBoard/TierBoard'

const TEMPLATE_CHOICES = [
  {
    id: 'classic',
    label: 'Classic',
    description: 'The standard tier list setup.',
    tiers: ['S', 'A', 'B', 'C', 'D'],
  },
  {
    id: 'absolute-cinema',
    label: 'Absolute Cinema',
    description: 'From masterpiece to regrettable watch.',
    tiers: ['Absolute Cinema', 'Must Watch', 'Mid', 'Who Wants This', 'Abysmal Dogshit'],
  },
  {
    id: 'kinophile',
    label: 'Kinophile',
    description: 'For the film-bro spectrum.',
    tiers: ['Kino', 'Cinema', 'Watchable', 'Forgettable', 'Delete This'],
  },
  {
    id: 'theatre-experience',
    label: 'Theatre Experience',
    description: 'Big-screen reaction based tiers.',
    tiers: ['Standing Ovation', 'Crowd Went Wild', 'Good Popcorn Flick', 'Wait for Streaming', 'Walked Out'],
  },
  {
    id: 'letterboxd-user',
    label: 'Letterboxd User',
    description: 'Diary-energy ranking set.',
    tiers: ['Four Favourites', 'Instant 5-star', 'Good Enough', 'Logged and Forgotten', 'Ashamed to Log'],
  },
  {
    id: 'underrated-overrated',
    label: 'Underrated <-> Overrated',
    description: 'Three-way takes on reputation.',
    tiers: ['Underrated', 'Properly Rated', 'Overrated'],
  },
  {
    id: 'custom',
    label: 'Custom',
    description: 'Editable starter tiers.',
    tiers: ['Edit Me 1', 'Edit Me 2', 'Edit Me 3', 'Edit Me 4', 'Edit Me 5'],
  },
]

const REGULAR_TEMPLATES = TEMPLATE_CHOICES.filter((template) => template.id !== 'custom')
const CUSTOM_TEMPLATE = TEMPLATE_CHOICES.find((template) => template.id === 'custom')

const TEMPLATE_PALETTES = {
  classic: ['from-amber-500', 'to-orange-500'],
  'absolute-cinema': ['from-sky-500', 'to-indigo-600'],
  kinophile: ['from-rose-400', 'to-pink-500'],
  'theatre-experience': ['from-emerald-400', 'to-teal-500'],
  'letterboxd-user': ['from-violet-500', 'to-fuchsia-500'],
  'underrated-overrated': ['from-yellow-400', 'to-orange-500'],
  custom: ['from-slate-500', 'to-slate-700'],
}

const TEMPLATE_BACKGROUNDS = {
  classic: '/classic.png',
  'absolute-cinema': '/absolute_cinema.png',
  kinophile: '/kino.jpg',
  'theatre-experience': '/theatre.jpg',
  'letterboxd-user': '/lb.png',
  'underrated-overrated': '/underrated-overrated.jpg',
  custom: '/custom.jpg',
}

const BOARD_STORAGE_KEY = 'letierboxd.board.v1'

function readSavedBoardState() {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.localStorage.getItem(BOARD_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

function writeSavedBoardState(snapshot) {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    // Ignore quota/privacy errors.
  }
}

function clearSavedBoardState() {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.removeItem(BOARD_STORAGE_KEY)
  } catch {
    // Ignore storage errors.
  }
}

function getScreenPath(screen) {
  if (screen === 'template') return '/template'
  if (screen === 'board') return '/board'
  return '/'
}

function getScreenFromPathname(pathname) {
  if (pathname === '/template') return 'template'
  if (pathname === '/board') return 'board'
  return 'home'
}

function humanizeSlug(value) {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function extractListNameFromUrl(listUrl) {
  try {
    const url = new URL(listUrl)
    const parts = url.pathname.split('/').filter(Boolean)
    const listIndex = parts.indexOf('list')

    if (listIndex >= 0 && parts[listIndex + 1]) {
      return humanizeSlug(parts[listIndex + 1])
    }
  } catch {
    // Ignore malformed URLs and fall back to a generic list label.
  }

  return 'Letterboxd List'
}

function hasBoardData(board) {
  if (!board) return false

  const hasUnranked = Array.isArray(board.unranked) && board.unranked.length > 0
  const hasTieredMovies = Array.isArray(board.tierList)
    && board.tierList.some((tier) => Array.isArray(board.tierMovies?.[tier.id]) && board.tierMovies[tier.id].length > 0)

  return hasUnranked || hasTieredMovies
}

function PageShell({ children }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#050816] text-white">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-[-8rem] top-[-8rem] h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute right-[-7rem] top-24 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="absolute bottom-[-6rem] left-1/3 h-96 w-96 rounded-full bg-fuchsia-500/10 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.08),_transparent_35%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,_rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_right,_rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:96px_96px] opacity-10" />
      </div>
      <div className="relative">{children}</div>
    </div>
  )
}

function Brand({ compact = false, homeButton = false, alignLeft = false, onClick }) {
  const content = (
    <div className={`inline-flex items-center justify-center gap-3 rounded-[1.2rem] border border-white/10 bg-white/6 shadow-xl shadow-black/30 backdrop-blur ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}>
      <img
        src="/lb.png"
        alt="Letterboxd logo"
        className={compact ? 'h-14 w-14 rounded-2xl' : 'h-16 w-16 rounded-3xl sm:h-20 sm:w-20'}
      />
      <div className={`flex flex-col items-start leading-none text-left ${compact ? 'text-xl' : 'text-xl sm:text-2xl'}`}>
        <span className="font-bold text-orange-400">Le</span>
        <span className="mt-1 font-bold text-emerald-300">Tier</span>
        <span className="mt-1 font-bold text-sky-300">Boxd</span>
      </div>
    </div>
  )

  if (homeButton) {
    return (
      <button type="button" onClick={onClick} className={`${alignLeft ? 'block cursor-pointer' : 'mx-auto block cursor-pointer'}`}>
        {content}
      </button>
    )
  }

  return content
}

function TemplateCard({ template, selected, onSelect }) {
  const palette = TEMPLATE_PALETTES[template.id] || TEMPLATE_PALETTES.custom
  const backgroundImage = TEMPLATE_BACKGROUNDS[template.id] || TEMPLATE_BACKGROUNDS.custom

  return (
    <button
      type="button"
      onClick={() => onSelect(template)}
      className={`group relative overflow-hidden rounded-[1.75rem] border p-5 text-left shadow-2xl transition-all duration-200 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-amber-300/50 ${
        selected ? 'border-white/40 ring-1 ring-white/30' : 'border-white/10'
      }`}
      aria-pressed={selected}
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${palette[0]} ${palette[1]} opacity-95`} />
      <img
        src={backgroundImage}
        alt=""
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full object-cover ${template.id === 'letterboxd-user' ? 'object-contain p-8 opacity-[0.35]' : 'opacity-[0.28]'}`}
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.22),transparent_36%)]" />
      <div className="absolute inset-0 bg-slate-950/40" />
      <div className="relative flex min-h-[220px] flex-col justify-between">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xl font-semibold text-white sm:text-2xl">{template.label}</p>
            <p className="mt-2 max-w-sm text-sm leading-6 text-white/85">{template.description}</p>
          </div>
          <div className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.3em] text-white/90">
            {template.tiers.length} tiers
          </div>
        </div>

        <div className="space-y-2 pt-6">
          {template.tiers.map((tier, index) => (
            <div key={tier} className="truncate rounded-2xl border border-white/10 bg-white/10 px-3 py-2 text-sm font-medium text-white/95 backdrop-blur">
              {index + 1}. {tier}
            </div>
          ))}
        </div>

        {selected && (
          <div className="absolute right-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-950 shadow-lg">
            Selected
          </div>
        )}
      </div>
    </button>
  )
}

function CustomTemplateCard({ template, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(template)}
      className="group relative overflow-hidden rounded-[1.75rem] border border-dashed border-white/20 bg-white/5 p-5 text-left shadow-2xl transition-all duration-200 hover:-translate-y-1 hover:border-white/35 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
    >
      <img
        src={TEMPLATE_BACKGROUNDS.custom}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover opacity-[0.28]"
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.18),transparent_32%)]" />
      <div className="absolute inset-0 bg-slate-950/45" />
      <div className="relative flex min-h-[220px] flex-col justify-between">
        <div>
          <p className="text-xl font-semibold text-white sm:text-2xl">{template.label}</p>
          <p className="mt-2 max-w-sm text-sm leading-6 text-slate-300">{template.description}</p>
        </div>

        <div className="grid gap-2 pt-6 sm:grid-cols-2">
          {template.tiers.map((tier, index) => (
            <div key={tier} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-100">
              {index + 1}. {tier}
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-amber-300/15 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
          Tap to edit the starter tier names before the board opens.
        </div>
      </div>
    </button>
  )
}

function LoadingPosterGrid() {
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
      {Array.from({ length: 16 }).map((_, index) => (
        <div
          key={index}
          className="aspect-[2/3] animate-pulse rounded-lg border border-white/10 bg-white/5"
          style={{ animationDelay: `${index * 70}ms` }}
        />
      ))}
    </div>
  )
}

function TemplateEditor({ draft, onChange, onApply, onCancel }) {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/75 p-5 shadow-2xl shadow-black/25 ring-1 ring-white/5 backdrop-blur">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-emerald-300/80">Custom template</p>
          <h3 className="mt-2 text-xl font-semibold text-white">Rename your starter tiers</h3>
        </div>
        <button type="button" onClick={onCancel} className="text-sm font-semibold text-slate-300 transition hover:text-white">
          Back to template grid
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {draft.map((tier, index) => (
          <input
            key={`custom-tier-${index}`}
            value={tier}
            onChange={(event) => onChange(index, event.target.value)}
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-amber-300/60 focus:ring-2 focus:ring-amber-300/15"
            placeholder={`Tier ${index + 1}`}
          />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400">You need at least two named tiers to continue.</p>
        <button type="button" onClick={onApply} className="rounded-2xl bg-amber-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300">
          Use custom template
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const savedSnapshot = readSavedBoardState()
  const [screen, setScreen] = useState(() => {
    if (typeof window !== 'undefined') {
      const pathScreen = getScreenFromPathname(window.location.pathname)
      if (pathScreen !== 'home') return pathScreen
    }

    return hasBoardData(savedSnapshot?.board) ? 'board' : (savedSnapshot?.screen || 'home')
  })
  const [loggedInYear, setLoggedInYear] = useState(() => savedSnapshot?.loggedInYear || String(new Date().getFullYear()))
  const [releasedInYear, setReleasedInYear] = useState(() => savedSnapshot?.releasedInYear || '')
  const [year] = useState(String(new Date().getFullYear()))
  const [exportFile, setExportFile] = useState(null)
  const [listUrl, setListUrl] = useState(() => savedSnapshot?.listUrl || '')
  const [sourceMode, setSourceMode] = useState(() => savedSnapshot?.sourceMode || 'export')
  const exportRootRef = useRef(null)
  const [selectedTemplate, setSelectedTemplate] = useState(() => savedSnapshot?.selectedTemplate || null)
  const [showCustomEditor, setShowCustomEditor] = useState(false)
  const [customTierDraft, setCustomTierDraft] = useState(CUSTOM_TEMPLATE?.tiers || [])
  const initialBoardRef = useRef(savedSnapshot?.board)
  const initialScreenRef = useRef(screen)
  const loadAbortRef = useRef(null)
  const suppressHistoryPushRef = useRef(false)
  const {
    tierList,
    tierMovies,
    unranked,
    appendMovies,
    applyTemplate,
    resetBoard,
    isLoading,
    setLoading,
    error,
    setError,
    isEditing,
    selectedMovieId,
  } = useTierStore()

  const hasMovies = unranked.length > 0 || Object.values(tierMovies).some((tier) => tier.length > 0)

  useEffect(() => {
    if (!hasBoardData(initialBoardRef.current)) {
      return
    }

    useTierStore.setState(initialBoardRef.current)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const initialPath = window.location.pathname === '/' ? getScreenPath(initialScreenRef.current) : window.location.pathname
    const initialUrl = `${window.location.origin}${initialPath}${window.location.search}${window.location.hash}`
    window.history.replaceState({ screen: initialScreenRef.current }, '', initialUrl)

    const handlePopState = (event) => {
      suppressHistoryPushRef.current = true
      setScreen(event.state?.screen || 'home')
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (suppressHistoryPushRef.current) {
      suppressHistoryPushRef.current = false
      return
    }

    if (typeof window !== 'undefined' && window.history.state?.screen !== screen) {
      window.history.pushState({ screen }, '', `${window.location.origin}${getScreenPath(screen)}${window.location.search}${window.location.hash}`)
    }

    const boardSnapshot = {
      tierList,
      tierMovies,
      unranked,
      isEditing,
      selectedMovieId,
    }

    if (!hasBoardData(boardSnapshot)) {
      return
    }

    writeSavedBoardState({
      screen,
      selectedTemplate,
      sourceMode,
      loggedInYear,
      releasedInYear,
      listUrl,
      board: boardSnapshot,
    })
  }, [screen, selectedTemplate, sourceMode, loggedInYear, releasedInYear, listUrl, tierList, tierMovies, unranked, isEditing, selectedMovieId])

  function stopActiveLoad() {
    if (loadAbortRef.current) {
      loadAbortRef.current.abort()
      loadAbortRef.current = null
    }
  }

  function handleSubmit(event) {
    event.preventDefault()

    if (sourceMode === 'export' && !exportFile) {
      setError('Choose your Letterboxd export first.')
      return
    }

    if (sourceMode === 'list' && !listUrl.trim()) {
      setError('Paste a Letterboxd list link first.')
      return
    }

    const parsedLoggedInYear = Number.parseInt(loggedInYear, 10)
    const parsedReleasedInYear = Number.parseInt(releasedInYear, 10)

    if (sourceMode === 'export' && !Number.isInteger(parsedLoggedInYear)) {
      setError('Enter the year your movies were logged in.')
      return
    }

    stopActiveLoad()
    resetBoard()
    setLoading(true)
    setError(null)
    setSelectedTemplate(null)
    setShowCustomEditor(false)
    setCustomTierDraft(CUSTOM_TEMPLATE?.tiers || [])

    const controller = new AbortController()
    loadAbortRef.current = controller

    setScreen('template')

    void (async () => {
      try {
        await streamTierList({
          year: sourceMode === 'export' ? parsedLoggedInYear : year,
          file: sourceMode === 'export' ? exportFile : null,
          listUrl: sourceMode === 'list' ? listUrl : '',
          releasedInYear: sourceMode === 'export' && Number.isInteger(parsedReleasedInYear) ? parsedReleasedInYear : null,
          signal: controller.signal,
          onMovie: (movie) => appendMovies([movie]),
          onDone: () => setLoading(false),
        })

        if (!controller.signal.aborted) {
          setLoading(false)
        }
      } catch (loadError) {
        if (controller.signal.aborted) {
          return
        }

        setLoading(false)
        setError(loadError instanceof Error ? loadError.message : 'Could not load films. Check the file and try again.')
      }
    })()
  }

  function handleTemplateSelect(template) {
    if (template.id === 'custom') {
      setSelectedTemplate(template)
      setShowCustomEditor(true)
      return
    }

    setSelectedTemplate(template)
    setShowCustomEditor(false)
    applyTemplate(template.tiers)
    setScreen('board')
  }

  function handleCustomTierChange(index, value) {
    setCustomTierDraft((current) => current.map((tier, tierIndex) => (tierIndex === index ? value : tier)))
  }

  function handleCustomTemplateApply() {
    const tiers = customTierDraft.map((tier) => tier.trim()).filter(Boolean)

    if (tiers.length < 2) {
      setError('Add at least two tier names for the custom template.')
      return
    }

    const template = {
      ...CUSTOM_TEMPLATE,
      tiers,
    }

    setSelectedTemplate(template)
    setShowCustomEditor(false)
    applyTemplate(tiers)
    setScreen('board')
  }

  function resetToHome() {
    stopActiveLoad()
    setLoading(false)
    setError(null)
    setScreen('home')
    setSelectedTemplate(null)
    setShowCustomEditor(false)
    setCustomTierDraft(CUSTOM_TEMPLATE?.tiers || [])
    setExportFile(null)
    setLoggedInYear(String(new Date().getFullYear()))
    setReleasedInYear('')
    setListUrl('')
    setSourceMode('export')
    clearSavedBoardState()
    resetBoard()
  }

  function extractUsernameFromRaw(raw) {
    if (!raw) return 'letterboxd'
    try {
      let stem = raw.replace(/\.[^/.]+$/, '')
      // remove common prefixes
      stem = stem.replace(/^(?:letterboxd|letierboxd)[-_]?/i, '')
      // remove trailing timestamp patterns like -2026-05-26-07-45-utc or -20260526
      stem = stem.replace(/(-\d{4}(?:-\d{2}){1,5}(?:-utc)?)$/i, '')
      stem = stem.replace(/(-\d{8})$/i, '')
      // strip common suffixes
      stem = stem.replace(/[_\- ]*(export|backup|zip)$/i, '')
      stem = stem.trim()
      if (!stem) return 'letterboxd'
      // If still contains separators, take the first meaningful chunk
      const parts = stem.split(/[_. -]+/).filter(Boolean)
      return (parts[0] || stem).slice(0, 32)
    } catch {
      return 'letterboxd'
    }
  }

  function buildExportFileName() {
    const sourceLabel = sourceMode === 'list'
      ? extractListNameFromUrl(listUrl)
      : extractUsernameFromRaw(exportFile?.name || 'letterboxd')
    const y = sourceMode === 'export' ? (loggedInYear || String(new Date().getFullYear())) : (year || String(new Date().getFullYear()))
    return `${sourceLabel.replace(/\s+/g, '-').toLowerCase()}-letierboxd-${y}.png`
  }

  async function buildBoardImageBlob() {
    if (!exportRootRef.current) return null

    const { toBlob } = await import('html-to-image')

    const root = exportRootRef.current
    const container = root.querySelector('.le-tierboard-export-surface') || root

    const boardClone = container.cloneNode(true)
    const sourceLabel = sourceMode === 'list'
      ? extractListNameFromUrl(listUrl)
      : extractUsernameFromRaw(exportFile?.name || 'letterboxd')
    const header = document.createElement('div')
    header.className = 'le-export-header'
    header.style.cssText = 'display:flex;align-items:center;gap:12px;padding:12px 18px;color:white;'
    const logo = document.createElement('img')
    logo.src = '/lb.png'
    logo.alt = 'LeTierBoxd'
    logo.style.cssText = 'width:48px;height:48px;object-fit:contain;border-radius:8px;'
    const title = document.createElement('div')
    title.style.cssText = 'font-weight:700;font-size:18px'
    title.textContent = sourceMode === 'list'
      ? sourceLabel
      : `${sourceLabel}'s Letierboxd ${loggedInYear}`
    header.appendChild(logo)
    header.appendChild(title)

    const wrapper = document.createElement('div')
    wrapper.appendChild(header)
    wrapper.appendChild(boardClone)
    const clone = wrapper

    try {
      clone.style.width = '1460px'
      clone.style.maxWidth = '1460px'
      clone.style.margin = '0 auto'
      clone.style.boxSizing = 'border-box'
      clone.style.backgroundColor = '#050816'
      clone.style.padding = '18px'
      clone.style.overflow = 'hidden'
      header.style.marginBottom = '12px'
      boardClone.style.width = '100%'
      boardClone.style.maxWidth = '100%'

      const rowSelectors = '[class*="overflow-x-auto"], [class*="flex-nowrap"], [class*="sm:flex-wrap"]'
      const rows = boardClone.querySelectorAll(rowSelectors)
      rows.forEach(r => {
        r.style.flexWrap = 'wrap'
        r.style.overflowX = 'visible'
        r.style.justifyContent = 'flex-start'
        r.style.alignItems = 'flex-start'
        r.style.gap = '8px'
      })

      const posters = boardClone.querySelectorAll('.movie-poster')
      posters.forEach(p => {
        p.style.width = '112px'
      })
    } catch {
      // ignore styling failures
    }

    try {
      const classSelectors = ['.le-edit-controls', '.le-share-controls', '.edit-controls', '.edit-tiers', '.tier-edit-button', '.tier-controls', '.unranked-pool', '.UnrankedPool', '.unranked', '.unranked-container']
      clone.querySelectorAll(classSelectors.join(',')).forEach(n => n.remove())

      const badTextRegex = /(edit tiers|^edit$|unranked|export board|^export$|share board|^share$)/i
      Array.from(clone.querySelectorAll('button, a')).forEach((el) => {
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim()
        if (text && badTextRegex.test(text)) el.remove()
        try {
          const aria = (el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title'))) || ''
          if (aria && badTextRegex.test(aria.trim())) el.remove()
        } catch {
          // ignore inaccessible aria/title values
        }
      })

      Array.from(clone.querySelectorAll('p, span')).forEach((el) => {
        const text = (el.textContent || '').trim()
        if (text && /\b(unranked|edit tiers|edit)\b/i.test(text)) el.remove()
      })
    } catch {
      // non-fatal
    }

    const offscreen = document.createElement('div')
    offscreen.style.position = 'fixed'
    offscreen.style.left = '-9999px'
    offscreen.style.top = '0'
    offscreen.style.opacity = '0'
    offscreen.style.pointerEvents = 'none'
    offscreen.appendChild(clone)
    document.body.appendChild(offscreen)

    const inlineRestore = await (async () => {
      const imgs = Array.from(clone.querySelectorAll('img'))
      const replaced = []
      await Promise.all(imgs.map(async (img) => {
        try {
          const src = img.src
          if (!src || src.startsWith('data:')) return
          const res = await fetch(src, { mode: 'cors', cache: 'force-cache' })
          if (!res.ok) return
          const blob = await res.blob()
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onloadend = () => resolve(reader.result)
            reader.onerror = reject
            reader.readAsDataURL(blob)
          })
          replaced.push({ img, orig: src })
          img.src = dataUrl
        } catch { /* ignore */ }
      }))
      return () => replaced.forEach(({ img, orig }) => { img.src = orig })
    })()

    try {
      return await toBlob(clone, { cacheBust: true, pixelRatio: 2, backgroundColor: '#050816' })
    } finally {
      inlineRestore && inlineRestore()
      document.body.removeChild(offscreen)
    }
  }

  async function downloadBoardImage() {
    const blob = await buildBoardImageBlob()
    if (!blob) {
      throw new Error('Could not generate the board image.')
    }

    const filename = buildExportFileName()
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })

    const link = document.createElement('a')
    link.href = dataUrl
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  async function handleShareBoard() {
    try {
      const sourceLabel = sourceMode === 'list'
        ? extractListNameFromUrl(listUrl)
        : extractUsernameFromRaw(exportFile?.name || 'letterboxd')
      const caption = `Made with Letierboxd: https://letierboxd.vercel.app/`
      const filename = buildExportFileName()
      const blob = await buildBoardImageBlob()

      if (!blob) {
        throw new Error('Could not generate the share image.')
      }

      if (typeof navigator !== 'undefined' && navigator.share) {
        const file = new File([blob], filename, { type: 'image/png' })
        const shareData = {
          title: sourceMode === 'list' ? sourceLabel : `${sourceLabel}'s Letierboxd`,
          text: caption,
          files: [file],
        }

        if (navigator.canShare?.(shareData)) {
          await navigator.share(shareData)
          return
        }
      }

      await downloadBoardImage()

    } catch (err) {
      console.error('Export failed', err)
    }
  }

  async function handleSaveBoard() {
    try {
      await downloadBoardImage()
    } catch (err) {
      console.error('Save failed', err)
    }
  }

  if (screen === 'template') {
    return (
      <PageShell>
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
          <header className="flex flex-col items-center gap-4 text-center">
            <Brand compact homeButton onClick={resetToHome} />
            <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-slate-300 backdrop-blur">
              Pick a board style
            </div>
          </header>

          <section className="mt-8 rounded-[2rem] border border-white/10 bg-slate-950/70 p-6 shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur sm:p-8">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.35em] text-emerald-300/80">Templates</p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Choose the language your tier board should speak.
              </h1>
              <p className="mt-4 text-base leading-7 text-slate-300 sm:text-lg">
                Pick a template now and the board will open immediately. The posters will keep streaming into the pool as they resolve.
              </p>
            </div>
          </section>

          <section className="mt-8">
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {REGULAR_TEMPLATES.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  selected={selectedTemplate?.id === template.id}
                  onSelect={handleTemplateSelect}
                />
              ))}

              {CUSTOM_TEMPLATE && (
                <CustomTemplateCard
                  template={CUSTOM_TEMPLATE}
                  onSelect={handleTemplateSelect}
                />
              )}
            </div>

            {showCustomEditor && (
              <div className="mt-6">
                <TemplateEditor
                  draft={customTierDraft}
                  onChange={handleCustomTierChange}
                  onApply={handleCustomTemplateApply}
                  onCancel={() => setShowCustomEditor(false)}
                />
              </div>
            )}
          </section>
        </div>
      </PageShell>
    )
  }

  if (screen === 'board') {
    return (
      <PageShell>
        <div className="mx-auto max-w-6xl px-4 pt-0 pb-6 sm:px-6 sm:pt-1 sm:pb-8 lg:px-8">
          <div ref={exportRootRef}>
            <header className="mb-3 grid grid-cols-1 items-center sm:mb-4">
              <div className="flex justify-center">
                <Brand compact homeButton onClick={resetToHome} />
              </div>
            </header>

              {hasMovies ? (
              <div className="le-tierboard-export-surface">
                <TierBoard templateId={selectedTemplate} onBack={resetToHome} onShare={handleShareBoard} onSave={handleSaveBoard} />
              </div>
            ) : (
            <div className="rounded-[2rem] border border-white/10 bg-slate-950/70 p-8 text-center text-slate-300 shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur">
              <p className="text-lg font-semibold text-white">Loading the board...</p>
              <p className="mt-2 text-sm leading-6">The first posters will appear here as they finish loading.</p>
              <div className="mt-6">
                <LoadingPosterGrid />
              </div>
            </div>
          )}
          </div>

        </div>
      </PageShell>
    )
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <header className="mb-6 text-center sm:mb-8">
          <Brand />
        </header>

        <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/75 p-5 shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur sm:p-6">
          <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.35em] text-emerald-300/80">Choose your source</p>
              <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Turn your Letterboxd stuff into a board worth arguing about.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
                Use your own export, or paste a public Letterboxd list link. Pick a template and the posters will start showing up right away.
              </p>

              <div className="mt-5 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-sm leading-6 text-amber-100">
                Best results: open Letterboxd in a browser, then either export your diary or copy a list link.
              </div>
            </div>

            <div className="relative overflow-hidden rounded-[1.85rem] border border-white/10 bg-gradient-to-b from-white/8 to-white/4 p-5 shadow-2xl shadow-black/20 backdrop-blur">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/50 to-transparent" />
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSourceMode('export')
                      setError(null)
                    }}
                    className={`group rounded-[1.35rem] border px-4 py-4 text-left transition ${
                      sourceMode === 'export'
                        ? 'border-amber-300/70 bg-amber-300/12 shadow-[0_0_0_1px_rgba(251,191,36,0.08)]'
                        : 'border-white/10 bg-black/15 hover:border-white/20 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400/10 text-lg transition group-hover:bg-amber-400/15">
                        📦
                      </div>
                      <div>
                        <div className="text-base font-semibold text-white">Use my export</div>
                        <p className="mt-1 text-sm leading-6 text-slate-300">Upload the ZIP you downloaded from Letterboxd.</p>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSourceMode('list')
                      setError(null)
                    }}
                    className={`group rounded-[1.35rem] border px-4 py-4 text-left transition ${
                      sourceMode === 'list'
                        ? 'border-amber-300/70 bg-amber-300/12 shadow-[0_0_0_1px_rgba(251,191,36,0.08)]'
                        : 'border-white/10 bg-black/15 hover:border-white/20 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-400/10 text-lg transition group-hover:bg-sky-400/15">
                        🔗
                      </div>
                      <div>
                        <div className="text-base font-semibold text-white">Use a list link</div>
                        <p className="mt-1 text-sm leading-6 text-slate-300">Paste any public Letterboxd list and pull the films from it.</p>
                      </div>
                    </div>
                  </button>
                </div>

                {sourceMode === 'export' ? (
                  <>
                    <a
                      href="https://letterboxd.com/data/export/"
                      target="_blank"
                      rel="noreferrer"
                      className="block min-h-14 w-full rounded-2xl border border-white/12 bg-white/5 px-5 py-4 text-center text-lg font-semibold text-white transition hover:border-amber-300/40 hover:bg-white/10"
                    >
                      Download Letterboxd export
                    </a>

                    <label className="block cursor-pointer">
                    <input
                      type="file"
                      accept=".zip,.csv,.xlsx,.xlsm"
                      className="hidden"
                      onChange={(event) => {
                        setExportFile(event.target.files?.[0] ?? null)
                        setError(null)
                      }}
                    />

                    <div className="rounded-[1.4rem] border border-dashed border-white/15 bg-black/20 px-4 py-4 transition hover:border-amber-300/40 hover:bg-white/5">
                      <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/10 text-xl">
                          📦
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-base font-semibold text-white">
                            {exportFile ? exportFile.name : 'Tap to choose your Letterboxd export'}
                          </div>
                          <div className="mt-1 text-xs uppercase tracking-[0.28em] text-slate-400">ZIP, CSV, XLSX accepted</div>
                        </div>
                      </div>
                    </div>
                    </label>
                  </>
                ) : (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">
                      Paste a public Letterboxd list link
                    </label>
                    <input
                      className="min-h-12 w-full rounded-2xl border border-white/12 bg-white/5 px-4 py-3 text-base text-white placeholder:text-slate-400 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20"
                      placeholder="https://letterboxd.com/official/list/top-250-films-with-the-most-fans/"
                      value={listUrl}
                      onChange={(event) => {
                        setListUrl(event.target.value)
                        setError(null)
                      }}
                    />
                    <p className="text-xs leading-5 text-slate-400">You can paste any public list page on Letterboxd.</p>
                  </div>
                )}

                {sourceMode === 'export' ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400 whitespace-nowrap">
                          Logged in
                        </label>
                        <input
                          className="min-h-12 w-full rounded-2xl border border-white/12 bg-white/5 px-4 py-3 text-base text-white placeholder:text-slate-400 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20"
                          placeholder="2024"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={loggedInYear}
                          onChange={(event) => setLoggedInYear(event.target.value)}
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400 whitespace-nowrap">
                          Released in (optional)
                        </label>
                        <input
                          className="min-h-12 w-full rounded-2xl border border-white/12 bg-white/5 px-4 py-3 text-base text-white placeholder:text-slate-400 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20"
                          placeholder="2019"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={releasedInYear}
                          onChange={(event) => setReleasedInYear(event.target.value)}
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="min-h-14 w-full rounded-2xl bg-amber-400 px-5 py-4 text-lg font-semibold text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isLoading ? 'Building…' : 'Generate'}
                    </button>

                  </>
                ) : (
                  <div>
                    <input type="hidden" value={year} readOnly />
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="min-h-14 w-full rounded-2xl bg-amber-400 px-5 py-4 text-lg font-semibold text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isLoading ? 'Building…' : 'Generate'}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>
        </section>

        {error && (
          <p className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-center text-red-300">
            {error}
          </p>
        )}
      </div>
    </PageShell>
  )
}