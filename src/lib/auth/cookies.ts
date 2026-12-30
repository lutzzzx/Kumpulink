export const SESSION_COOKIE_NAME = 'kumpulink_session'

export function decodeJwtExpiry(token: string): number | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 3 || !parts[1]) {
      return null
    }
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const payload = JSON.parse(atob(padded)) as { exp?: unknown }
    return typeof payload.exp === 'number' ? payload.exp : null
  } catch {
    return null
  }
}

export function hasUnexpiredSessionShape(token: string | undefined): boolean {
  if (!token) return false
  const exp = decodeJwtExpiry(token)
  if (exp === null) return false
  const nowSeconds = Math.floor(Date.now() / 1000)
  return exp > nowSeconds
}
