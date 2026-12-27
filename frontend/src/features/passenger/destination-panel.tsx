import { MapPin, Search } from 'lucide-react'
import { useEffect, useState } from 'react'

import { BottomSheet, SheetTitle } from '@/components/bottom-sheet'
import { Input } from '@/components/ui/input'
import { getDestinations } from '@/lib/api'
import type { Place, Session } from '@/types'

interface DestinationPanelProps {
  session: Session
  onSelect: (place: Place) => void
}

export function DestinationPanel({ session, onSelect }: DestinationPanelProps) {
  const [search, setSearch] = useState('')
  const { places, failed } = useDestinations(session)
  const matches = places.filter((place) => normalize(place.name).includes(normalize(search)))

  return (
    <BottomSheet>
      <SheetTitle title="Where to?" subtitle={`From ${session.passenger_place.name}`} />
      <div className="relative">
        <Search className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-12"
          placeholder="Search a destination"
          aria-label="Search a destination"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <ul className="-mx-2 h-56 [scrollbar-width:none] overflow-y-auto">
        {matches.map((place) => (
          <li key={place.id}>
            <button
              type="button"
              className="flex w-full items-center gap-4 rounded-xl p-2 text-left outline-none hover:bg-muted focus-visible:bg-muted"
              onClick={() => onSelect(place)}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary">
                <MapPin className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{place.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{place.address}</span>
              </span>
            </button>
          </li>
        ))}
        {failed && <Message text="Could not load the places. Please reload the page." />}
        {places.length > 0 && matches.length === 0 && <Message text="No places found." />}
      </ul>
    </BottomSheet>
  )
}

function Message({ text }: { text: string }) {
  return <li className="p-2 text-[15px] text-muted-foreground">{text}</li>
}

function useDestinations(session: Session) {
  const [places, setPlaces] = useState<Place[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    getDestinations(session.id, controller.signal)
      .then(setPlaces)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [session.id, session.passenger_place.id])

  return { places, failed }
}

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}
