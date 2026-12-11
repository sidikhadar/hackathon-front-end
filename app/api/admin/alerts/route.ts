import { NextResponse } from 'next/server'
import { handle } from '@/lib/server/session'
import { listAdminAlerts, requireAdmin } from '@/lib/server/admin'
import { requireUnlocked } from '@/lib/server/admin-pin'

export const GET = handle(async (request: Request) => {
  const me = await requireAdmin()
  await requireUnlocked(me.id)
  const search = new URL(request.url).searchParams.get('q')?.trim().slice(0, 100) ?? ''
  return NextResponse.json(await listAdminAlerts(search), {
    headers: { 'cache-control': 'no-store' },
  })
})
