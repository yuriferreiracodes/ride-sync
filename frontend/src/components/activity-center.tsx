import { ChevronDown } from 'lucide-react'
import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'

import { formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { LogEntry, LogSource } from '@/types'

const SOURCES: Record<LogSource, { emoji: string; label: string }> = {
  passenger: { emoji: '👤', label: 'Passenger' },
  driver: { emoji: '🚘', label: 'Driver' },
  ai: { emoji: '🤖', label: 'AI' },
  ride: { emoji: '📍', label: 'Location' },
}

const RIDE_COMMANDS = [
  'request_ride',
  'accept_ride',
  'decline_ride',
  'cancel_ride',
  'start_trip',
  'complete_trip',
]

const FILTERS: { label: string; matches: (entry: LogEntry) => boolean }[] = [
  { label: 'All Events', matches: () => true },
  { label: 'AI Decisions', matches: ({ source }) => source === 'ai' },
  {
    label: 'Ride Events',
    matches: ({ source, command }) =>
      source === 'ride' || (command !== null && RIDE_COMMANDS.includes(command)),
  },
]

const BOTTOM_TOLERANCE_PX = 24

interface ActivityCenterProps {
  log?: LogEntry[]
  width: CSSProperties['width']
}

/** Memoized because the page renders again on every car position. */
export const ActivityCenter = memo(function ActivityCenter({
  log = [],
  width,
}: ActivityCenterProps) {
  const [filter, setFilter] = useState(FILTERS[0])
  const listRef = useRef<HTMLDivElement>(null)
  const atBottomRef = useRef(true)
  const entries = log.filter(filter.matches)

  useEffect(() => {
    if (atBottomRef.current) listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [log, filter])

  function trackScroll() {
    const { scrollHeight, scrollTop, clientHeight } = listRef.current!
    atBottomRef.current = scrollHeight - scrollTop - clientHeight < BOTTOM_TOLERANCE_PX
  }

  return (
    <section
      aria-label="AI Activity"
      className="absolute top-0 right-4 z-40 flex aspect-6/7 max-h-full origin-top-right flex-col overflow-hidden rounded-2xl bg-background shadow-[0_12px_40px_-8px_rgb(0_0_0/0.18),0_0_0_1px_rgb(0_0_0/0.05)] transition duration-300 ease-out motion-reduce:transition-none starting:-translate-y-2 starting:scale-95 starting:opacity-0"
      style={{ width }}
    >
      <header className="flex flex-col gap-3 border-b px-3 pt-4 pb-3">
        <h2 className="px-1 leading-none font-bold tracking-tight">AI Activity</h2>
        <div role="group" aria-label="Filter events" className="flex rounded-lg bg-secondary p-0.5">
          {FILTERS.map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={option === filter}
              className={cn(
                'flex-auto rounded-md py-1 text-[11px] font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                option === filter && 'bg-background text-foreground shadow-sm',
              )}
              onClick={() => setFilter(option)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </header>

      <div
        ref={listRef}
        role="log"
        aria-label="Events"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2 outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        onScroll={trackScroll}
      >
        {entries.length === 0 ? (
          <p className="p-1 pt-2 text-[13px] text-muted-foreground">
            Nothing here yet. Turn on Autopilot and request a ride.
          </p>
        ) : (
          <ol>
            {entries.map((entry) => (
              <Event key={`${entry.at}-${entry.text}`} entry={entry} />
            ))}
          </ol>
        )}
      </div>
    </section>
  )
})

function Event({ entry }: { entry: LogEntry }) {
  const { emoji, label } = SOURCES[entry.source]
  const { outcome, decision } = entry

  return (
    <li className="group/event relative flex gap-2 py-1 transition-opacity duration-300 motion-reduce:transition-none starting:opacity-0">
      <span className="absolute top-9 -bottom-1 left-3.5 w-px bg-border group-last/event:hidden" />
      <span
        aria-hidden
        className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-sm"
      >
        {emoji}
      </span>
      <details
        className={cn(
          'group/details min-w-0 flex-1 rounded-xl px-2 py-1.5 has-[summary:focus-visible]:ring-2 has-[summary:focus-visible]:ring-ring',
          outcome === 'accepted' && 'bg-positive/10',
          outcome === 'declined' && 'bg-rating/15',
        )}
      >
        <summary className="flex cursor-pointer list-none gap-2 outline-none [&::-webkit-details-marker]:hidden">
          <div className="min-w-0 flex-1">
            <p
              className={cn(
                'text-[13px] leading-snug font-semibold',
                outcome === 'accepted' && 'text-positive',
                outcome === 'declined' && 'text-caution',
              )}
            >
              {entry.text}
            </p>
            {entry.reason && <p className="mt-0.5 text-xs leading-snug">{entry.reason}</p>}
            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
              {label} · {formatTime(entry.at).slice(0, 5)}
              {decision && decision.seconds !== null && (
                <>
                  {' '}
                  · {decision.seconds.toFixed(1)} s ·{' '}
                  {decision.tokens_read + decision.tokens_written} tokens
                </>
              )}
            </p>
          </div>
          <ChevronDown className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-open/details:rotate-180 motion-reduce:transition-none" />
        </summary>
        <EventDetails entry={entry} />
      </details>
    </li>
  )
}

function EventDetails({ entry: { at, command, ride_status, decision } }: { entry: LogEntry }) {
  const usesModel = decision && decision.seconds !== null
  const rows = [
    ['Time', formatTime(at)],
    ['Command', command],
    ['Options', decision?.options.join(', ')],
    ['Decided by', decision && (usesModel ? 'AI model' : 'Basic rule')],
    ['Tokens', usesModel && `${decision.tokens_read} read, ${decision.tokens_written} written`],
    ['Ride status', ride_status ?? 'no ride'],
  ].filter(([, value]) => value)

  return (
    <dl className="mt-2 flex flex-col gap-1.5 border-t border-black/10 pt-2 text-[11px]">
      {rows.map(([name, value]) => (
        <div key={String(name)} className="flex justify-between gap-3">
          <dt className="shrink-0 text-muted-foreground">{name}</dt>
          <dd className="min-w-0 text-right font-mono break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
