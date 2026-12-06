import 'server-only'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { auth } from '@/lib/auth'

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code)
  }
}

/** Retourne l'utilisateur connecte ou leve une 401. Seule source d'autorisation. */
export async function requireUser() {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  })
  if (!session?.user) throw new HttpError(401, 'unauthorized')
  if (session.user.banned) throw new HttpError(403, 'banned')
  return session.user
}

/**
 * Enveloppe les route handlers : erreurs connues -> code HTTP propre,
 * erreurs inattendues -> 500 generique (le detail reste dans les logs serveur).
 */
export function handle<A extends unknown[]>(
  fn: (...args: A) => Promise<Response>,
) {
  return async (...args: A) => {
    try {
      return await fn(...args)
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.code }, { status: err.status })
      }
      if (err instanceof ZodError) {
        return NextResponse.json({ error: 'invalid_input' }, { status: 400 })
      }
      if (err instanceof SyntaxError) {
        return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
      }
      console.error('[api] unexpected error', err)
      return NextResponse.json({ error: 'server_error' }, { status: 500 })
    }
  }
}

export function parseId(raw: string) {
  const id = Number(raw)
  if (!Number.isInteger(id) || id <= 0 || id > 2_147_483_647) {
    throw new HttpError(404, 'not_found')
  }
  return id
}
