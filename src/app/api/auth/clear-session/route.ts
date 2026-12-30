import { NextResponse } from 'next/server'
import { clearSessionCookie } from '@/lib/auth/session'

export async function GET(request: Request): Promise<NextResponse> {
  await clearSessionCookie()
  const loginUrl = new URL('/login', request.url)
  return NextResponse.redirect(loginUrl)
}
