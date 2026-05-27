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

export async function streamTierList({ year, releasedInYear = null, file = null, listUrl = '', signal, onMeta, onMovie, onDone }) {
  const formData = new FormData()
  formData.append('year', year)

  if (releasedInYear !== null && releasedInYear !== undefined && releasedInYear !== '') {
    formData.append('released_in_year', releasedInYear)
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