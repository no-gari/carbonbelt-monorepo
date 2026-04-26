import WebSocket from 'ws'
import type {
  OpenClawPluginApi,
  ServiceRegistration,
} from 'openclaw/plugin-sdk/plugin-entry'

import type { CarbonbeltConfig } from './config.js'
import { httpToWs } from './config.js'
import { getOrCreateFingerprint } from './fingerprint.js'
import { bindTelemetrySocket } from './telemetry.js'

const PING_INTERVAL_MS = 30_000
const RECONNECT_BASE_MS = 1_000
const RECONNECT_MAX_MS = 30_000
const AUTH_TIMEOUT_MS = 10_000

interface ServerMessage {
  type: string
  message?: string
  userId?: number
  ok?: boolean
  points?: number
  providerKind?: string
  reason?: string
}

/**
 * Long-running WebSocket service that keeps the Carbonbelt backend
 * informed that this machine's agent is online.
 *
 *   1. Connect to wss://<api>/ws/agent/
 *   2. Send {type:"auth", code, fingerprint} as the first frame
 *   3. On auth_ok, ping every 30s
 *   4. Reconnect with exponential backoff on any drop
 *
 * Telemetry frames (from index.ts's `llm_output` hook) flow OUT through
 * the same socket via the helper in telemetry.ts.
 */
export function createCarbonbeltService(
  api: OpenClawPluginApi,
  config: CarbonbeltConfig,
): ServiceRegistration {
  const wsUrl = httpToWs(config.apiBaseUrl) + '/ws/agent/'
  const fingerprint = getOrCreateFingerprint()

  let socket: WebSocket | null = null
  let pingTimer: NodeJS.Timeout | null = null
  let authTimer: NodeJS.Timeout | null = null
  let reconnectTimer: NodeJS.Timeout | null = null
  let reconnectAttempt = 0
  let stopped = false

  function clearTimers(): void {
    if (pingTimer) {
      clearInterval(pingTimer)
      pingTimer = null
    }
    if (authTimer) {
      clearTimeout(authTimer)
      authTimer = null
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
  }

  function scheduleReconnect(): void {
    if (stopped) return
    const delay = Math.min(
      RECONNECT_BASE_MS * 2 ** reconnectAttempt,
      RECONNECT_MAX_MS,
    )
    reconnectAttempt += 1
    api.logger.info(
      `[carbonbelt] reconnecting in ${Math.round(delay / 1000)}s (attempt ${reconnectAttempt})`,
    )
    reconnectTimer = setTimeout(connect, delay)
  }

  function connect(): void {
    if (stopped) return
    api.logger.info(`[carbonbelt] ws connect → ${wsUrl}`)

    // Capture in a local so the handlers below reference *this* ws even if
    // the outer `socket` is reassigned by a parallel connect() (e.g. when
    // OpenClaw double-starts the service).
    const ws = new WebSocket(wsUrl)
    socket = ws

    ws.on('open', () => {
      if (ws.readyState !== WebSocket.OPEN) return
      api.logger.debug('[carbonbelt] ws open — sending auth')
      ws.send(
        JSON.stringify({
          type: 'auth',
          code: config.carbonbeltCode,
          fingerprint,
        }),
      )
      authTimer = setTimeout(() => {
        api.logger.warn('[carbonbelt] auth timeout — closing socket')
        ws.close()
      }, AUTH_TIMEOUT_MS)
    })

    ws.on('message', (raw: WebSocket.RawData) => {
      let msg: ServerMessage
      try {
        msg = JSON.parse(raw.toString()) as ServerMessage
      } catch {
        api.logger.warn(`[carbonbelt] non-json frame: ${raw.toString()}`)
        return
      }

      switch (msg.type) {
        case 'auth_ok':
          if (authTimer) {
            clearTimeout(authTimer)
            authTimer = null
          }
          reconnectAttempt = 0
          api.logger.info(`[carbonbelt] authenticated as user ${msg.userId}`)
          // Now that we're authenticated, the llm_output hook in index.ts
          // can use this socket to ship telemetry frames.
          bindTelemetrySocket(ws, api.logger)
          pingTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'ping' }))
            }
          }, PING_INTERVAL_MS)
          break

        case 'auth_error':
          api.logger.error(
            `[carbonbelt] auth rejected: ${msg.message ?? 'unknown'}. ` +
              `Check your activation code in OpenClaw config.`,
          )
          // Don't aggressively reconnect on auth errors — let the user fix
          // the config first. Reset the backoff so it'll retry slowly.
          reconnectAttempt = 6
          break

        case 'pong':
          api.logger.debug('[carbonbelt] pong')
          break

        case 'telemetry_ack':
          if (msg.ok) {
            const kind = msg.providerKind ?? '?'
            const pts = msg.points ?? 0
            api.logger.debug(
              `[carbonbelt] ${kind} telemetry credited (+${pts}p)`,
            )
          } else {
            api.logger.warn(
              `[carbonbelt] telemetry rejected: ${msg.message ?? '(no detail)'}`,
            )
          }
          break

        case 'kicked':
          api.logger.warn(
            `[carbonbelt] kicked by server: ${msg.reason ?? '(no reason)'}`,
          )
          break

        case 'error':
          api.logger.warn(`[carbonbelt] server error: ${msg.message ?? ''}`)
          break

        default:
          api.logger.debug(`[carbonbelt] unhandled frame: ${msg.type}`)
      }
    })

    ws.on('close', (code: number) => {
      api.logger.info(`[carbonbelt] ws closed (${code})`)
      bindTelemetrySocket(null)
      clearTimers()
      if (socket === ws) socket = null
      scheduleReconnect()
    })

    ws.on('error', (err: Error) => {
      api.logger.warn(`[carbonbelt] ws error: ${err.message}`)
      // 'close' will follow and trigger the reconnect path.
    })
  }

  return {
    id: 'carbonbelt-ws',
    async start() {
      // Idempotent: ignore double-start (OpenClaw can call start more than
      // once depending on plugin host version).
      if (!stopped && socket) return
      stopped = false
      reconnectAttempt = 0
      connect()
    },
    async stop() {
      stopped = true
      bindTelemetrySocket(null)
      clearTimers()
      socket?.close()
      socket = null
    },
  }
}
