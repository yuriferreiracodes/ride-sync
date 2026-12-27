import { Loader2 } from 'lucide-react'
import { useEffect, useState, type ComponentType } from 'react'

import { IPhone } from '@/components/iphone'
import { useRideSession } from '@/hooks/use-ride-session'
import { cn } from '@/lib/utils'
import type { AutopilotState, Command, Motion, Role, Session } from '@/types'

const ERROR_VISIBLE_MS = 4000

export interface AppScreenProps {
  session: Session
  motion: Motion | null
  autopilotState: AutopilotState | null
  error: { message: string } | null
  send: (command: Command) => void
}

interface PhoneAppProps {
  sessionId: string
  role: Role
  label: string
  Screen: ComponentType<AppScreenProps>
}

/** One phone with its own connection to the server. */
export function PhoneApp({ sessionId, role, label, Screen }: PhoneAppProps) {
  const { session, connected, ...screenProps } = useRideSession(sessionId, role)

  return (
    <div className="flex flex-col items-center gap-5">
      <IPhone label={`${label} app`}>
        {session ? (
          <Screen session={session} {...screenProps} />
        ) : (
          <div className="flex size-full items-center justify-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        )}
        <Toast error={screenProps.error} />
      </IPhone>
      <p className="flex items-center gap-2 text-base font-medium text-muted-foreground">
        <span className={cn('size-2 rounded-full', connected ? 'bg-positive' : 'bg-neutral-400')} />
        {connected ? label : `${label} · Connecting…`}
      </p>
    </div>
  )
}

function Toast({ error }: Pick<AppScreenProps, 'error'>) {
  const [hidden, setHidden] = useState<AppScreenProps['error']>(null)

  useEffect(() => {
    const timer = setTimeout(() => setHidden(error), ERROR_VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [error])

  if (!error || error === hidden) return null
  return (
    <p
      role="alert"
      className="absolute inset-x-5 top-16 z-20 rounded-2xl bg-neutral-900 px-4 py-3 text-center text-sm font-medium text-white shadow-lg"
    >
      {error.message}
    </p>
  )
}
