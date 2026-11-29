import { MicrophoneButton } from '@/components/voice/MicrophoneButton'
import { EndConversationButton } from '@/components/voice/EndConversationButton'

interface ConversationControlsProps {
  isMuted: boolean
  isEnding: boolean
  micDisabled?: boolean
  onToggleMute: () => void
  onEnd: () => void
}

export function ConversationControls({
  isMuted,
  isEnding,
  micDisabled,
  onToggleMute,
  onEnd,
}: ConversationControlsProps) {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-5">
        <MicrophoneButton
          isMuted={isMuted}
          disabled={micDisabled || isEnding}
          onToggle={onToggleMute}
        />
        <EndConversationButton isEnding={isEnding} onEnd={onEnd} />
      </div>
      <p className="text-xs text-[#94A3B8]">
        {isMuted ? 'Microphone is muted' : 'Microphone is live'}
      </p>
    </div>
  )
}
