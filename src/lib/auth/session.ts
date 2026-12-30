import { cookies } from 'next/headers'
import { getAdminAuth } from '@/lib/firebase/admin'
import { getServerEnv } from '@/lib/env'
import { AppError } from '@/lib/errors'
import { SESSION_COOKIE_NAME } from './cookies'

export type AuthSession = {
  user: {
    id: string
    email: string
    name: string | null
  }
}

type FirebaseRestSignInSuccess = {
  idToken: string
  localId: string
  email: string
}

type FirebaseRestErrorResponse = {
  error?: {
    message?: string
  }
}

export async function auth(): Promise<AuthSession | null> {
  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (!sessionCookie) {
    return null
  }

  try {
    const decoded = await getAdminAuth().verifySessionCookie(sessionCookie, true)
    return {
      user: {
        id: decoded.uid,
        email: decoded.email ?? '',
        name: typeof decoded.name === 'string' ? decoded.name : null,
      },
    }
  } catch (error) {
    console.error('[Auth] verifySessionCookie failed:', error)
    return null
  }
}

export async function hasSessionCookie(): Promise<boolean> {
  const cookieStore = await cookies()
  return Boolean(cookieStore.get(SESSION_COOKIE_NAME)?.value)
}

export async function createAndSetSessionCookie(idToken: string): Promise<void> {
  const env = getServerEnv()
  const maxAgeMs = env.SESSION_COOKIE_MAX_AGE_DAYS * 24 * 60 * 60 * 1000
  const maxAgeSeconds = env.SESSION_COOKIE_MAX_AGE_DAYS * 24 * 60 * 60

  const sessionCookie = await getAdminAuth().createSessionCookie(idToken, {
    expiresIn: maxAgeMs,
  })

  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE_NAME, sessionCookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeSeconds,
  })
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE_NAME)
}

export async function revokeCurrentSessionTokens(): Promise<void> {
  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (!sessionCookie) return

  try {
    const decoded = await getAdminAuth().verifySessionCookie(sessionCookie, false)
    await getAdminAuth().revokeRefreshTokens(decoded.uid)
  } catch {
    // Best-effort revocation; cookie will still be cleared
  }
}

function mapFirebaseAuthError(errorCode: string | undefined): AppError {
  if (errorCode?.includes('API_KEY_INVALID') || errorCode?.includes('API key')) {
    return new AppError(
      'INTERNAL',
      'Invalid FIREBASE_WEB_API_KEY configuration. Check your .env.local.'
    )
  }

  switch (errorCode) {
    case 'INVALID_LOGIN_CREDENTIALS':
    case 'INVALID_PASSWORD':
    case 'EMAIL_NOT_FOUND':
      return new AppError('UNAUTHENTICATED', 'Invalid email or password.')
    case 'CONFIGURATION_NOT_FOUND':
    case 'OPERATION_NOT_ALLOWED':
      return new AppError(
        'INTERNAL',
        'Email/Password sign-in is not enabled in Firebase Authentication Console.'
      )
    case 'USER_DISABLED':
      return new AppError('FORBIDDEN', 'This account has been disabled.')
    case 'TOO_MANY_ATTEMPTS_TRY_LATER':
      return new AppError(
        'UNAUTHENTICATED',
        'Too many failed attempts. Please try again later.'
      )
    default:
      return new AppError('UNAUTHENTICATED', 'Authentication failed. Please try again.')
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<{ idToken: string; localId: string }> {
  const env = getServerEnv()
  const apiKey = env.FIREBASE_WEB_API_KEY
  const emulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST

  const endpoint = emulatorHost
    ? `http://${emulatorHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`
    : `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
      returnSecureToken: true,
    }),
    cache: 'no-store',
  })

  if (!response.ok) {
    let errorMessage: string | undefined
    try {
      const errorBody = (await response.json()) as FirebaseRestErrorResponse
      errorMessage = errorBody.error?.message
    } catch {
      errorMessage = undefined
    }
    console.error('[Auth] Firebase signInWithPassword failed:', response.status, errorMessage)
    throw mapFirebaseAuthError(errorMessage)
  }

  const data = (await response.json()) as FirebaseRestSignInSuccess
  if (!data.idToken || !data.localId) {
    throw new AppError('UNAUTHENTICATED', 'Authentication failed. Please try again.')
  }

  return {
    idToken: data.idToken,
    localId: data.localId,
  }
}
