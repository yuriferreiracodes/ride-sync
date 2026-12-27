import type { Place } from '@/types'

export function TripStops({ pickup, dropoff }: { pickup: Place; dropoff: Place }) {
  return (
    <ol className="relative flex flex-col gap-4">
      <span className="absolute top-4 bottom-8 left-[5px] w-0.5 bg-black" />
      <Stop place={pickup} markerClassName="rounded-full" />
      <Stop place={dropoff} markerClassName="rounded-[2px]" />
    </ol>
  )
}

function Stop({ place, markerClassName }: { place: Place; markerClassName: string }) {
  return (
    <li className="relative flex gap-4">
      <span className={`mt-1.5 size-3 shrink-0 border-[3.5px] border-black bg-white ${markerClassName}`} />
      <div className="min-w-0">
        <p className="truncate font-semibold">{place.name}</p>
        <p className="truncate text-sm text-muted-foreground">{place.address}</p>
      </div>
    </li>
  )
}
