import { Star } from 'lucide-react'

import { BottomSheet, SheetTitle } from '@/components/bottom-sheet'
import { ChatButton, DriverNote } from '@/components/chat'
import { PersonCard } from '@/components/person-card'
import { TripStops } from '@/components/trip-stops'
import { Button } from '@/components/ui/button'
import { formatMinutes, formatMoney } from '@/lib/format'
import { DRIVER, getActiveRoute } from '@/lib/ride'
import { cn } from '@/lib/utils'
import type { Command, Motion, Ride } from '@/types'

interface PassengerRidePanelProps {
  ride: Ride
  motion: Motion | null
  send: (command: Command) => void
  onOpenChat: () => void
  onClose: () => void
}

export function PassengerRidePanel(props: PassengerRidePanelProps) {
  const { ride, motion, send, onOpenChat, onClose } = props
  const eta = formatMinutes(motion?.remaining_s ?? getActiveRoute(ride)?.duration_s ?? 0)
  const chatButton = <ChatButton messages={ride.messages} onOpen={onOpenChat} />
  const cancelButton = (
    <Button variant="secondary" onClick={() => send({ type: 'cancel_ride' })}>
      Cancel ride
    </Button>
  )

  switch (ride.status) {
    case 'requested':
      return (
        <BottomSheet>
          <SheetTitle title="Finding your driver" subtitle="This usually takes a few seconds" />
          <div className="h-1 overflow-hidden rounded-full bg-secondary">
            <div className="animate-search h-full w-1/3 rounded-full bg-primary" />
          </div>
          <TripStops pickup={ride.pickup} dropoff={ride.dropoff} />
          {cancelButton}
        </BottomSheet>
      )
    case 'to_pickup':
      return (
        <BottomSheet>
          <SheetTitle
            title="Your driver is on the way"
            subtitle={`Meet at ${ride.pickup.name}`}
            aside={eta}
          />
          <DriverCard />
          {chatButton}
          {cancelButton}
        </BottomSheet>
      )
    case 'at_pickup':
      return (
        <BottomSheet>
          <SheetTitle title="Your driver is here" subtitle={`Meet at ${ride.pickup.name}`} />
          <DriverCard />
          {chatButton}
          {cancelButton}
        </BottomSheet>
      )
    case 'in_progress':
      return (
        <BottomSheet>
          <SheetTitle
            title={`Going to ${ride.dropoff.name}`}
            subtitle={ride.dropoff.address}
            aside={eta}
          />
          <DriverCard />
          {chatButton}
        </BottomSheet>
      )
    case 'at_dropoff':
      return (
        <BottomSheet>
          <SheetTitle title="You have arrived" subtitle={ride.dropoff.name} />
          <DriverCard />
          {chatButton}
        </BottomSheet>
      )
    case 'completed':
      return (
        <BottomSheet>
          <SheetTitle
            title="Thanks for riding"
            subtitle={`How was your trip with ${DRIVER.name}?`}
            aside={formatMoney(ride.fare_cents)}
          />
          <RatingStars
            rating={ride.rating}
            onRate={(stars) => send({ type: 'rate_ride', stars })}
          />
          <DriverNote messages={ride.messages} />
          <Button onClick={onClose}>Done</Button>
        </BottomSheet>
      )
    case 'cancelled':
      return (
        <BottomSheet>
          <SheetTitle
            title="Ride cancelled"
            subtitle={
              ride.cancelled_by === 'driver'
                ? 'The driver could not take this ride. You were not charged.'
                : 'You were not charged.'
            }
          />
          {ride.cancelled_by === 'driver' && <DriverNote messages={ride.messages} />}
          <Button onClick={onClose}>OK</Button>
        </BottomSheet>
      )
  }
}

function DriverCard() {
  return (
    <PersonCard name={DRIVER.name} rating={DRIVER.rating}>
      <div className="text-right">
        <p className="font-bold tracking-wide">{DRIVER.plate}</p>
        <p className="text-sm text-muted-foreground">{DRIVER.car}</p>
      </div>
    </PersonCard>
  )
}

interface RatingStarsProps {
  rating: number | null
  onRate: (stars: number) => void
}

function RatingStars({ rating, onRate }: RatingStarsProps) {
  return (
    <div className="flex justify-center gap-2">
      {[1, 2, 3, 4, 5].map((stars) => (
        <button
          key={stars}
          type="button"
          aria-label={`Rate ${stars} of 5`}
          disabled={rating !== null}
          className="rounded-lg p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => onRate(stars)}
        >
          <Star
            className={cn(
              'size-9 text-neutral-300 transition-colors',
              rating !== null && stars <= rating && 'fill-rating text-rating',
            )}
            strokeWidth={1.5}
          />
        </button>
      ))}
    </div>
  )
}
