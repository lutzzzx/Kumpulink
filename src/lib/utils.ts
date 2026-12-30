import { createHash } from 'node:crypto'

export function extractDomain(url: string): string | null {
  try {
    const parsedUrl = new URL(url)
    const hostname = parsedUrl.hostname.toLowerCase()
    return hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

export function normalizeDomainId(domainName: string): string {
  return domainName.trim().toLowerCase().replace(/^www\./, '').replace(/\//g, '_')
}

export function formatDomainDisplayName(domainName: string): string {
  const firstPart = domainName.split('.')[0] || domainName
  return firstPart.charAt(0).toUpperCase() + firstPart.slice(1)
}

export function buildFaviconUrl(domainName: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domainName)}&sz=64`
}

export function hashUrl(url: string): string {
  return createHash('sha256').update(url.trim()).digest('hex').slice(0, 32)
}

export async function scrapeTitle(url: string): Promise<string> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 5000)

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'KumpulinkBot/1.0',
      },
    })

    clearTimeout(timeoutId)

    if (!response.ok) {
      return url
    }

    const text = await response.text()
    const match = text.match(/<title[^>]*>([^<]*)<\/title>/i)

    if (match && match[1]) {
      return match[1].trim() || url
    }

    return url
  } catch {
    clearTimeout(timeoutId)
    return url
  }
}
