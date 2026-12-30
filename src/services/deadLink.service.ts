import pLimit from 'p-limit'
import {
  applyHealthCheckResults,
  getUserLinksForHealthCheck,
  type LinkHealthUpdate,
} from '@/repositories/link.repository'

const DEFAULT_BATCH_SIZE = 10
const DEFAULT_TIMEOUT_MS = 8000
const MAX_MANUAL_CHECK_LINKS = 200

function getPositiveIntEnv(value: string | undefined, fallback: number): number {
  if (!value) return fallback
  const parsed = parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

async function checkSingleLink(
  linkId: string,
  url: string,
  timeoutMs: number
): Promise<LinkHealthUpdate> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
      headers: {
        'User-Agent': 'KumpulinkDeadLinkChecker/1.0',
      },
      redirect: 'follow',
    })

    clearTimeout(timeoutId)

    return {
      linkId,
      isDead: response.status >= 400,
      httpStatus: response.status,
    }
  } catch {
    clearTimeout(timeoutId)
    return {
      linkId,
      isDead: true,
      httpStatus: null,
    }
  }
}

export async function checkUserLinks(
  userId: string
): Promise<{ checked: number; dead: number }> {
  const batchSize = getPositiveIntEnv(process.env.DEAD_LINK_BATCH_SIZE, DEFAULT_BATCH_SIZE)
  const timeoutMs = getPositiveIntEnv(process.env.DEAD_LINK_TIMEOUT_MS, DEFAULT_TIMEOUT_MS)

  const links = await getUserLinksForHealthCheck(userId, MAX_MANUAL_CHECK_LINKS)
  if (links.length === 0) {
    return { checked: 0, dead: 0 }
  }

  const limit = pLimit(batchSize)
  const results = await Promise.all(
    links.map((link) => limit(() => checkSingleLink(link.id, link.url, timeoutMs)))
  )

  await applyHealthCheckResults(userId, results)

  const deadCount = results.reduce((acc, item) => acc + (item.isDead ? 1 : 0), 0)
  return {
    checked: results.length,
    dead: deadCount,
  }
}
