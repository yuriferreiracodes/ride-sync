import type { ReactNode } from 'react'

export function BottomSheet({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 -mt-7 flex flex-col gap-5 rounded-t-[28px] bg-background px-5 pt-6 pb-9 shadow-[0_-8px_30px_rgb(0_0_0/0.08)]">
      {children}
    </div>
  )
}

interface SheetTitleProps {
  title: string
  subtitle?: string
  /** Extra content on the right side, such as a price. */
  aside?: ReactNode
}

export function SheetTitle({ title, subtitle, aside }: SheetTitleProps) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-[22px] leading-tight font-bold tracking-tight">{title}</h2>
        {subtitle && <p className="mt-1 text-[15px] text-muted-foreground">{subtitle}</p>}
      </div>
      {aside && (
        <div className="shrink-0 text-[22px] leading-tight font-bold tabular-nums">{aside}</div>
      )}
    </header>
  )
}
