import { NextResponse } from 'next/server'
import { handle } from '@/lib/server/session'
import { listAdminAlerts, requireAdmin } from '@/lib/server/admin'
import { requireUnlocked } from '@/lib/server/admin-pin'

export const GET = handle(async () => {
  const me = await requireAdmin()
  await requireUnlocked(me.id)
  return NextResponse.json(await listAdminAlerts(), {
    headers: { 'cache-control': 'no-store' },
  })
})
