import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handle, parseId, requireUser } from '@/lib/server/session'
import { reportAlert } from '@/lib/server/moderation'

const Body = z.object({
  reason: z.string().trim().max(300).optional().nullable(),
})

export const POST = handle(
  async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
    const me = await requireUser()
    const id = parseId((await ctx.params).id)
    const { reason } = Body.parse(await req.json().catch(() => ({})))
    const result = await reportAlert(id, me.id, reason || null)
    return NextResponse.json(result)
  },
)
