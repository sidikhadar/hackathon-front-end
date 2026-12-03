import { NextResponse } from 'next/server'
import { handle } from '@/lib/server/session'
import { requireAdmin } from '@/lib/server/admin'
import { requireUnlocked } from '@/lib/server/admin-pin'
import { listReports, listUsers } from '@/lib/server/moderation'

export const GET = handle(async () => {
  const me = await requireAdmin()
  await requireUnlocked(me.id)
  const [users, reports] = await Promise.all([listUsers(), listReports()])
  return NextResponse.json(
    { users, reports },
    { headers: { 'cache-control': 'no-store' } },
  )
})
