import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handle, HttpError } from '@/lib/server/session'
import { requireAdmin } from '@/lib/server/admin'
import { requireUnlocked } from '@/lib/server/admin-pin'
import { banUser, deleteUser, unbanUser } from '@/lib/server/moderation'

type Ctx = { params: Promise<{ id: string }> }

const Body = z.object({ banned: z.boolean() })

function targetId(raw: string) {
  if (!/^[\w-]{1,64}$/.test(raw)) throw new HttpError(404, 'not_found')
  return raw
}

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const me = await requireAdmin()
  await requireUnlocked(me.id)
  const id = targetId((await ctx.params).id)
  if (id === me.id) throw new HttpError(400, 'cannot_target_self')
  const { banned } = Body.parse(await req.json())
  if (banned) await banUser(id)
  else await unbanUser(id)
  return NextResponse.json({ ok: true })
})

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const me = await requireAdmin()
  await requireUnlocked(me.id)
  const id = targetId((await ctx.params).id)
  if (id === me.id) throw new HttpError(400, 'cannot_target_self')
  await deleteUser(id)
  return NextResponse.json({ ok: true })
})
