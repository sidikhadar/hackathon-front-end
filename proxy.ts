import { NextResponse, type NextRequest } from 'next/server'
import { getSessionCookie } from 'better-auth/cookies'

/**
 * Redirection optimiste vers /login si aucun cookie de session.
 * La vraie autorisation est faite cote serveur dans chaque route API.
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const url = new URL('/login', request.url)
    url.searchParams.set('next', request.nextUrl.pathname)
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/home/:path*',
    '/alert/:path*',
    '/alerts/:path*',
    '/history/:path*',
    '/profile/:path*',
    '/admin/:path*',
  ],
}
