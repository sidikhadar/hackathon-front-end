import { NextResponse } from 'next/server'
import { handle, requireUser } from '@/lib/server/session'
import { listHistory } from '@/lib/server/alerts'

export const GET = handle(async () => {
  const me = await requireUser()
  return NextResponse.json(await listHistory(me.id), {
    headers: { 'Cache-Control': 'private, no-store' },
  })
})
