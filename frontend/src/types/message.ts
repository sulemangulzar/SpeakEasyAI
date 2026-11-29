export type MessageRole = 'user' | 'assistant'

export interface Message {
  id: string
  conversation_id: string
  role: MessageRole
  content: string
  sequence_number: number
  created_at: string
}

export interface MessageListResponse {
  items: Message[]
  total: number
}

export interface TranscriptItem {
  id: string
  role: MessageRole
  content: string
  isFinal: boolean
  createdAt?: string
}
