import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, AudioLines } from 'lucide-react'
import { ConnectionStatus } from '@/components/voice/ConnectionStatus'
import { ConversationControls } from '@/components/voice/ConversationControls'
import { TranscriptPanel } from '@/components/voice/TranscriptPanel'
import { VoiceOrb } from '@/components/voice/VoiceOrb'
import {
  useConversation,
  useConversationMessages,
  useEndConversation,
} from '@/hooks/useConversation'
import { useLiveKitConversation } from '@/hooks/useLiveKitConversation'
import { getConversationMode } from '@/services/conversationService'
import { CONVERSATION_MODES } from '@/types/conversation'
import type { MessageRole, TranscriptItem } from '@/types/message'

export function ConversationPage() {
  const { conversationId } = useParams<{ conversationId: string }>()
  const navigate = useNavigate()
  const [isEnding, setIsEnding] = useState(false)
  const endingRef = useRef(false)

  const { data: conversation } = useConversation(conversationId)
  const { data: persistedMessages } = useConversationMessages(conversationId)
  const endConversation = useEndConversation()

  const isCompleted = conversation?.status === 'completed'

  const {
    connectionPhase,
    agentState,
    isMuted,
    micError,
    connectionError,
    agentConnected,
    liveTranscripts,
    toggleMute,
    disconnect,
  } = useLiveKitConversation(conversationId, !isCompleted)

  const mode = conversationId ? getConversationMode(conversationId) : null
  const modeTitle = mode
    ? CONVERSATION_MODES.find((m) => m.id === mode)?.title
    : 'English Conversation'

  const mergedTranscripts = useMemo<TranscriptItem[]>(() => {
    const persisted: TranscriptItem[] = (persistedMessages?.items ?? []).map((m) => ({
      id: m.id,
      role: m.role as MessageRole,
      content: m.content,
      isFinal: true,
      createdAt: m.created_at,
    }))

    // Avoid duplicating items already persisted
    const persistedTexts = new Set(persisted.map((p) => `${p.role}:${p.content}`))
    const liveOnly = liveTranscripts.filter(
      (item) => !item.isFinal || !persistedTexts.has(`${item.role}:${item.content}`)
    )

    return [...persisted, ...liveOnly]
  }, [persistedMessages, liveTranscripts])

  const handleEnd = async () => {
    if (!conversationId || endingRef.current) return
    endingRef.current = true
    setIsEnding(true)
    try {
      await disconnect()
      await endConversation.mutateAsync({ conversationId })
      navigate(`/conversation/${conversationId}/summary`, { replace: true })
    } catch {
      endingRef.current = false
      setIsEnding(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0B1020] text-[#F8FAFC]">
      {/* Top Bar */}
      <header className="border-b border-white/10 bg-[#0B1020]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              onClick={() => void disconnect()}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#151D33] text-[#94A3B8] hover:text-[#F8FAFC]"
              aria-label="Back to Home"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#60A5FA]">
                <AudioLines className="h-4 w-4 text-white" />
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-semibold text-[#F8FAFC]">SpeakEasy AI</p>
                <p className="text-[11px] text-[#94A3B8]">{modeTitle}</p>
              </div>
            </div>
          </div>

          <ConnectionStatus phase={connectionPhase} agentConnected={agentConnected} />
        </div>
      </header>

      {/* Main Voice Stage */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-between gap-8 px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-1 flex-col items-center justify-center gap-8">
          <VoiceOrb state={isCompleted ? 'ended' : agentState} />

          {(micError || connectionError) && (
            <div className="max-w-md rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-center text-xs text-[#EF4444]">
              {connectionError || micError}
            </div>
          )}

          <ConversationControls
            isMuted={isMuted}
            isEnding={isEnding}
            micDisabled={connectionPhase !== 'connected' || isCompleted}
            onToggleMute={() => void toggleMute()}
            onEnd={() => void handleEnd()}
          />
        </div>

        <TranscriptPanel items={mergedTranscripts} />
      </main>
    </div>
  )
}
