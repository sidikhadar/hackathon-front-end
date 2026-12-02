import { NextResponse } from 'next/server'
import { handle, HttpError, parseId, requireUser } from '@/lib/server/session'
import { cancelResponse, respondToAlert } from '@/lib/server/alerts'
import { getProfile } from '@/lib/server/profile'
import { respondSchema } from '@/lib/validation'

type Ctx = { params: Promise<{ id: string }> }

/** « J'arrive » ou mise a jour de ma position / statut en route. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const me = await requireUser()
  if (!(await getProfile(me.id))) throw new HttpError(403, 'no_profile')
  const id = parseId((await params).id)
  const input = respondSchema.parse(await req.json())
  await respondToAlert(id, me.id, input)
  return NextResponse.json({ ok: true })
})

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const me = await requireUser()
  const id = parseId((await params).id)
  await cancelResponse(id, me.id)
  return NextResponse.json({ ok: true })
})
