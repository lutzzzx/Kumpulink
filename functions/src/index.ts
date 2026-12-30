import { getApp, getApps, initializeApp } from 'firebase-admin/app'
import {
  getFirestore,
  Timestamp,
  type QueryDocumentSnapshot,
} from 'firebase-admin/firestore'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import * as logger from 'firebase-functions/logger'

const app = getApps().length > 0 ? getApp() : initializeApp()
const db = getFirestore(app)

const PAGE_SIZE = 100
const CONCURRENCY = 10
const DEFAULT_MAX_LINKS_PER_RUN = 1000
const REQUEST_TIMEOUT_MS = 8000
const NEXT_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000
const JOB_LOG_TTL_DAYS = 30

type CheckCandidate = {
  ref: QueryDocumentSnapshot['ref']
  url: string
}

type CheckResult = {
  ref: QueryDocumentSnapshot['ref']
  isDead: boolean
  httpStatus: number | null
}

function getMaxLinksPerRun(): number {
  const raw = process.env.DEAD_LINK_MAX_PER_RUN
  if (!raw) return DEFAULT_MAX_LINKS_PER_RUN
  const parsed = parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_LINKS_PER_RUN
}

async function checkSingleUrl(candidate: CheckCandidate): Promise<CheckResult> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(candidate.url, {
      method: 'HEAD',
      signal: controller.signal,
      headers: {
        'User-Agent': 'KumpulinkDeadLinkChecker/1.0',
      },
      redirect: 'follow',
    })

    clearTimeout(timeoutId)

    return {
      ref: candidate.ref,
      isDead: response.status >= 400,
      httpStatus: response.status,
    }
  } catch {
    clearTimeout(timeoutId)
    return {
      ref: candidate.ref,
      isDead: true,
      httpStatus: null,
    }
  }
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array<R>(items.length)
  let nextIndex = 0

  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const current = nextIndex++
      if (current >= items.length) break
      results[current] = await worker(items[current])
    }
  })

  await Promise.all(runners)
  return results
}

export const scheduledDeadLinkChecker = onSchedule(
  {
    schedule: '0 0 * * *',
    timeZone: 'Asia/Jakarta',
    region: 'asia-southeast1',
    memory: '256MiB',
    timeoutSeconds: 180,
    maxInstances: 1,
    minInstances: 0,
  },
  async () => {
    const startedAtMs = Date.now()
    const now = Timestamp.fromMillis(startedAtMs)
    const nextCheckAt = Timestamp.fromMillis(startedAtMs + NEXT_CHECK_INTERVAL_MS)
    const expiresAt = Timestamp.fromMillis(
      startedAtMs + JOB_LOG_TTL_DAYS * 24 * 60 * 60 * 1000
    )
    const maxLinks = getMaxLinksPerRun()

    let totalChecked = 0
    let totalDead = 0
    let lastDoc: QueryDocumentSnapshot | null = null
    let status: 'success' | 'partial' | 'error' = 'success'
    let errorMessage: string | undefined

    try {
      while (totalChecked < maxLinks) {
        const remainingBudget = maxLinks - totalChecked
        const fetchLimit = Math.min(PAGE_SIZE, remainingBudget)

        let query = db
          .collectionGroup('links')
          .where('isArchived', '==', false)
          .where('nextCheckAt', '<=', now)
          .orderBy('nextCheckAt', 'asc')
          .select('url', 'isDead', 'httpStatus')
          .limit(fetchLimit)

        if (lastDoc) {
          query = query.startAfter(lastDoc)
        }

        const snapshot = await query.get()
        if (snapshot.empty) {
          break
        }

        const candidates: CheckCandidate[] = snapshot.docs.map((doc) => ({
          ref: doc.ref,
          url: String(doc.get('url') ?? ''),
        }))

        const validCandidates = candidates.filter((c) => c.url.length > 0)
        const results = await runWithConcurrency(validCandidates, CONCURRENCY, checkSingleUrl)

        const batch = db.batch()
        for (const result of results) {
          if (result.isDead) {
            totalDead += 1
          }
          batch.update(result.ref, {
            isDead: result.isDead,
            healthStatus: result.isDead ? 'dead' : 'online',
            httpStatus: result.httpStatus,
            lastChecked: now,
            nextCheckAt,
            updatedAt: now,
          })
        }

        // Also advance malformed docs missing a URL so they don't block the queue forever
        const invalidCandidates = candidates.filter((c) => c.url.length === 0)
        for (const invalid of invalidCandidates) {
          totalDead += 1
          batch.update(invalid.ref, {
            isDead: true,
            healthStatus: 'dead',
            httpStatus: null,
            lastChecked: now,
            nextCheckAt,
            updatedAt: now,
          })
        }

        await batch.commit()

        totalChecked += snapshot.docs.length
        lastDoc = snapshot.docs[snapshot.docs.length - 1]

        if (snapshot.docs.length < fetchLimit) {
          break
        }
      }

      if (totalChecked >= maxLinks) {
        status = 'partial'
      }
    } catch (error) {
      status = 'error'
      errorMessage = error instanceof Error ? error.message : 'Unknown error'
      logger.error('scheduledDeadLinkChecker failed', error)
    }

    const durationMs = Date.now() - startedAtMs
    await db.collection('system_jobs').add({
      jobType: 'dead_link_check',
      status,
      checked: totalChecked,
      dead: totalDead,
      durationMs,
      createdAt: now,
      expiresAt,
      ...(errorMessage ? { errorMessage } : {}),
    })

    logger.info('scheduledDeadLinkChecker finished', {
      status,
      checked: totalChecked,
      dead: totalDead,
      durationMs,
    })
  }
)
