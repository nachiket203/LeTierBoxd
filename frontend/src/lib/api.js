// Prefer explicit VITE_API_BASE_URL, otherwise call relative `/api` so
// deployed frontends talk to their matching backend without localhost.
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'
const DEBUG = true

function debugLog(...args) {
  if (DEBUG) {
    console.info('[letierboxd-debug]', ...args)
  }
}

async function parseNdjsonStream(response, handlers) {
  const reader = response.body?.getReader()
  if (!reader) {
    throw new Error('Streaming is unavailable in this browser.')
  }

  const decoder = new TextDecoder()
  let buffer = ''
  let eventCount = 0

  debugLog('stream start', {
    url: response.url,
    status: response.status,
    contentType: response.headers.get('content-type'),
  })

  while (true) {
    const { value, done } = await reader.read()
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done })

    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue

      const event = JSON.parse(trimmed)
      eventCount += 1
      debugLog('stream event', eventCount, event.type, event)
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
    eventCount += 1
    debugLog('stream tail event', eventCount, event.type, event)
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

export async function streamTierList({ year, file = null, signal, onMeta, onMovie, onDone }) {
  const formData = new FormData()
  formData.append('year', year)

  if (file) {
    formData.append('file', file)
  }

  let res
  try {
    debugLog('POST tierlist', {
      url: `${BASE_URL}/tierlist`,
      year,
      hasFile: Boolean(file),
      fileName: file?.name || null,
    })
    res = await fetch(`${BASE_URL}/tierlist`, {
      method: 'POST',
      body: formData,
      signal,
    })
  } catch (error) {
    debugLog('fetch failed', error)
    throw new Error('Could not reach the backend — check your API URL or server.')
  }

  debugLog('POST response', {
    status: res.status,
    ok: res.ok,
    url: res.url,
    contentType: res.headers.get('content-type'),
    allowOrigin: res.headers.get('access-control-allow-origin'),
  })

  if (!res.ok) {
    const message = await res.json().catch(() => null)
    debugLog('POST error body', message)
    throw new Error(message?.detail || `Server returned ${res.status}`)
  }

  await parseNdjsonStream(res, { onMeta, onMovie, onDone })
}