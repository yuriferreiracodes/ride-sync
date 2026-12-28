import { RotateCcw, ScrollText } from 'lucide-react'
import { useState } from 'react'

import { IPHONE_HEIGHT, IPHONE_WIDTH } from '@/components/iphone'
import { LogPanel } from '@/components/log-panel'
import { PhoneApp } from '@/components/phone-app'
import { Button } from '@/components/ui/button'
import { DriverApp } from '@/features/driver/driver-app'
import { PassengerApp } from '@/features/passenger/passenger-app'
import { useRideSession } from '@/hooks/use-ride-session'
import { useStageScale } from '@/hooks/use-stage-scale'

const SESSION_KEY = 'ride-sync-session'
const PHONE_GAP = 160
const LABEL_HEIGHT = 44
const STAGE_WIDTH = IPHONE_WIDTH * 2 + PHONE_GAP
const STAGE_HEIGHT = IPHONE_HEIGHT + LABEL_HEIGHT
const PAGE_CHROME_HEIGHT = 116
const PAGE_MARGIN = 48
const LOG_WIDTH = 352
const LOG_OPEN_MIN_WINDOW_WIDTH = 1280

function createSession() {
  const id = crypto.randomUUID()
  sessionStorage.setItem(SESSION_KEY, id)
  return id
}

export function App() {
  const [sessionId, setSessionId] = useState(
    () => sessionStorage.getItem(SESSION_KEY) ?? createSession(),
  )
  const [logOpen, setLogOpen] = useState(() => window.innerWidth >= LOG_OPEN_MIN_WINDOW_WIDTH)

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between px-8">
        <h1 className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <img src="/favicon.svg" alt="" className="size-7" />
          RideSync
        </h1>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-expanded={logOpen}
            onClick={() => setLogOpen(!logOpen)}
          >
            <ScrollText className="size-4" />
            Log
          </Button>
          <Button variant="outline" size="sm" onClick={() => setSessionId(createSession())}>
            <RotateCcw className="size-4" />
            Restart
          </Button>
        </div>
      </header>

      <RideStage key={sessionId} sessionId={sessionId} logOpen={logOpen} />

      <footer className="flex h-11 shrink-0 items-center justify-center text-xs text-muted-foreground">
        <p>
          Map data ©{' '}
          <a className="underline" href="https://www.openstreetmap.org/copyright">
            OpenStreetMap
          </a>{' '}
          contributors ·{' '}
          <a className="underline" href="https://openfreemap.org">
            OpenFreeMap
          </a>{' '}
          © OpenMapTiles · Routes by{' '}
          <a className="underline" href="https://project-osrm.org">
            OSRM
          </a>
        </p>
      </footer>
    </div>
  )
}

function RideStage({ sessionId, logOpen }: { sessionId: string; logOpen: boolean }) {
  const passenger = useRideSession(sessionId, 'passenger')
  const driver = useRideSession(sessionId, 'driver')
  const logWidth = logOpen ? LOG_WIDTH : 0
  const scale = useStageScale(
    STAGE_WIDTH,
    STAGE_HEIGHT,
    PAGE_MARGIN + logWidth,
    PAGE_CHROME_HEIGHT,
  )

  return (
    <main
      className="relative flex flex-1 items-center justify-center"
      style={{ paddingRight: logWidth }}
    >
      <div style={{ width: STAGE_WIDTH * scale, height: STAGE_HEIGHT * scale }}>
        <div
          className="flex origin-top-left"
          style={{ width: STAGE_WIDTH, gap: PHONE_GAP, transform: `scale(${scale})` }}
        >
          <PhoneApp rideSession={passenger} label="Passenger" Screen={PassengerApp} />
          <PhoneApp rideSession={driver} label="Driver" Screen={DriverApp} />
        </div>
      </div>
      {logOpen && (
        <LogPanel log={passenger.session?.log} className="absolute inset-y-0 right-8 w-80" />
      )}
    </main>
  )
}
