import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

import {
  MiniAppWalletAuthSuccessPayload,
  verifySiweMessage,
} from '@worldcoin/minikit-js'

import { ENV } from '@/configs/env'

interface IRequestPayload {
  payload: MiniAppWalletAuthSuccessPayload
  nonce: string
}

export async function POST(req: NextRequest) {
  try {
    const { payload, nonce } = (await req.json()) as IRequestPayload

    const cookieStore = await cookies()
    const storedNonce = cookieStore.get('siwe')?.value

    if (nonce !== storedNonce) {
      return NextResponse.json(
        { status: 'error', isValid: false, message: 'Invalid nonce' },
        { status: 400 },
      )
    }

    const validMessage = await verifySiweMessage(payload, nonce)
    cookieStore.delete('siwe')

    if (!validMessage.isValid) {
      return NextResponse.json(
        { status: 'error', isValid: false, message: 'Invalid signature' },
        { status: 400 },
      )
    }

    // Hand off to Django to mint the JWTs
    const backendResponse = await fetch(
      `${ENV.API_BASE_URL}/v1/user/wallet_login/`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: payload.message,
          signature: payload.signature,
          nonce,
        }),
      },
    )

    if (!backendResponse.ok) {
      const errorData = (await backendResponse.json().catch(() => ({}))) as {
        non_field?: string[]
        non_field_errors?: string[]
        message?: string
      }
      const backendError =
        errorData.non_field?.[0] ||
        errorData.non_field_errors?.[0] ||
        errorData.message ||
        'Backend authentication failed'
      throw new Error(backendError)
    }

    const backendData = (await backendResponse.json()) as {
      accessToken?: string
      refreshToken?: string
      isRegistered?: boolean
    }

    return NextResponse.json({
      status: 'success',
      isValid: true,
      walletAddress: payload.address,
      tokens: backendData,
    })
  } catch (error: unknown) {
    console.error('SIWE verification error:', error)
    const errorMessage =
      error instanceof Error ? error.message : 'Verification failed'
    return NextResponse.json(
      { status: 'error', isValid: false, message: errorMessage },
      { status: 500 },
    )
  }
}
