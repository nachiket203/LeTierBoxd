// Prefer explicit VITE_API_BASE_URL, otherwise call relative `/api` so
// deployed frontends talk to their matching backend without localhost.
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

async function parseNdjsonStream(response, handlers) {
  const reader = response.body?.getReader()
  if (!reader) {
    throw new Error('Streaming is unavailable in this browser.')
  }

  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done })

    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue

      const event = JSON.parse(trimmed)
      if (event.type === 'meta') {
        handlers.onMeta?.(event)
      } else if (event.type === 'movie') {
        handlers.onMovie?.(event.movie, event)
      } else if (event.type === 'done') {
        handlers.onDone?.(event)
      } else if (event.type === 'error') {
        throw new Error(event.detail || 'Failed to generate tier list.')
      }
    }

    if (done) {
      break
    }
  }

  const tail = buffer.trim()
  if (tail) {
    const event = JSON.parse(tail)
    if (event.type === 'meta') {
      handlers.onMeta?.(event)
    } else if (event.type === 'movie') {
      handlers.onMovie?.(event.movie, event)
    } else if (event.type === 'done') {
      handlers.onDone?.(event)
    } else if (event.type === 'error') {
      throw new Error(event.detail || 'Failed to generate tier list.')
    }
  }
}

export async function streamTierList({ year, watchedMonth = null, file = null, listUrl = '', signal, onMeta, onMovie, onDone }) {
  const formData = new FormData()
  formData.append('year', year)

  if (watchedMonth !== null && watchedMonth !== undefined && watchedMonth !== '') {
    formData.append('watched_month', watchedMonth)
  }

  if (listUrl && listUrl.trim()) {
    formData.append('list_url', listUrl.trim())
  }

  if (file) {
    formData.append('file', file)
  }

  let res
  try {
    res = await fetch(`${BASE_URL}/tierlist`, {
      method: 'POST',
      body: formData,
      signal,
    })
  } catch {
    throw new Error('Could not reach the backend — check your API URL or server.')
  }

  if (!res.ok) {
    const message = await res.json().catch(() => null)
    throw new Error(message?.detail || `Server returned ${res.status}`)
  }

  await parseNdjsonStream(res, { onMeta, onMovie, onDone })
}

export async function createShareLink(snapshot) {
  let res

  try {
    res = await fetch(`${BASE_URL}/share-links`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(snapshot),
    })
  } catch {
    throw new Error('Could not reach the backend to create a share link.')
  }

  if (!res.ok) {
    const message = await res.json().catch(() => null)
    throw new Error(message?.detail || `Server returned ${res.status}`)
  }

  return res.json()
}

export async function fetchShareLink(code) {
  let res

  try {
    res = await fetch(`${BASE_URL}/share-links/${encodeURIComponent(code)}`)
  } catch {
    throw new Error('Could not reach the backend to load the shared board.')
  }

  if (!res.ok) {
    const message = await res.json().catch(() => null)
    throw new Error(message?.detail || `Server returned ${res.status}`)
  }

  return res.json()
}

export async function fetchHomePosters({ limit = 30, signal } = {}) {
  const params = new URLSearchParams({
    limit: String(limit),
  })

  let res
  try {
    res = await fetch(`${BASE_URL}/home-posters?${params.toString()}`, { signal })
  } catch {
    throw new Error('Could not reach the backend to load the home posters.')
  }

  if (!res.ok) {
    const message = await res.json().catch(() => null)
    throw new Error(message?.detail || `Server returned ${res.status}`)
  }

  return res.json()
}

export async function fetchFilmMailSurface({ viewerUser, periodYear = null, periodMonth = null, viewerKey, signal }) {
  const params = new URLSearchParams({
    viewer_user: viewerUser,
    ...(periodYear !== null && periodYear !== undefined ? { period_year: String(periodYear) } : {}),
    ...(periodMonth !== null && periodMonth !== undefined ? { period_month: String(periodMonth) } : {}),
    viewer_key: viewerKey,
  })

  let res
  try {
    res = await fetch(`${BASE_URL}/film-mail/surface?${params.toString()}`, { signal })
  } catch {
    throw new Error('Could not reach the backend to load Film Mail.')
  }

  if (!res.ok) {
    const message = await res.json().catch(() => null)
    throw new Error(message?.detail || `Server returned ${res.status}`)
  }

  return res.json()
}

export async function fetchFilmMailbox({ limit = 20, offset = 0, signal } = {}) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  })

  let res
  try {
    res = await fetch(`${BASE_URL}/film-mail/mailbox?${params.toString()}`, { signal })
  } catch {
    throw new Error('Could not reach the backend to open the mailbox.')
  }

  if (!res.ok) {
    const message = await res.json().catch(() => null)
    throw new Error(message?.detail || `Server returned ${res.status}`)
  }

  return res.json()
}

export async function passFilmMailForward(payload) {
  let res

  try {
    res = await fetch(`${BASE_URL}/film-mail/pass-forward`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error('Could not reach the backend to send Film Mail.')
  }

  if (!res.ok) {
    const message = await res.json().catch(() => null)
    throw new Error(message?.detail || `Server returned ${res.status}`)
  }

  return res.json()
}