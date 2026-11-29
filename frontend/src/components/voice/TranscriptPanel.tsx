import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, MessageSquare } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TranscriptItem } from '@/types/message'

interface TranscriptPanelProps {
  items: TranscriptItem[]
}

export function TranscriptPanel({ items }: TranscriptPanelProps) {
  const [collapsed, setCollapsed] = useState(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!collapsed) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [items, collapsed])

  return (
    <section className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#11182B]/90">
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-[#F8FAFC] cursor-pointer"
      >
        <span className="inline-flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#A78BFA]" />
          <span>Live Transcript</span>
          {items.length > 0 && (
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-[#94A3B8]">
              {items.length}
            </span>
          )}
        </span>
        {collapsed ? (
          <ChevronDown className="h-4 w-4 text-[#94A3B8]" />
        ) : (
          <ChevronUp className="h-4 w-4 text-[#94A3B8]" />
        )}
      </button>

      {!collapsed && (
        <div className="max-h-64 overflow-y-auto border-t border-white/10 px-4 py-3 space-y-2.5">
          {items.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#94A3B8]">
              Transcript will appear here as you and SpeakEasy AI speak.
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className={cn(
                  'flex flex-col rounded-xl px-3.5 py-2.5 text-sm',
                  item.role === 'user'
                    ? 'ml-auto max-w-[85%] bg-[#8B5CF6]/20 border border-[#8B5CF6]/30 text-[#F8FAFC]'
                    : 'mr-auto max-w-[85%] bg-[#151D33] border border-white/10 text-[#F8FAFC]',
                  !item.isFinal && 'opacity-70 italic'
                )}
              >
                <span className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  {item.role === 'user' ? 'You' : 'SpeakEasy AI'}
                  {!item.isFinal ? ' · listening...' : ''}
                </span>
                <p className="leading-relaxed">{item.content}</p>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>
      )}
    </section>
  )
}
