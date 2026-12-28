import { memo, useEffect, useRef, useState } from 'react'

import { Switch } from '@/components/ui/switch'
import { formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { LogEntry, LogSource } from '@/types'

const SOURCE_LABELS: Record<LogSource, string> = {
  passenger: 'Passenger',
  driver: 'Driver',
  ai: 'AI',
  ride: 'Ride',
}

const BOTTOM_TOLERANCE_PX = 24

interface LogPanelProps {
  log?: LogEntry[]
  className?: string
}

/** Memoized because the page renders again on every car position. */
export const LogPanel = memo(function LogPanel({ log = [], className }: LogPanelProps) {
  const [aiOnly, setAiOnly] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const atBottomRef = useRef(true)
  const entries = aiOnly ? log.filter(({ source }) => source === 'ai') : log

  useEffect(() => {
    if (atBottomRef.current) listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [log, aiOnly])

  function trackScroll() {
    const { scrollHeight, scrollTop, clientHeight } = listRef.current!
    atBottomRef.current = scrollHeight - scrollTop - clientHeight < BOTTOM_TOLERANCE_PX
  }

  return (
    <section
      aria-label="Live log"
      className={cn('flex flex-col overflow-hidden rounded-2xl border bg-background', className)}
    >
      <header className="flex items-center justify-between border-b px-5 py-3">
        <h2 className="font-bold">Live log</h2>
        <label className="flex cursor-pointer items-center gap-3 text-sm text-muted-foreground">
          AI only
          <Switch checked={aiOnly} onCheckedChange={setAiOnly} />
        </label>
      </header>

      <div
        ref={listRef}
        role="log"
        aria-label="Log entries"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto px-5 py-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        onScroll={trackScroll}
      >
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {aiOnly ? 'No AI actions yet.' : 'Nothing yet.'} Turn on Autopilot and request a ride.
          </p>
        ) : (
          <ol className="flex flex-col gap-4">
            {entries.map((entry) => (
              <LogRow key={`${entry.at}-${entry.text}`} entry={entry} />
            ))}
          </ol>
        )}
      </div>
    </section>
  )
})

function LogRow({ entry }: { entry: LogEntry }) {
  return (
    <li className="text-sm">
      <p className="flex justify-between text-xs">
        <span
          className={cn(
            'font-semibold',
            entry.source === 'ai' ? 'text-positive' : 'text-muted-foreground',
          )}
        >
          {SOURCE_LABELS[entry.source]}
        </span>
        <time className="text-muted-foreground tabular-nums">{formatTime(entry.at)}</time>
      </p>
      <p className="mt-0.5 break-words">{entry.text}</p>
    </li>
  )
}
