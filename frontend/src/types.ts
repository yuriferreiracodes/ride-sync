/** GeoJSON order: longitude, latitude. */
export type Coordinates = [number, number]

export type Role = 'passenger' | 'driver'

export type RideStatus =
  | 'requested'
  | 'to_pickup'
  | 'at_pickup'
  | 'in_progress'
  | 'at_dropoff'
  | 'completed'
  | 'cancelled'

export interface Place {
  id: string
  name: string
  address: string
  location: Coordinates
}

export interface RouteStep {
  instruction: string
  maneuver: string
  starts_at_m: number
}

export interface Route {
  path: Coordinates[]
  distance_m: number
  duration_s: number
  steps: RouteStep[]
}

export interface Quote {
  pickup: Place
  dropoff: Place
  trip_route: Route
  pickup_route: Route
  fare_cents: number
}

export interface ChatMessage {
  sender: Role
  text: string
}

export interface Ride extends Quote {
  id: string
  status: RideStatus
  cancelled_by: Role | null
  rating: number | null
  messages: ChatMessage[]
}

export type LogSource = Role | 'ai' | 'ride'

export interface LogEntry {
  /** Seconds since 1970. */
  at: number
  source: LogSource
  text: string
  reason: string
  outcome: 'accepted' | 'declined' | null
  command: string | null
  ride_status: RideStatus | null
  decision: {
    options: string[]
    /** Empty when a basic rule replaced the model. */
    seconds: number | null
    tokens_read: number
    tokens_written: number
  } | null
}

export interface Session {
  id: string
  passenger_place: Place
  driver: {
    location: Coordinates
    heading: number
    online: boolean
    autopilot: boolean
    trips: number
    earnings_cents: number
  }
  ride: Ride | null
  log: LogEntry[]
}

export interface Motion {
  location: Coordinates
  heading: number
  progress: number
  remaining_m: number
  remaining_s: number
}

export type AutopilotState = 'loading' | 'ready' | 'thinking' | 'model_unavailable'

export type ServerEvent =
  | { type: 'session'; session: Session }
  | { type: 'motion'; motion: Motion }
  | { type: 'autopilot'; state: AutopilotState }
  | { type: 'error'; message: string }

export type Command =
  | { type: 'request_ride'; place_id: string }
  | { type: 'rate_ride'; stars: number }
  | { type: 'set_online'; online: boolean }
  | { type: 'set_autopilot'; enabled: boolean }
  | { type: 'send_message'; text: string }
  | { type: 'accept_ride' }
  | { type: 'start_trip' }
  | { type: 'complete_trip' }
  | { type: 'cancel_ride' }
