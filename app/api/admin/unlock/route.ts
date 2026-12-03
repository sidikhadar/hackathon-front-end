import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handle } from '@/lib/server/session'
import { requireAdmin } from '@/lib/server/admin'
import {
  clearUnlockCookie,
  setUnlockCookie,
  verifyPin,
} from '@/lib/server/admin-pin'

const schema = z.object({ pin: z.string().regex(/^\d{6}$/) })

export const POST = handle(async (req: Request) => {
  const me = await requireAdmin()
  const { pin } = schema.parse(await req.json())
  verifyPin(me.id, pin)
  await setUnlockCookie(me.id)
  return NextResponse.json({ ok: true })
})

export const DELETE = handle(async () => {
  await requireAdmin()
  await clearUnlockCookie()
  return NextResponse.json({ ok: true })
})
