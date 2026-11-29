import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Clock, Mic, Sparkles } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/Button'
import { useConversation, useConversationMessages } from '@/hooks/useConversation'
import { cn, formatDate, formatDuration } from '@/lib/utils'
import { getConversationMode } from '@/services/conversationService'
import { CONVERSATION_MODES } from '@/types/conversation'

export function SummaryPage() {
  const { conversationId } = useParams<{ conversationId: string }>()
  const { data: conversation, isLoading: isConvLoading } = useConversation(conversationId)
  const { data: messagesData, isLoading: isMsgsLoading } =
    useConversationMessages(conversationId)

  const mode = conversationId ? getConversationMode(conversationId) : null
  const modeTitle = mode
    ? CONVERSATION_MODES.find((m) => m.id === mode)?.title
    : 'English Conversation'
  const duration = conversation
    ? formatDuration(conversation.created_at, conversation.ended_at)
    : null

  return (
    <div className="min-h-screen bg-[#0B1020] text-[#F8FAFC]">
      <Header />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <Link
          to="/history"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-[#94A3B8] hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to History</span>
        </Link>

        {isConvLoading ? (
          <div className="h-40 animate-pulse rounded-2xl bg-[#151D33]/60" />
        ) : !conversation ? (
          <div className="rounded-2xl border border-white/10 bg-[#151D33] p-8 text-center">
            <p className="text-sm text-[#94A3B8]">Conversation not found.</p>
            <Link to="/" className="mt-4 inline-block">
              <Button>Go Home</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header Card */}
            <section className="rounded-2xl border border-white/10 bg-[#151D33] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#F8FAFC]">{modeTitle}</h1>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-[#94A3B8]">
                    <span>{formatDate(conversation.created_at)}</span>
                    {duration && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {duration}
                      </span>
                    )}
                  </div>
                </div>
                <Link to="/">
                  <Button>
                    <Mic className="h-4 w-4" />
                    <span>Start Another Conversation</span>
                  </Button>
                </Link>
              </div>
            </section>

            {/* AI Feedback / Summary */}
            <section className="rounded-2xl border border-white/10 bg-[#151D33]/80 p-6">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#A78BFA]">
                <Sparkles className="h-4 w-4" />
                <span>Session Summary & Feedback</span>
              </div>
              {conversation.summary ? (
                <p className="text-sm leading-relaxed text-[#F8FAFC] whitespace-pre-line">
                  {conversation.summary}
                </p>
              ) : (
                <p className="text-sm text-[#94A3B8]">
                  No AI summary was generated for this session. Review your transcript below to
                  reflect on your conversation.
                </p>
              )}
            </section>

            {/* Transcript */}
            <section className="rounded-2xl border border-white/10 bg-[#151D33]/60 p-6">
              <h2 className="mb-4 text-base font-semibold text-[#F8FAFC]">Transcript</h2>
              {isMsgsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-12 animate-pulse rounded-xl bg-white/5" />
                  ))}
                </div>
              ) : !messagesData || messagesData.items.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">No transcript messages recorded.</p>
              ) : (
                <div className="space-y-3">
                  {messagesData.items.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        'flex flex-col rounded-xl px-4 py-3 text-sm',
                        msg.role === 'user'
                          ? 'ml-auto max-w-[85%] bg-[#8B5CF6]/20 border border-[#8B5CF6]/30 text-[#F8FAFC]'
                          : 'mr-auto max-w-[85%] bg-[#11182B] border border-white/10 text-[#F8FAFC]'
                      )}
                    >
                      <span className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                        {msg.role === 'user' ? 'You' : 'SpeakEasy AI'}
                      </span>
                      <p className="leading-relaxed">{msg.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
