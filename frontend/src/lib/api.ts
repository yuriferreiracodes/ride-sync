import type { Place, Quote } from '@/types'

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/${path}`, { signal })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.message ?? 'Something went wrong. Please try again.')
  }
  return response.json()
}

export function getDestinations(sessionId: string, signal: AbortSignal) {
  return get<Place[]>(`sessions/${sessionId}/destinations`, signal)
}

export function getQuote(sessionId: string, placeId: string, signal: AbortSignal) {
  return get<Quote>(`sessions/${sessionId}/quote?place_id=${encodeURIComponent(placeId)}`, signal)
}
