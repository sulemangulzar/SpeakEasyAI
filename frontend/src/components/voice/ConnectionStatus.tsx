import { cn } from '@/lib/utils'
import type { ConnectionPhase } from '@/types/livekit'

interface ConnectionStatusProps {
  phase: ConnectionPhase
  agentConnected: boolean
}

export function ConnectionStatus({ phase, agentConnected }: ConnectionStatusProps) {
  const label =
    phase === 'connected'
      ? agentConnected
        ? 'Connected'
        : 'Waiting for AI'
      : phase === 'connecting'
        ? 'Connecting'
        : phase === 'reconnecting'
          ? 'Reconnecting'
          : phase === 'failed'
            ? 'Connection failed'
            : phase === 'disconnected'
              ? 'Disconnected'
              : 'Idle'

  const dotClass =
    phase === 'connected' && agentConnected
      ? 'bg-[#22C55E]'
      : phase === 'connected' || phase === 'connecting' || phase === 'reconnecting'
        ? 'bg-[#60A5FA] animate-pulse'
        : 'bg-[#EF4444]'

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#151D33] px-3 py-1 text-xs font-medium text-[#F8FAFC]">
      <span className={cn('h-2 w-2 rounded-full', dotClass)} />
      <span>{label}</span>
    </div>
  )
}
