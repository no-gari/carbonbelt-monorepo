import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'

/**
 * The plugin generates a UUID once and stores it under the user's home dir.
 * That UUID is what binds the activation code to "this machine" — the
 * Carbonbelt backend will reject the same code coming from a different UUID.
 *
 * If the file is deleted (or user reinstalls), the next start writes a fresh
 * UUID. The user must then "reset" the bind from the mini app to re-pair.
 */

const STORE_DIR = join(homedir(), '.carbonbelt')
const STORE_FILE = join(STORE_DIR, 'fingerprint.json')

interface FingerprintFile {
  fingerprint: string
  createdAt: string
}

export function getOrCreateFingerprint(): string {
  if (existsSync(STORE_FILE)) {
    try {
      const parsed = JSON.parse(
        readFileSync(STORE_FILE, 'utf8'),
      ) as Partial<FingerprintFile>
      if (parsed.fingerprint && typeof parsed.fingerprint === 'string') {
        return parsed.fingerprint
      }
    } catch {
      // fall through and rewrite
    }
  }

  const fingerprint = randomUUID()
  mkdirSync(dirname(STORE_FILE), { recursive: true })
  const data: FingerprintFile = {
    fingerprint,
    createdAt: new Date().toISOString(),
  }
  writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), { mode: 0o600 })
  return fingerprint
}
