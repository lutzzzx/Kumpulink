import { z } from 'zod'

const serverEnvSchema = z.object({
  FIREBASE_PROJECT_ID: z.string().min(1, 'FIREBASE_PROJECT_ID is required'),
  FIREBASE_CLIENT_EMAIL: z.string().email('FIREBASE_CLIENT_EMAIL must be a valid email').optional(),
  FIREBASE_PRIVATE_KEY: z.string().min(1).optional(),
  FIREBASE_WEB_API_KEY: z.string().min(1, 'FIREBASE_WEB_API_KEY is required'),
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
  SESSION_COOKIE_MAX_AGE_DAYS: z.coerce.number().int().min(1).max(14).default(5),
  DEAD_LINK_BATCH_SIZE: z.coerce.number().int().min(1).max(50).default(10),
  DEAD_LINK_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

let cachedServerEnv: ServerEnv | null = null

export function isUsingFirebaseEmulators(): boolean {
  return Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST
  )
}

export function getServerEnv(): ServerEnv {
  if (typeof window !== 'undefined') {
    throw new Error('getServerEnv() must only be called on the server.')
  }

  if (cachedServerEnv) {
    return cachedServerEnv
  }

  const parsed = serverEnvSchema.safeParse(process.env)
  if (!parsed.success) {
    const missing = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid server environment configuration: ${missing}`)
  }

  if (!isUsingFirebaseEmulators()) {
    if (!parsed.data.FIREBASE_CLIENT_EMAIL || !parsed.data.FIREBASE_PRIVATE_KEY) {
      throw new Error(
        'FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are required when not using Firebase Emulators.'
      )
    }
  }

  cachedServerEnv = parsed.data
  return cachedServerEnv
}
