import { useEffect, useMemo, useRef, useState } from 'react'
import { createShareLink, fetchShareLink, streamTierList, fetchFilmMailSurface, fetchFilmMailbox, passFilmMailForward, fetchHomePosters } from './lib/api'
import { useTierStore } from './store/tierStore'
import TierBoard from './components/TierBoard/TierBoard'
import { TIME_TRAVEL_PICKS } from './lib/timeTravelPick'
import CommunityMailbox from './components/CommunityMailbox'

const TEMPLATE_CHOICES = [
  {
    id: 'classic',
    label: 'Classic',
    description: 'The Classic. S through D, timeless for a reason.',
    tiers: ['S', 'A', 'B', 'C', 'D'],
  },
  {
    id: 'absolute-cinema',
    label: 'Absolute Cinema',
    description: 'For those with strong opinions everything.',
    tiers: ['Absolute Cinema', 'Must Watch', 'Mid', 'Who Wants This', 'Abysmal Dogshit'],
  },
  {
    id: 'letterboxd-user',
    label: 'Letterboxd User',
    description: 'Letterboxd energy, from instant five-star to logging it in quiet shame.',
    tiers: ['Four Favourites', '🌟🌟🌟🌟', 'Good Enough', 'Logged and Forgotten', 'Ashamed to Log'],
  },
  {
    id: 'kinophile',
    label: 'Kinophile',
    description: 'For the terminally online film brain. Yes YOU, you know exactly who you are.',
    tiers: ['Kino ', 'Cinema', 'Film', 'Movie', 'Slop'],
  },
  {
    id: 'theatre-experience',
    label: 'Theatre Experience',
    description: 'Ranked by gut reaction. The big screen never lies.',
    tiers: ['Standing Ovation', 'Crowd Went Wild', 'Good Popcorn Flick', 'Wait for Streaming', 'Walked Out'],
  },

  {
    id: 'underrated-overrated',
    label: 'Underrated , Overrated',
    description: 'Three verdicts. Every film earns its place on the spectrum.',
    tiers: ['Underrated', 'Properly Rated', 'Overrated'],
  },
  {
    id: 'ooh-aah',
    label: 'OOH-AAH',
    description: 'WOAHH',
    tiers: ['OOHHH', 'AAAH', 'HUHH', 'EHHHH', 'MEHHH'],
  },

  {
    id: 'custom',
    label: 'Custom',
    description: 'Your language. Your rules. Your Tierbox.',
    tiers: ['Edit Me 1', 'Edit Me 2', 'Edit Me 3', 'Edit Me 4', 'Edit Me 5'],
  },
]

const FOOTER_QUOTES = [
  '"Nobody\'s perfect." — Some Like It Hot',
  '"Life moves pretty fast." — Ferris Bueller\'s Day Off',
  '"Roads? Where we\'re going, we don\'t need roads." — Back to the Future',
  '"Hope is a good thing, maybe the best of things." — The Shawshank Redemption',
  '"How can you not be romantic about baseball?" — Moneyball',
  '"Strange, isn\'t it?" — Lost in Translation',
  '"Every passing minute is another chance to turn it all around." — Vanilla Sky',
  '"The Dude abides." — The Big Lebowski',
  '"You met me at a very strange time in my life." — Fight Club',
  '"I wish I knew how to quit you." — Brokeback Mountain',
  '"Hold on to your butts." — Jurassic Park',
  '"Carpe diem. Seize the day, boys." — Dead Poets Society',
  '"Are you not entertained?" — Gladiator',
  '"This is where the fun begins." — Star Wars',
  '"A man chooses. A slave obeys." — BioShock',
  '"Sweetheart, don\'t say and stuff." — The Nice Guys',

]

const TEMPLATE_QUOTES = [
  '"How do you like them apples?" — Good Will Hunting (1997)',
  '"Yeah, well, you know, that\'s just, like, your opinion, man." — The Big Lebowski (1998)',
  '"What we\'ve got here is failure to communicate." — Cool Hand Luke (1967)',
  '"You can\'t handle the truth!" — A Few Good Men (1992)',
  '"You don\'t get to 500 million friends without making a few enemies." — The Social Network (2010)',
  '"Are you not entertained?" — Gladiator (2000)',
  '"Frankly, my dear, I don\'t give a damn." — Gone with the Wind (1939)',
  '"You talkin\' to me?" — Taxi Driver (1976)',
]


const REGULAR_TEMPLATES = TEMPLATE_CHOICES.filter((template) => template.id !== 'custom')
const CUSTOM_TEMPLATE = TEMPLATE_CHOICES.find((template) => template.id === 'custom')
const SWITCHABLE_TEMPLATES = TEMPLATE_CHOICES.filter((template) => template.id !== 'underrated-overrated' && template.id !== 'custom')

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
  'ooh-aah': '/ooh-aah.png',
  custom: '/custom.jpg',
}
const MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const MIN_YEAR = 2011

const BOARD_STORAGE_KEY = 'letierboxd.board.v1'
const BOARD_SHARE_PARAM = 's'
const BOARD_SHARE_LEGACY_PARAM = 'board'
const BOARD_SHARE_CODE_PATTERN = /^[A-Za-z0-9]{4,16}$/
const EXPORT_FILE_DB_NAME = 'letierboxd.export-file.v1'
const EXPORT_FILE_STORE_NAME = 'export-file'
const EXPORT_FILE_STORAGE_KEY = 'primary'
const EXPORT_BUTTON_HIGHLIGHT_KEY = 'letierboxd.export-button-highlighted.v1'
const PENDING_GENERATION_KEY = 'letierboxd.pending-generation.v1'
const FUTURE_PICK_INDEX_KEY = 'letierboxd.future-time-pick-index.v1'
const PILLS_PAGE_HIT_KEY = 'letierboxd.pills-page-hit.v1'
const NEO_REWARD_SEEN_KEY = 'letierboxd.neo-reward-seen.v1'
const FILM_MAIL_VIEWER_KEY = 'letierboxd.film-mail.viewer-key.v1'
const STALL_TIMEOUT_MS = 30000 // consider failing if no progress for 30s
// Health poller removed — backend is kept alive externally (cron).
// const [showCommunityMailbox, setShowCommunityMailbox] = useState(false)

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

function readSavedPendingGeneration() {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.localStorage.getItem(PENDING_GENERATION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

function parseSharedBoardPayload(payload) {
  if (!payload) return null

  try {
    const parsed = JSON.parse(decodeURIComponent(payload))
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    // fall through to legacy parsing
  }

  try {
    const parsed = JSON.parse(decodeBase64Url(payload))
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const paddingLength = (4 - (normalized.length % 4)) % 4
  const padded = `${normalized}${'='.repeat(paddingLength)}`

  if (typeof window !== 'undefined' && typeof window.atob === 'function') {
    const decoded = window.atob(padded)
    const bytes = Uint8Array.from(decoded, (char) => char.charCodeAt(0))
    return new TextDecoder().decode(bytes)
  }

  return ''
}

function isLikelyShareCode(value) {
  return BOARD_SHARE_CODE_PATTERN.test((value || '').trim())
}

function readSharedBoardState() {
  if (typeof window === 'undefined') return null

  try {
    const url = new URL(window.location.href)
    const legacyPayload = url.searchParams.get(BOARD_SHARE_LEGACY_PARAM)
    const shortOrLegacy = url.searchParams.get(BOARD_SHARE_PARAM)
    const payload = legacyPayload || (isLikelyShareCode(shortOrLegacy) ? '' : shortOrLegacy)
    if (!payload) return null

    return parseSharedBoardPayload(payload)
  } catch {
    return null
  }
}

function readSharedBoardCode() {
  if (typeof window === 'undefined') return ''

  try {
    const url = new URL(window.location.href)
    const codeFromQuery = (url.searchParams.get(BOARD_SHARE_PARAM) || '').trim()
    if (isLikelyShareCode(codeFromQuery)) {
      return codeFromQuery
    }

    const pathMatch = window.location.pathname.match(/^\/s\/([A-Za-z0-9]{4,16})$/)
    return pathMatch?.[1] || ''
  } catch {
    return ''
  }
}

function writeSavedPendingGeneration(snapshot) {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(PENDING_GENERATION_KEY, JSON.stringify(snapshot))
  } catch {
    // Ignore storage errors.
  }
}

function clearSavedPendingGeneration() {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.removeItem(PENDING_GENERATION_KEY)
  } catch {
    // Ignore storage errors.
  }
}

function getOrCreateFilmMailViewerKey() {
  if (typeof window === 'undefined') return ''

  try {
    const existing = window.localStorage.getItem(FILM_MAIL_VIEWER_KEY)
    if (existing) return existing

    const generated = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `fm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

    window.localStorage.setItem(FILM_MAIL_VIEWER_KEY, generated)
    return generated
  } catch {
    return `fm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  }
}

function hashFilmMailScope(value) {
  let hash = 2166136261

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return (hash >>> 0).toString(36)
}

function buildFilmMailViewerKey(browserKey, viewerUser) {
  const scope = String(viewerUser || '').trim().toLowerCase() || 'letterboxd'
  return `${browserKey}:${hashFilmMailScope(scope)}`
}

function openExportFileDb() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(EXPORT_FILE_DB_NAME, 1)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(EXPORT_FILE_STORE_NAME)) {
        db.createObjectStore(EXPORT_FILE_STORE_NAME)
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function normalizeStoredExportFile(storedFile) {
  if (!storedFile) return null
  if (typeof File !== 'undefined' && storedFile instanceof File) return storedFile
  if (storedFile instanceof Blob) {
    return new File([storedFile], storedFile.name || 'letterboxd-export', {
      type: storedFile.type || 'application/octet-stream',
      lastModified: storedFile.lastModified || Date.now(),
    })
  }

  return null
}

async function readSavedExportFile() {
  if (typeof window === 'undefined' || !window.indexedDB) return null

  try {
    const db = await openExportFileDb()

    try {
      const storedFile = await new Promise((resolve, reject) => {
        const transaction = db.transaction(EXPORT_FILE_STORE_NAME, 'readonly')
        const store = transaction.objectStore(EXPORT_FILE_STORE_NAME)
        const request = store.get(EXPORT_FILE_STORAGE_KEY)

        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
        transaction.onerror = () => reject(transaction.error)
      })

      return normalizeStoredExportFile(storedFile)
    } finally {
      db.close()
    }
  } catch {
    return null
  }
}

async function saveExportFile(file) {
  if (typeof window === 'undefined' || !window.indexedDB) return

  try {
    const db = await openExportFileDb()

    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(EXPORT_FILE_STORE_NAME, 'readwrite')
        const store = transaction.objectStore(EXPORT_FILE_STORE_NAME)
        store.put(file, EXPORT_FILE_STORAGE_KEY)
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error)
      })
    } finally {
      db.close()
    }
  } catch {
    // Ignore browser storage failures.
  }
}

function writeSavedBoardState(snapshot) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(snapshot))
  } catch { }
}

function clearSavedBoardState() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(BOARD_STORAGE_KEY)
  } catch { }
}

function getScreenPath(screen) {
  if (screen === 'template') return '/template'
  if (screen === 'tierbox') return '/tierbox'
  return '/'
}

function getScreenFromPathname(pathname) {
  if (pathname === '/template') return 'template'
  if (pathname === '/tierbox' || pathname === '/board') return 'tierbox'
  return 'home'
}

function isKnownPathname(pathname) {
  return pathname === '/' || pathname === '/template' || pathname === '/tierbox' || pathname === '/board'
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
    
    // If it's a shortlink, we don't know the name yet. Return null.
    if (url.hostname === 'boxd.it' || url.hostname === 'www.boxd.it') {
      return null
    }

    const parts = url.pathname.split('/').filter(Boolean)
    const listIndex = parts.indexOf('list')
    if (listIndex >= 0 && parts[listIndex + 1]) {
      const humanizeSlug = (str) => {
        return str.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
      }
      return humanizeSlug(parts[listIndex + 1])
    }
  } catch { }
  
  // CHANGED: Return null instead of 'Letterboxd List' so the UI knows to hide it
  return null
}

function hasBoardData(board) {
  if (!board) return false
  const hasUnranked = Array.isArray(board.unranked) && board.unranked.length > 0
  const hasTieredMovies = Array.isArray(board.tierList)
    && board.tierList.some((tier) => Array.isArray(board.tierMovies?.[tier.id]) && board.tierMovies[tier.id].length > 0)
  return hasUnranked || hasTieredMovies
}

// ─── Shell ────────────────────────────────────────────────────────────────────

function HomePosterBackdrop({ posters }) {
  if (!Array.isArray(posters) || posters.length === 0) return null

  const computeRows = (w, h) => {
    const fromWidth = Math.max(1, Math.round(w / 420))
    const fromHeight = Math.max(1, Math.floor(h / 260))
    const next = Math.max(fromWidth, fromHeight)
    return Math.max(1, Math.min(7, next))
  }

  const [rowsCount, setRowsCount] = useState(() => {
    if (typeof window === 'undefined') return 3
    return computeRows(window.innerWidth, window.innerHeight)
  })

  useEffect(() => {
    function onResize() {
      const next = computeRows(window.innerWidth, window.innerHeight)
      setRowsCount(next)
    }

    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const perRow = Math.max(1, Math.ceil(posters.length / rowsCount))

  const buildRow = (items) => [...items, ...items]

  const rows = Array.from({ length: rowsCount }).map((_, i) => {
    const start = i * perRow
    const items = []
    for (let j = 0; j < perRow; j++) {
      const idx = (start + j) % posters.length
      items.push(posters[idx])
    }
    return {
      posters: buildRow(items),
      direction: i % 2 === 0 ? 'left' : 'right',
      duration: `${40 + i * 6}s`,
      offset: `${(i * 6) % 24}%`,
      size: rowsCount >= 4 ? 'h-24 sm:h-36' : rowsCount === 1 ? 'h-40 sm:h-56' : 'h-28 sm:h-44',
    }
  })

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[#050816]/35" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.08),_transparent_38%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,_rgba(5,8,22,0.06),rgba(5,8,22,0.5)_45%,rgba(5,8,22,0.84))]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,_rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(to_right,_rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:96px_96px] opacity-10" />

      <div className="absolute inset-0 flex flex-col justify-center gap-3 py-3 sm:gap-6 sm:py-6">
        {rows.map((row, rowIndex) => {
          return (
            <div
              key={`home-collage-row-${rowIndex}`}
              className={`home-collage-track ${row.direction === 'right' ? 'reverse' : ''} flex w-max items-center gap-3 sm:gap-4`}
              style={{
                marginTop: rowIndex === 1 ? '0.35rem' : rowIndex === 2 ? '-0.15rem' : 0,
                paddingLeft: row.offset,
                animationDuration: row.duration,
              }}
            >
              {row.posters.map((movie, movieIndex) => (
                <div
                  key={`${movie.tmdbId}-${movieIndex}`}
                  className={`relative shrink-0 overflow-hidden rounded-[1.2rem] border border-white/10 bg-slate-900/55 shadow-[0_18px_60px_rgba(0,0,0,0.35)] ${row.size} w-20 sm:w-32`}
                >
                  <img
                    src={`https://image.tmdb.org/t/p/w185${movie.posterPath}`}
                    alt={movie.title}
                    className="h-full w-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-white/10" />
                </div>
              ))}
            </div>
          )
        })}
      </div>

      <div className="absolute inset-0 bg-slate-950/20 backdrop-blur-[2px]" />
    </div>
  )
}
function PageShell({ children, backgroundPosters = [] }) {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#050816] text-white">
      {/* 1. Add z-0 to the backdrop so it stays behind everything */}
      <div className="fixed inset-0 z-0">
        <HomePosterBackdrop posters={backgroundPosters} />
      </div>

      {/* 2. Give the content a relative position and z-10 to sit on top */}
      <div className="relative z-10 w-full">{children}</div>
    </div>
  )
}
// function PageShell({ children, backgroundPosters = [] }) {
//   return (
//     // REMOVED overflow-y-hidden so the user can scroll down!
//     <div className="relative min-h-screen overflow-x-hidden bg-[#050816] text-white">
//       <HomePosterBackdrop posters={backgroundPosters} />
//       <div className="relative">{children}</div>
//     </div>
//   )
// }

// THE FLUID SCROLL ENGINE
function FadeIn({ children, delay = 0 }) {
  const [isVisible, setIsVisible] = useState(false)
  const domRef = useRef()

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          setIsVisible(true)
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.15, rootMargin: '50px' })

    if (domRef.current) observer.observe(domRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={domRef}
      className={`transition-all duration-1000 ease-out ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'
        }`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

// ─── Brand ────────────────────────────────────────────────────────────────────

function Brand({ compact = false, homeButton = false, alignLeft = false, onClick }) {
  const content = (
    <div className={`inline-flex items-center justify-center gap-3 rounded-[1.2rem] border border-white/20 bg-slate-950/95 shadow-xl shadow-black/60 ring-1 ring-white/10 backdrop-blur-lg ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}>
      <img
        src="/lb.png"
        alt="Letterboxd logo"
        className={compact ? 'h-12 w-12 rounded-2xl opacity-100 sm:h-14 sm:w-14' : 'h-14 w-14 rounded-3xl opacity-100 sm:h-20 sm:w-20'}
      />
      <div className={`flex flex-col items-start leading-none text-left ${compact ? 'text-lg sm:text-xl' : 'text-lg sm:text-2xl'}`}>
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

// ─── Template card ────────────────────────────────────────────────────────────

function TemplateCard({ template, selected, onSelect }) {
  const palette = TEMPLATE_PALETTES[template.id] || TEMPLATE_PALETTES.custom
  const backgroundImage = TEMPLATE_BACKGROUNDS[template.id] || TEMPLATE_BACKGROUNDS.custom

  return (
    <button
      type="button"
      onClick={() => onSelect(template)}
      className={`group relative overflow-hidden rounded-[1.75rem] border p-5 text-left shadow-2xl transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.15)] focus:outline-none focus:ring-2 focus:ring-amber-300/50 ${selected ? 'border-white/40 ring-1 ring-white/30' : 'border-white/10'
        }`}
      aria-pressed={selected}
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${palette[0]} ${palette[1]} opacity-95`} />
      <img
        src={backgroundImage}
        alt=""
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${template.id === 'letterboxd-user' ? 'object-contain p-8 opacity-[0.35]' : 'opacity-[0.28]'}`}
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.22),transparent_36%)]" />
      <div className="absolute inset-0 bg-slate-950/40" />

      <div className="relative flex min-h-[220px] flex-col justify-between">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xl font-semibold tracking-tight text-white sm:text-2xl">{template.label}</p>
            <p className="mt-2 max-w-sm text-sm leading-6 text-white/85">{template.description}</p>
          </div>
          <div className="shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.3em] text-white/90">
            {template.tiers.length} tiers
          </div>
        </div>

        <div className="space-y-2 pt-6">
          {template.tiers.map((tier) => (
            <div
              key={tier}
              className="truncate rounded-2xl border border-white/10 bg-white/10 px-3 py-2 text-sm font-medium text-white/95 backdrop-blur transition-colors group-hover:bg-white/15"
            >
              {tier}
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

// ─── Custom template card ─────────────────────────────────────────────────────

function CustomTemplateCard({ template, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(template)}
      className="group relative overflow-hidden rounded-[1.75rem] border border-dashed border-white/20 bg-white/5 p-5 text-left shadow-2xl transition-all duration-200 hover:-translate-y-1 hover:border-amber-300/40 hover:bg-white/8 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
    >
      <img
        src={TEMPLATE_BACKGROUNDS.custom}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover opacity-[0.28] transition-transform duration-500 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.18),transparent_32%)]" />
      <div className="absolute inset-0 bg-slate-950/45" />

      <div className="relative flex min-h-[220px] flex-col justify-between">
        <div>
          <p className="text-xl font-semibold tracking-tight text-white sm:text-2xl">{template.label}</p>
          <p className="mt-2 max-w-sm text-sm leading-6 text-slate-300">{template.description}</p>
        </div>

        <div className="grid gap-2 pt-6 sm:grid-cols-2">
          {template.tiers.map((tier) => (
            <div key={tier} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-100">
              {tier}
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm leading-6 text-amber-100/90">
          Rename the tiers your way before the Tierbox opens.
        </div>
      </div>
    </button>
  )
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────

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

// ─── Template editor ──────────────────────────────────────────────────────────

function TemplateEditor({ draft, onChange, onApply, onCancel, error }) {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/75 p-5 shadow-2xl shadow-black/25 ring-1 ring-white/5 backdrop-blur">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-emerald-300/80">Custom template</p>
          <h3 className="mt-2 text-xl font-semibold text-white">Name your tiers</h3>
          <p className="mt-1 text-sm text-slate-400">You can always rename them on the Tierbox — this just gets you started.</p>
        </div>
        <button type="button" onClick={onCancel} className="text-sm font-semibold text-slate-400 transition hover:text-white">
          ← Back to templates
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {draft.map((tier, index) => (
          <input
            key={`custom-tier-${index}`}
            value={tier}
            onChange={(event) => onChange(index, event.target.value)}
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-amber-300/60 focus:ring-2 focus:ring-amber-300/15 transition"
            placeholder={`Tier ${index + 1}`}
          />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        {error ? (
          <p className="text-sm text-red-400">{error}</p>
        ) : (
          <p className="text-sm text-slate-400">You need at least two named tiers to continue.</p>
        )}
        {error ? (
          <p className="text-sm font-semibold text-red-400">{error}</p>
        ) : (
          <p className="text-sm text-slate-400">You need at least two named tiers to continue.</p>
        )}
        <button
          type="button"
          onClick={onApply}
          className="rounded-2xl bg-amber-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300 active:scale-95"
        >


          Open my Tierbox →
        </button>
      </div>
    </div>
  )
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {

  // 1. Check URL for '?gallery=true' so it can open directly in a new tab
  const [showCommunityMailbox, setShowCommunityMailbox] = useState(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('gallery') === 'true'
    }
    return false
  })

  // 2. Track an array of specific periods they have contributed to
  const [contributedPeriods, setContributedPeriods] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem('letierboxd.contributed-periods')
        if (saved) return JSON.parse(saved)
      } catch { }
    }
    return []
  })

  // 3. New state to trigger the post-download popup
  const [galleryPromptOpen, setGalleryPromptOpen] = useState(false)
  const [highlightMailbox, setHighlightMailbox] = useState(false)
  const sharedBoardCode = readSharedBoardCode()
  const savedSnapshot = sharedBoardCode ? null : readSavedBoardState()
  const legacySharedSnapshot = sharedBoardCode ? null : readSharedBoardState()
  const initialSnapshot = legacySharedSnapshot || savedSnapshot
  const savedPendingGeneration = sharedBoardCode ? null : readSavedPendingGeneration()
  const [sharedBoardSnapshot, setSharedBoardSnapshot] = useState(null)
  const [sharedBoardLoading, setSharedBoardLoading] = useState(Boolean(sharedBoardCode))
  const [sharedBoardError, setSharedBoardError] = useState('')
const [screen, setScreen] = useState(() => {
    if (sharedBoardCode) return 'home'

    if (typeof window !== 'undefined') {
      const pathScreen = getScreenFromPathname(window.location.pathname)
      
      // If user navigated manually to /tierbox, only honor it when there's
      // a saved pending generation or saved board data to restore.
      if (pathScreen === 'tierbox') {
        const hasSavedBoard = Boolean(savedPendingGeneration) || hasBoardData(initialSnapshot?.board)
        if (hasSavedBoard) return 'tierbox'
        return 'home'
      }
      
      if (pathScreen !== 'home') return pathScreen
      
      // FIX: If the URL is the root ('/'), strictly enforce the home screen.
      // Stop the app from aggressively auto-resuming old sessions!
      if (pathScreen === 'home') return 'home'
    }
    
    // Fallback for non-browser environments
    return hasBoardData(initialSnapshot?.board)
      ? 'tierbox'
      : (initialSnapshot?.screen === 'board' ? 'tierbox' : (initialSnapshot?.screen || 'home'))
  })
  const [loggedInYear, setLoggedInYear] = useState(() => initialSnapshot?.loggedInYear || String(new Date().getFullYear()))
  const [watchedMonth, setWatchedMonth] = useState(() => initialSnapshot?.watchedMonth || '')
  const [exportFile, setExportFile] = useState(null)
  const [listUrl, setListUrl] = useState(() => initialSnapshot?.listUrl || '')
  const [sourceMode, setSourceMode] = useState(() => initialSnapshot?.sourceMode || 'export')
  const [pendingGeneration, setPendingGeneration] = useState(() => savedPendingGeneration)
  const [showExportButtonHighlight, setShowExportButtonHighlight] = useState(false)
  const [isYearMenuOpen, setIsYearMenuOpen] = useState(false)
  const [isMonthMenuOpen, setIsMonthMenuOpen] = useState(false)
  const [showTemplateSwitcher, setShowTemplateSwitcher] = useState(false)
  const exportRootRef = useRef(null)
  const yearDropdownRef = useRef(null)
  const monthDropdownRef = useRef(null)
  const lastProgressRef = useRef(null)
  const stallTimerRef = useRef(null)
  const [stalled, setStalled] = useState(false)
  // Only allow auto-resume when there is a saved pending generation to restore.
  const resumeAllowedRef = useRef(Boolean(savedPendingGeneration))
  const [selectedTemplate, setSelectedTemplate] = useState(() => initialSnapshot?.selectedTemplate || null)
  const [showCustomEditor, setShowCustomEditor] = useState(false)
  const [customTierDraft, setCustomTierDraft] = useState(CUSTOM_TEMPLATE?.tiers || [])
  const initialBoardRef = useRef(initialSnapshot?.board)
  const initialScreenRef = useRef(screen)
  const loadAbortRef = useRef(null)
  const activeLoadStartedRef = useRef(false)
  const lastFutureStateKeyRef = useRef('')
  const suppressHistoryPushRef = useRef(false)
  const filmMailDropOpenTimerRef = useRef(null)
  const [futurePickIndex, setFuturePickIndex] = useState(0)
  const [sourceTitle, setSourceTitle] = useState(() => initialSnapshot?.sourceTitle || '')
  const [sourceUsername, setSourceUsername] = useState(() => initialSnapshot?.sourceUsername || '')
  // const [boardHeading, setBoardHeading] = useState('')
  const [boardHeading, setBoardHeading] = useState(() => initialSnapshot?.boardHeading || '')
  const [shareMessage, setShareMessage] = useState('')
  const [sharePromptOpen, setSharePromptOpen] = useState(false)
  const [filmMailSurface, setFilmMailSurface] = useState(null)
  const [filmMailSurfaceLoading, setFilmMailSurfaceLoading] = useState(false)
  const [filmMailError, setFilmMailError] = useState('')
  const [filmMailPreviewOpen, setFilmMailPreviewOpen] = useState(false)
  const [filmMailPassOpen, setFilmMailPassOpen] = useState(false)
  const [filmMailMailboxOpen, setFilmMailMailboxOpen] = useState(false)
  const [filmMailMailboxItems, setFilmMailMailboxItems] = useState([])
  const [filmMailMailboxIndex, setFilmMailMailboxIndex] = useState(0)
  const [filmMailSelectedMovie, setFilmMailSelectedMovie] = useState(null)
  const [filmMailMessage, setFilmMailMessage] = useState('')
  const [filmMailPassError, setFilmMailPassError] = useState('')
  const [filmMailMailboxError, setFilmMailMailboxError] = useState('')
  const [filmMailSubmitting, setFilmMailSubmitting] = useState(false)
  const [filmMailDropFlashMovie, setFilmMailDropFlashMovie] = useState(null)
  const [filmMailHiddenMovieId, setFilmMailHiddenMovieId] = useState(null)
  const [filmMailBrowserKey] = useState(() => getOrCreateFilmMailViewerKey())
  const [homeBackgroundPosters, setHomeBackgroundPosters] = useState([])
  const headingDirtyRef = useRef(false)
  const [pillsPageHit, setPillsPageHit] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.localStorage.getItem(PILLS_PAGE_HIT_KEY) === '1'
    } catch {
      return false
    }
  })
  const [showNeoReward, setShowNeoReward] = useState(false)
  const activeSnapshot = sharedBoardSnapshot || initialSnapshot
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
  // health poller intentionally removed — cron keeps backend alive; keep client silent.
  const footerQuote = useMemo(
    () => FOOTER_QUOTES[Math.floor(Math.random() * FOOTER_QUOTES.length)],
    []
  )
  const templateQuote = useMemo(
    () => TEMPLATE_QUOTES[Math.floor(Math.random() * TEMPLATE_QUOTES.length)],
    []
  )
  useEffect(() => {
    // Stall watchdog: abort and surface an error if streaming stops making progress
    if (!isLoading) {
      if (stallTimerRef.current) {
        clearInterval(stallTimerRef.current)
        stallTimerRef.current = null
      }
      return
    }

    stallTimerRef.current = setInterval(() => {
      const last = lastProgressRef.current
      if (!last) return
      if (Date.now() - last > STALL_TIMEOUT_MS) {
        // considered stalled — present a friendly message to the user
        stopActiveLoad()
        setLoading(false)
        setError('Still loading — this is taking longer than usual. You can retry or go back.')
        setPendingGeneration(null)
        clearSavedPendingGeneration()
        activeLoadStartedRef.current = false
        setStalled(true)
        if (stallTimerRef.current) { clearInterval(stallTimerRef.current); stallTimerRef.current = null }
      }
    }, 3000)

    return () => {
      if (stallTimerRef.current) { clearInterval(stallTimerRef.current); stallTimerRef.current = null }
    }
  }, [isLoading])

  useEffect(() => {
    if (!sharedBoardCode) return

    let cancelled = false

    setSharedBoardLoading(true)
    setSharedBoardError('')

    void (async () => {
      try {
        const response = await fetchShareLink(sharedBoardCode)
        if (cancelled) return

        const snapshot = response?.snapshot
        const board = snapshot?.board
        if (!snapshot || typeof snapshot !== 'object' || !hasBoardData(board)) {
          throw new Error('That shared board link is invalid or expired.')
        }

        useTierStore.setState({
          tierList: board.tierList,
          tierMovies: board.tierMovies,
          unranked: board.unranked,
          isEditing: false,
          selectedMovieId: null,
        })

        setScreen('tierbox')
        setLoggedInYear(snapshot.loggedInYear || String(new Date().getFullYear()))
        setWatchedMonth(snapshot.watchedMonth || '')
        setListUrl(snapshot.listUrl || '')
        setSourceMode(snapshot.sourceMode || 'export')
        setSelectedTemplate(snapshot.selectedTemplate || null)
        setSourceTitle(snapshot.sourceTitle || '')
        setSourceUsername(snapshot.sourceUsername || '')
        setPendingGeneration(null)
        clearSavedPendingGeneration()
        setLoading(false)
        setError(null)
        setStalled(false)
        setShowNeoReward(false)
        setPillsPageHit(false)
        if (snapshot.boardHeading) {
          setBoardHeading(snapshot.boardHeading)
          headingDirtyRef.current = true // Tells the app not to overwrite it!
        } else {
          headingDirtyRef.current = false
        }
        initialBoardRef.current = board
        initialScreenRef.current = 'tierbox'

        if (typeof window !== 'undefined') {
          window.history.replaceState({ screen: 'tierbox' }, '', `${window.location.origin}/?${BOARD_SHARE_PARAM}=${encodeURIComponent(sharedBoardCode)}`)
        }
      } catch (error) {
        if (cancelled) return
        setSharedBoardError(error instanceof Error ? error.message : 'Could not load the shared TierBox.')
      } finally {
        if (!cancelled) {
          setSharedBoardLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [sharedBoardCode])

  useEffect(() => {
    if (screen !== 'home' || sharedBoardCode) return

    let cancelled = false

    void (async () => {
      try {
        const response = await fetchHomePosters({ limit: 60 })
        if (cancelled) return
        setHomeBackgroundPosters(Array.isArray(response?.posters) ? response.posters : [])
      } catch {
        if (cancelled) return
        setHomeBackgroundPosters([])
      }
    })()

    return () => {
      cancelled = true
    }
  }, [screen, sharedBoardCode])

  const hasMovies = unranked.length > 0 || Object.values(tierMovies).some((tier) => tier.length > 0)
  const neoRewardVisible = showNeoReward || (screen === 'tierbox' && hasMovies && pillsPageHit && !isLoading)
  const selectedMonthLabel = (() => {
    const monthIndex = Number.parseInt(String(watchedMonth), 10)
    if (Number.isInteger(monthIndex) && monthIndex >= 1 && monthIndex <= 12) {
      return MONTH_LABELS[monthIndex - 1]
    }
    return 'All year'
  })()
  const selectedPeriodLabel = (() => {
    const monthIndex = Number.parseInt(String(watchedMonth), 10)
    if (sourceMode === 'export' && Number.isInteger(monthIndex) && monthIndex >= 1 && monthIndex <= 12) {
      return `${MONTH_LABELS[monthIndex - 1]} ${loggedInYear}`
    }
    return loggedInYear
  })()
  const filmMailPeriodMonth = (() => {
    const monthIndex = Number.parseInt(String(watchedMonth), 10)
    return Number.isInteger(monthIndex) && monthIndex >= 1 && monthIndex <= 12 ? monthIndex : 0
  })()
  const filmMailPeriodYear = Number.parseInt(String(loggedInYear), 10) || new Date().getFullYear()
  // NEW: Create a unique key for this exact time period (e.g. "2026-0" or "2026-5")
  // const currentPeriodKey = `${filmMailPeriodYear}-${filmMailPeriodMonth}`

  // NEW: Check if they contributed to THIS specific period (or if the database already knows they did)
  // const hasContributedToCurrentPeriod = contributedPeriods.includes(currentPeriodKey) || Boolean(filmMailSurface?.currentRecommendation)
  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear()
    const years = []
    for (let year = currentYear; year >= MIN_YEAR; year -= 1) {
      years.push(year)
    }
    return years
  }, [])
  const filmMailViewerUser = sourceUsername || getSourceDisplayName()
  const filmMailCurrentRecommendation = filmMailSurface?.currentRecommendation || null
  const filmMailPreviewFallbackRecommendation = filmMailSurface?.fallbackRecommendation || null
  const filmMailViewerKey = useMemo(
    () => buildFilmMailViewerKey(filmMailBrowserKey, filmMailViewerUser),
    [filmMailBrowserKey, filmMailViewerUser]
  )
  const filmMailReplacementMatchesCurrentSlot = Boolean(
    filmMailCurrentRecommendation &&
    filmMailCurrentRecommendation.periodYear === filmMailPeriodYear &&
    filmMailCurrentRecommendation.periodMonth === filmMailPeriodMonth
  )

  // 1. Define the unique key for this exact time period
  const currentPeriodKey = `${filmMailPeriodYear}-${filmMailPeriodMonth}`

  // 2. FIX: Use the specific "MatchesCurrentSlot" check instead of the broad object check!
  const hasContributedToCurrentPeriod = contributedPeriods.includes(currentPeriodKey) || filmMailReplacementMatchesCurrentSlot

  const derivedBoardHeading = getExportHeading()
  const isFutureSelection = (() => {
    if (sourceMode !== 'export') return false

    const selectedYear = Number.parseInt(String(loggedInYear), 10)
    if (!Number.isInteger(selectedYear)) return false

    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth() + 1

    if (selectedYear > currentYear) return true
    if (selectedYear < currentYear) return false

    const selectedMonth = Number.parseInt(String(watchedMonth), 10)
    if (!Number.isInteger(selectedMonth)) return false
    return selectedMonth > currentMonth
  })()
  const currentFuturePick = TIME_TRAVEL_PICKS[futurePickIndex % TIME_TRAVEL_PICKS.length]
  const showFilmMail = sourceMode === 'export' && !sharedBoardCode

  useEffect(() => {
    if (!headingDirtyRef.current) {
      setBoardHeading(derivedBoardHeading)
    }
  }, [derivedBoardHeading])

  useEffect(() => {
    if (typeof window === 'undefined' || screen === 'home' || !filmMailViewerKey || !filmMailViewerUser || sourceMode !== 'export') {
      return
    }

    let cancelled = false

    setFilmMailSurfaceLoading(true)
    setFilmMailError('')

    void (async () => {
      try {
        const response = await fetchFilmMailSurface({
          viewerUser: filmMailViewerUser,
          periodYear: filmMailPeriodYear,
          periodMonth: filmMailPeriodMonth,
          viewerKey: filmMailViewerKey,
        })

        if (cancelled) return
        setFilmMailSurface(response)
      } catch (error) {
        if (cancelled) return
        setFilmMailSurface(null)
        setFilmMailError(error instanceof Error ? error.message : 'Could not load Film Mail.')
      } finally {
        if (!cancelled) {
          setFilmMailSurfaceLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [screen, filmMailViewerKey, filmMailViewerUser, filmMailPeriodYear, filmMailPeriodMonth])

  useEffect(() => {
    if (!isFutureSelection || isLoading || hasMovies || screen !== 'tierbox') {
      return
    }

    const stateKey = `${selectedPeriodLabel}-${watchedMonth || 'all'}`
    if (lastFutureStateKeyRef.current === stateKey) {
      return
    }

    let nextIndex = 0
    try {
      const raw = window.localStorage.getItem(FUTURE_PICK_INDEX_KEY)
      const parsed = Number.parseInt(String(raw), 10)
      nextIndex = Number.isInteger(parsed) ? parsed : 0
    } catch {
      nextIndex = 0
    }

    setFuturePickIndex(nextIndex)

    const followingIndex = (nextIndex + 1) % TIME_TRAVEL_PICKS.length
    try {
      window.localStorage.setItem(FUTURE_PICK_INDEX_KEY, String(followingIndex))
    } catch {
      // ignore localStorage write failures
    }

    lastFutureStateKeyRef.current = stateKey
  }, [isFutureSelection, isLoading, hasMovies, screen, selectedPeriodLabel, watchedMonth])

  useEffect(() => {
    if (!isMonthMenuOpen) return

    const onPointerDown = (event) => {
      if (!monthDropdownRef.current) return
      if (!monthDropdownRef.current.contains(event.target)) {
        setIsMonthMenuOpen(false)
      }
    }

    window.addEventListener('mousedown', onPointerDown)
    return () => window.removeEventListener('mousedown', onPointerDown)
  }, [isMonthMenuOpen])

  useEffect(() => {
    if (!isYearMenuOpen) return

    const onPointerDown = (event) => {
      if (!yearDropdownRef.current) return
      if (!yearDropdownRef.current.contains(event.target)) {
        setIsYearMenuOpen(false)
      }
    }

    window.addEventListener('mousedown', onPointerDown)
    return () => window.removeEventListener('mousedown', onPointerDown)
  }, [isYearMenuOpen])

  useEffect(() => {
    const isPillsState = screen === 'tierbox' && !isLoading && !hasMovies && !isFutureSelection
    if (!isPillsState) return

    setPillsPageHit(true)
    try {
      window.localStorage.setItem(PILLS_PAGE_HIT_KEY, '1')
    } catch {
      // ignore localStorage write failures
    }
  }, [screen, isLoading, hasMovies, isFutureSelection])

  useEffect(() => {
    const shouldShowNeoReward = screen === 'tierbox' && hasMovies && pillsPageHit && !isLoading
    if (!shouldShowNeoReward) return

    try {
      if (window.localStorage.getItem(NEO_REWARD_SEEN_KEY) === '1') {
        setPillsPageHit(false)
        return
      }
    } catch {
      // ignore localStorage read failures
    }

    setShowNeoReward(true)
    setPillsPageHit(false)
    try {
      window.localStorage.removeItem(PILLS_PAGE_HIT_KEY)
      window.localStorage.setItem(NEO_REWARD_SEEN_KEY, '1')
    } catch {
      // ignore localStorage write failures
    }
  }, [screen, hasMovies, isLoading, pillsPageHit])

  useEffect(() => {
    if (!hasBoardData(initialBoardRef.current)) return
    useTierStore.setState(initialBoardRef.current)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const currentPathname = window.location.pathname
    const initialPath = isKnownPathname(currentPathname)
      ? (currentPathname === '/' ? getScreenPath(initialScreenRef.current) : currentPathname)
      : '/'
    const initialUrl = `${window.location.origin}${initialPath}${window.location.search}${window.location.hash}`
    window.history.replaceState({ screen: isKnownPathname(currentPathname) ? initialScreenRef.current : 'home' }, '', initialUrl)

    const handlePopState = (event) => {
      suppressHistoryPushRef.current = true
      setScreen(event.state?.screen || 'home')
      setShowCommunityMailbox(false) // <-- ADD THIS
    }


    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || sourceMode !== 'export' || showExportButtonHighlight) return

    try {
      if (window.localStorage.getItem(EXPORT_BUTTON_HIGHLIGHT_KEY)) return
      window.localStorage.setItem(EXPORT_BUTTON_HIGHLIGHT_KEY, '1')
    } catch {
      return
    }

    setShowExportButtonHighlight(true)
    const timer = window.setTimeout(() => setShowExportButtonHighlight(false), 2400)
    return () => window.clearTimeout(timer)
  }, [sourceMode, showExportButtonHighlight])

  useEffect(() => {
    if (sourceMode !== 'export' || exportFile) return

    let cancelled = false

    void (async () => {
      const savedExportFile = await readSavedExportFile()
      if (cancelled) return
      if (savedExportFile) {
        setExportFile(savedExportFile)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [exportFile, sourceMode])

  useEffect(() => {
    if (!pendingGeneration) return
    // Only auto-resume if this session was actually saved previously.
    if (!resumeAllowedRef.current) return
    if (screen === 'home') return
    if (activeLoadStartedRef.current || isLoading) return
    if (pendingGeneration.sourceMode === 'export' && !exportFile) return

    activeLoadStartedRef.current = true

    void (async () => {
      await startGeneration({
        sourceModeValue: pendingGeneration.sourceMode,
        fileValue: exportFile,
        listValue: pendingGeneration.listUrl || '',
        loggedInYearValue: pendingGeneration.loggedInYear,
        watchedMonthValue: pendingGeneration.watchedMonth,
        yearValue: pendingGeneration.year,
        fromRestore: true,
      })
    })()
  }, [pendingGeneration, exportFile, isLoading, screen])

  useEffect(() => {
    if (screen !== 'home') return

    stopActiveLoad()
    if (isLoading) {
      setLoading(false)
    }
    setFilmMailSurface(null)
    setFilmMailError('')
    setFilmMailPreviewOpen(false)
    setFilmMailPassOpen(false)
    setFilmMailMailboxOpen(false)
    setFilmMailMailboxItems([])
    setFilmMailMailboxIndex(0)
    setFilmMailSelectedMovie(null)
    setFilmMailMessage('')
    setFilmMailPassError('')
    setFilmMailMailboxError('')
    if (pendingGeneration) {
      setPendingGeneration(null)
    }
    clearSavedPendingGeneration()
    activeLoadStartedRef.current = false
  }, [screen, isLoading, pendingGeneration, setLoading])

  useEffect(() => {
    if (suppressHistoryPushRef.current) {
      suppressHistoryPushRef.current = false
      return
    }

    if (typeof window !== 'undefined' && window.history.state?.screen !== screen) {
      window.history.pushState({ screen }, '', `${window.location.origin}${getScreenPath(screen)}${window.location.search}${window.location.hash}`)
    }

    const boardSnapshot = { tierList, tierMovies, unranked, isEditing, selectedMovieId }

    if (!hasBoardData(boardSnapshot)) {
      clearSavedBoardState()
      return
    }

    writeSavedBoardState({
      screen,
      selectedTemplate,
      sourceMode,
      loggedInYear,
      watchedMonth,
      listUrl,
      sourceUsername,
      boardHeading: headingDirtyRef.current ? boardHeading : '', // <-- ADD THIS LINE,
      board: boardSnapshot,
    })
  }, [screen, selectedTemplate, sourceMode, loggedInYear, watchedMonth, listUrl, sourceUsername, tierList, tierMovies, unranked, isEditing, selectedMovieId])

  function stopActiveLoad() {
    if (loadAbortRef.current) {
      loadAbortRef.current.abort()
      loadAbortRef.current = null
    }
  }

  async function startGeneration({
    sourceModeValue = sourceMode,
    fileValue = exportFile,
    listValue = listUrl,
    loggedInYearValue = loggedInYear,
    watchedMonthValue = watchedMonth,
    yearValue = String(new Date().getFullYear()),
  } = {}) {
    stopActiveLoad()
    resetBoard()
    headingDirtyRef.current = false
    setFilmMailSurface(null)
    setFilmMailError('')
    setFilmMailPreviewOpen(false)
    setFilmMailPassOpen(false)
    setFilmMailMailboxOpen(false)
    setFilmMailMailboxItems([])
    setFilmMailMailboxIndex(0)
    setFilmMailSelectedMovie(null)
    setFilmMailMessage('')
    setFilmMailPassError('')
    setFilmMailMailboxError('')
    // setFilmMailPreviewOpen(true)
    // setFilmMailSurfaceLoading(true)
    setFilmMailPreviewOpen(sourceModeValue === 'export')
    setFilmMailSurfaceLoading(sourceModeValue === 'export')
    setSourceUsername('')
    setLoading(true)
    setError(null)
    setSelectedTemplate(null)
    setShowCustomEditor(false)
    setCustomTierDraft(CUSTOM_TEMPLATE?.tiers || [])
    setSourceTitle('')
    activeLoadStartedRef.current = true

    const pendingSnapshot = {
      sourceMode: sourceModeValue,
      loggedInYear: loggedInYearValue,
      watchedMonth: watchedMonthValue,
      listUrl: listValue,
      year: yearValue,
    }

    setPendingGeneration(pendingSnapshot)
    writeSavedPendingGeneration(pendingSnapshot)

    const controller = new AbortController()
    loadAbortRef.current = controller

    setScreen('template')

    void (async () => {
      try {
        await streamTierList({
          year: sourceModeValue === 'export' ? Number.parseInt(loggedInYearValue, 10) : yearValue,
          file: sourceModeValue === 'export' ? fileValue : null,
          listUrl: sourceModeValue === 'list' ? listValue : '',
          watchedMonth: sourceModeValue === 'export' && watchedMonthValue && Number.isInteger(Number.parseInt(String(watchedMonthValue), 10))
            ? Number.parseInt(String(watchedMonthValue), 10)
            : null,
          signal: controller.signal,
          onMeta: (meta) => {
            lastProgressRef.current = Date.now()
            if (meta?.username) {
              setSourceUsername(meta.username)
            }
            if (meta?.source_title) {
              setSourceTitle(meta.source_title)
            }
          },
          onMovie: (movie) => { lastProgressRef.current = Date.now(); appendMovies([movie]) },
          onDone: () => {
            setLoading(false)
            setPendingGeneration(null)
            clearSavedPendingGeneration()
            activeLoadStartedRef.current = false
            lastProgressRef.current = null
          },
        })

        setLoading(false)
        setPendingGeneration(null)
        clearSavedPendingGeneration()
        activeLoadStartedRef.current = false
        lastProgressRef.current = null
      } catch (loadError) {
        setLoading(false)
        setPendingGeneration(null)
        clearSavedPendingGeneration()
        activeLoadStartedRef.current = false
        lastProgressRef.current = null

        if (controller.signal.aborted) {
          return
        }

        // Present a simple, non-technical message to users
        setError('Could not load films. Please try again.')
      }
    })()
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

    if (sourceMode === 'export' && !Number.isInteger(parsedLoggedInYear)) {
      setError('Enter the year your movies were logged in.')
      return
    }

    void startGeneration()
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
    setScreen('tierbox')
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

    const template = { ...CUSTOM_TEMPLATE, tiers }

    setSelectedTemplate(template)
    setShowCustomEditor(false)
    applyTemplate(tiers)
    setScreen('tierbox')
  }

  function resetToHome() {
    setShowCommunityMailbox(false) // <-- ADD THIS
    stopActiveLoad()
    setLoading(false)
    setError(null)
    setFilmMailSurface(null)
    setFilmMailError('')
    setFilmMailPreviewOpen(false)
    setFilmMailPassOpen(false)
    setFilmMailMailboxOpen(false)
    setFilmMailMailboxItems([])
    setFilmMailMailboxIndex(0)
    setFilmMailSelectedMovie(null)
    setFilmMailMessage('')
    setFilmMailPassError('')
    setFilmMailMailboxError('')
    setFilmMailSurfaceLoading(false)
    // Clear board state first so the persistence effect does not immediately
    // re-save stale tier data while navigating home.
    resetBoard()
    headingDirtyRef.current = false
    setScreen('home')
    setSelectedTemplate(null)
    setShowCustomEditor(false)
    setCustomTierDraft(CUSTOM_TEMPLATE?.tiers || [])
    setSourceTitle('')
    setSourceUsername('')
    setLoggedInYear(String(new Date().getFullYear()))
    setWatchedMonth('')
    setListUrl('')
    setSourceMode('export')
    setShowNeoReward(false)
    setPillsPageHit(false)
    try {
      window.localStorage.removeItem(PILLS_PAGE_HIT_KEY)
    } catch {
      // ignore localStorage write failures
    }
    clearSavedBoardState()
    clearSavedPendingGeneration()
    setPendingGeneration(null)
    activeLoadStartedRef.current = false

    if (typeof window !== 'undefined') {
      window.history.replaceState({ screen: 'home' }, '', `${window.location.origin}/`)
    }
  }

  function extractUsernameFromRaw(raw) {
    if (!raw) return 'letterboxd'
    try {
      let stem = raw.replace(/\.[^/.]+$/, '')
      stem = stem.replace(/^(?:letterboxd|letierboxd)[-_]?/i, '')
      stem = stem.replace(/(-\d{4}(?:-\d{2}){1,5}(?:-utc)?)$/i, '')
      stem = stem.replace(/(-\d{8})$/i, '')
      stem = stem.replace(/[_\- ]*(export|backup|zip)$/i, '')
      stem = stem.trim()
      if (!stem) return 'letterboxd'
      const parts = stem.split(/[_. -]+/).filter(Boolean)
      return (parts[0] || stem).slice(0, 32)
    } catch {
      return 'letterboxd'
    }
  }

  function getSourceDisplayName() {
    if (sourceMode === 'list') {
      return sourceTitle.trim() || extractListNameFromUrl(listUrl)
    }

    // return extractUsernameFromRaw(exportFile?.name || 'letterboxd')
    return sourceUsername || extractUsernameFromRaw(exportFile?.name || 'letterboxd')
  }

  function getExportHeading() {
    const sourceLabel = getSourceDisplayName()

    if (sourceMode === 'list') {
      return sourceLabel
    }

    return `${sourceLabel}'s Letierboxd ${selectedPeriodLabel}`
  }

  function getShareCaption() {
    const appUrl = 'https://letierboxd.vercel.app/'
    return `check out my Tierbox ${appUrl}, if you disagree, make your own.`
  }

  function buildShareSnapshot() {
    return {
      version: 1,
      screen: 'tierbox',
      selectedTemplate,
      sourceMode,
      loggedInYear,
      watchedMonth,
      listUrl,
      sourceTitle,
      sourceUsername,
      boardHeading,
      board: {
        tierList,
        tierMovies,
        unranked,
        isEditing: false,
        selectedMovieId: null,
      },
    }
  }

  async function copyShareLink(shareUrl) {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl)
      return true
    }

    if (typeof window !== 'undefined') {
      window.prompt('Copy this TierBox link:', shareUrl)
      return true
    }

    return false
  }

  function toSafeFilenamePart(value) {
    return String(value)
      .normalize('NFKD')
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()
      .slice(0, 120)
  }

  function buildExportFileName() {
    const sourceLabel = getSourceDisplayName()
    const periodLabel = selectedPeriodLabel
    return `${toSafeFilenamePart(sourceLabel)}-letierboxd-${toSafeFilenamePart(periodLabel)}.png`
  }

  async function buildBoardImageBlob() {
    if (!exportRootRef.current) return null

    const { toBlob } = await import('html-to-image')

    const root = exportRootRef.current
    const container = root.querySelector('.le-tierboard-export-surface') || root

    const boardClone = container.cloneNode(true)
    const header = document.createElement('div')
    header.className = 'le-export-header'
    header.style.cssText = 'display:flex;align-items:center;gap:18px;padding:16px 22px;color:white;'
    const logo = document.createElement('img')
    logo.src = '/lb.png'
    logo.alt = 'LeTierBoxd'
    logo.style.cssText = 'width:60px;height:60px;object-fit:contain;border-radius:10px;'
    const title = document.createElement('div')
    title.style.cssText = 'font-weight:800;font-size:24px;line-height:1.05'
    title.textContent = boardHeading || getExportHeading()
    header.appendChild(logo)
    header.appendChild(title)

    // If there's a film recommendation in the mailbox, include it in the export header
    // Only show a recommendation in the export if THIS user has chosen one.
    try {
      // track('Board_Exported')
      // const movieForExport = filmMailSurface?.currentRecommendation?.movie || filmMailSelectedMovie || window.__filmMailSelectedMovie || null
      const movieForExport = filmMailSelectedMovie || window.__filmMailSelectedMovie || null
      if (movieForExport) {
        const recWrap = document.createElement('div')
        recWrap.style.cssText =
          'margin-left:auto;display:flex;align-items:center;gap:16px'

        const recLabel = document.createElement('div')
        recLabel.style.cssText =
          'font-size:16px;font-weight:800;color:#f6d365;text-transform:none;'
        recLabel.textContent = 'My Recommendation →'

        const recImgWrap = document.createElement('div')
        recImgWrap.style.cssText =
          'width:108px;height:162px;overflow:hidden;border-radius:10px;box-shadow:0 10px 26px rgba(0,0,0,0.62)'

        const recImg = document.createElement('img')
        recImg.src = movieForExport.posterPath
          ? `https://image.tmdb.org/t/p/w780${movieForExport.posterPath}`
          : '/mailbox.svg'
        recImg.alt = movieForExport.title || 'Recommendation'
        recImg.style.cssText =
          'width:100%;height:100%;object-fit:cover;display:block'

        recImgWrap.appendChild(recImg)
        recWrap.appendChild(recLabel)
        recWrap.appendChild(recImgWrap)
        header.appendChild(recWrap)
      }
    } catch { }

    const wrapper = document.createElement('div')
    wrapper.appendChild(header)
    wrapper.appendChild(boardClone)
    const clone = wrapper

    try {
      // Prepare the poster tracks so we can measure the true row width after layout.
      const rowSelectors = '[class*="overflow-x-auto"], [class*="flex-nowrap"], [class*="sm:flex-wrap"]'
      const posterTracks = Array.from(boardClone.querySelectorAll(rowSelectors))
      posterTracks.forEach((track) => {
        track.style.flexWrap = 'wrap'
        track.style.overflowX = 'visible'
        track.style.justifyContent = 'flex-start'
        track.style.alignItems = 'flex-start'
        track.style.gap = '8px'
      })

      const posterNodes = boardClone.querySelectorAll('.movie-poster')
      posterNodes.forEach((p) => { p.style.width = '112px' })
      boardClone.style.width = 'fit-content'
      boardClone.style.maxWidth = 'none'
      boardClone.style.display = 'block'
    } catch { }

    try {
      const classSelectors = ['.le-edit-controls', '.le-share-controls', '.le-film-mail-launcher', '.le-mobile-export-tip', '.edit-controls', '.edit-tiers', '.tier-edit-button', '.tier-controls', '.unranked-pool', '.UnrankedPool', '.unranked', '.unranked-container']
      clone.querySelectorAll(classSelectors.join(',')).forEach(n => n.remove())
      clone.querySelectorAll('[data-export-ignore="true"]').forEach((node) => node.remove())

      const badTextRegex = /(edit tiers|^edit$|unranked|export tierbox|export board|^export$|share tierbox|share board|^share$)/i
      Array.from(clone.querySelectorAll('button, a')).forEach((el) => {
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim()
        if (text && badTextRegex.test(text)) el.remove()
        try {
          const aria = (el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title'))) || ''
          if (aria && badTextRegex.test(aria.trim())) el.remove()
        } catch { }
      })

      Array.from(clone.querySelectorAll('p, span')).forEach((el) => {
        const text = (el.textContent || '').trim()
        if (text && /\b(unranked|edit tiers|edit)\b/i.test(text)) el.remove()
      })
    } catch { }

    const offscreen = document.createElement('div')
    offscreen.style.position = 'fixed'
    offscreen.style.left = '-9999px'
    offscreen.style.top = '0'
    offscreen.style.opacity = '0'
    offscreen.style.pointerEvents = 'none'
    offscreen.appendChild(clone)
    document.body.appendChild(offscreen)

    // try {
    //   await new Promise((resolve) => window.requestAnimationFrame(resolve))
    //   const posterTracks = Array.from(clone.querySelectorAll('[class*="overflow-x-auto"], [class*="flex-nowrap"], [class*="sm:flex-wrap"]'))
    //   let widestRow = 0

    //   posterTracks.forEach((track) => {
    //     const row = track.parentElement
    //     if (!row) return

    //     const labelEl = row.firstElementChild
    //     const labelWidth = Math.ceil(labelEl?.getBoundingClientRect?.().width || labelEl?.offsetWidth || 0) || 120
    //     const posterCount = track.querySelectorAll('.movie-poster').length
    //     const visiblePosterCount = Math.min(posterCount, 10)
    //     const posterWidth = 112
    //     const posterGap = 8
    //     const posterTrackPaddingX = 16
    //     const trackWidth = visiblePosterCount > 0
    //       ? (visiblePosterCount * posterWidth) + ((visiblePosterCount - 1) * posterGap) + posterTrackPaddingX
    //       : posterTrackPaddingX

    //     track.style.flex = 'none'
    //     track.style.width = `${trackWidth}px`
    //     track.style.maxWidth = `${trackWidth}px`
    //     track.style.minWidth = `${trackWidth}px`
    //     track.style.overflowX = 'visible'
    //     track.style.overflowY = 'hidden'

    //     const rowWidth = labelWidth + trackWidth
    //     row.style.flex = 'none'
    //     row.style.width = `${rowWidth}px`
    //     row.style.maxWidth = `${rowWidth}px`
    //     row.style.minWidth = `${rowWidth}px`
    //     row.style.alignSelf = 'flex-start'
    //     if (rowWidth > widestRow) widestRow = rowWidth
    //   })

    //   const headerWidth = Math.ceil(header.getBoundingClientRect?.().width || header.offsetWidth || 0)
    //   const contentWidth = Math.max(widestRow, headerWidth)
    //   const wrapperPaddingX = 36
    //   const finalWidth = contentWidth + wrapperPaddingX

    //   clone.style.display = 'inline-block'
    //   clone.style.width = `${finalWidth}px`
    //   clone.style.maxWidth = `${finalWidth}px`
    //   clone.style.margin = '0 auto'
    //   clone.style.boxSizing = 'border-box'
    //   clone.style.backgroundColor = '#050816'
    //   clone.style.padding = '18px'
    //   clone.style.overflow = 'hidden'
    //   header.style.marginBottom = '12px'
    //   boardClone.style.width = 'fit-content'
    //   boardClone.style.maxWidth = 'none'
    // } catch { }
    // try {
    //       await new Promise((resolve) => window.requestAnimationFrame(resolve))

    //       // 1. Force all posters to be large (112px) for the export image
    //       const posterNodes = clone.querySelectorAll('.movie-poster')
    //       posterNodes.forEach((p) => {
    //         p.style.width = '112px'
    //         p.style.minWidth = '112px'
    //         p.style.maxWidth = '112px'
    //       })

    //       // 2. Safely find all tier tracks using HTML data attributes (immune to class changes!)
    //       const posterTracks = Array.from(clone.querySelectorAll('[data-tier-track]'))

    //       // 3. Mathematical locks
    //       const POSTERS_PER_ROW = 10
    //       const posterWidth = 112
    //       const posterGap = 8
    //       const posterTrackPaddingX = 16
    //       const fixedTrackWidth = (POSTERS_PER_ROW * posterWidth) + ((POSTERS_PER_ROW - 1) * posterGap) + posterTrackPaddingX
    //       const labelWidth = 148
    //       const rowWidth = labelWidth + fixedTrackWidth

    //       posterTracks.forEach((track) => {
    //         const row = track.parentElement
    //         if (!row) return

    //         const labelEl = row.firstElementChild
    //         if (labelEl) {
    //           labelEl.style.width = `${labelWidth}px`
    //           labelEl.style.minWidth = `${labelWidth}px`
    //           labelEl.style.maxWidth = `${labelWidth}px`
    //           labelEl.style.flex = 'none'
    //         }

    //         track.style.flex = 'none'
    //         track.style.width = `${fixedTrackWidth}px`
    //         track.style.maxWidth = `${fixedTrackWidth}px`
    //         track.style.minWidth = `${fixedTrackWidth}px`
    //         track.style.overflowX = 'visible'
    //         track.style.overflowY = 'hidden'
    //         track.style.flexWrap = 'wrap'
    //         track.style.gap = `${posterGap}px`

    //         row.style.flex = 'none'
    //         row.style.width = `${rowWidth}px`
    //         row.style.maxWidth = `${rowWidth}px`
    //         row.style.minWidth = `${rowWidth}px`
    //         row.style.alignSelf = 'flex-start'
    //       })

    //       // 4. Lock the Unranked Pool to perfectly match the width of the new wide tiers
    //       const unrankedTrack = clone.querySelector('.unranked-pool > div > div:last-child')
    //       if (unrankedTrack) {
    //         unrankedTrack.style.gap = `${posterGap}px`
    //         unrankedTrack.style.justifyContent = 'center'
    //       }
    //       const unrankedContainer = clone.querySelector('.unranked-pool > div')
    //       if (unrankedContainer) {
    //         unrankedContainer.style.width = `${fixedTrackWidth}px`
    //         unrankedContainer.style.maxWidth = `${fixedTrackWidth}px`
    //         unrankedContainer.style.margin = '0 auto'
    //       }

    //       // 5. Force the final container width mathematically
    //       const wrapperPaddingX = 36
    //       const finalWidth = rowWidth + wrapperPaddingX

    //       clone.style.display = 'inline-block'
    //       clone.style.width = `${finalWidth}px`
    //       clone.style.maxWidth = `${finalWidth}px`
    //       clone.style.minWidth = `${finalWidth}px`
    //       clone.style.margin = '0 auto'
    //       clone.style.boxSizing = 'border-box'
    //       clone.style.backgroundColor = '#050816'
    //       clone.style.padding = '18px'
    //       clone.style.overflow = 'hidden'

    //       // 6. Ensure the header and board stretch cleanly to the exact same edges
    //       header.style.marginBottom = '12px'
    //       header.style.width = '100%'
    //       header.style.boxSizing = 'border-box'

    //       boardClone.style.width = '100%'
    //       boardClone.style.maxWidth = 'none'

    //     } catch (err) { 
    //       console.error('Export styling failed', err) 
    //     }
    // Define a fallback width that we will update dynamically
    let exportCanvasWidth = 1080;

    try {
      await new Promise((resolve) => window.requestAnimationFrame(resolve))

      // 1. Calculate dynamic width based on your actual longest row!
      const tracks = Array.from(clone.querySelectorAll('[data-tier-track]'));
      const unrankedTrack = clone.querySelector('.unranked-pool > div > div:last-child');

      let maxPosters = 0;
      tracks.forEach(track => {
        const count = track.querySelectorAll('.movie-poster').length;
        if (count > maxPosters) maxPosters = count;
      });
      if (unrankedTrack) {
        const count = unrankedTrack.querySelectorAll('.movie-poster').length;
        if (count > maxPosters) maxPosters = count;
      }

      // If board is empty, default to at least 3 wide for aesthetics
      const POSTERS_PER_ROW = Math.max(6, Math.min(maxPosters, 10));

      const LABEL_WIDTH = 148;
      const POSTER_WIDTH = 88; // Match the standard desktop size
      const GAP = 8;
      const PADDING = 16; // 8px left + 8px right (p-2)

      const trackWidth = (POSTERS_PER_ROW * POSTER_WIDTH) + ((POSTERS_PER_ROW - 1) * GAP) + PADDING;
      const boardWidth = LABEL_WIDTH + trackWidth + 2; // +2 for board borders
      exportCanvasWidth = boardWidth + 48; // 24px padding on each side for the final image

      // 2. Lock the absolute wrapper to our perfect shrink-wrapped dimensions
      clone.style.cssText = `
        display: block !important;
        width: ${exportCanvasWidth}px !important;
        min-width: ${exportCanvasWidth}px !important;
        max-width: ${exportCanvasWidth}px !important;
        margin: 0 auto !important;
        background-color: #050816 !important;
        padding: 24px !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
      `;

      if (header) {
        header.style.cssText = `
          display: flex !important;
          align-items: center !important;
          gap: 18px !important;
          padding: 16px 0 !important;
          color: white !important;
          margin-bottom: 24px !important;
          width: 100% !important;
          box-sizing: border-box !important;
        `;
      }

      if (boardClone) {
        boardClone.style.cssText = `
          display: block !important;
          width: ${boardWidth}px !important;
          box-sizing: border-box !important;
          border: 1px solid rgba(255,255,255,0.1) !important;
          border-radius: 16px !important;
          overflow: hidden !important;
        `;
      }

      // 3. Lock every single Row
      const rows = Array.from(clone.querySelectorAll('[data-tier-row]'));
      rows.forEach(row => {
        row.style.cssText = `
          display: flex !important;
          width: 100% !important;
          border-bottom: 1px solid rgba(255,255,255,0.1) !important;
          background-color: transparent !important;
        `;

        const label = row.firstElementChild;
        if (label) {
          const bg = label.style.background || label.style.backgroundColor || '';
          label.style.cssText = `
            width: ${LABEL_WIDTH}px !important;
            min-width: ${LABEL_WIDTH}px !important;
            flex: none !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            padding: 8px !important;
            box-sizing: border-box !important;
            background: ${bg} !important;
          `;
        }

        const track = row.querySelector('[data-tier-track]');
        if (track) {
          track.style.cssText = `
            width: ${trackWidth}px !important;
            min-width: ${trackWidth}px !important;
            max-width: ${trackWidth}px !important;
            flex: none !important;
            display: flex !important;
            flex-wrap: wrap !important;
            gap: ${GAP}px !important;
            padding: 8px !important;
            box-sizing: border-box !important;
            background-color: transparent !important;
            align-content: flex-start !important;
          `;
        }
      });

      // 4. Lock every single Poster
      const posters = Array.from(clone.querySelectorAll('.movie-poster'));
      posters.forEach(p => {
        p.style.cssText = `
          width: ${POSTER_WIDTH}px !important;
          min-width: ${POSTER_WIDTH}px !important;
          max-width: ${POSTER_WIDTH}px !important;
          flex: none !important;
          display: block !important;
          aspect-ratio: 2/3 !important;
        `;
        const img = p.querySelector('img');
        if (img) {
          img.style.cssText = `
            width: 100% !important;
            height: 100% !important;
            object-fit: cover !important;
            border-radius: 8px !important;
            display: block !important;
          `;
        }
      });

      // 5. Lock the Unranked Pool to match exactly
      const unrankedContainer = clone.querySelector('.unranked-pool > div');
      if (unrankedContainer) {
        unrankedContainer.style.cssText = `
          width: ${boardWidth}px !important;
          margin-top: 24px !important;
          padding: 8px !important;
          box-sizing: border-box !important;
          border: 1px dashed rgba(255,255,255,0.08) !important;
          border-radius: 1rem !important;
        `;
        if (unrankedTrack) {
          unrankedTrack.style.cssText = `
            display: flex !important;
            flex-wrap: wrap !important;
            gap: ${GAP}px !important;
            justify-content: flex-start !important;
          `;
        }
      }

    } catch (err) {
      console.error('Export styling failed', err)
    }

    // const inlineRestore = await (async () => {
    //   const imgs = Array.from(clone.querySelectorAll('img'))
    //   const replaced = []
    //   await Promise.all(imgs.map(async (img) => {
    //     try {
    //       const src = img.src
    //       if (!src || src.startsWith('data:')) return
    //       const res = await fetch(src, { mode: 'cors', cache: 'force-cache' })
    //       if (!res.ok) return
    //       const blob = await res.blob()
    //       const dataUrl = await new Promise((resolve, reject) => {
    //         const reader = new FileReader()
    //         reader.onloadend = () => resolve(reader.result)
    //         reader.onerror = reject
    //         reader.readAsDataURL(blob)
    //       })
    //       replaced.push({ img, orig: src })
    //       img.src = dataUrl
    //     } catch { }
    //   }))
    //   return () => replaced.forEach(({ img, orig }) => { img.src = orig })
    // })()
    const inlineRestore = await (async () => {
      const imgs = Array.from(clone.querySelectorAll('img'))
      const replaced = []
      await Promise.all(imgs.map(async (img) => {
        try {
          const src = img.src
          if (!src || src.startsWith('data:')) return

          // FIX: Add the cache buster and remove force-cache
          const corsUrl = src + (src.includes('?') ? '&' : '?') + 'export=true'
          const res = await fetch(corsUrl, { mode: 'cors' })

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
        } catch { }
      }))
      return () => replaced.forEach(({ img, orig }) => { img.src = orig })
    })()

    try {
      return await toBlob(clone, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#050816',
        width: exportCanvasWidth, // <--- UPDATE THIS LINE
        style: { margin: '0' },
        filter: (node) => !(node instanceof Element && node.getAttribute('data-export-ignore') === 'true'),
      })
    } finally {
      inlineRestore && inlineRestore()
      document.body.removeChild(offscreen)
    }
  }

  async function downloadBoardImage() {
    const blob = await buildBoardImageBlob()
    if (!blob) throw new Error('Could not generate the board image.')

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

  function buildShareCaption(shareUrl) {
  // Handle List Mode
  if (sourceMode === 'list') {
    // Grab the list name from the title or URL
    const listName = sourceTitle.trim() || extractListNameFromUrl(listUrl); //
    return `Check out my Tierbox for ${listName} at ${shareUrl}, do you agree? Make your own if you don't!`;
  }

  // Handle Export Mode
  const monthText = selectedMonthLabel === 'All year' ? '' : ` (${selectedMonthLabel})`; //[cite: 7]
  return `Checkout my Tierbox for ${loggedInYear}${monthText} at ${shareUrl}, do you agree? Make your own if you don't!`; //[cite: 7]
}
  async function handleShareBoard() {
    setShareMessage('Generating link...') // <-- ADD THIS FOR INSTANT FEEDBACK!
    try {

      const response = await createShareLink(buildShareSnapshot())
      const shareCode = response?.code
      if (!shareCode) {
        throw new Error('Could not generate the share link.')
      }

      const shareUrl = `${window.location.origin}/?${BOARD_SHARE_PARAM}=${encodeURIComponent(shareCode)}`
      const shareText = buildShareCaption(shareUrl)
      // track('Link_Generated', { template: selectedTemplate, hasCustomHeading: !!boardHeading })

      await copyShareLink(shareText)

      setShareMessage('Link copied.')
      setSharePromptOpen(true)
      window.setTimeout(() => setShareMessage(''), 4000)
    } catch (err) {
      console.error('Export failed', err)
      setShareMessage('Could not create the link. Please try again.')
    }
  }

  async function handleSharePromptChoice(shouldDownload) {
    setSharePromptOpen(false)

    if (shouldDownload) {
      try {
        await downloadBoardImage()
      } catch (err) {
        console.error('Save failed', err)
      }
    }

    // UX Perfection: Instead of forcing the Mailbox modal open, 
    // just leave a polite text nudge under the share button.
    if (sourceMode === 'export') {
      setTimeout(() => {
        setGalleryPromptOpen(true)
      }, 400)
    }
  }

  // function openFilmMailPassForward() {
  //   setFilmMailPassError('')
  //   setFilmMailPreviewOpen(false)
  //   try {
  //     // If there's a selected movie in the tier store (mobile tap), prefill the mail dialog
  //     // eslint-disable-next-line global-require
  //     const { selectedMovieId, tierMovies, unranked } = require('./store/tierStore').useTierStore.getState()
  //     if (!filmMailSelectedMovie && selectedMovieId) {
  //       let movie = null
  //       for (const t of Object.keys(tierMovies || {})) {
  //         const found = (tierMovies[t] || []).find(m => m.tmdbId === selectedMovieId)
  //         if (found) { movie = found; break }
  //       }
  //       if (!movie) {
  //         const found = (unranked || []).find(m => m.tmdbId === selectedMovieId)
  //         if (found) movie = found
  //       }
  //       if (movie) setFilmMailSelectedMovie(movie)
  //     }
  //   } catch { }

  //   setFilmMailPassOpen(true)
  // }
  function openFilmMailPassForward() {
    setFilmMailPassError('')
    setFilmMailPreviewOpen(false)

    // We already have selectedMovieId, tierMovies, and unranked in scope!
    if (!filmMailSelectedMovie && selectedMovieId) {
      let movie = null

      // Look for the movie in the tiers
      for (const t of Object.keys(tierMovies || {})) {
        const found = (tierMovies[t] || []).find(m => m.tmdbId === selectedMovieId)
        if (found) { movie = found; break }
      }

      // Look for the movie in the unranked pool
      if (!movie) {
        const found = (unranked || []).find(m => m.tmdbId === selectedMovieId)
        if (found) movie = found
      }

      if (movie) {
        setFilmMailSelectedMovie(movie)
        // Clean up the UI by removing the white selection ring from the board
        window.__filmMailSelectedMovie = movie
        useTierStore.getState().selectMovie(null)
      }
    }

    setFilmMailPassOpen(true)
  }

  function openFilmMailPreview() {
    setFilmMailPassError('')
    setFilmMailPreviewOpen(true)
  }

  function closeFilmMailPreview() {
    setFilmMailPreviewOpen(false)
  }

  function closeFilmMailPassForward() {
    setFilmMailPassOpen(false)
    setFilmMailPassError('')
    setFilmMailDropFlashMovie(null)
    setFilmMailHiddenMovieId(null)
    if (filmMailDropOpenTimerRef.current) {
      window.clearTimeout(filmMailDropOpenTimerRef.current)
      filmMailDropOpenTimerRef.current = null
    }
  }

  function handleFilmMailMovieDrop(movie) {
    setFilmMailSelectedMovie(movie)
    window.__filmMailSelectedMovie = movie // <-- ADD THIS
    setFilmMailPassError('')
    setFilmMailPreviewOpen(false)
    if (filmMailDropOpenTimerRef.current) {
      window.clearTimeout(filmMailDropOpenTimerRef.current)
      filmMailDropOpenTimerRef.current = null
    }

    setFilmMailPassOpen(false)
    setFilmMailDropFlashMovie(movie)
    setFilmMailHiddenMovieId(movie?.tmdbId ?? null)
    filmMailDropOpenTimerRef.current = window.setTimeout(() => {
      setFilmMailDropFlashMovie(null)
      setFilmMailPassOpen(true)
      filmMailDropOpenTimerRef.current = null
    }, 520)
  }

  useEffect(() => () => {
    if (filmMailDropOpenTimerRef.current) {
      window.clearTimeout(filmMailDropOpenTimerRef.current)
      filmMailDropOpenTimerRef.current = null
    }
  }, [])

  function handleClearFilmMailMovie() {
    setFilmMailSelectedMovie(null)
    window.__filmMailSelectedMovie = null
    setFilmMailPassError('')
  }

  async function handleFilmMailSubmit() {
    if (!filmMailSelectedMovie) return
    if (!filmMailMessage.trim()) {
      setFilmMailPassError('Add a short note before sending it forward.')
      return
    }
    // track('Film_Mail_Sent', { movieId: filmMailSelectedMovie.tmdbId })
    setFilmMailSubmitting(true)
    setFilmMailPassError('')

    try {
      await passFilmMailForward({
        sender_user: filmMailViewerUser,
        period_year: filmMailPeriodYear,
        period_month: filmMailPeriodMonth,
        movie_tmdb_id: filmMailSelectedMovie.tmdbId,
        message: filmMailMessage.trim().slice(0, 120),
        viewer_key: filmMailViewerKey,
      })
      // Save this specific period to their unlocked list
      setContributedPeriods(prev => {
        const updated = [...new Set([...prev, currentPeriodKey])]
        try { window.localStorage.setItem('letierboxd.contributed-periods', JSON.stringify(updated)) } catch { }
        return updated
      })
      closeFilmMailPassForward()
      closeFilmMailPassForward()
      setFilmMailMessage('')
      setFilmMailSelectedMovie(null)
      setFilmMailPreviewOpen(false)

      const [surfaceResponse, mailboxResponse] = await Promise.all([
        fetchFilmMailSurface({
          viewerUser: filmMailViewerUser,
          periodYear: filmMailPeriodYear,
          periodMonth: filmMailPeriodMonth,
          viewerKey: filmMailViewerKey,
        }).catch(() => null),
        fetchFilmMailbox({ limit: 20, offset: 0 }).catch(() => null),
      ])

      if (surfaceResponse) {
        setFilmMailSurface(surfaceResponse)
      }

      if (mailboxResponse) {
        setFilmMailMailboxItems(mailboxResponse.items || [])
        setFilmMailMailboxIndex(0)
      }
    } catch (error) {
      setFilmMailPassError(error instanceof Error ? error.message : 'Could not send Film Mail.')
    } finally {
      setFilmMailSubmitting(false)
    }
  }

  async function openFilmMailbox() {
    setFilmMailMailboxError('')

    try {
      const response = await fetchFilmMailbox({ limit: 20, offset: 0 })
      setFilmMailMailboxItems(response.items || [])
      setFilmMailMailboxIndex(0)
      setFilmMailMailboxOpen(true)
    } catch (error) {
      setFilmMailMailboxItems([])
      setFilmMailMailboxIndex(0)
      setFilmMailMailboxError(error instanceof Error ? error.message : 'Could not open the mailbox.')
      window.__filmMailSelectedMovie = null // <-- ADD THIS
      setFilmMailMailboxOpen(true)
    }
  }

  function closeFilmMailbox() {
    setFilmMailMailboxOpen(false)
    setFilmMailMailboxError('')
  }

  function handleMailboxNext() {
    setFilmMailMailboxIndex((current) => {
      if (!filmMailMailboxItems.length) return 0
      return (current + 1) % filmMailMailboxItems.length
    })
  }

  function handleMailboxPrev() {
    setFilmMailMailboxIndex((current) => {
      if (!filmMailMailboxItems.length) return 0
      return (current - 1 + filmMailMailboxItems.length) % filmMailMailboxItems.length
    })
  }

  async function handleExportFileChange(file) {
    setExportFile(file)
    setError(null)

    if (file) {
      await saveExportFile(file)
    }
  }

  function handleBoardHeadingChange(value) {
    headingDirtyRef.current = true
    setBoardHeading(value)
  }

  function handleSwitchTemplate(template) {
    setSelectedTemplate(template)
    setShowCustomEditor(false)
    const currentState = useTierStore.getState()
    const nextTierList = template.tiers.map((label, index) => ({
      id: `tier-${index + 1}`,
      label,
      color: currentState.tierList[index]?.color || TEMPLATE_PALETTES[template.id]?.[index] || '#6b7280',
    }))

    const nextTierMovies = Object.fromEntries(
      nextTierList.map((tier, index) => {
        const previousTier = currentState.tierList[index]
        const previousMovies = previousTier ? currentState.tierMovies[previousTier.id] || [] : []
        return [tier.id, [...previousMovies]]
      })
    )

    const overflowMovies = currentState.tierList
      .slice(nextTierList.length)
      .flatMap((tier) => currentState.tierMovies[tier.id] || [])

    useTierStore.setState({
      isEditing: false,
      tierList: nextTierList,
      tierMovies: nextTierMovies,
      unranked: [...currentState.unranked, ...overflowMovies],
      selectedMovieId: null,
    })
    setShowTemplateSwitcher(false)
    setScreen('tierbox')
  }

  function closeTemplateSwitcher() {
    setShowTemplateSwitcher(false)
    setShowCustomEditor(false)
  }
  // UPDATE THE RETURN STATEMENT:
  if (showCommunityMailbox) {
    return (
      <CommunityMailbox
        hasContributed={hasContributedToCurrentPeriod} /* <-- UPDATE THIS */ sourceMode={sourceMode} // <-- PASS THIS DOWN
        screen={screen}
        onClose={() => setShowCommunityMailbox(false)}
        onRequestUnlock={() => {
          setShowCommunityMailbox(false) // Close the gallery
          // openFilmMailPassForward()      // Pop open their mailbox!
          window.scrollTo({ top: 0, behavior: 'smooth' })
          setHighlightMailbox(true)
          setTimeout(() => setHighlightMailbox(false), 2500)
        }}
      />
    )
  }
  if (sharedBoardCode && sharedBoardLoading) {
    return (
      <PageShell>
        <div className="mx-auto flex min-h-screen max-w-3xl items-center justify-center px-4 py-10">
          <div className="w-full rounded-[2rem] border border-white/10 bg-slate-950/80 p-8 text-center shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur">
            <p className="text-sm font-semibold uppercase tracking-[0.35em] text-emerald-300/80">Opening shared TierBox</p>
            <p className="mt-3 text-xl font-semibold text-white">Getting your board ready…</p>
            <p className="mt-2 text-sm leading-6 text-slate-400">Just a second.</p>
          </div>
        </div>
      </PageShell>
    )
  }

  if (sharedBoardCode && sharedBoardError) {
    return (
      <PageShell>
        <div className="mx-auto flex min-h-screen max-w-3xl items-center justify-center px-4 py-10">
          <div className="w-full rounded-[2rem] border border-white/10 bg-slate-950/80 p-8 text-center shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur">
            <p className="text-sm font-semibold uppercase tracking-[0.35em] text-rose-300/80">Shared link issue</p>
            <p className="mt-3 text-xl font-semibold text-white">{sharedBoardError}</p>
            <p className="mt-2 text-sm leading-6 text-slate-400">Try opening the link again, or make a new one.</p>
            <button
              type="button"
              onClick={resetToHome}
              className="mt-6 rounded-xl border border-white/15 bg-white/5 px-5 py-2 text-sm font-semibold text-slate-100 hover:bg-white/10"
            >
              Go home
            </button>
          </div>
        </div>
      </PageShell>
    )
  }

  // ─── Template screen ──────────────────────────────────────────────────────

  if (screen === 'template') {
    return (
      <PageShell>
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
          <header className="flex flex-col items-center gap-4 text-center">
            <Brand compact homeButton onClick={resetToHome} />
          </header>

          <section className="mt-8 rounded-[2rem] border border-white/10 bg-slate-950/70 p-6 shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur sm:p-8">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.35em] text-emerald-300/80">
                Pick a template
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                How do you talk about film?
              </h1>
              <p className="mt-3 text-sm italic text-slate-400">
                {templateQuote}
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

  // ─── Tierbox screen ───────────────────────────────────────────────────────

  if (screen === 'tierbox') {
    return (
      <PageShell>
        <div className="mx-auto max-w-6xl px-4 pt-0 pb-6 sm:px-6 sm:pt-1 sm:pb-8 lg:px-8">
          <div ref={exportRootRef}>
            {neoRewardVisible ? (
              <button
                type="button"
                onClick={() => {
                  setShowNeoReward(false)
                  setPillsPageHit(false)
                  try {
                    window.localStorage.removeItem(PILLS_PAGE_HIT_KEY)
                    window.localStorage.setItem(NEO_REWARD_SEEN_KEY, '1')
                  } catch {
                    // ignore localStorage write failures
                  }
                }}
                className="relative mx-auto block w-full max-w-5xl rounded-[2rem] border border-white/10 bg-slate-950/70 p-4 text-center shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur"
                aria-label="Dismiss celebration"
              >
                <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-slate-950/90 text-lg font-semibold text-white/80 shadow-lg shadow-black/20">
                  ×
                </span>
                <p className="mb-3 text-center text-base font-extrabold tracking-[0.08em] text-amber-300 sm:text-lg">
                  WELL WELL WELL, IF IT AIN&apos;T THE
                </p>
                <img
                  src="/on_a_roll_neo.png"
                  alt="On a roll"
                  className="mx-auto h-auto w-full rounded-xl object-contain"
                />
              </button>
            ) : (
              <>
                <header className="mb-3 grid grid-cols-1 items-center sm:mb-4">
                  <div className="flex justify-center">
                    <Brand compact homeButton onClick={resetToHome} />
                  </div>
                </header>

                <div className="mb-4 text-center">
                  <input
                    value={boardHeading}
                    onChange={(event) => handleBoardHeadingChange(event.target.value)}
                    className="w-full max-w-4xl border-b border-transparent bg-transparent text-center text-xl font-semibold tracking-tight text-white outline-none transition placeholder:text-slate-500 focus:border-white/15 sm:text-2xl"
                    aria-label="Tierbox heading"
                    spellCheck={false}
                  />
                </div>

                {showTemplateSwitcher && (
                  <div className="mb-4 rounded-[1.75rem] border border-white/10 bg-slate-950/85 p-4 shadow-2xl shadow-black/25 ring-1 ring-white/5 backdrop-blur sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-semibold uppercase tracking-[0.28em] text-sky-300/80">Switch templates</p>
                        <p className="mt-1 text-sm text-slate-400">Pick a new look without leaving this page.</p>
                      </div>
                      {showCustomEditor && (
                        <button
                          type="button"
                          onClick={() => setShowCustomEditor(false)}
                          className="text-sm font-semibold text-slate-400 transition hover:text-white"
                        >
                          Back to templates
                        </button>
                      )}
                    </div>

                    {!showCustomEditor ? (
                      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {SWITCHABLE_TEMPLATES.map((template) => (
                          <button
                            key={template.id}
                            type="button"
                            onClick={() => handleSwitchTemplate(template)}
                            className={`group rounded-[1.5rem] border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/6 ${selectedTemplate?.id === template.id ? 'border-white/35 bg-white/8' : 'border-white/10 bg-white/4'}`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="text-lg font-semibold text-white">{template.label}</div>
                                <div className="mt-1 text-sm leading-6 text-slate-400">{template.description}</div>
                              </div>
                              <div className="rounded-full border border-white/10 bg-white/8 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-200">
                                {template.tiers.length}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-4">
                        <TemplateEditor
                          draft={customTierDraft}
                          onChange={handleCustomTierChange}
                          onApply={() => {
                            handleCustomTemplateApply()
                            setShowTemplateSwitcher(false)
                          }}
                          onCancel={closeTemplateSwitcher}
                        />
                      </div>
                    )}
                  </div>
                )}

                {hasMovies ? (
                  <>
                    <div className={`le-tierboard-export-surface ${highlightMailbox ? 'trigger-wiggle' : ''}`}>                      <TierBoard
                      templateId={selectedTemplate}
                      sourceMode={sourceMode} /* <-- ADD THIS LINE */
                      isShared={!!sharedBoardCode}
                      onBack={resetToHome}
                      onShare={handleShareBoard}
                      shareMessage={shareMessage}
                      sharePromptOpen={sharePromptOpen}
                      onSharePromptChoice={handleSharePromptChoice}
                      showFilmMail={showFilmMail}
                      filmMailSurface={filmMailSurface}
                      filmMailLoading={filmMailSurfaceLoading}
                      filmMailError={filmMailError}
                      filmMailPassError={filmMailPassError}
                      filmMailMailboxError={filmMailMailboxError}
                      filmMailDropFlashMovie={filmMailDropFlashMovie}
                      onOpenPreview={openFilmMailPreview}
                      onOpenPassForward={openFilmMailPassForward}
                      onOpenMailbox={openFilmMailbox}
                      filmMailPreviewOpen={filmMailPreviewOpen}
                      onClosePreview={closeFilmMailPreview}
                      filmMailPassOpen={filmMailPassOpen}
                      filmMailMailboxOpen={filmMailMailboxOpen}
                      filmMailMailboxItems={filmMailMailboxItems}
                      filmMailMailboxIndex={filmMailMailboxIndex}
                      onMailboxNext={handleMailboxNext}
                      onMailboxPrev={handleMailboxPrev}
                      filmMailSelectedMovie={filmMailSelectedMovie}
                      filmMailMessage={filmMailMessage}
                      onFilmMailMessageChange={setFilmMailMessage}
                      onFilmMailMovieDrop={handleFilmMailMovieDrop}
                      onFilmMailSubmit={handleFilmMailSubmit}
                      onClosePassForward={closeFilmMailPassForward}
                      onCloseMailbox={closeFilmMailbox}
                      onClearFilmMailMovie={handleClearFilmMailMovie}
                      filmMailSubmitting={filmMailSubmitting}
                      replacementMatchesCurrentSlot={filmMailReplacementMatchesCurrentSlot}
                      filmMailPreviewFallbackRecommendation={filmMailPreviewFallbackRecommendation}
                      filmMailHiddenMovieId={filmMailHiddenMovieId}
                      onSwitchTemplates={() => setShowTemplateSwitcher((current) => !current)}
                    />
                    </div>
                    {galleryPromptOpen && (
                      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
                        <div className="w-full max-w-sm rounded-[2rem] border border-amber-400/20 bg-[#050816] p-6 text-center shadow-[0_0_50px_rgba(0,0,0,0.8)] ring-1 ring-white/10">

                          <h3 className="text-2xl font-bold text-amber-500" style={{ fontFamily: 'Georgia, serif' }}>
                            {hasContributedToCurrentPeriod ? 'POSTBOXD IS OPEN' : `UNLOCK ${selectedPeriodLabel}`}
                          </h3>

                          <p className="mt-3 text-sm leading-relaxed text-slate-300">
                            {hasContributedToCurrentPeriod
                              ? `You've dropped a film for ${selectedPeriodLabel}! You have full access to Postboxd. Want to see what the community is watching?`
                              : `There is a secret gallery of films passed forward by the community. To unlock it for ${selectedPeriodLabel}, close this prompt and drop a favorite film into the wiggling Mailbox at the top of your board!`}
                          </p>

                          <div className="mt-8 flex flex-col gap-3">
                            <button
                              onClick={() => {
                                setGalleryPromptOpen(false)
                                if (hasContributedToCurrentPeriod) {
                                  setShowCommunityMailbox(true)
                                } else {
                                  window.scrollTo({ top: 0, behavior: 'smooth' })
                                  setHighlightMailbox(true)
                                  setTimeout(() => setHighlightMailbox(false), 2500)
                                }
                              }}
                              className="rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold uppercase tracking-wider text-slate-950 transition hover:bg-amber-400"
                            >
                              {hasContributedToCurrentPeriod ? 'Enter Postboxd' : 'Take me to the Mailbox'}
                            </button>

                            <button
                              onClick={() => setGalleryPromptOpen(false)}
                              className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
                            >
                              Maybe Later
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                    {/* ---------------------------------------- */}

                  </>
                ) : isLoading ? (
                  <div className="rounded-[2rem] border border-white/10 bg-slate-950/70 p-8 text-center shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-2xl">
                      🎞️
                    </div>
                    <p className="text-lg font-semibold text-white">The reels are loading…</p>
                    <p className="mt-2 text-sm leading-6 text-slate-400">
                      Your posters are coming in one by one. The Tierbox will fill up as each film resolves.
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-3">
                      <button
                        onClick={() => {
                          stopActiveLoad()
                          clearSavedPendingGeneration()
                          setPendingGeneration(null)
                          setLoading(false)
                          setStalled(false)
                          resetToHome()
                        }}
                        className="rounded-xl border border-white/15 bg-transparent px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white"
                      >
                        Retry
                      </button>
                    </div>

                    {stalled && (
                      <div className="mt-4 flex items-center justify-center gap-3">
                        <p className="text-sm text-red-400">Still loading — this may take a moment. You can retry or go back.</p>
                        <button
                          onClick={() => {
                            setStalled(false)
                            setError(null)
                            void startGeneration()
                          }}
                          className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-white/10"
                        >
                          Retry
                        </button>
                        <button
                          onClick={() => { resetToHome() }}
                          className="rounded-xl border border-white/15 bg-transparent px-4 py-2 text-sm font-semibold text-slate-400 hover:text-white"
                        >
                          Back
                        </button>
                      </div>
                    )}
                    <div className="mt-6">
                      <LoadingPosterGrid />
                    </div>
                  </div>
                ) : isFutureSelection ? (
                  <div className="rounded-[2rem] border border-white/10 bg-slate-950/70 p-8 text-center shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur">

                    <p className="text-lg font-semibold text-white">Trying to log films films from the future you are, young padawan.</p>
                    <p className="mt-2 text-sm leading-6 text-slate-300">

                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-300">
                      Here&apos;s a movie for a time traveller like you.
                    </p>

                    <div className="mx-auto mt-6 w-fit rounded-2xl border border-white/10 bg-white/5 p-4">
                      <img
                        src={currentFuturePick.posterUrl}
                        alt="time travel movie poster"
                        className="h-56 w-40 rounded-lg object-cover"
                        loading="lazy"
                      />
                      <p className="mt-3 text-center text-sm font-semibold text-white">
                        {currentFuturePick.title}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-center gap-3">
                      <button
                        onClick={resetToHome}
                        className="rounded-xl border border-white/15 bg-transparent px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white"
                      >
                        Pick another period
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[2rem] border border-white/10 bg-slate-950/70 p-8 text-center shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur">
                    <p className="text-lg font-semibold text-white">
                      You didn&apos;t watch anything in {selectedPeriodLabel}
                    </p>

                    <div className="mx-auto mt-6 w-full max-w-5xl rounded-2xl border border-white/10 bg-white/5 p-3 sm:p-4">
                      <img
                        src="/pills.png"
                        alt="No movies found"
                        className="mx-auto h-auto w-full rounded-xl object-contain"
                        loading="lazy"
                      />
                    </div>

                    <div className="mt-4 flex items-center justify-center gap-3">
                      <button
                        onClick={resetToHome}
                        className="rounded-xl border border-white/15 bg-transparent px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white"
                      >
                        Back home
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </PageShell>
    )
  }

  // ─── Home screen ──────────────────────────────────────────────────────────

  return (
    <PageShell backgroundPosters={homeBackgroundPosters}>
      <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 sm:py-10 lg:px-8">

        {/* Brand */}
        <header className="mb-4 text-center sm:mb-10">
          <Brand />
          <p className="mt-4 text-sm font-medium tracking-widest text-slate-500 uppercase">
            {/* Your watchlist. Your verdicts. Your Tierbox. */}
          </p>
        </header>

        {/* Main card */}
        <section className="overflow-hidden rounded-[1.35rem] border border-white/10 bg-slate-950/82 shadow-2xl shadow-black/20 ring-1 ring-white/5 backdrop-blur sm:rounded-[2rem]">
          <div className="grid gap-0 lg:grid-cols-[1.1fr_0.9fr]">

            {/* Left — hero copy */}
            <div className="min-w-0 border-b border-white/8 p-4 sm:p-8 lg:border-b-0 lg:border-r">
              <h1 className="mt-1 max-w-[12ch] text-[1.72rem] font-semibold leading-[1.02] tracking-tight text-white sm:mt-4 sm:max-w-lg sm:text-5xl sm:leading-[1.1]">
                Every film you've watched,{' '}
                <span className="text-amber-300">ranked the way it deserves.</span>
              </h1>
              <p className="mt-3 max-w-lg text-[13px] leading-5 text-slate-300 sm:mt-5 sm:text-lg sm:leading-7">
                Upload your Letterboxd export or drop in a public list link. Pick a template, drag your posters to their deserved tiers, and share the discourse.
              </p>

              <div className="mt-4 rounded-2xl border border-sky-400/20 bg-sky-400/8 px-3 py-3 text-[12px] leading-5 text-sky-200/80 sm:mt-6 sm:px-4 sm:text-sm sm:leading-6">
                <span className="font-semibold text-sky-300">
                  Best route (Phone Users):
                </span>{' '}
                Letterboxd’s app can be flaky when you try to export data. Press and hold the button below and tap 'open in new tab to sign in, then use the
                'Download your Letterboxd export' button to grab the file directly.
                {/* That is the most reliable path. */}

                <div className="mt-4">
                  <a
                    href="https://letterboxd.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center rounded-xl bg-amber-400 px-4 py-2 font-semibold text-slate-950 transition hover:bg-amber-300"
                  >
                    Open Letterboxd Login <br />
                    {/* (Open in new tab) */}
                  </a>
                </div>
              </div>
            </div>

            {/* Right — form */}
            <div className="relative min-w-0 p-4 sm:p-6">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/40 to-transparent" />

              <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
                <div className="relative">
                  {showExportButtonHighlight && (
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1 h-[calc(100%+8px)] w-[calc(100%+8px)] overflow-visible"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                    >
                      <rect
                        x="1"
                        y="1"
                        width="98"
                        height="98"
                        rx="10"
                        fill="none"
                        stroke="rgba(56,189,248,0.95)" /* Swapped to Sky Blue */
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray="90 320"
                        strokeDashoffset="410"
                        style={{ animation: 'tierbox-border-sweep 2.2s ease-out 1' }}
                      />
                      <rect
                        x="1"
                        y="1"
                        width="98"
                        height="98"
                        rx="10"
                        fill="none"
                        stroke="rgba(255,255,255,0.1)"
                        strokeWidth="1"
                      />
                    </svg>
                  )}
                  <a
                    href="https://letterboxd.com/data/export/"
                    target="_blank"
                    rel="noreferrer"
                    title="Dont worry, its from the official source"
                    className="group relative z-10 flex min-h-14 w-full items-center justify-center gap-3 overflow-hidden rounded-2xl border border-sky-400/40 bg-gradient-to-r from-sky-500/15 via-sky-400/10 to-blue-500/15 px-5 py-4 text-sm font-bold text-sky-100 shadow-[0_0_25px_rgba(56,189,248,0.15)] transition-all duration-300 hover:scale-[1.01] hover:border-sky-400/70 hover:shadow-[0_0_35px_rgba(56,189,248,0.35)]"
                  >
                    <>
                      <span className="transition-transform group-hover:translate-y-0.5">
                        <img
                          src="/letterboxd.png"
                          alt="Letterboxd Export"
                          className="h-6 w-6 object-contain"
                        />
                      </span>
                      <span>
                        Download your Letterboxd export
                      </span>
                    </>
                  </a>
                </div>
                {/* Source toggle */}
                <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => { setSourceMode('export'); setError(null) }}
                    className={`group rounded-[1.25rem] border px-3 py-3 text-left transition-all sm:px-4 sm:py-4 ${sourceMode === 'export'
                      ? 'border-amber-300/70 bg-amber-300/10 shadow-[0_0_0_1px_rgba(251,191,36,0.08)]'
                      : 'border-white/10 bg-black/15 hover:border-white/20 hover:bg-white/5'
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-amber-400/10 text-base transition group-hover:bg-amber-400/18 sm:h-10 sm:w-10 sm:text-lg">
                        📦
                      </div>
                      <div>
                        <div className="text-[13px] font-semibold text-white sm:text-sm">Use my export</div>
                        <p className="mt-0.5 text-[11px] leading-4 text-slate-400 sm:text-xs sm:leading-5">Upload your Letterboxd ZIP</p>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setSourceMode('list'); setError(null) }}
                    className={`group rounded-[1.25rem] border px-3 py-3 text-left transition-all sm:px-4 sm:py-4 ${sourceMode === 'list'
                      ? 'border-amber-300/70 bg-amber-300/10 shadow-[0_0_0_1px_rgba(251,191,36,0.08)]'
                      : 'border-white/10 bg-black/15 hover:border-white/20 hover:bg-white/5'
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-sky-400/10 text-base transition group-hover:bg-sky-400/18 sm:h-10 sm:w-10 sm:text-lg">
                        🔗
                      </div>
                      <div>
                        <div className="text-[13px] font-semibold text-white sm:text-sm">A list link</div>
                        <p className="mt-0.5 text-[11px] leading-4 text-slate-400 sm:text-xs sm:leading-5">Paste any public Letterboxd list</p>
                      </div>
                    </div>
                  </button>
                </div>

                {sourceMode === 'export' ? (
                  <>


                    <label className="block cursor-pointer">
                      <input
                        type="file"
                        accept=".zip"
                        className="hidden"
                        onChange={(event) => {
                          void handleExportFileChange(event.target.files?.[0] ?? null)
                        }}
                      />
                      <div className="rounded-[1.4rem] border border-dashed border-white/15 bg-black/20 px-3 py-3 transition hover:border-amber-300/40 hover:bg-white/5 sm:px-4 sm:py-4">
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400/10 text-lg sm:h-12 sm:w-12 sm:text-xl">
                            📦
                          </div>
                          <div className="min-w-0">
                            <div className={`truncate text-[13px] font-semibold ${exportFile ? 'text-white' : 'text-slate-400'} sm:text-sm`}>
                              {exportFile ? exportFile.name : 'Tap to choose your export file'}
                            </div>
                            <div className="mt-1 text-[10px] uppercase tracking-[0.24em] text-slate-500 sm:text-xs sm:tracking-[0.28em]">
                              UPLOAD YOUR EXPORT ZIP FILE
                            </div>
                          </div>
                        </div>
                      </div>
                    </label>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400 sm:text-xs">
                          Year I watched
                        </label>
                        <div className="relative" ref={yearDropdownRef}>
                          <button
                            type="button"
                            onClick={() => setIsYearMenuOpen((open) => !open)}
                            className="min-h-12 w-full rounded-2xl border border-white/12 bg-gradient-to-b from-white/8 to-white/4 px-3 py-3 text-left text-sm font-medium text-white outline-none transition hover:border-amber-300/50 focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20 sm:px-4 sm:text-base"
                            aria-haspopup="listbox"
                            aria-expanded={isYearMenuOpen}
                          >
                            <span>{loggedInYear}</span>
                            <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-slate-400">
                              <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className={`transition-transform ${isYearMenuOpen ? 'rotate-180' : ''}`}>
                                <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                              </svg>
                            </span>
                          </button>

                          {isYearMenuOpen && (
                            <div className="absolute bottom-full z-30 mb-2 max-h-64 w-full overflow-y-auto rounded-2xl border border-white/15 bg-[#090f23] shadow-xl shadow-black/40" role="listbox" aria-label="Year I watched">
                              {yearOptions.map((year) => {
                                const value = String(year)
                                return (
                                  <button
                                    key={value}
                                    type="button"
                                    onClick={() => {
                                      setLoggedInYear(value)
                                      setIsYearMenuOpen(false)
                                    }}
                                    className={`w-full px-4 py-2.5 text-left text-sm transition ${loggedInYear === value ? 'bg-amber-300/20 text-amber-200' : 'text-slate-200 hover:bg-white/10'}`}
                                  >
                                    {year}
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400 sm:text-xs">
                          Logged month
                        </label>
                        <div className="relative" ref={monthDropdownRef}>
                          <button
                            type="button"
                            onClick={() => setIsMonthMenuOpen((open) => !open)}
                            className="min-h-12 w-full rounded-2xl border border-white/12 bg-gradient-to-b from-white/8 to-white/4 px-3 py-3 text-left text-sm font-medium text-white outline-none transition hover:border-amber-300/50 focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20 sm:px-4 sm:text-base"
                            aria-haspopup="listbox"
                            aria-expanded={isMonthMenuOpen}
                          >
                            <span>{selectedMonthLabel}</span>
                            <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-slate-400">
                              <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className={`transition-transform ${isMonthMenuOpen ? 'rotate-180' : ''}`}>
                                <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                              </svg>
                            </span>
                          </button>

                          {isMonthMenuOpen && (
                            <div className="absolute bottom-full z-30 mb-2 max-h-64 w-full overflow-y-auto rounded-2xl border border-white/15 bg-[#090f23] shadow-xl shadow-black/40" role="listbox" aria-label="Logged month">
                              <button
                                type="button"
                                onClick={() => {
                                  setWatchedMonth('')
                                  setIsMonthMenuOpen(false)
                                }}
                                className={`w-full px-4 py-2.5 text-left text-sm transition ${watchedMonth === '' ? 'bg-amber-300/20 text-amber-200' : 'text-slate-200 hover:bg-white/10'}`}
                              >
                                All year
                              </button>
                              {MONTH_LABELS.map((label, idx) => {
                                const value = String(idx + 1)
                                return (
                                  <button
                                    key={label}
                                    type="button"
                                    onClick={() => {
                                      setWatchedMonth(value)
                                      setIsMonthMenuOpen(false)
                                    }}
                                    className={`w-full px-4 py-2.5 text-left text-sm transition ${watchedMonth === value ? 'bg-amber-300/20 text-amber-200' : 'text-slate-200 hover:bg-white/10'}`}
                                  >
                                    {label}
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="min-h-14 w-full rounded-2xl bg-amber-400 px-4 py-3 text-base font-semibold text-slate-900 transition hover:bg-amber-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:px-5 sm:py-4 sm:text-lg"
                    >
                      {isLoading ? 'Building your Tierbox…' : 'Build My Tierbox →'}
                    </button>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        {/* Removed the external link, just the clean label now */}
                        <label className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">
                          Public Letterboxd list link
                        </label>

                        <input
                          className="min-h-12 w-full rounded-2xl border border-white/12 bg-white/5 px-4 py-3 text-base text-white placeholder:text-slate-500 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20"
                          placeholder="https://letterboxd.com/official/list/top-250-films…"
                          value={listUrl}
                          onChange={(event) => { setListUrl(event.target.value); setError(null) }}
                        />

                        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">

                          {/* Left Side: Either the tip OR the active title */}
                      <div className="flex-1 pt-1 sm:pt-2">
                        {listUrl && extractListNameFromUrl(listUrl) ? (
                          <p className="text-xs font-semibold text-amber-400/90 drop-shadow-sm">
                            Ready to rank: {extractListNameFromUrl(listUrl)}
                          </p>
                        ) : (
                          <p className="text-xs leading-5 text-slate-500">
                            Any public list page on Letterboxd works.
                          </p>
                        )}
                      </div>

                          {/* Right Side: The Fixed Roulette Button */}
                          <button
                            type="button"
                            onClick={() => {
                              const communityRoulette = [
                                'https://letterboxd.com/oscars/list/oscar-winning-films-best-picture/',
                                'https://letterboxd.com/festival_cannes/list/70-years-of-the-palme-dor-70-ans-de-la-palme/',
                                'https://letterboxd.com/briantt/list/studio-ghibli-ranked/',
                                'https://letterboxd.com/jack/list/pixar/',
                                'https://letterboxd.com/davidehrlich/list/christopher-nolan-films-ranked/',
                                'https://letterboxd.com/indiewire/list/all-of-quentin-tarantinos-movies-ranked/',
                                'https://letterboxd.com/parkes/list/denis-villeneuves-filmography-ranked/',
                                'https://letterboxd.com/thebigpic/list/mission-impossible-movie-rankings/',
                                'https://letterboxd.com/bfi/list/marvel-cinematic-universe/',
                                'https://letterboxd.com/larsenonfilm/list/marvel-cinematic-universe-ranked/',
                                // 'https://letterboxd.com/schaffrillas/list/fine-my-mission-impossible-ranking/'
                              ];
                              const randomList = communityRoulette[Math.floor(Math.random() * communityRoulette.length)]
                              setListUrl(randomList)
                              setError(null)
                            }}
                            className="w-full shrink-0 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm font-semibold text-amber-200 transition hover:bg-amber-400/25 hover:text-amber-100 sm:w-fit sm:px-3 sm:py-1.5 sm:text-[11px]"
                          >
                            🪄 Rank what others are ranking
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="min-h-14 w-full rounded-2xl bg-amber-400 px-4 py-3 text-base font-semibold text-slate-900 transition hover:bg-amber-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:px-5 sm:py-4 sm:text-lg"
                      >
                        {isLoading ? 'Building your Tierbox…' : 'Build My Tierbox →'}
                      </button>
                    </div>
                    {/* <button
                    type="submit"
                    disabled={isLoading}
                    className="min-h-14 w-full rounded-2xl bg-amber-400 px-4 py-3 text-base font-semibold text-slate-900 transition hover:bg-amber-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:px-5 sm:py-4 sm:text-lg"
                  >
                    {isLoading ? 'Building your Tierbox…' : 'Build My Tierbox →'}
                  </button> */}
                  </div>)}
              </form>
            </div>
          </div>
        </section>
        {/* --- NEW FLUID SCROLL TIPS SECTION --- */}
        {/* --- FLUID SCROLL TIPS SECTION --- */}
        {/* --- FLUID SCROLL TIPS SECTION --- */}
        <section className="mt-16 mb-12 sm:mt-24 sm:mb-16">
          <FadeIn>
            <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/85 p-8 shadow-2xl shadow-black/40 ring-1 ring-white/5 backdrop-blur sm:p-10">

              <div className="mb-8 border-b border-white/10 pb-6 sm:mb-10">
                <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Things you're probably ignoring
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  Who reads this Anyways?
                </p>
              </div>

              {/* Grid: 2 rows of 3 items total (2 tips, 1 image placeholder) */}
              <div className="grid gap-8 sm:grid-cols-3">
                {/* Row 1 */}
                <div className="flex flex-col">
                  <h3 className="mb-2 text-lg font-semibold text-sky-100">Rank what you watched</h3>
                  <p className="text-sm leading-6 text-slate-400">
                    Just upload your Letterboxd export, select the year and month, and rank films without any recency bias. It's your verdict, be proud.
                  </p>
                </div>
                <div className="flex flex-col">
                  <h3 className="mb-2 text-lg font-semibold text-sky-100">Settle/amplify the debate</h3>
                  <p className="text-sm leading-6 text-slate-400">
                    Make a public list on Letterboxd, add the movies everyone wants to judge, and paste the link above. Screen-share on Discord with friends and let the chaos begin.
                  </p>
                </div>

                <div className="flex flex-col">
                  <h3 className="mb-2 text-lg font-semibold text-sky-100">You've Got Mail!</h3>
                  <p className="text-sm leading-6 text-slate-400">
                    <strong>Postboxd</strong> : A reliable reccomendation from a previous user will be waiting for you. Be sure to send your own prized possesion in the Postbox for the future generation.
                  </p>
                </div>

                {/* The Image Placeholder */}


                {/* Row 2 */}
                <div className="flex flex-col">
                  {/* <h3 className="mb-2 text-lg font-semibold text-emerald-100">Showcase and start an argument</h3>
                  <p className="text-sm leading-6 text-slate-400">
                    Export a crisp, high-res image of your board or generate a web link. Drop it in the group chat or Instagram story and watch the world burn.
                  </p> */}
                  <h3 className="mb-2 text-lg font-semibold text-amber-100">Your Tierbox. Your rules</h3>
                  <p className="text-sm leading-6 text-slate-400">
                    Hate our templates? Use the <strong>Custom</strong> option to write your own unhinged tier names. Rename them on the fly while you rank. Go crazy!
                  </p>
                </div>

                <div className="flex flex-col">
                  <h3 className="mb-2 text-lg font-semibold text-rose-100">Showcase and Start the argument</h3>
                  <p className="text-sm leading-6 text-slate-400">
                    Export a crisp, high-res image of your Tierbox or generate a web link. Drop it in the group chat or Instagram story and watch the world burn.
                  </p>
                </div>


                {/* The Scorsese Placeholder */}
                {/* The Scorsese Placeholder */}
                {/* The Scorsese Placeholder */}
                <div className="flex h-full items-center justify-center pt-4 sm:pt-0">
                  <img
                    src="/scorsese.png"
                    alt="Scorsese"
                    // mix-blend-lighten is the magic trick here!
                    className="h-auto w-full max-w-[220px] object-contain opacity-80 mix-blend-lighten transition-all duration-500 hover:scale-105 hover:opacity-100 sm:max-w-[260px]"
                  />
                </div>
              </div>

              {/* The Nice Guys reference */}
              <div className="mt-12 text-center text-xs text-slate-600 italic">
                ...and rank, and share, and argue <del>and stuff</del>.
              </div>

            </div>
          </FadeIn>
        </section>
        {/* --------------------------------------- */}
        {/* --------------------------------------- */}
        {/* Error state */}
        {error && (
          <p className="mt-5 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-center text-sm text-red-300">
            {error}
          </p>
        )}

        {/* Footer */}
        <footer className="mt-10 text-center">
          <p className="text-sm italic text-slate-400 transition-opacity duration-300">
            {footerQuote}
          </p>
          {/* THE DYNAMIC ENTRY BUTTON */}
          <button
            onClick={() => setShowCommunityMailbox(true)}
            className={`text-xs font-semibold tracking-widest uppercase transition-colors ${hasContributedToCurrentPeriod
              ? 'text-amber-500 hover:text-amber-400 drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]'
              : 'text-slate-500 hover:text-slate-300'
              }`}
          >
            {hasContributedToCurrentPeriod ? '🔓 View the Public Postbox' : `🔒 Unlock the ${selectedPeriodLabel} Postbox`}
          </button>
        </footer>

        {/* UPDATE YOUR STYLE BLOCK TO THIS */}
        <style>{`
          @keyframes tierbox-border-sweep {
            0% { stroke-dashoffset: 410; opacity: 0; }
            10% { opacity: 1; }
            75% { opacity: 1; }
            100% { stroke-dashoffset: 0; opacity: 0; }
          }
          
          /* NEW: Mailbox Wiggle Animation */
          @keyframes mailbox-wiggle {
            0%, 90% { transform: rotate(0deg) scale(1); }
            92% { transform: rotate(-8deg) scale(1.1); }
            94% { transform: rotate(8deg) scale(1.1); }
            96% { transform: rotate(-8deg) scale(1.1); }
            98% { transform: rotate(8deg) scale(1.1); }
            100% { transform: rotate(0deg) scale(1); }
          }
          
          .le-film-mail-launcher {
            animation: mailbox-wiggle 8s infinite;
            transform-origin: center;
          }
          
          /* Stop wiggling if they hover over it */
          .le-film-mail-launcher:hover {
            animation: none !important;
          }
            /* The focused Mailbox Wiggle Animation */
          @keyframes mailbox-attention {
            0%, 100% { transform: rotate(0deg) scale(1); }
            15% { transform: rotate(-15deg) scale(1.15); }
            30% { transform: rotate(15deg) scale(1.15); }
            45% { transform: rotate(-15deg) scale(1.15); }
            60% { transform: rotate(15deg) scale(1.15); }
            75% { transform: rotate(-15deg) scale(1.15); }
            90% { transform: rotate(15deg) scale(1.15); }
          }
          
          /* The default state is now completely still */
          .le-film-mail-launcher {
            transform-origin: bottom center !important; 
            transition: transform 0.2s ease;
          }
          
          .le-film-mail-launcher:hover {
            transform: scale(1.05) !important;
          }

          /* The animation ONLY fires when the parent has our trigger class */
          .trigger-wiggle .le-film-mail-launcher {
            animation: mailbox-attention 0.8s ease-in-out 3 !important; /* Wiggles 3 times rapidly */
          }
        `}</style>

      </div>
    </PageShell>
  )
}