import { CarFront } from 'lucide-react'
import { useEffect, useState } from 'react'

import { BottomSheet, SheetTitle } from '@/components/bottom-sheet'
import { Button } from '@/components/ui/button'
import { formatDistance, formatMinutes, formatMoney } from '@/lib/format'
import type { Place, Quote } from '@/types'

interface QuotePanelProps {
  destination: Place
  quote: Quote | null
  quoteError: string | null
  requestError: { message: string } | null
  onRequest: () => void
}

export function QuotePanel(props: QuotePanelProps) {
  const { destination, quote, quoteError, requestError, onRequest } = props
  const [requesting, setRequesting] = useState(false)

  useEffect(() => {
    if (requestError) setRequesting(false)
  }, [requestError])

  function request() {
    setRequesting(true)
    onRequest()
  }

  return (
    <BottomSheet>
      <SheetTitle title={destination.name} subtitle={destination.address} />
      <div className="flex min-h-22 items-center gap-4 rounded-2xl border-2 border-black p-4">
        {quote ? (
          <>
            <CarFront className="size-9 shrink-0" strokeWidth={1.5} />
            <div className="flex-1">
              <p className="font-semibold">Standard</p>
              <p className="text-sm text-muted-foreground">
                {formatMinutes(quote.pickup_route.duration_s)} away ·{' '}
                {formatMinutes(quote.trip_route.duration_s)} trip ·{' '}
                {formatDistance(quote.trip_route.distance_m)}
              </p>
            </div>
            <p className="text-lg font-bold tabular-nums">{formatMoney(quote.fare_cents)}</p>
          </>
        ) : (
          <p className="w-full text-center text-[15px] text-muted-foreground">
            {quoteError ?? 'Finding the best route…'}
          </p>
        )}
      </div>
      <Button disabled={!quote || requesting} onClick={request}>
        {requesting ? 'Requesting…' : 'Request ride'}
      </Button>
    </BottomSheet>
  )
}
