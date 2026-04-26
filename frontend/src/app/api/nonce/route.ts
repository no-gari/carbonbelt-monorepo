import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

/**
 * Issues a SIWE nonce and stores it in an httpOnly cookie so the
 * companion `complete-siwe` route can match it after the user signs
 * inside the World App. Mirrors the tboo flow.
 */
export async function GET() {
  const nonce = crypto.randomUUID().replace(/-/g, '')

  const cookieStore = await cookies()
  cookieStore.set('siwe', nonce, {
    secure: true,
    httpOnly: true,
    sameSite: 'strict',
    maxAge: 60 * 10, // 10 minutes
  })

  return NextResponse.json({ nonce })
}
