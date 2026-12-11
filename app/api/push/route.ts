import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handle, requireUser } from '@/lib/server/session'
import { deleteSubscription, getVapidKeys, saveSubscription } from '@/lib/server/push'
import { isTrustedPushEndpoint } from '@/lib/push-endpoint'

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(1000).refine(isTrustedPushEndpoint),
  keys: z.object({
    p256dh: z.string().min(1).max(300),
    auth: z.string().min(1).max(100),
  }),
})

export const GET = handle(async () => {
  await requireUser()
  const { publicKey } = await getVapidKeys()
  return NextResponse.json({ publicKey })
})

export const POST = handle(async (req: Request) => {
  const me = await requireUser()
  const sub = subscriptionSchema.parse(await req.json())
  await saveSubscription(me.id, {
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
  })
  return NextResponse.json({ ok: true })
})

export const DELETE = handle(async (req: Request) => {
  const me = await requireUser()
  const { endpoint } = z.object({ endpoint: z.string().max(1000) }).parse(await req.json())
  await deleteSubscription(me.id, endpoint)
  return NextResponse.json({ ok: true })
})
