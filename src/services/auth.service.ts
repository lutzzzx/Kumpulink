import { getAdminAuth } from '@/lib/firebase/admin'
import {
  clearSessionCookie,
  createAndSetSessionCookie,
  revokeCurrentSessionTokens,
  signInWithEmailPassword,
} from '@/lib/auth/session'
import { createUserProfile } from '@/repositories/user.repository'
import { AppError } from '@/lib/errors'

function getFirebaseAdminErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code
    return typeof code === 'string' ? code : undefined
  }
  return undefined
}

export async function registerUserService(input: {
  name: string
  email: string
  password: string
}): Promise<void> {
  const normalizedEmail = input.email.trim().toLowerCase()
  const trimmedName = input.name.trim()
  const adminAuth = getAdminAuth()

  let createdUid: string | null = null
  try {
    const userRecord = await adminAuth.createUser({
      email: normalizedEmail,
      password: input.password,
      displayName: trimmedName,
      emailVerified: false,
    })
    createdUid = userRecord.uid

    await createUserProfile(createdUid, {
      name: trimmedName,
      email: normalizedEmail,
    })
  } catch (error) {
    if (createdUid) {
      // Roll back Auth account so orphaned Auth users are never left behind
      try {
        await adminAuth.deleteUser(createdUid)
      } catch {
        // Ignore rollback failure and surface original error
      }
    }

    const code = getFirebaseAdminErrorCode(error)
    if (code === 'auth/email-already-exists') {
      throw new AppError('CONFLICT', 'An account with this email already exists.')
    }
    if (code === 'auth/invalid-password') {
      throw new AppError('VALIDATION', 'Password must be at least 6 characters.')
    }
    if (code === 'auth/invalid-email') {
      throw new AppError('VALIDATION', 'Invalid email address.')
    }
    throw error
  }
}

export async function loginUserService(input: {
  email: string
  password: string
}): Promise<void> {
  const { idToken } = await signInWithEmailPassword(input.email, input.password)
  await createAndSetSessionCookie(idToken)
}

export async function logoutUserService(): Promise<void> {
  await revokeCurrentSessionTokens()
  await clearSessionCookie()
}
