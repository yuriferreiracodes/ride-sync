import { RotateCcw } from 'lucide-react'
import { useState } from 'react'

import { IPHONE_HEIGHT, IPHONE_WIDTH } from '@/components/iphone'
import { PhoneApp } from '@/components/phone-app'
import { Button } from '@/components/ui/button'
import { DriverApp } from '@/features/driver/driver-app'
import { PassengerApp } from '@/features/passenger/passenger-app'
import { useStageScale } from '@/hooks/use-stage-scale'

const SESSION_KEY = 'ride-sync-session'
const PHONE_GAP = 160
const LABEL_HEIGHT = 44
const STAGE_WIDTH = IPHONE_WIDTH * 2 + PHONE_GAP
const STAGE_HEIGHT = IPHONE_HEIGHT + LABEL_HEIGHT
const PAGE_CHROME_HEIGHT = 116

function createSession() {
  const id = crypto.randomUUID()
  sessionStorage.setItem(SESSION_KEY, id)
  return id
}

export function App() {
  const [sessionId, setSessionId] = useState(
    () => sessionStorage.getItem(SESSION_KEY) ?? createSession(),
  )
  const scale = useStageScale(STAGE_WIDTH, STAGE_HEIGHT, PAGE_CHROME_HEIGHT)

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between px-8">
        <h1 className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <img src="/favicon.svg" alt="" className="size-7" />
          RideSync
        </h1>
        <Button variant="outline" size="sm" onClick={() => setSessionId(createSession())}>
          <RotateCcw className="size-4" />
          Restart
        </Button>
      </header>

      <main className="flex flex-1 items-center justify-center">
        <div style={{ width: STAGE_WIDTH * scale, height: STAGE_HEIGHT * scale }}>
          <div
            key={sessionId}
            className="flex origin-top-left"
            style={{ width: STAGE_WIDTH, gap: PHONE_GAP, transform: `scale(${scale})` }}
          >
            <PhoneApp
              sessionId={sessionId}
              role="passenger"
              label="Passenger"
              Screen={PassengerApp}
            />
            <PhoneApp sessionId={sessionId} role="driver" label="Driver" Screen={DriverApp} />
          </div>
        </div>
      </main>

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
