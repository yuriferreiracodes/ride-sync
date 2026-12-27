import { BottomSheet, SheetTitle } from '@/components/bottom-sheet'
import { Switch } from '@/components/ui/switch'
import { formatMoney } from '@/lib/format'
import type { Command, Session } from '@/types'

interface DriverIdlePanelProps {
  driver: Session['driver']
  send: (command: Command) => void
}

export function DriverIdlePanel({ driver, send }: DriverIdlePanelProps) {
  return (
    <BottomSheet>
      <SheetTitle
        title={driver.online ? "You're online" : "You're offline"}
        subtitle={driver.online ? 'Looking for ride requests' : 'Go online to get ride requests'}
        aside={
          <Switch
            aria-label="Online"
            checked={driver.online}
            onCheckedChange={(online) => send({ type: 'set_online', online })}
          />
        }
      />
      <dl className="grid grid-cols-2 gap-3">
        <Stat label="Earnings" value={formatMoney(driver.earnings_cents)} />
        <Stat label="Trips" value={String(driver.trips)} />
      </dl>
    </BottomSheet>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-muted p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-xl font-bold tabular-nums">{value}</dd>
    </div>
  )
}
