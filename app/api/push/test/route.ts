import { NextResponse } from 'next/server'
import { handle, requireUser } from '@/lib/server/session'
import { sendTestPush } from '@/lib/server/push'

export const POST = handle(async () => {
  const me = await requireUser()
  const sent = await sendTestPush(me.id)
  return NextResponse.json({ sent })
})
