import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ConnectionState,
  Participant,
  Room,
  RoomEvent,
  Track,
  type TranscriptionSegment,
} from 'livekit-client'
import { conversationService } from '@/services/conversationService'
import type { AgentActivityState, ConnectionPhase } from '@/types/livekit'
import type { TranscriptItem } from '@/types/message'

interface UseLiveKitConversationResult {
  connectionPhase: ConnectionPhase
  agentState: AgentActivityState
  isMuted: boolean
  micError: string | null
  connectionError: string | null
  agentConnected: boolean
  liveTranscripts: TranscriptItem[]
  toggleMute: () => Promise<void>
  disconnect: () => Promise<void>
}

export function useLiveKitConversation(
  conversationId: string | undefined,
  enabled = true
): UseLiveKitConversationResult {
  const [connectionPhase, setConnectionPhase] = useState<ConnectionPhase>('idle')
  const [agentState, setAgentState] = useState<AgentActivityState>('connecting')
  const [isMuted, setIsMuted] = useState(false)
  const [micError, setMicError] = useState<string | null>(null)
  const [connectionError, setConnectionError] = useState<string | null>(null)
  const [agentConnected, setAgentConnected] = useState(false)
  const [liveTranscripts, setLiveTranscripts] = useState<TranscriptItem[]>([])

  const roomRef = useRef<Room | null>(null)
  const audioElementsRef = useRef<HTMLAudioElement[]>([])

  const cleanupAudio = useCallback(() => {
    for (const el of audioElementsRef.current) {
      el.pause()
      el.srcObject = null
      el.remove()
    }
    audioElementsRef.current = []
  }, [])

  const disconnect = useCallback(async () => {
    const room = roomRef.current
    if (room) {
      try {
        await room.localParticipant.setMicrophoneEnabled(false)
      } catch {
        // ignore if already stopped
      }
      await room.disconnect()
      roomRef.current = null
    }
    cleanupAudio()
    setConnectionPhase('disconnected')
    setAgentState('ended')
  }, [cleanupAudio])

  const toggleMute = useCallback(async () => {
    const room = roomRef.current
    if (!room) return
    const nextMuted = !isMuted
    try {
      await room.localParticipant.setMicrophoneEnabled(!nextMuted)
      setIsMuted(nextMuted)
      setMicError(null)
    } catch (err) {
      setMicError(
        err instanceof Error ? err.message : 'Unable to access microphone.'
      )
    }
  }, [isMuted])

  useEffect(() => {
    if (!conversationId || !enabled) return

    let cancelled = false
    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
    })
    roomRef.current = room

    const handleConnectionState = (state: ConnectionState) => {
      if (cancelled) return
      if (state === ConnectionState.Connecting) {
        setConnectionPhase('connecting')
        setAgentState('connecting')
      } else if (state === ConnectionState.Connected) {
        setConnectionPhase('connected')
        setAgentState((prev) =>
          prev === 'connecting' ? 'waiting_for_agent' : prev
        )
      } else if (state === ConnectionState.Reconnecting) {
        setConnectionPhase('reconnecting')
        setAgentState('reconnecting')
      } else if (state === ConnectionState.Disconnected) {
        setConnectionPhase('disconnected')
        setAgentState('ended')
      }
    }

    const handleParticipantConnected = (participant: Participant) => {
      if (cancelled) return
      if (!participant.isLocal) {
        setAgentConnected(true)
        setAgentState('listening')
      }
    }

    const handleParticipantDisconnected = (participant: Participant) => {
      if (cancelled) return
      if (!participant.isLocal && room.remoteParticipants.size === 0) {
        setAgentConnected(false)
        setAgentState('waiting_for_agent')
      }
    }

    const handleActiveSpeakers = (speakers: Participant[]) => {
      if (cancelled) return
      const agentSpeaking = speakers.some((p) => !p.isLocal)
      if (agentSpeaking) {
        setAgentState('speaking')
      } else if (room.remoteParticipants.size > 0) {
        setAgentState('listening')
      }
    }

    const handleTrackSubscribed = (track: Track) => {
      if (track.kind === Track.Kind.Audio) {
        const audioEl = track.attach() as HTMLAudioElement
        audioEl.autoplay = true
        document.body.appendChild(audioEl)
        audioElementsRef.current.push(audioEl)
      }
    }

    const handleTranscription = (
      segments: TranscriptionSegment[],
      participant?: Participant
    ) => {
      if (cancelled || segments.length === 0) return
      const role = participant?.isLocal ? 'user' : 'assistant'

      setLiveTranscripts((prev) => {
        const next = [...prev]
        for (const seg of segments) {
          const text = seg.text.trim()
          if (!text) continue
          const existingIdx = next.findIndex((item) => item.id === seg.id)
          const updated: TranscriptItem = {
            id: seg.id,
            role,
            content: text,
            isFinal: seg.final,
          }
          if (existingIdx >= 0) {
            next[existingIdx] = updated
          } else {
            next.push(updated)
          }
        }
        return next
      })
    }

    room.on(RoomEvent.ConnectionStateChanged, handleConnectionState)
    room.on(RoomEvent.ParticipantConnected, handleParticipantConnected)
    room.on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
    room.on(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakers)
    room.on(RoomEvent.TrackSubscribed, handleTrackSubscribed)
    room.on(RoomEvent.TranscriptionReceived, handleTranscription)

    async function connectRoom() {
      try {
        setConnectionPhase('connecting')
        setConnectionError(null)
        const tokenData = await conversationService.createToken(conversationId!)
        if (cancelled) return

        await room.connect(tokenData.url, tokenData.token)
        if (cancelled) {
          await room.disconnect()
          return
        }

        if (room.remoteParticipants.size > 0) {
          setAgentConnected(true)
          setAgentState('listening')
        } else {
          setAgentState('waiting_for_agent')
        }

        try {
          await room.localParticipant.setMicrophoneEnabled(true)
          setIsMuted(false)
          setMicError(null)
        } catch (micErr) {
          setIsMuted(true)
          setMicError(
            micErr instanceof Error
              ? micErr.message
              : 'Microphone permission was denied.'
          )
        }
      } catch (err) {
        if (cancelled) return
        setConnectionPhase('failed')
        setConnectionError(
          err instanceof Error ? err.message : 'Failed to connect to voice room.'
        )
      }
    }

    void connectRoom()

    return () => {
      cancelled = true
      room.off(RoomEvent.ConnectionStateChanged, handleConnectionState)
      room.off(RoomEvent.ParticipantConnected, handleParticipantConnected)
      room.off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
      room.off(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakers)
      room.off(RoomEvent.TrackSubscribed, handleTrackSubscribed)
      room.off(RoomEvent.TranscriptionReceived, handleTranscription)
      void room.disconnect()
      roomRef.current = null
      cleanupAudio()
    }
  }, [conversationId, enabled, cleanupAudio])

  return {
    connectionPhase,
    agentState,
    isMuted,
    micError,
    connectionError,
    agentConnected,
    liveTranscripts,
    toggleMute,
    disconnect,
  }
}
