import React, { useState, useEffect, useRef } from 'react'
import { fetchFilmMailbox } from '../lib/api'

import { motion, AnimatePresence } from 'framer-motion'
// 1. ADD THE NEW PROPS HERE
export default function CommunityMailbox({ onClose, hasContributed, onRequestUnlock, sourceMode, screen }) {
  const [mailItems, setMailItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedMail, setSelectedMail] = useState(null)

  useEffect(() => {
    async function loadCommunityMail() {
      try {
        const response = await fetchFilmMailbox({ limit: 50, offset: 0 })
        setMailItems(response.items || [])
      } catch (err) {
        setError('Could not load the mailbox. The postman is on strike.')
      } finally {
        setLoading(false)
      }
    }
    loadCommunityMail()
  }, [])

  // 2. THE TEASER LOGIC
  // If they contributed, show all. If not, only show the first 12.
  const visibleItems = hasContributed ? mailItems : mailItems.slice(0, 10)
  return (
    <div className="animate-vault-open relative min-h-screen w-full bg-[#050816] text-white">
      <style>{`
        @keyframes vault-open {
          0% { opacity: 0; transform: translateY(30px) scale(0.97); filter: blur(10px); }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }
        .animate-vault-open {
          animation: vault-open 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        
        @keyframes poster-cascade {
          0% { opacity: 0; transform: translateY(20px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .animate-poster-cascade {
          animation: poster-cascade 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
          opacity: 0; 
        }

        /* NEW: The organic movement for the background lights */
        @keyframes blob {
          0% { transform: translate(0px, 0px) scale(1); }
          33% { transform: translate(60px, -60px) scale(1.1); }
          66% { transform: translate(-40px, 40px) scale(0.9); }
          100% { transform: translate(0px, 0px) scale(1); }
        }
        .animate-blob {
          animation: blob 10s infinite alternate;
        }
      `}</style>

      {/* --- NEW: CINEMATIC AURORA & FILM GRAIN --- */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050816]">
        {/* 1. The Film Grain Texture Overlay */}
        <div
          className="absolute inset-0 z-10 opacity-[0.04] mix-blend-overlay"
          style={{ backgroundImage: "url('https://grainy-gradients.vercel.app/noise.svg')" }}
        ></div>

        {/* 2. The Slow-Moving Ambient Lights */}
        <div className="animate-blob absolute -left-[10%] -top-[10%] h-[600px] w-[600px] rounded-full bg-amber-500/15 blur-[120px]" />
        <div className="animate-blob absolute -right-[10%] top-[10%] h-[500px] w-[500px] rounded-full bg-rose-600/10 blur-[120px]" style={{ animationDelay: '2s', animationDuration: '12s' }} />
        <div className="animate-blob absolute -bottom-[20%] left-[20%] h-[700px] w-[700px] rounded-full bg-sky-600/15 blur-[150px]" style={{ animationDelay: '4s', animationDuration: '14s' }} />
      </div>
      {/* --------------------------------------- */}

      {/* --- MAIN CONTENT WRAPPER --- */}
      <div className="relative z-10 flex min-h-screen flex-col px-4 py-12 sm:px-8 lg:px-16">

        {/* Header Section */}
        <div className="mx-auto mb-12 max-w-4xl text-center">
          <h1
            className="mb-4 text-4xl font-bold tracking-widest text-amber-500 sm:text-5xl"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            POSTBOXD
          </h1>
          <p className="text-lg text-amber-100/70">
            A gallery of films passed forward by the LeTierBoxd community.
          </p>

          {onClose && (
            <button
              onClick={onClose}
              className="mt-6 rounded-full border border-white/20 bg-white/5 px-6 py-2 text-sm font-semibold transition-colors hover:bg-white/10"
            >
              ←
            </button>
          )}
        </div>

        {loading && (
          <div className="flex justify-center py-20 text-amber-500/50 animate-pulse">
            Opening the mailbox...
          </div>
        )}
        {error && (
          <div className="text-center text-red-400">{error}</div>
        )}

        {/* The Movie Grid Container */}
        {!loading && !error && (
          <div className="relative mx-auto max-w-7xl pb-24">

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {visibleItems.map((mail, index) => (
                <MailboxPosterCard
                  key={mail.id}
                  mail={mail}
                  index={index} /* <-- ADD THIS PROP */
                  onClick={() => {
                    // 768px is the standard 'md' breakpoint in Tailwind.
                    // This ensures the modal ONLY opens on phones and small tablets.
                    if (window.innerWidth < 768) {
                      setSelectedMail(mail)
                    }
                  }}
                />
              ))}
            </div>

            {/* 3. THE FADE-OUT OVERLAY */}
            {/* {!hasContributed && mailItems.length > 4 && (
            <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-40 flex h-64 flex-col items-center justify-end bg-gradient-to-t from-[#050816] via-[#050816]/90 to-transparent pb-8">
              
              <button 
                onClick={onRequestUnlock}
                className="pointer-events-auto group relative overflow-hidden rounded-full border border-amber-400/50 bg-slate-900/80 px-8 py-4 shadow-[0_0_30px_rgba(245,158,11,0.15)] backdrop-blur-md transition-all hover:scale-105 hover:border-amber-400 hover:shadow-[0_0_40px_rgba(245,158,11,0.3)]"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-amber-500/10 to-orange-500/10 opacity-0 transition-opacity group-hover:opacity-100" />
                <span className="relative text-sm font-bold tracking-wider text-amber-400 uppercase sm:text-base">
                  Drop a film to unlock the post office 🔓
                </span>
              </button>
              
              <p className="pointer-events-auto mt-4 text-xs font-medium italic text-slate-500">
                Give a recommendation to see the rest of them.
              </p>
            </div>
          )} */}
            {/* 3. THE FADE-OUT OVERLAY */}
            {!hasContributed && mailItems.length > 4 && (
              <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-40 flex h-64 flex-col items-center justify-end bg-gradient-to-t from-[#050816] via-[#050816]/90 to-transparent pb-8">

                {/* Only show the unlock button if they are an Export user actively on the Tierbox screen! */}
                {sourceMode === 'export' && screen === 'tierbox' ? (
                  <>
                    <button
                      onClick={onRequestUnlock}
                      className="pointer-events-auto group relative overflow-hidden rounded-full border border-amber-400/50 bg-slate-900/80 px-8 py-4 shadow-[0_0_30px_rgba(245,158,11,0.15)] backdrop-blur-md transition-all hover:scale-105 hover:border-amber-400 hover:shadow-[0_0_40px_rgba(245,158,11,0.3)]"
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-amber-500/10 to-orange-500/10 opacity-0 transition-opacity group-hover:opacity-100" />
                      <span className="relative text-sm font-bold tracking-wider text-amber-400 uppercase sm:text-base">
                        Drop a film to unlock the post office 🔓
                      </span>
                    </button>
                    <p className="pointer-events-auto mt-4 text-xs font-medium italic text-slate-500">
                      Give a recommendation to see the rest of them.
                    </p>
                  </>
                ) : (
                  <div className="pointer-events-auto rounded-2xl border border-white/10 bg-slate-950/80 px-6 py-4 text-center backdrop-blur">
                    <p className="text-sm font-bold text-amber-400 uppercase tracking-wider">
                      The Gallery is Locked 🔒
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Upload your Letterboxd export to unlock the full community gallery.
                    </p>
                  </div>
                )}
              </div>
            )}

          </div>
        )}

        {selectedMail && (
          <MailboxModal
            mail={selectedMail}
            onClose={() => setSelectedMail(null)}
          />
        )}
      </div>
    </div>
  )
}

// ... Keep your MailboxPosterCard and MailboxModal exactly the same below!

// ----------------------------------------------------
// Sub-Component: The Poster Card
// ----------------------------------------------------
// function MailboxPosterCard({ mail, onClick, index = 0 }) {
//   const { movie, message, senderUser, periodLabel } = mail

//   return (
//     <div 
//       onClick={onClick}
//       className="animate-poster-cascade group relative aspect-[2/3] w-full cursor-pointer overflow-hidden rounded-xl bg-gray-900 shadow-xl shadow-black/40 transition-transform duration-300 hover:z-50 md:hover:scale-105"
//       // 3. Add the dynamic delay style!
//       style={{
//         animationDelay: `${index * 60}ms`
//       }}
//     >

//       {/* 1. The TMDb Poster (md:group-hover ensures it only dims on PC) */}
//       {movie?.posterPath ? (
//         <img 
//           src={`https://image.tmdb.org/t/p/w342${movie.posterPath}`} 
//           alt={movie.title}
//           loading="lazy"
//           className="h-full w-full object-cover transition-opacity duration-300 md:group-hover:opacity-20"
//         />
//       ) : (
//         <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-gray-500 md:group-hover:opacity-10">
//           {movie?.title || 'Unknown Film'}
//         </div>
//       )}

//       {/* 2. The PC Hover Overlay (Hidden on Mobile) */}
//       <div className="absolute inset-0 hidden flex-col justify-between p-4 opacity-0 transition-opacity duration-300 md:flex md:group-hover:opacity-100">

//         <div>
//           <h3 className="line-clamp-2 text-sm font-bold text-white drop-shadow-md">
//             {movie?.title}
//           </h3>
//           <p className="text-[10px] text-white/60">{movie?.year}</p>
//         </div>

//         <div className="my-2 flex-1 overflow-y-auto pt-2">
//           <p className="text-xs font-medium italic leading-relaxed text-amber-200 drop-shadow-md">
//             "{message}"
//           </p>
//         </div>

//         <div className="border-t border-white/20 pt-2 text-[10px] text-white/80">
//           <p>Sent by <span className="font-bold text-amber-400">{senderUser}</span></p>
//           <p className="text-[9px] text-white/40">{periodLabel}</p>
//         </div>
//       </div>

//     </div>
//   )
// }
function MailboxPosterCard({ mail, onClick, index = 0 }) {
  const { movie, message, senderUser, periodLabel } = mail
  const [tapped, setTapped] = useState(false)
  const touchRef = useRef(false)

  function handleClick() {
    // touch devices: toggle overlay in-place, no modal
    if (touchRef.current) {
      touchRef.current = false
      setTapped(v => !v)
      return
    }
    // mouse: open full modal
    onClick?.()
  }

  return (
    <div
      onTouchStart={() => { touchRef.current = true }}
      onClick={handleClick}
      // className="animate-poster-cascade group relative aspect-[2/3] w-full cursor-pointer overflow-hidden rounded-xl bg-gray-900 shadow-xl shadow-black/40 transition-transform duration-300 hover:z-50 md:hover:scale-105"
      className="animate-poster-cascade group relative aspect-[2/3] w-full cursor-pointer overflow-hidden rounded-xl bg-gray-900 shadow-xl shadow-black/40 transition-transform duration-300 hover:z-50 md:cursor-default md:hover:scale-105"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      {movie?.posterPath ? (
        <img
          src={`https://image.tmdb.org/t/p/w342${movie.posterPath}`}
          alt={movie.title}
          loading="lazy"
          className={`h-full w-full object-cover transition-opacity duration-300 ${tapped ? 'opacity-20' : ''} md:group-hover:opacity-20`}
        />
      ) : (
        <div className={`flex h-full w-full items-center justify-center p-4 text-center text-xs text-gray-500 transition-opacity ${tapped ? 'opacity-10' : ''}`}>
          {movie?.title || 'Unknown Film'}
        </div>
      )}

      {/* overlay — hover on desktop, tap-toggle on mobile */}
      <div className={`absolute inset-0 flex flex-col justify-between p-4 transition-opacity duration-300
        ${tapped ? 'opacity-100' : 'opacity-0'}
        md:opacity-0 md:group-hover:opacity-100`}
      >
        <div>
          <h3 className="line-clamp-2 text-sm font-bold text-white drop-shadow-md">{movie?.title}</h3>
          <p className="text-[10px] text-white/60">{movie?.year}</p>
        </div>

        <div className="my-2 flex-1 overflow-y-auto pt-2">
          <p className="text-xs font-medium italic leading-relaxed text-amber-200 drop-shadow-md">
            "{message}"
          </p>
        </div>

        <div className="border-t border-white/20 pt-2 text-[10px] text-white/80">
          <p>Sent by <span className="font-bold text-amber-400">{senderUser}</span></p>
          <p className="text-[9px] text-white/40">{periodLabel}</p>
        </div>
      </div>
    </div>
  )
}

// ----------------------------------------------------
// NEW Sub-Component: The Detail Modal
// ----------------------------------------------------
// function MailboxModal({ mail, onClose }) {
//   const { movie, message, senderUser, periodLabel } = mail

//   // Lock background scrolling while the modal is open
//   useEffect(() => {
//     document.body.style.overflow = 'hidden'
//     return () => { document.body.style.overflow = 'auto' }
//   }, [])

//   return (
//     <div 
//       className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
//       onClick={onClose} // Clicking the dark background closes it
//     >
//       {/* Stop clicks inside the modal from closing it */}
//       <div 
//         className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#0a0f24] shadow-[0_0_40px_rgba(0,0,0,0.8)]"
//         onClick={(e) => e.stopPropagation()} 
//       >

//         {/* Close X Button */}
//         <button 
//           onClick={onClose}
//           className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/80"
//         >
//           ✕
//         </button>

//         <div className="flex flex-col sm:flex-row">

//           {/* Top/Left: The Poster Image */}
//           <div className="h-64 w-full shrink-0 bg-slate-900 sm:h-auto sm:w-2/5">
//             {movie?.posterPath ? (
//               <img 
//                 src={`https://image.tmdb.org/t/p/w342${movie.posterPath}`} 
//                 alt={movie.title}
//                 className="h-full w-full object-cover object-top"
//               />
//             ) : (
//               <div className="flex h-full items-center justify-center text-xs text-gray-500">
//                 {movie?.title}
//               </div>
//             )}
//           </div>

//           {/* Bottom/Right: The Message Content */}
//           <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
//             <div>
//               <h3 className="text-xl font-bold leading-tight text-white drop-shadow-md">
//                 {movie?.title}
//               </h3>
//               <p className="mt-1 text-sm text-white/50">{movie?.year}</p>
//             </div>

//             <div className="my-5">
//               <p className="text-sm font-medium italic leading-relaxed text-amber-200 drop-shadow-md">
//                 "{message}"
//               </p>
//             </div>

//             <div className="border-t border-white/10 pt-3 text-xs text-white/80">
//               <p>Sent by <span className="font-bold text-amber-400">{senderUser}</span></p>
//               <p className="mt-0.5 text-[10px] text-white/40">{periodLabel}</p>
//             </div>
//           </div>

//         </div>
//       </div>
//     </div>
//   )
// }
function MailboxModal({ mail, onClose }) {
  const { movie, message, senderUser, periodLabel } = mail

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = 'auto' }
  }, [])

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full overflow-hidden rounded-t-3xl border border-white/10 bg-[#0a0f24] shadow-[0_0_40px_rgba(0,0,0,0.8)] sm:max-w-md sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle — mobile only */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        {/* Close button — desktop only */}
        <button
          onClick={onClose}
          className="absolute right-3 top-3 z-10 hidden h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/80 sm:flex"
        >
          ✕
        </button>

        <div className="flex max-h-[80vh] flex-col overflow-y-auto sm:max-h-none sm:flex-row">

          {/* Poster */}
          <div className="flex h-48 w-full shrink-0 items-center justify-center bg-slate-900 sm:h-auto sm:w-2/5">
            {movie?.posterPath ? (
              <img
                src={`https://image.tmdb.org/t/p/w342${movie.posterPath}`}
                alt={movie.title}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-gray-500">
                {movie?.title}
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
            <div>
              <h3 className="text-xl font-bold leading-tight text-white">
                {movie?.title}
              </h3>
              <p className="mt-1 text-sm text-white/50">{movie?.year}</p>
            </div>

            <div className="my-5">
              <p className="text-sm font-medium italic leading-relaxed text-amber-200">
                "{message}"
              </p>
            </div>

            <div className="border-t border-white/10 pt-3 text-xs text-white/80">
              <p>Sent by <span className="font-bold text-amber-400">{senderUser}</span></p>
              <p className="mt-0.5 text-[10px] text-white/40">{periodLabel}</p>
            </div>

            {/* Close tap target — mobile only */}
            <button
              onClick={onClose}
              className="mt-4 w-full rounded-2xl border border-white/10 bg-white/5 py-3 text-sm font-semibold text-white sm:hidden"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}