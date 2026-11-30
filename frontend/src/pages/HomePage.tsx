import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Briefcase,
  Coffee,
  Loader2,
  Mic,
  Plane,
  Sparkles,
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/Button'
import { useCreateConversation } from '@/hooks/useConversation'
import { cn } from '@/lib/utils'
import { saveConversationMode } from '@/services/conversationService'
import { CONVERSATION_MODES, type ConversationMode } from '@/types/conversation'

const MODE_ICONS: Record<ConversationMode, typeof Coffee> = {
  casual: Coffee,
  business: Briefcase,
  travel: Plane,
}

export function HomePage() {
  const navigate = useNavigate()
  const [selectedMode, setSelectedMode] = useState<ConversationMode>('casual')
  const createConversation = useCreateConversation()

  const handleStartSpeaking = async () => {
    if (createConversation.isPending) return
    try {
      const conversation = await createConversation.mutateAsync()
      saveConversationMode(conversation.id, selectedMode)
      navigate(`/conversation/${conversation.id}`)
    } catch {
      // Error is exposed via createConversation.error
    }
  }

  return (
    <div className="min-h-screen bg-[#0B1020] text-[#F8FAFC]">
      <Header />

      <main className="mx-auto max-w-5xl px-4 pb-12 pt-6 sm:px-6 sm:pb-20 sm:pt-14">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#11182B]/80 px-5 py-9 text-center sm:rounded-3xl sm:px-12 sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-[#8B5CF6]/20 blur-3xl"
          />

          <div className="relative mx-auto max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-3.5 py-1 text-xs font-medium text-[#A78BFA] sm:mb-5">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Voice English Tutor</span>
            </div>

            <h1 className="text-2xl font-bold leading-tight tracking-tight text-[#F8FAFC] sm:text-4xl md:text-5xl md:leading-tight">
              Your English. Your Confidence. Your Conversation.
            </h1>

            <p className="mt-3 text-sm text-[#94A3B8] sm:mt-4 sm:text-lg">
              Practice speaking English naturally with your AI conversation partner.
            </p>

            <div className="mt-7 flex flex-col items-center gap-3 sm:mt-8">
              <Button
                size="lg"
                onClick={handleStartSpeaking}
                disabled={createConversation.isPending}
                className="w-full rounded-full text-base sm:w-auto sm:min-w-[220px]"
              >
                {createConversation.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Starting session...</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5" />
                    <span>Start Speaking</span>
                  </>
                )}
              </Button>
              <p className="text-xs text-[#94A3B8]">Speak naturally. Improve every day.</p>
            </div>

            {createConversation.isError && (
              <p className="mt-4 text-sm text-[#EF4444]">
                {createConversation.error instanceof Error
                  ? createConversation.error.message
                  : 'Could not start conversation. Please try again.'}
              </p>
            )}
          </div>
        </section>

        {/* Conversation Modes */}
        <section className="mt-9 sm:mt-12">
          <div className="mb-4 flex flex-col items-start gap-1 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-semibold text-[#F8FAFC] sm:text-lg">
              Choose a Conversation Mode
            </h2>
            <span className="text-xs text-[#94A3B8]">Select before starting</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {CONVERSATION_MODES.map((mode) => {
              const Icon = MODE_ICONS[mode.id]
              const isSelected = selectedMode === mode.id
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setSelectedMode(mode.id)}
                  className={cn(
                    'group flex flex-col items-start rounded-2xl border p-5 text-left transition-all duration-200 cursor-pointer',
                    isSelected
                      ? 'border-[#8B5CF6] bg-[#151D33] shadow-[0_0_24px_rgba(139,92,246,0.18)]'
                      : 'border-white/10 bg-[#151D33]/60 hover:border-white/20 hover:bg-[#151D33]'
                  )}
                >
                  <div
                    className={cn(
                      'mb-4 flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
                      isSelected
                        ? 'bg-[#8B5CF6]/20 text-[#A78BFA]'
                        : 'bg-white/5 text-[#94A3B8] group-hover:text-[#F8FAFC]'
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-[#F8FAFC]">{mode.title}</h3>
                  <p className="mt-0.5 text-xs font-medium text-[#60A5FA]">{mode.subtitle}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                    {mode.description}
                  </p>
                </button>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}
