import { cn } from '@/lib/utils'
import type { AgentActivityState } from '@/types/livekit'

interface VoiceOrbProps {
  state: AgentActivityState
}

const STATE_LABELS: Record<AgentActivityState, { title: string; hint: string }> = {
  connecting: {
    title: 'Connecting...',
    hint: 'Setting up your voice session',
  },
  waiting_for_agent: {
    title: 'Waiting for AI tutor...',
    hint: 'Your conversation partner is joining the room',
  },
  listening: {
    title: 'Listening...',
    hint: 'Speak naturally whenever you are ready',
  },
  thinking: {
    title: 'Thinking...',
    hint: 'Preparing a response',
  },
  speaking: {
    title: 'Speaking...',
    hint: 'Your AI conversation partner is speaking',
  },
  reconnecting: {
    title: 'Reconnecting...',
    hint: 'Restoring your audio connection',
  },
  ended: {
    title: 'Conversation ended',
    hint: 'Wrapping up your session',
  },
}

export function VoiceOrb({ state }: VoiceOrbProps) {
  const { title, hint } = STATE_LABELS[state]
  const isSpeaking = state === 'speaking'
  const isListening = state === 'listening'

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative flex h-52 w-52 items-center justify-center sm:h-60 sm:w-60">
        {/* Outer pulse ring when speaking or listening */}
        {(isSpeaking || isListening) && (
          <div
            className={cn(
              'animate-orb-ring absolute inset-2 rounded-full border',
              isSpeaking ? 'border-[#8B5CF6]/60' : 'border-[#60A5FA]/35'
            )}
          />
        )}

        {/* Ambient glow */}
        <div
          className={cn(
            'absolute inset-4 rounded-full blur-2xl transition-all duration-500',
            isSpeaking
              ? 'bg-gradient-to-tr from-[#8B5CF6]/55 to-[#60A5FA]/45 scale-110'
              : isListening
                ? 'bg-gradient-to-tr from-[#8B5CF6]/30 to-[#60A5FA]/25 scale-100'
                : 'bg-[#8B5CF6]/15 scale-95'
          )}
        />

        {/* Core Orb */}
        <div
          className={cn(
            'animate-orb-breathe relative flex h-36 w-36 items-center justify-center rounded-full border border-white/15 shadow-2xl transition-transform duration-300 sm:h-40 sm:w-40',
            'bg-gradient-to-br from-[#8B5CF6] via-[#6D28D9] to-[#2563EB]',
            isSpeaking && 'scale-105 shadow-[0_0_50px_rgba(139,92,246,0.65)]',
            state === 'ended' && 'opacity-50 grayscale'
          )}
        >
          <div className="h-24 w-24 rounded-full bg-gradient-to-tl from-white/10 to-white/30 blur-[1px]" />
        </div>
      </div>

      <p className="mt-4 text-xs font-medium uppercase tracking-widest text-[#A78BFA]">
        Your AI conversation partner
      </p>
      <h2 className="mt-1.5 text-xl font-semibold text-[#F8FAFC] sm:text-2xl">{title}</h2>
      <p className="mt-1 text-sm text-[#94A3B8]">{hint}</p>
    </div>
  )
}
