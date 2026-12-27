import { Sparkles } from 'lucide-react'

import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import type { AutopilotState } from '@/types'

const STATE_LABELS: Record<AutopilotState, string | null> = {
  loading: 'Loading AI…',
  ready: null,
  thinking: 'Thinking…',
  model_unavailable: 'AI is offline, using basic rules',
}

interface AutopilotToggleProps {
  enabled: boolean
  state: AutopilotState | null
  onChange: (enabled: boolean) => void
}

/** Lets the local AI model play the driver. */
export function AutopilotToggle({ enabled, state, onChange }: AutopilotToggleProps) {
  const label = enabled && state ? STATE_LABELS[state] : null
  const busy = enabled && (state === 'loading' || state === 'thinking')

  return (
    <label className="absolute right-4 bottom-11 flex cursor-pointer items-center gap-3 rounded-full bg-background py-2 pr-2 pl-4 shadow-lg">
      <Sparkles
        className={cn(
          'size-5',
          enabled ? 'text-positive' : 'text-muted-foreground',
          busy && 'animate-pulse',
        )}
      />
      <span className="text-[15px] leading-tight font-semibold">
        Autopilot
        {label && (
          <span className="block text-xs font-normal text-muted-foreground">{label}</span>
        )}
      </span>
      <Switch aria-label="Autopilot" checked={enabled} onCheckedChange={onChange} />
    </label>
  )
}
