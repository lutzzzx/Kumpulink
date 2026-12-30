import { NextResponse, type NextRequest } from 'next/server'
import { hasUnexpiredSessionShape, SESSION_COOKIE_NAME } from '@/lib/auth/cookies'

export function proxy(request: NextRequest): NextResponse {
  const { nextUrl, cookies } = request
  const sessionToken = cookies.get(SESSION_COOKIE_NAME)?.value
  const isLoggedIn = hasUnexpiredSessionShape(sessionToken)

  const isAuthPage = nextUrl.pathname === '/login' || nextUrl.pathname === '/register'
  const isPublicPage = nextUrl.pathname === '/' || isAuthPage

  if (!isLoggedIn && !isPublicPage) {
    return NextResponse.redirect(new URL('/login', nextUrl))
  }

  if (isLoggedIn && isAuthPage) {
    return NextResponse.redirect(new URL('/dashboard', nextUrl))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - google images / favicons or similar external assets
     */
    '/((?!api|_next/static|_next/image|favicon.ico|manifest\\.webmanifest|manifest\\.json|logo\\.png).*)',
  ],
}
