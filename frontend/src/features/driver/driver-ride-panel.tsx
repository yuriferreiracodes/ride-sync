import { Star } from 'lucide-react'

import { BottomSheet, SheetTitle } from '@/components/bottom-sheet'
import { ChatButton } from '@/components/chat'
import { PersonCard } from '@/components/person-card'
import { TripStops } from '@/components/trip-stops'
import { Button } from '@/components/ui/button'
import { formatDistance, formatMinutes, formatMoney } from '@/lib/format'
import { getActiveRoute, PASSENGER } from '@/lib/ride'
import type { Command, Motion, Ride } from '@/types'

interface DriverRidePanelProps {
  ride: Ride
  motion: Motion | null
  send: (command: Command) => void
  onOpenChat: () => void
  onClose: () => void
}

export function DriverRidePanel(props: DriverRidePanelProps) {
  const { ride, motion, send, onOpenChat, onClose } = props
  const activeRoute = getActiveRoute(ride)
  const eta = formatMinutes(motion?.remaining_s ?? activeRoute?.duration_s ?? 0)
  const distance = formatDistance(motion?.remaining_m ?? activeRoute?.distance_m ?? 0)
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
          <SheetTitle
            title="New ride request"
            subtitle={`${formatMinutes(ride.pickup_route.duration_s)} away · ${formatDistance(ride.trip_route.distance_m)} trip`}
            aside={formatMoney(ride.fare_cents)}
          />
          <TripStops pickup={ride.pickup} dropoff={ride.dropoff} />
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <Button variant="secondary" onClick={() => send({ type: 'cancel_ride' })}>
              Decline
            </Button>
            <Button onClick={() => send({ type: 'accept_ride' })}>Accept</Button>
          </div>
        </BottomSheet>
      )
    case 'to_pickup':
      return (
        <BottomSheet>
          <SheetTitle title={eta} subtitle={`${distance} · Pick up at ${ride.pickup.name}`} />
          <PassengerCard />
          {chatButton}
          {cancelButton}
        </BottomSheet>
      )
    case 'at_pickup':
      return (
        <BottomSheet>
          <SheetTitle title="You're at the pickup" subtitle={ride.pickup.name} />
          <PassengerCard />
          {chatButton}
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <Button variant="secondary" onClick={() => send({ type: 'cancel_ride' })}>
              Cancel
            </Button>
            <Button onClick={() => send({ type: 'start_trip' })}>Start trip</Button>
          </div>
        </BottomSheet>
      )
    case 'in_progress':
      return (
        <BottomSheet>
          <SheetTitle title={eta} subtitle={`${distance} · Drop off at ${ride.dropoff.name}`} />
          <PassengerCard />
          {chatButton}
        </BottomSheet>
      )
    case 'at_dropoff':
      return (
        <BottomSheet>
          <SheetTitle title="You have arrived" subtitle={ride.dropoff.name} />
          <PassengerCard />
          {chatButton}
          <Button onClick={() => send({ type: 'complete_trip' })}>Complete trip</Button>
        </BottomSheet>
      )
    case 'completed':
      return (
        <BottomSheet>
          <SheetTitle
            title="Trip completed"
            subtitle="You earned"
            aside={formatMoney(ride.fare_cents)}
          />
          <p className="flex items-center justify-center gap-2 rounded-2xl bg-muted p-4 text-[15px] font-medium">
            <Star className="size-4 fill-rating text-rating" />
            {ride.rating
              ? `${PASSENGER.name} gave you ${ride.rating} of 5`
              : `Waiting for a rating from ${PASSENGER.name}`}
          </p>
          <Button onClick={onClose}>Find new rides</Button>
        </BottomSheet>
      )
    case 'cancelled':
      return (
        <BottomSheet>
          <SheetTitle
            title="Ride cancelled"
            subtitle={
              ride.cancelled_by === 'passenger'
                ? 'The passenger cancelled this ride.'
                : 'You cancelled this ride.'
            }
          />
          <Button onClick={onClose}>Find new rides</Button>
        </BottomSheet>
      )
  }
}

function PassengerCard() {
  return <PersonCard name={PASSENGER.name} rating={PASSENGER.rating} />
}
