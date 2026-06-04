import { useDroppable } from '@dnd-kit/core'
import { useEffect, useRef, useState } from 'react'

let previewIntroPlayed = false

function FilmMailLauncher({ hidden = false, recommendation, loading, error, onOpenPreview, mailboxCount, onHoverChange, filmMailSelectedMovie, selectedMovieId, onOpenPassForward, dropFlashMovie }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'film-mail-dropzone' })
  const [isHovered, setIsHovered] = useState(false)
  const showOpenBox = isHovered || isOver
  const showDragOpenBox = isOver

  useEffect(() => {
    onHoverChange?.(showOpenBox)
  }, [showOpenBox, onHoverChange])

  if (hidden) return null

  if (loading) {
    return (
      <div
        ref={setNodeRef}
        data-export-ignore="true"
        className="le-film-mail-launcher group fixed right-3 top-3 z-[60] flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/92 px-3 py-2 text-left shadow-2xl shadow-black/25 ring-1 ring-white/5 backdrop-blur transition sm:right-4 sm:top-4 sm:gap-3 sm:px-4"
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 sm:h-10 sm:w-10">
          <img src="/close_box.png" alt="You've Got Mail" className="h-7 w-7 object-contain sm:h-8 sm:w-8" />
        </div>
        <div className="hidden min-w-0 text-[9px] font-semibold uppercase tracking-[0.28em] text-amber-300/80 sm:block">
          <span className="block whitespace-nowrap">You've Got Mail!</span>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={setNodeRef}
      data-export-ignore="true"
      onClick={() => {
        if (filmMailSelectedMovie || selectedMovieId) {
          onOpenPassForward?.()
        } else {
          onOpenPreview?.()
        }
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role="button"
      tabIndex={0}
      aria-label="You've Got Mail drop zone"
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpenPreview?.()
        }
      }}
      className="le-film-mail-launcher group fixed right-3 top-3 z-[60] flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-slate-950/92 px-3 py-2 text-left shadow-2xl shadow-black/25 ring-1 ring-white/5 backdrop-blur transition hover:border-white/20 hover:bg-slate-950 sm:right-4 sm:top-4 sm:gap-3 sm:px-4"
    >
      <div className={`relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border will-change-transform transition-all duration-[450ms] sm:h-10 sm:w-10 ${showOpenBox ? 'border-amber-300/70 bg-amber-300/10 shadow-lg shadow-amber-300/15' : 'border-white/10 bg-white/5'} ${showDragOpenBox ? 'scale-[1.42] -translate-y-2 shadow-[0_0_44px_rgba(251,191,36,0.48)]' : 'scale-110 -translate-y-0.5'}`}>
        {dropFlashMovie && (
          <img
            src={dropFlashMovie.posterPath ? `https://image.tmdb.org/t/p/w780${dropFlashMovie.posterPath}` : '/mailbox.svg'}
            alt=""
            aria-hidden="true"
            className="film-mail-drop-squeeze absolute inset-0 h-full w-full object-cover"
          />
        )}
        <img
          src={showOpenBox ? '/open_box.png' : '/close_box.png'}
          alt="You've Got Mail"
          className={`relative z-10 h-7 w-7 object-contain transition-all duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] sm:h-8 sm:w-8 ${showDragOpenBox ? 'scale-[1.46]' : showOpenBox ? 'scale-[1.12]' : ''}`}
        />
      </div>
      <div className="hidden min-w-0 text-[9px] font-semibold uppercase tracking-[0.28em] text-amber-300/80 sm:block">
        <span className="block whitespace-nowrap">You've Got Mail!</span>
      </div>
    </div>
  )
}

function MailboxDropZone({ selectedMovie }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'film-mail-dropzone' })

  return (
    <div ref={setNodeRef} className={`mt-4 rounded-[1.75rem] border p-4 text-center transition ${isOver ? 'border-amber-300/60 bg-amber-300/10' : 'border-white/10 bg-white/5'}`}>
      <div className="mx-auto w-full max-w-xs">
        {selectedMovie?.posterPath ? (
          <img
            src={`https://image.tmdb.org/t/p/w780${selectedMovie.posterPath}`}
            alt={selectedMovie.title}
            className="mx-auto h-auto w-full max-w-[240px] rounded-2xl object-cover shadow-lg shadow-black/30"
          />
        ) : (
          <img src="/mailbox.svg" alt="Mailbox" className="mx-auto h-auto w-full max-w-[240px] rounded-2xl object-contain" />
        )}
      </div>
      {selectedMovie ? (
        <div className="mt-4">
          <p className="text-sm font-semibold text-white">{selectedMovie.title}</p>
          <p className="mt-1 text-xs text-slate-400">Dropped in. Now add a convincing note for the next visitor.</p>
        </div>
      ) : (
        <p className="mt-4 text-sm leading-6 text-slate-300">Drag one movie poster from your board into the mailbox.</p>
      )}
    </div>
  )
}

function FilmMailPassModal({ open, selectedMovie, message, onMessageChange, onClose, onSubmit, submitDisabled, submitting, warningText, onClearMovie, error, replacementRecommendation, replacementMatchesCurrentSlot }) {
  if (!open) return null

  const replacementMovie = replacementRecommendation?.movie

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/85 px-3 py-3 backdrop-blur-sm sm:items-start sm:px-4 sm:py-4 sm:pt-6">
      <div className="flex max-h-[calc(100vh-1rem)] w-full max-w-none flex-col overflow-hidden rounded-t-[2rem] border border-white/10 bg-slate-950 shadow-2xl shadow-black/40 ring-1 ring-white/5 sm:max-w-xl sm:rounded-[2rem]">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-amber-300/80">📮 You&apos;ve Got Mail!</p>
            <h3 className="mt-2 text-xl font-semibold text-white">Leave one movie for the next visitor</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-slate-200 hover:bg-white/10">
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-4 pt-4 sm:px-5 sm:pb-5">
          {/* {replacementMovie && (
            <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-4 text-sm leading-6 text-rose-50">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-rose-200/80">
                {replacementMatchesCurrentSlot ? 'This will replace your current recommendation, which was' : 'Your latest recommendation was'}
              </p>
              <div className="mt-3 flex gap-4">
                <img
                  src={replacementMovie.posterPath ? `https://image.tmdb.org/t/p/w780${replacementMovie.posterPath}` : '/mailbox.svg'}
                  alt={replacementMovie.title}
                  className="h-24 w-16 shrink-0 rounded-xl object-cover shadow-lg shadow-black/25"
                />
                <div className="min-w-0">
                  <p className="font-semibold text-white">{replacementMovie.title}</p>
                  {replacementRecommendation.message && (
                    <p className="mt-2 text-xs uppercase tracking-[0.24em] text-rose-200/70"> {replacementRecommendation.message}</p>
                  )}
                </div>
              </div>
            </div>
          )} */}

          <MailboxDropZone selectedMovie={selectedMovie} />

          {error && (
            <p className="mt-4 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm leading-6 text-rose-100">
              {error}
            </p>
          )}

          <div className="mt-4 space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">one line to make someone watch this film</label>
            <textarea
              value={message}
              onChange={(event) => onMessageChange(event.target.value.slice(0, 120))}
              maxLength={120}
              disabled={!selectedMovie}
              placeholder="What would you tell the next visitor?"
              className="min-h-24 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-amber-300/60 focus:ring-2 focus:ring-amber-300/15 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
              <button type="button" onClick={onClearMovie} className="font-semibold text-slate-400 hover:text-white">
                Clear movie
              </button>
              <span>{message.length}/120</span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-3 pb-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSubmit}
              disabled={submitDisabled || submitting}
              className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Sending…' : 'Send forward'}
            </button>
          </div>

          <p className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm leading-6 text-amber-100/90">
            {warningText}
          </p>
        </div>
      </div>
    </div>
  )
}

function FilmMailPreviewModal({ open, recommendation, fallbackRecommendation, loading, error, onBrowseMailbox, onPassForward, onClose }) {
  const [introReady, setIntroReady] = useState(() => previewIntroPlayed)

  useEffect(() => {
    if (!open) return
    if (previewIntroPlayed) {
      setIntroReady(true)
      return
    }

    setIntroReady(false)
    previewIntroPlayed = true
    const frame = window.requestAnimationFrame(() => setIntroReady(true))
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  if (!open) return null

  const visibleRecommendation = recommendation || fallbackRecommendation

  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-slate-950/70 px-3 py-3 backdrop-blur-sm sm:items-start sm:justify-end sm:px-4 sm:py-4">
      <div className={`w-full max-w-none overflow-hidden rounded-t-[2rem] border border-white/10 bg-slate-950 shadow-2xl shadow-black/40 ring-1 ring-white/5 sm:max-w-md sm:rounded-[2rem] ${introReady ? 'translate-y-0 scale-100 opacity-100 transition-all duration-300 ease-out' : 'film-mail-preview-pop'}`}>
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-amber-300/80">📬 You&apos;ve Got Mail!</p>
            <h3 className="mt-2 text-xl font-semibold text-white">
              {visibleRecommendation?.movie ? 'A recommendation from a visitor' : 'No Film Mail yet'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-slate-200 hover:bg-white/10">
            Close
          </button>
        </div>

        <div className="px-4 py-4 sm:px-5 sm:py-5">
          {loading ? (
            <div className="animate-pulse space-y-3">
              <div className="h-5 w-40 rounded-full bg-white/10" />
              <div className="h-32 rounded-2xl bg-white/10" />
              <div className="h-4 w-52 rounded-full bg-white/10" />
            </div>
          ) : error ? (
            <p className="text-sm leading-6 text-rose-200">{error}</p>
          ) : visibleRecommendation?.movie ? (
            <div className="space-y-4">
              <div className="flex gap-4">
                <img
                  src={visibleRecommendation.movie.posterPath ? `https://image.tmdb.org/t/p/w780${visibleRecommendation.movie.posterPath}` : '/mailbox.svg'}
                  alt={visibleRecommendation.movie.title}
                  className="w-24 shrink-0 rounded-2xl object-cover shadow-lg shadow-black/30"
                />
                <div className="min-w-0 flex-1 pt-1">
                  <p className="text-sm font-semibold text-white">{visibleRecommendation.movie.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-300">{visibleRecommendation.message}</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.26em] text-slate-500">
                    A mail from   
                      
                    @{visibleRecommendation.senderUser} · 
                  </p>
                  {/* {visibleRecommendation.periodLabel} */}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 text-center">
                <img src="/mailbox.svg" alt="Mailbox illustration" className="mx-auto h-32 w-auto object-contain" />
                <p className="mt-4 text-sm font-semibold text-white">No Film Mail yet.</p>
                <p className="mt-1 text-sm leading-6 text-slate-400">Be the first to leave a film behind for the next visitor.</p>
              </div>
            </div>
          )}

          <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-center text-slate-200">
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-amber-300/80">Film Mailbox</p>
            <p className="mt-2 text-base font-serif italic leading-7 text-slate-100/95">
              Pass on your recommendation to your successor, just put the Poster in the Postbox.
              DO YOUR DUTY!
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function FilmMailMailboxModal({ open, items, index, onPrev, onNext, onClose, error }) {
  const touchStartRef = useRef(null)

  if (!open) return null

  const current = items[index]

  const handleTouchStart = (event) => {
    touchStartRef.current = event.touches?.[0]?.clientX ?? null
  }

  const handleTouchEnd = (event) => {
    const start = touchStartRef.current
    const end = event.changedTouches?.[0]?.clientX ?? null
    if (start === null || end === null) return
    const delta = end - start
    if (Math.abs(delta) < 40) return
    if (delta < 0) onNext()
    else onPrev()
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/85 px-3 py-3 backdrop-blur-md sm:items-center sm:px-4 sm:py-6">
      <div className="relative w-full max-w-none overflow-hidden rounded-t-[2rem] border border-white/10 bg-slate-950 shadow-2xl shadow-black/50 ring-1 ring-white/5 sm:max-w-2xl sm:rounded-[2rem]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(251,191,36,0.16),_transparent_38%),radial-gradient(circle_at_bottom,_rgba(59,130,246,0.14),_transparent_36%)]" />
        <div className="relative flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-amber-300/80">📬 The Mailbox</p>
            <h3 className="mt-2 text-xl font-semibold text-white">Browse the films people passed on</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-slate-200 hover:bg-white/10">
            Close
          </button>
        </div>

        <div className="relative px-4 py-4 sm:px-5 sm:py-5">
          {error ? (
            <div className="py-8 text-center text-rose-100">{error}</div>
          ) : current ? (
            <div className="mx-auto max-w-md">
              <div
                className="overflow-hidden rounded-[1.8rem] border border-white/10 bg-white/5 p-4 shadow-2xl shadow-black/30"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                <img
                  src={current.movie?.posterPath ? `https://image.tmdb.org/t/p/w780${current.movie.posterPath}` : '/mailbox.svg'}
                  alt={current.movie?.title || 'Film Mail'}
                  className="mx-auto aspect-[2/3] w-full max-w-[280px] rounded-2xl object-cover shadow-lg shadow-black/30"
                />
                <div className="mt-4 text-center">
                  <p className="text-sm font-semibold text-white">A Mail from @{current.senderUser}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{current.message}</p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <button type="button" onClick={onPrev} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-white/10">
                  ← Previous
                </button>
                <p className="text-xs uppercase tracking-[0.28em] text-slate-500">
                  {index + 1} / {items.length}
                </p>
                <button type="button" onClick={onNext} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-white/10">
                  Next →
                </button>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-slate-300">No mail yet.</div>
          )}
        </div>
      </div>
    </div>
  )
}

export { FilmMailLauncher, FilmMailPassModal, FilmMailMailboxModal, FilmMailPreviewModal }
