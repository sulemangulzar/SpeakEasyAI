import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { conversationService } from '@/services/conversationService'

export function useConversations(limit = 20, offset = 0) {
  return useQuery({
    queryKey: ['conversations', limit, offset],
    queryFn: () => conversationService.listConversations(limit, offset),
  })
}

export function useConversation(conversationId: string | undefined) {
  return useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: () => conversationService.getConversation(conversationId!),
    enabled: Boolean(conversationId),
  })
}

export function useConversationMessages(conversationId: string | undefined) {
  return useQuery({
    queryKey: ['messages', conversationId],
    queryFn: () => conversationService.getMessages(conversationId!),
    enabled: Boolean(conversationId),
  })
}

export function useCreateConversation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => conversationService.createConversation(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
  })
}

export function useEndConversation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      conversationId,
      summary,
    }: {
      conversationId: string
      summary?: string
    }) => conversationService.endConversation(conversationId, summary),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      queryClient.invalidateQueries({
        queryKey: ['conversation', variables.conversationId],
      })
    },
  })
}
