import { Star } from 'lucide-react'
import type { ReactNode } from 'react'

interface PersonCardProps {
  name: string
  rating: string
  children?: ReactNode
}

export function PersonCard({ name, rating, children }: PersonCardProps) {
  const initials = name
    .split(' ')
    .map((word) => word[0])
    .join('')

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-muted p-4">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-neutral-800 font-semibold text-white">
        {initials}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{name}</p>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <Star className="size-3.5 fill-rating text-rating" />
          {rating}
        </p>
      </div>
      {children}
    </div>
  )
}
