import { apiRequest } from '@/services/api'
import type {
  Conversation,
  ConversationListResponse,
  ConversationMode,
  TokenResponse,
} from '@/types/conversation'
import type { MessageListResponse } from '@/types/message'

const MODE_STORAGE_KEY = 'speakeasy_conversation_modes'

function readModeMap(): Record<string, ConversationMode> {
  try {
    const raw = localStorage.getItem(MODE_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, ConversationMode>) : {}
  } catch {
    return {}
  }
}

export function saveConversationMode(conversationId: string, mode: ConversationMode): void {
  try {
    const map = readModeMap()
    map[conversationId] = mode
    localStorage.setItem(MODE_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // ignore storage quota errors
  }
}

export function getConversationMode(conversationId: string): ConversationMode | null {
  return readModeMap()[conversationId] ?? null
}

export const conversationService = {
  createConversation: () =>
    apiRequest<Conversation>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  listConversations: (limit = 20, offset = 0) =>
    apiRequest<ConversationListResponse>(
      `/api/conversations?limit=${limit}&offset=${offset}`
    ),

  getConversation: (conversationId: string) =>
    apiRequest<Conversation>(`/api/conversations/${conversationId}`),

  getMessages: (conversationId: string) =>
    apiRequest<MessageListResponse>(`/api/conversations/${conversationId}/messages`),

  createToken: (conversationId: string, identity = 'student') =>
    apiRequest<TokenResponse>(
      `/api/conversations/${conversationId}/token?identity=${encodeURIComponent(identity)}`,
      { method: 'POST' }
    ),

  endConversation: (conversationId: string, summary?: string) =>
    apiRequest<Conversation>(`/api/conversations/${conversationId}/end`, {
      method: 'POST',
      body: JSON.stringify(summary ? { summary } : {}),
    }),

  deleteConversation: (conversationId: string) =>
    apiRequest<void>(`/api/conversations/${conversationId}`, {
      method: 'DELETE',
    }),
}
