import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAuth, type Auth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import { getServerEnv, isUsingFirebaseEmulators } from '@/lib/env'

const globalForFirebase = globalThis as unknown as {
  __kumpulinkFirestoreConfigured?: boolean
}

function parsePrivateKey(rawKey: string): string {
  const unquoted =
    rawKey.startsWith('"') && rawKey.endsWith('"')
      ? rawKey.slice(1, -1)
      : rawKey
  return unquoted.replace(/\\n/g, '\n')
}

export function getFirebaseAdminApp(): App {
  if (getApps().length > 0) {
    return getApp()
  }

  const env = getServerEnv()
  const hasServiceAccount = Boolean(env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY)

  if (isUsingFirebaseEmulators() && !hasServiceAccount) {
    return initializeApp({
      projectId: env.FIREBASE_PROJECT_ID,
    })
  }

  return initializeApp({
    credential: cert({
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL!,
      privateKey: parsePrivateKey(env.FIREBASE_PRIVATE_KEY!),
    }),
    projectId: env.FIREBASE_PROJECT_ID,
  })
}

export function getAdminDb(): Firestore {
  const db = getFirestore(getFirebaseAdminApp())

  if (!globalForFirebase.__kumpulinkFirestoreConfigured) {
    try {
      db.settings({ ignoreUndefinedProperties: true })
    } catch {
      // Firestore settings may already be locked after first use during hot reload
    }
    globalForFirebase.__kumpulinkFirestoreConfigured = true
  }

  return db
}

export function getAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp())
}
