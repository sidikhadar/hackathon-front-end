import { NextResponse } from 'next/server'
import { handle, requireUser } from '@/lib/server/session'
import { updatePosition } from '@/lib/server/profile'
import { positionSchema } from '@/lib/validation'

/** Met a jour la derniere position connue (sert a trouver les voisins proches). */
export const POST = handle(async (req: Request) => {
  const me = await requireUser()
  const pos = positionSchema.parse(await req.json())
  await updatePosition(me.id, pos)
  return NextResponse.json({ ok: true })
})
