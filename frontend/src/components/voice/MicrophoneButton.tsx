import { Mic, MicOff } from 'lucide-react'
import { cn } from '@/lib/utils'

interface MicrophoneButtonProps {
  isMuted: boolean
  disabled?: boolean
  onToggle: () => void
}

export function MicrophoneButton({
  isMuted,
  disabled,
  onToggle,
}: MicrophoneButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
      className={cn(
        'flex h-16 w-16 items-center justify-center rounded-full border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] disabled:pointer-events-none disabled:opacity-50',
        isMuted
          ? 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444] hover:bg-[#EF4444]/25'
          : 'border-[#8B5CF6]/50 bg-[#8B5CF6] text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] hover:bg-[#7C3AED]'
      )}
    >
      {isMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
    </button>
  )
}
