import { NextResponse } from 'next/server'
import { handle } from '@/lib/server/session'
import { listAdminAlerts, requireAdmin } from '@/lib/server/admin'

export const GET = handle(async () => {
  await requireAdmin()
  return NextResponse.json(await listAdminAlerts(), {
    headers: { 'cache-control': 'no-store' },
  })
})
