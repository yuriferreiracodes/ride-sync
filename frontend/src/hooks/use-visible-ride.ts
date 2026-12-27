import { useState } from 'react'

import type { Ride } from '@/types'

/** Hides a finished ride after the user closes its summary. */
export function useVisibleRide(ride: Ride | null) {
  const [dismissedId, setDismissedId] = useState<string | null>(null)
  return {
    ride: ride?.id === dismissedId ? null : ride,
    dismissRide: () => setDismissedId(ride?.id ?? null),
  }
}
