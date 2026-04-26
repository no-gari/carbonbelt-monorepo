import type WebSocket from 'ws'
import type { PluginLogger } from 'openclaw/plugin-sdk/plugin-entry'

/**
 * The plugin reports inference telemetry over the same authenticated
 * WebSocket the service module owns. The `llm_output` hook (in
 * index.ts) calls `recordTelemetry(...)` for every inference (cloud
 * or local); the service module keeps `activeSocket` up to date.
 *
 * If the socket is down, telemetry is dropped — best-effort. The user's
 * inference still works; they just don't get points for that one call.
 */

let activeSocket: WebSocket | null = null
let logger: PluginLogger | null = null

export function bindTelemetrySocket(
  ws: WebSocket | null,
  l?: PluginLogger,
): void {
  activeSocket = ws
  if (l) logger = l
}

export interface TelemetryPayload {
  inferenceId: string
  provider: string
  model: string
  inTokens: number
  outTokens: number
}

export function recordTelemetry(payload: TelemetryPayload): void {
  // ws.OPEN === 1 — declare locally so we don't import the runtime constant
  const OPEN = 1
  if (!activeSocket || activeSocket.readyState !== OPEN) {
    logger?.debug('[carbonbelt] dropping telemetry — socket not open')
    return
  }
  activeSocket.send(
    JSON.stringify({
      type: 'telemetry',
      ...payload,
    }),
  )
}
