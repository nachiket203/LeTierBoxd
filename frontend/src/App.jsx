import { useRef, useState } from 'react'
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
        className={compact ? 'h-12 w-12 rounded-2xl' : 'h-16 w-16 rounded-3xl sm:h-20 sm:w-20'}
      />
      <div className={`flex flex-col items-start leading-none text-left ${compact ? 'text-lg' : 'text-xl sm:text-2xl'}`}>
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
        className={`absolute inset-0 h-full w-full object-cover ${template.id === 'letterboxd-user' ? 'object-contain p-8 opacity-[0.2]' : 'opacity-[0.18]'}`}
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
        className="absolute inset-0 h-full w-full object-cover opacity-[0.18]"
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
  const [screen, setScreen] = useState('home')
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [exportFile, setExportFile] = useState(null)
  const exportRootRef = useRef(null)
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const [showCustomEditor, setShowCustomEditor] = useState(false)
  const [customTierDraft, setCustomTierDraft] = useState(CUSTOM_TEMPLATE?.tiers || [])
  const loadAbortRef = useRef(null)
  const {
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
    toggleEditing,
  } = useTierStore()

  const hasMovies = unranked.length > 0 || Object.values(tierMovies).some((tier) => tier.length > 0)

  function stopActiveLoad() {
    if (loadAbortRef.current) {
      loadAbortRef.current.abort()
      loadAbortRef.current = null
    }
  }

  function handleSubmit(event) {
    event.preventDefault()

    if (!exportFile) {
      setError('Choose a Letterboxd export file first.')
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
          year,
          file: exportFile,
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
      const parts = stem.split(/[_\-\. ]+/).filter(Boolean)
      return (parts[0] || stem).slice(0, 32)
    } catch {
      return 'letterboxd'
    }
  }

  function buildExportFileName() {
    const username = extractUsernameFromRaw(exportFile?.name || 'letterboxd')
    const y = year || String(new Date().getFullYear())
    return `${username}-letierboxd-${y}.png`
  }

  async function handleShareBoard() {
    if (!exportRootRef.current) return
    try {
      const { toPng } = await import('html-to-image')

      // source container (wrap containing header + board)
      const root = exportRootRef.current
      const container = root.querySelector('.le-tierboard-export-surface') || root

      // clone the board container only, then build a small header above it
      const boardClone = container.cloneNode(true)
      const username = extractUsernameFromRaw(exportFile?.name || 'letterboxd')
      const header = document.createElement('div')
      header.className = 'le-export-header'
      header.style.cssText = 'display:flex;align-items:center;gap:12px;padding:12px 18px;color:white;'
      const logo = document.createElement('img')
      logo.src = '/lb.png'
      logo.alt = 'LeTierBoxd'
      logo.style.cssText = 'width:48px;height:48px;object-fit:contain;border-radius:8px;'
      const title = document.createElement('div')
      title.style.cssText = 'font-weight:700;font-size:18px'
      title.textContent = `${username}'s Letierboxd ${year}`
      header.appendChild(logo)
      header.appendChild(title)

      const wrapper = document.createElement('div')
      wrapper.appendChild(header)
      wrapper.appendChild(boardClone)
      const clone = wrapper

      // force a portrait-friendly width and ensure the board wraps posters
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

        // force row containers to wrap instead of scrolling horizontally
        const rowSelectors = '[class*="overflow-x-auto"], [class*="flex-nowrap"], [class*="sm:flex-wrap"]'
        const rows = boardClone.querySelectorAll(rowSelectors)
        rows.forEach(r => {
          r.style.flexWrap = 'wrap'
          r.style.overflowX = 'visible'
          r.style.justifyContent = 'flex-start'
          r.style.alignItems = 'flex-start'
          r.style.gap = '8px'
        })

        // make posters a consistent export-friendly size
        const posters = boardClone.querySelectorAll('.movie-poster')
        posters.forEach(p => {
          p.style.width = '112px'
        })
      } catch (e) {
        // ignore styling failures
      }

      // remove UI controls we don't want in the exported image (edit buttons, unranked pool, export button, etc.)
      try {
        const classSelectors = ['.le-edit-controls', '.le-share-controls', '.edit-controls', '.edit-tiers', '.tier-edit-button', '.tier-controls', '.unranked-pool', '.UnrankedPool', '.unranked', '.unranked-container']
        clone.querySelectorAll(classSelectors.join(',')).forEach(n => n.remove())

        // remove any explicit buttons or links that are clearly export/edit/unranked controls
        const badTextRegex = /(edit tiers|^edit$|unranked|export board|^export$|share board|^share$)/i
        Array.from(clone.querySelectorAll('button, a')).forEach((el) => {
          const text = (el.textContent || '').replace(/\s+/g, ' ').trim()
          if (text && badTextRegex.test(text)) el.remove()
          try {
            const aria = (el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title'))) || ''
            if (aria && badTextRegex.test(aria.trim())) el.remove()
          } catch (e) {}
        })

        // remove any small textual labels that explicitly say "Unranked" or "Edit Tiers"
        Array.from(clone.querySelectorAll('p, span')).forEach((el) => {
          const text = (el.textContent || '').trim()
          if (text && /\b(unranked|edit tiers|edit)\b/i.test(text)) el.remove()
        })
      } catch (e) {
        // non-fatal
      }

      // render offscreen
      const offscreen = document.createElement('div')
      offscreen.style.position = 'fixed'
      offscreen.style.left = '-9999px'
      offscreen.style.top = '0'
      offscreen.style.opacity = '0'
      offscreen.style.pointerEvents = 'none'
      offscreen.appendChild(clone)
      document.body.appendChild(offscreen)

      // inline images to avoid CORS taint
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

      const dataUrl = await toPng(clone, { cacheBust: true, pixelRatio: 2, backgroundColor: '#050816' })

      inlineRestore && inlineRestore()
      document.body.removeChild(offscreen)

      const link = document.createElement('a')
      link.href = dataUrl
      link.download = buildExportFileName()
      document.body.appendChild(link)
      link.click()
      link.remove()

    } catch (err) {
      console.error('Export failed', err)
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
                <TierBoard templateId={selectedTemplate} onBack={resetToHome} onShare={handleShareBoard} />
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
              <p className="text-sm font-semibold uppercase tracking-[0.35em] text-emerald-300/80">Upload your export</p>
              <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Turn a Letterboxd export into a board worth arguing about.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
                Upload your file, pick a template, and keep ranking while posters stream into the pool.
              </p>

              <div className="mt-5 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-sm leading-6 text-amber-100">
                The Letterboxd mobile app is not recommended. It tends to crash, so use a browser for the export instead.
              </div>
            </div>

            <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 shadow-xl shadow-black/15 backdrop-blur">
              <form onSubmit={handleSubmit} className="space-y-4">
                <label className="block cursor-pointer">
                  <input
                    type="file"
                    accept=".zip,.csv,.xlsx,.xlsm"
                    className="hidden"
                    onChange={(event) => setExportFile(event.target.files?.[0] ?? null)}
                  />

                  <div className="rounded-[1.4rem] border border-dashed border-white/15 bg-black/20 px-4 py-4 transition hover:border-amber-300/40 hover:bg-white/5">
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/10 text-xl">
                        📦
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-base font-semibold text-white">
                          {exportFile ? exportFile.name : 'Drop your Letterboxd export ZIP or workbook'}
                        </div>
                        <div className="mt-1 text-xs uppercase tracking-[0.28em] text-slate-400">ZIP, CSV, XLSX accepted</div>
                      </div>
                    </div>
                  </div>
                </label>

                <div className="grid gap-3 sm:grid-cols-[0.9fr_1.1fr]">
                  <input
                    className="min-h-12 w-full rounded-2xl border border-white/12 bg-white/5 px-4 py-3 text-base text-white placeholder:text-slate-400 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20"
                    placeholder="Year (e.g. 2024)"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={year}
                    onChange={(event) => setYear(event.target.value)}
                    required
                  />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="min-h-12 rounded-2xl bg-amber-400 px-5 py-3 font-semibold text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isLoading ? 'Building…' : 'Generate'}
                  </button>
                </div>

                <a
                  href="https://letterboxd.com/data/export/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-950 shadow-md transition hover:bg-amber-300"
                  aria-label="Open Letterboxd direct export page"
                >
                  Download Letterboxd export
                </a>

                <p className="text-xs leading-5 text-slate-400">
                  Use the browser export page if the app gives you trouble. The direct link is the quickest path to the ZIP.
                </p>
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