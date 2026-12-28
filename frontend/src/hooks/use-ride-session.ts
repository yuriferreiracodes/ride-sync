import { useCallback, useEffect, useRef, useState } from 'react'

import { getActiveRoute } from '@/lib/ride'
import type { AutopilotState, Command, Motion, Role, ServerEvent, Session } from '@/types'

const RECONNECT_DELAY_MS = 1000

export type RideSession = ReturnType<typeof useRideSession>

/** Connects one app to the server and keeps its state up to date. */
export function useRideSession(sessionId: string, role: Role) {
  const [session, setSession] = useState<Session | null>(null)
  const [motion, setMotion] = useState<Motion | null>(null)
  const [autopilotState, setAutopilotState] = useState<AutopilotState | null>(null)
  const [error, setError] = useState<{ message: string } | null>(null)
  const [connected, setConnected] = useState(false)
  const socketRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    let reconnectTimer: number | undefined
    let disposed = false

    function handleEvent(event: ServerEvent) {
      switch (event.type) {
        case 'session':
          setSession(event.session)
          if (!event.session.ride || !getActiveRoute(event.session.ride)) setMotion(null)
          setAutopilotState(null)
          setError(null)
          break
        case 'motion':
          setMotion(event.motion)
          break
        case 'autopilot':
          setAutopilotState(event.state)
          break
        case 'error':
          setError({ message: event.message })
          break
      }
    }

    function connect() {
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
      const socket = new WebSocket(`${protocol}://${location.host}/ws/${sessionId}/${role}`)
      socketRef.current = socket
      socket.onopen = () => !disposed && setConnected(true)
      socket.onmessage = ({ data }) => !disposed && handleEvent(JSON.parse(data))
      socket.onclose = () => {
        if (disposed) return
        setConnected(false)
        reconnectTimer = window.setTimeout(connect, RECONNECT_DELAY_MS)
      }
    }

    connect()
    return () => {
      disposed = true
      clearTimeout(reconnectTimer)
      socketRef.current?.close()
    }
  }, [sessionId, role])

  const send = useCallback((command: Command) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(command))
    }
  }, [])

  return { session, motion, autopilotState, error, connected, send }
}
