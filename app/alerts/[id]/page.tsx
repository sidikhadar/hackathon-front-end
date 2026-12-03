/* ============================================================================
   app/alerts/[id]/page.tsx — DETAIL D'UNE ALERTE (donnees reelles)
   Carte reelle (victime + vous), message, appels d'urgence, « Je réponds ».
   Le numero de la victime n'est revele qu'apres avoir repondu.
   ============================================================================ */

'use client'

import { use, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import useSWR from 'swr'
import {
  ShieldCheck,
  Flame,
  Ambulance,
  HandHeart,
  Loader2,
  MapPin,
  Clock,
  type LucideIcon,
} from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { ExternalNavLinks } from '@/components/external-nav-links'
import { ReportAlertButton } from '@/components/report-alert-button'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/i18n'
import { ApiError, fetcher, getCurrentPosition, post } from '@/lib/api-client'
import type { AlertDetail } from '@/lib/api-types'
import { formatDistance } from '@/lib/geo'
import { emergencyLabel, getEmergency, timeAgo } from '@/lib/format'
import { useWatchPosition } from '@/hooks/use-watch-position'

const LiveMap = dynamic(() => import('@/components/live-map'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-secondary" />,
})

export default function AlertDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const { t, lang } = useLanguage()
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { position } = useWatchPosition()

  const {
    data: alert,
    error: loadError,
    mutate,
  } = useSWR<AlertDetail>(`/api/alerts/${id}`, fetcher, {
    refreshInterval: 8000,
  })

  const isMine = alert?.isMine ?? false
  useEffect(() => {
    if (isMine) router.replace(`/alert/live?id=${id}`)
  }, [isMine, id, router])

  if (loadError) {
    return (
      <AppShell>
        <AuthTopBar onBack={() => router.push('/alerts')} />
        <p className="mt-20 text-center text-muted-foreground">
          {t.errors.notFound}
        </p>
      </AppShell>
    )
  }
  if (!alert) {
    return (
      <AppShell>
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-coral" />
        </div>
      </AppShell>
    )
  }

  const e = getEmergency(alert.type)
  const Icon = e.Icon
  const closed = alert.status !== 'active'
  const victim =
    alert.lat != null && alert.lng != null
      ? { lat: alert.lat, lng: alert.lng }
      : null

  const calls: { key: string; label: string; tel: string; Icon: LucideIcon }[] =
    [
      { key: 'police', label: t.detail.police, tel: '17', Icon: ShieldCheck },
      { key: 'fire', label: t.detail.firefighters, tel: '18', Icon: Flame },
      { key: 'amb', label: t.detail.ambulance, tel: '15', Icon: Ambulance },
    ]

  async function handleRespond() {
    if (alert!.myResponse) {
      router.push(`/alerts/${alert!.id}/respond`)
      return
    }
    setSending(true)
    setError(null)
    try {
      const p = position ?? (await getCurrentPosition(6000))
      await post(`/api/alerts/${alert!.id}/respond`, {
        status: 'coming',
        lat: p?.lat ?? null,
        lng: p?.lng ?? null,
      })
      await mutate()
      router.push(`/alerts/${alert!.id}/respond`)
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'alert_closed'
          ? t.errors.notFound
          : t.errors.generic,
      )
      setSending(false)
    }
  }

  return (
    <AppShell>
      <AuthTopBar onBack={() => router.push('/alerts')} />

      <div className="relative mt-5 h-56 w-full overflow-hidden rounded-3xl border border-border">
        {victim ? (
            <>
              <LiveMap victim={victim} you={position} />
              <ExternalNavLinks lat={victim.lat} lng={victim.lng} />
            </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-secondary text-sm text-muted-foreground">
            <MapPin className="h-6 w-6" />
            {t.realtime.noPosition}
          </div>
        )}
      </div>

      <header className="mt-5 flex items-start gap-3">
        <span
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"
          style={{
            backgroundColor: `color-mix(in srgb, ${e.tint} 18%, transparent)`,
            color: e.tint,
          }}
        >
          <Icon className="h-7 w-7" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-balance font-display text-2xl font-semibold leading-tight text-foreground">
            {emergencyLabel(alert.type, lang)}
          </h1>
          <p className="mt-1 text-sm font-medium text-foreground">
            {alert.victimName}
            {alert.neighborhood ? ` · ${alert.neighborhood}` : ''}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {alert.distanceM != null && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-coral" />
                <span dir="ltr">{formatDistance(alert.distanceM)}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {timeAgo(alert.createdAt, lang)}
            </span>
          </p>
        </div>
      </header>

      {closed ? (
        <div className="mt-6 rounded-3xl border border-success/40 bg-success/10 p-5 text-center">
          <p className="font-semibold text-foreground">
            {t.realtime.closedTitle}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.realtime.closedSub}
          </p>
        </div>
      ) : (
        <>
          <section className="mt-5 rounded-3xl border border-border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t.detail.messageLabel}
            </p>
            <p className="mt-1.5 text-pretty text-sm leading-relaxed text-foreground">
              {alert.note || t.detail.noMessage}
            </p>
          </section>

          <section className="mt-5">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t.detail.quickCall}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {calls.map(({ key, label, tel, Icon: CallIcon }) => (
                <a
                  key={key}
                  href={`tel:${tel}`}
                  className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-card text-xs font-semibold text-foreground transition-colors hover:bg-accent"
                >
                  <CallIcon className="h-5 w-5 text-coral" />
                  {label}
                  <span className="text-muted-foreground" dir="ltr">
                    {tel}
                  </span>
                </a>
              ))}
            </div>
          </section>

          <div className="mt-auto pt-6">
            {error && (
              <p
                role="alert"
                className="mb-3 rounded-2xl bg-coral/15 px-4 py-3 text-center text-sm font-medium text-coral"
              >
                {error}
              </p>
            )}
            <Button
              size="lg"
              onClick={handleRespond}
              disabled={sending}
              className="h-16 w-full rounded-3xl bg-coral text-lg font-semibold text-primary-foreground shadow-[0_18px_45px_-16px_rgba(255,107,74,0.75)] hover:bg-coral/90 active:scale-[0.98]"
            >
              {sending ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <HandHeart className="h-5 w-5" />
              )}
              {alert.myResponse ? t.responder.title : t.detail.respond}
            </Button>
          </div>
        </>
      )}

      <ReportAlertButton alertId={alert.id} />
    </AppShell>
  )
}
