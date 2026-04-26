/**
 * Typed accessor for values declared in `openclaw.plugin.json#configSchema`.
 *
 * The shapes here mirror the manifest exactly. If you add a new field to the
 * manifest, add it here and update getConfig().
 */

export interface CarbonbeltConfig {
  carbonbeltCode: string
  apiBaseUrl: string
}

const DEFAULTS = {
  apiBaseUrl: 'https://54-250-204-16.sslip.io',
} as const

export class MissingConfigError extends Error {
  constructor(field: string) {
    super(`Carbonbelt plugin: missing required config "${field}".`)
    this.name = 'MissingConfigError'
  }
}

export function getConfig(raw: Record<string, unknown>): CarbonbeltConfig {
  const code = stringOrUndefined(raw.carbonbeltCode)
  if (!code) throw new MissingConfigError('carbonbeltCode')

  const apiBaseUrl =
    stringOrUndefined(raw.apiBaseUrl) ?? DEFAULTS.apiBaseUrl

  return {
    carbonbeltCode: code,
    apiBaseUrl: stripTrailingSlash(apiBaseUrl),
  }
}

function stringOrUndefined(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

function stripTrailingSlash(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url
}

/**
 * Convert "https://api.carbonbelt.ai" → "wss://api.carbonbelt.ai".
 * The host is preserved exactly; only the protocol is swapped.
 */
export function httpToWs(httpUrl: string): string {
  if (httpUrl.startsWith('https://')) return 'wss://' + httpUrl.slice(8)
  if (httpUrl.startsWith('http://')) return 'ws://' + httpUrl.slice(7)
  throw new Error(`Carbonbelt plugin: unrecognized URL scheme: ${httpUrl}`)
}
