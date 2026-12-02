import { NextResponse } from 'next/server'
import { handle, parseId, requireUser } from '@/lib/server/session'
import { getAlertDetail } from '@/lib/server/alerts'

type Ctx = { params: Promise<{ id: string }> }

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const me = await requireUser()
  const id = parseId((await params).id)
  return NextResponse.json(await getAlertDetail(id, me.id))
})
