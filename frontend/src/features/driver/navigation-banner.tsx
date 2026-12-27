import {
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  CornerUpLeft,
  CornerUpRight,
  Undo2,
  type LucideIcon,
} from 'lucide-react'

import { formatDistance } from '@/lib/format'
import { getNextStep } from '@/lib/ride'
import type { Motion, Route } from '@/types'

const MANEUVER_ICONS: Record<string, LucideIcon> = {
  left: CornerUpLeft,
  'sharp left': CornerUpLeft,
  'slight left': ArrowUpLeft,
  right: CornerUpRight,
  'sharp right': CornerUpRight,
  'slight right': ArrowUpRight,
  uturn: Undo2,
}

export function NavigationBanner({ route, motion }: { route: Route; motion: Motion }) {
  const step = getNextStep(route, motion)
  if (!step) return null

  const Icon = MANEUVER_ICONS[step.maneuver] ?? ArrowUp
  return (
    <div className="absolute inset-x-4 top-15 flex items-center gap-4 rounded-2xl bg-neutral-900 p-4 text-white shadow-lg">
      <Icon className="size-8 shrink-0" />
      <div className="min-w-0">
        <p className="text-xl leading-tight font-bold tabular-nums">
          {formatDistance(step.distance_m)}
        </p>
        <p className="truncate text-[15px] text-neutral-300">{step.instruction}</p>
      </div>
    </div>
  )
}
