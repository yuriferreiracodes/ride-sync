import { BatteryFull, Signal, Wifi } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

export const IPHONE_WIDTH = 426
export const IPHONE_HEIGHT = 898

/** An iPhone Pro with a 402 x 874 pt screen. Both apps use this same frame. */
export function IPhone({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section
      aria-label={label}
      className="relative rounded-[68px] bg-linear-to-br from-neutral-500 via-neutral-700 to-neutral-500 p-[3px] shadow-[0_40px_80px_-24px_rgb(0_0_0/0.35)]"
      style={{ width: IPHONE_WIDTH, height: IPHONE_HEIGHT }}
    >
      <SideButton className="top-[168px] -left-[3px] h-8" />
      <SideButton className="top-[232px] -left-[3px] h-16" />
      <SideButton className="top-[312px] -left-[3px] h-16" />
      <SideButton className="top-[264px] -right-[3px] h-24" />

      <div className="size-full rounded-[65px] bg-black p-[9px]">
        <div className="relative isolate size-full overflow-hidden rounded-[56px] bg-background">
          {children}
          <StatusBar />
          <div className="pointer-events-none absolute top-3 left-1/2 z-30 h-[36px] w-[124px] -translate-x-1/2 rounded-full bg-black" />
          <div className="pointer-events-none absolute bottom-2 left-1/2 z-30 h-[5px] w-[139px] -translate-x-1/2 rounded-full bg-black" />
        </div>
      </div>
    </section>
  )
}

function SideButton({ className }: { className: string }) {
  return <span className={cn('absolute w-[3px] rounded-sm bg-neutral-600', className)} />
}

function StatusBar() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-[54px] items-center justify-between px-8 pt-2 text-white mix-blend-difference">
      <Clock />
      <span className="flex items-center gap-1.5">
        <Signal className="size-4" strokeWidth={3} />
        <Wifi className="size-4" strokeWidth={3} />
        <BatteryFull className="size-6" />
      </span>
    </div>
  )
}

function Clock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <time className="w-14 text-center text-[17px] font-semibold tabular-nums">
      {now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
    </time>
  )
}
