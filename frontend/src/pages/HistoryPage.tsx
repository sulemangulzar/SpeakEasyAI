import { Link } from 'react-router-dom'
import { ChevronRight, Clock, MessageSquare, RotateCcw } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/Button'
import { useConversations } from '@/hooks/useConversation'
import { cn, formatDate, formatDuration } from '@/lib/utils'
import { getConversationMode } from '@/services/conversationService'
import { CONVERSATION_MODES } from '@/types/conversation'

export function HistoryPage() {
  const { data, isLoading, isError, refetch } = useConversations(50, 0)

  return (
    <div className="min-h-screen bg-[#0B1020] text-[#F8FAFC]">
      <Header />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
              Conversation History
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Review your past speaking sessions and transcripts.
            </p>
          </div>
          <Link to="/">
            <Button size="sm">New Session</Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-2xl border border-white/5 bg-[#151D33]/60"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-[#EF4444]/30 bg-[#151D33] p-8 text-center">
            <p className="text-sm text-[#EF4444]">Failed to load conversation history.</p>
            <Button variant="secondary" size="sm" onClick={() => refetch()} className="mt-4">
              <RotateCcw className="h-4 w-4" />
              <span>Retry</span>
            </Button>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#151D33]/50 p-12 text-center">
            <MessageSquare className="mx-auto h-10 w-10 text-[#94A3B8]" />
            <h2 className="mt-4 text-base font-semibold text-[#F8FAFC]">No conversations yet</h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Start your first English voice session to see it here.
            </p>
            <Link to="/" className="mt-6 inline-block">
              <Button>Start Speaking</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {data.items.map((conv) => {
              const duration = formatDuration(conv.created_at, conv.ended_at)
              const mode = getConversationMode(conv.id)
              const modeLabel = mode
                ? CONVERSATION_MODES.find((m) => m.id === mode)?.title
                : 'English Conversation'

              return (
                <Link
                  key={conv.id}
                  to={`/conversation/${conv.id}/summary`}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#151D33]/75 px-5 py-4 transition-colors hover:border-[#8B5CF6]/40 hover:bg-[#151D33]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-medium text-[#F8FAFC]">{modeLabel}</span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-xs font-medium',
                          conv.status === 'active'
                            ? 'bg-[#22C55E]/15 text-[#22C55E]'
                            : 'bg-white/10 text-[#94A3B8]'
                        )}
                      >
                        {conv.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
                      <span>{formatDate(conv.created_at)}</span>
                      {duration && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {duration}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-[#94A3B8]" />
                </Link>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
