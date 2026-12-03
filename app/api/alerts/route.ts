import { after, NextResponse } from 'next/server'
import { notifyNeighbors } from '@/lib/server/push'
import { handle, HttpError, requireUser } from '@/lib/server/session'
import { createAlert, getMyActiveAlertId, listNearbyAlerts } from '@/lib/server/alerts'
import { getProfile } from '@/lib/server/profile'
import { createAlertSchema } from '@/lib/validation'

/** Alertes actives des voisins + id de ma propre alerte en cours. */
export const GET = handle(async () => {
  const me = await requireUser()
  const [alerts, myActiveId] = await Promise.all([
    listNearbyAlerts(me.id),
    getMyActiveAlertId(me.id),
  ])
  return NextResponse.json({ alerts, myActiveId })
})

export const POST = handle(async (req: Request) => {
  const me = await requireUser()
  if (!(await getProfile(me.id))) throw new HttpError(403, 'no_profile')
  const input = createAlertSchema.parse(await req.json())
  const result = await createAlert(me.id, input)
  if (result.created) {
    after(() =>
      notifyNeighbors({
        alertId: result.id,
        senderId: me.id,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
      }).catch((err) => console.error('[push] notifyNeighbors failed', err)),
    )
  }
  return NextResponse.json(result, { status: result.created ? 201 : 200 })
})
