import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'

import { ChatScreen } from '@/components/chat'
import type { AppScreenProps } from '@/components/phone-app'
import { RideMap } from '@/components/ride-map'
import { Button } from '@/components/ui/button'
import { DestinationPanel } from '@/features/passenger/destination-panel'
import { PassengerRidePanel } from '@/features/passenger/passenger-ride-panel'
import { QuotePanel } from '@/features/passenger/quote-panel'
import { useVisibleRide } from '@/hooks/use-visible-ride'
import { getQuote } from '@/lib/api'
import { getRideMapView, isChatOpen, type RideMapView } from '@/lib/ride'
import type { Coordinates, Place, Quote } from '@/types'

export function PassengerApp({ session, motion, error, send }: AppScreenProps) {
  const { ride, dismissRide } = useVisibleRide(session.ride)
  const [destination, setDestination] = useState<Place | null>(null)
  const [chatVisible, setChatVisible] = useState(false)
  const { quote, quoteError } = useQuote(session.id, ride ? null : destination)

  function closeRide() {
    setChatVisible(false)
    setDestination(null)
    dismissRide()
  }

  const passenger = session.passenger_place.location
  const car = motion ?? session.driver
  const view = ride ? getRideMapView(ride) : getQuoteMapView(quote)
  const showCar = ride ? ride.status !== 'requested' : !destination && session.driver.online
  const focus: Coordinates[] = view.route ?? (showCar ? [passenger, session.driver.location] : [passenger])

  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
        <RideMap
          {...view}
          focus={focus}
          progress={motion?.progress}
          car={showCar ? car : undefined}
          passenger={view.route || view.dropoff ? undefined : passenger}
        />
        {destination && !ride && (
          <Button
            variant="outline"
            size="icon"
            aria-label="Back"
            className="absolute top-16 left-5 shadow-md"
            onClick={() => setDestination(null)}
          >
            <ArrowLeft />
          </Button>
        )}
      </div>

      {ride ? (
        <PassengerRidePanel
          ride={ride}
          motion={motion}
          send={send}
          onOpenChat={() => setChatVisible(true)}
          onClose={closeRide}
        />
      ) : destination ? (
        <QuotePanel
          destination={destination}
          quote={quote}
          quoteError={quoteError}
          requestError={error}
          onRequest={() => send({ type: 'request_ride', place_id: destination.id })}
        />
      ) : (
        <DestinationPanel session={session} onSelect={setDestination} />
      )}

      {ride && chatVisible && isChatOpen(ride) && (
        <ChatScreen
          role="passenger"
          messages={ride.messages}
          onSend={(text) => send({ type: 'send_message', text })}
          onClose={() => setChatVisible(false)}
        />
      )}
    </div>
  )
}

function getQuoteMapView(quote: Quote | null): RideMapView {
  if (!quote) return {}
  return {
    route: quote.trip_route.path,
    pickup: quote.pickup.location,
    dropoff: quote.dropoff.location,
  }
}

function useQuote(sessionId: string, destination: Place | null) {
  const [quote, setQuote] = useState<Quote | null>(null)
  const [quoteError, setQuoteError] = useState<string | null>(null)

  useEffect(() => {
    setQuote(null)
    setQuoteError(null)
    if (!destination) return

    const controller = new AbortController()
    getQuote(sessionId, destination.id, controller.signal)
      .then(setQuote)
      .catch((error: Error) => {
        if (!controller.signal.aborted) setQuoteError(error.message)
      })
    return () => controller.abort()
  }, [sessionId, destination])

  return { quote, quoteError }
}
