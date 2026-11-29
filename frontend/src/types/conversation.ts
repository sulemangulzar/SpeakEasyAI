export type ConversationMode = 'casual' | 'business' | 'travel'

export interface ConversationModeOption {
  id: ConversationMode
  title: string
  subtitle: string
  description: string
}

export const CONVERSATION_MODES: ConversationModeOption[] = [
  {
    id: 'casual',
    title: 'Casual Conversation',
    subtitle: 'Everyday English',
    description: 'Friendly and natural conversation about daily life, hobbies, and current topics.',
  },
  {
    id: 'business',
    title: 'Business English',
    subtitle: 'Professional communication',
    description: 'Workplace conversations, meetings, presentations, and clear professional phrasing.',
  },
  {
    id: 'travel',
    title: 'Travel English',
    subtitle: 'Travel situations',
    description: 'Airports, hotels, restaurants, and asking for directions with confidence.',
  },
]

export interface Conversation {
  id: string
  room_name: string
  status: string
  summary: string | null
  created_at: string
  updated_at: string
  ended_at: string | null
}

export interface ConversationListResponse {
  items: Conversation[]
  total: number
  limit: number
  offset: number
}

export interface TokenResponse {
  token: string
  url: string
  room_name: string
  identity: string
  conversation_id: string
  expires_in: number
}
