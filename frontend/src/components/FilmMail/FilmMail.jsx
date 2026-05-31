import { useDroppable } from '@dnd-kit/core'
import { useEffect, useRef } from 'react'

function FilmMailLauncher({ recommendation, loading, error, onOpenPreview, mailboxCount, onHoverChange }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'film-mail-dropzone' })

  useEffect(() => {
    onHoverChange?.(isOver)
  }, [isOver, onHoverChange])

  if (loading) {
    return (
      <div
        ref={setNodeRef}
        className="group fixed right-4 top-4 z-[60] flex items-center gap-3 rounded-full border border-white/10 bg-slate-950/90 px-4 py-2 text-left shadow-2xl shadow-black/25 ring-1 ring-white/5 backdrop-blur transition"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5">
          <img src="/close_box.png" alt="You've Got Mail" className="h-8 w-8 object-contain" />
        </div>
        <div className="min-w-0 text-[9px] font-semibold uppercase tracking-[0.28em] text-amber-300/80">
          <span className="block whitespace-nowrap">You've Got Mail!</span>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={setNodeRef}
      onClick={onOpenPreview}
      role="button"
      tabIndex={0}
      aria-label="You've Got Mail drop zone"
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpenPreview?.()
        }
      }}
      className="group fixed right-4 top-4 z-[60] flex cursor-pointer items-center gap-3 rounded-full border border-white/10 bg-slate-950/90 px-4 py-2 text-left shadow-2xl shadow-black/25 ring-1 ring-white/5 backdrop-blur transition hover:border-white/20 hover:bg-slate-950"
    >
      <div className={`flex h-10 w-10 items-center justify-center rounded-full border transition ${isOver ? 'border-amber-300/70 bg-amber-300/10' : 'border-white/10 bg-white/5'}`}>
        <img src="/close_box.png" alt="You've Got Mail" className="h-8 w-8 object-contain group-hover:hidden" />
        <img src="/open_box.png" alt="You've Got Mail" className="hidden h-8 w-8 object-contain group-hover:block" />
      </div>
      <div className="min-w-0 text-[9px] font-semibold uppercase tracking-[0.28em] text-amber-300/80">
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
          <p className="mt-1 text-xs text-slate-400">Dropped in. Now add a note for the next visitor.</p>
        </div>
      ) : (
        <p className="mt-4 text-sm leading-6 text-slate-300">Drag one movie poster from your board into the mailbox.</p>
      )}
    </div>
  )
}

function FilmMailPassModal({ open, selectedMovie, message, onMessageChange, onClose, onSubmit, submitDisabled, submitting, warningText, onClearMovie, error, replacementRecommendation }) {
  if (!open) return null

  const replacementMovie = replacementRecommendation?.movie

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-slate-950/80 px-4 py-4 pt-6 backdrop-blur-sm">
      <div className="flex max-h-[calc(100vh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950 shadow-2xl shadow-black/40 ring-1 ring-white/5">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-amber-300/80">📮 You&apos;ve Got Mail!</p>
            <h3 className="mt-2 text-xl font-semibold text-white">Leave one movie for the next visitor</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-slate-200 hover:bg-white/10">
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-5 pt-4">
          {replacementMovie && (
            <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-4 text-sm leading-6 text-rose-50">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-rose-200/80">This will replace your current recommendation, which was</p>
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
          )}

          <MailboxDropZone selectedMovie={selectedMovie} />

          {error && (
            <p className="mt-4 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm leading-6 text-rose-100">
              {error}
            </p>
          )}

          <div className="mt-4 space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">What would you tell the next visitor?</label>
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

function FilmMailPreviewModal({ open, recommendation, loading, error, onBrowseMailbox, onPassForward, onClose, mailboxCount }) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[75] flex items-start justify-end bg-slate-950/70 px-4 py-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950 shadow-2xl shadow-black/40 ring-1 ring-white/5">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-amber-300/80">📬 You&apos;ve Got Mail!</p>
            <h3 className="mt-2 text-xl font-semibold text-white">A message from the previous visitor</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-slate-200 hover:bg-white/10">
            Close
          </button>
        </div>

        <div className="px-5 py-5">
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.32em] text-amber-300/80">
            <span>Mailbox</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] tracking-[0.26em] text-slate-300">
              {mailboxCount || 0}
            </span>
          </div>

          {loading ? (
            <div className="animate-pulse space-y-3">
              <div className="h-5 w-40 rounded-full bg-white/10" />
              <div className="h-32 rounded-2xl bg-white/10" />
              <div className="h-4 w-52 rounded-full bg-white/10" />
            </div>
          ) : error ? (
            <p className="text-sm leading-6 text-rose-200">{error}</p>
          ) : recommendation?.movie ? (
            <div className="space-y-4">
              <div className="flex gap-4">
                <img
                  src={recommendation.movie.posterPath ? `https://image.tmdb.org/t/p/w780${recommendation.movie.posterPath}` : '/mailbox.svg'}
                  alt={recommendation.movie.title}
                  className="w-24 shrink-0 rounded-2xl object-cover shadow-lg shadow-black/30"
                />
                <div className="min-w-0 flex-1 pt-1">
                  <p className="text-sm font-semibold text-white">{recommendation.movie.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-300">{recommendation.message}</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.26em] text-slate-500">A mail from @{recommendation.senderUser} · {recommendation.periodLabel}</p>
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
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/85 px-4 py-6 backdrop-blur-md">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950 shadow-2xl shadow-black/50 ring-1 ring-white/5">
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

        <div className="relative px-5 py-5">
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
