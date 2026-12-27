import type { Coordinates, Motion, Ride, Route } from '@/types'

export const PASSENGER = { name: 'Emily Carter', rating: '4.9' }

export const DRIVER = {
  name: 'Marcus Reed',
  rating: '4.8',
  car: 'White Toyota Camry',
  plate: 'RSX B47',
}

/** Both sides can chat from the moment the driver accepts until the ride ends. */
export function isChatOpen(ride: Ride) {
  return ['to_pickup', 'at_pickup', 'in_progress', 'at_dropoff'].includes(ride.status)
}

/** The route the car is driving now. */
export function getActiveRoute(ride: Ride): Route | null {
  if (ride.status === 'to_pickup') return ride.pickup_route
  if (ride.status === 'in_progress') return ride.trip_route
  return null
}

export interface RideMapView {
  route?: Coordinates[]
  pickup?: Coordinates
  dropoff?: Coordinates
}

/** What both maps show for a ride. */
export function getRideMapView(ride: Ride): RideMapView {
  const pickup = ride.pickup.location
  const dropoff = ride.dropoff.location

  switch (ride.status) {
    case 'requested':
    case 'at_pickup':
      return { route: ride.trip_route.path, pickup, dropoff }
    case 'to_pickup':
      return { route: ride.pickup_route.path, pickup }
    case 'in_progress':
      return { route: ride.trip_route.path, dropoff }
    case 'at_dropoff':
    case 'completed':
      return { dropoff }
    case 'cancelled':
      return {}
  }
}

/** The next turn, and how far away it is. */
export function getNextStep(route: Route, motion: Motion) {
  const travelled = route.distance_m - motion.remaining_m
  const step = route.steps.find(({ starts_at_m }) => starts_at_m > travelled) ?? route.steps.at(-1)
  return step && { ...step, distance_m: Math.max(0, step.starts_at_m - travelled) }
}
