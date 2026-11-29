import { Loader2, PhoneOff } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface EndConversationButtonProps {
  isEnding: boolean
  onEnd: () => void
}

export function EndConversationButton({
  isEnding,
  onEnd,
}: EndConversationButtonProps) {
  return (
    <Button
      variant="danger"
      size="lg"
      onClick={onEnd}
      disabled={isEnding}
      className="rounded-full px-6"
    >
      {isEnding ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Ending...</span>
        </>
      ) : (
        <>
          <PhoneOff className="h-4 w-4" />
          <span>End Conversation</span>
        </>
      )}
    </Button>
  )
}
