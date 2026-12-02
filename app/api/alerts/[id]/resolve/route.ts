import { NextResponse } from 'next/server'
import { handle, parseId, requireUser } from '@/lib/server/session'
import { resolveAlert } from '@/lib/server/alerts'

type Ctx = { params: Promise<{ id: string }> }

/** « Je suis en securite » : seule la personne qui a lance l'alerte peut la clore. */
export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const me = await requireUser()
  const id = parseId((await params).id)
  await resolveAlert(id, me.id)
  return NextResponse.json({ ok: true })
})
