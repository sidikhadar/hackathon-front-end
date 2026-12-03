/* ============================================================================
   app/alerts/[id]/respond/page.tsx — LE VOISIN EST EN ROUTE (temps reel)
   Partage sa position GPS au serveur pendant le trajet ; la victime le voit
   bouger sur sa carte. Distance et temps estimes calcules en direct.
   ============================================================================ */

'use client'

import { use, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import useSWR from 'swr'
import {
  Check,
  Loader2,
  MapPinOff,
  Navigation,
  Phone,
  Timer,
  Users,
  X,
} from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { ExternalNavLinks } from '@/components/external-nav-links'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/i18n'
import { del, fetcher, post } from '@/lib/api-client'
import type { AlertDetail } from '@/lib/api-types'
import { distanceMeters, formatDistance } from '@/lib/geo'
import { emergencyLabel, etaMinutes } from '@/lib/format'
import { useWatchPosition } from '@/hooks/use-watch-position'

const LiveMap = dynamic(() => import('@/components/live-map'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-secondary" />,
})

function CallLink({
  phone,
  name,
  label,
  tone,
}: {
  phone: string
  name?: string | null
  label: string
  tone: 'victim' | 'contact'
}) {
  const Icon = tone === 'victim' ? Phone : Users
  const badge =
    tone === 'victim' ? 'bg-coral/15 text-coral' : 'bg-success/15 text-success'
  return (
    <a
      href={`tel:${phone}`}
      className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-start transition-colors hover:bg-accent"
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${badge}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-base font-semibold text-foreground">{label}</span>
        {name && (
          <span className="truncate text-sm text-muted-foreground">{name}</span>
        )}
        <span
          dir="ltr"
          className="text-start font-mono text-sm tracking-wide text-foreground/80"
        >
          {phone}
        </span>
      </span>
      <Phone
        className={`ms-auto h-5 w-5 shrink-0 ${tone === 'victim' ? 'text-coral' : 'text-success'}`}
      />
    </a>
  )
}

export default function RespondPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const { t, lang } = useLanguage()
  const [busy, setBusy] = useState<'arrive' | 'cancel' | null>(null)

  const {
    data: alert,
    mutate,
    isValidating,
  } = useSWR<AlertDetail>(
    `/api/alerts/${id}`,
    fetcher,
    { refreshInterval: 5000 },
  )
  const live = alert?.status === 'active'
  const arrived = alert?.myResponse === 'arrived'

  const { position, state, retry } = useWatchPosition({
    enabled: live && !arrived,
    onSignificantMove: (p) => {
      post(`/api/alerts/${id}/respond`, { lat: p.lat, lng: p.lng }).catch(
        () => {},
      )
    },
  })

  const notResponding = !!alert && !alert.myResponse && live
  useEffect(() => {
    // Wait for revalidation so a stale cached copy never bounces the user back.
    if (notResponding && !isValidating) router.replace(`/alerts/${id}`)
  }, [notResponding, isValidating, id, router])

  if (!alert) {
    return (
      <AppShell>
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-coral" />
        </div>
      </AppShell>
    )
  }

  const victim =
    alert.lat != null && alert.lng != null
      ? { lat: alert.lat, lng: alert.lng }
      : null
  const meters =
    victim && position ? Math.round(distanceMeters(position, victim)) : null
  const others = Math.max(0, alert.respondersCount - 1)

  async function markArrived() {
    setBusy('arrive')
    try {
      await post(`/api/alerts/${id}/respond`, {
        status: 'arrived',
        lat: position?.lat ?? null,
        lng: position?.lng ?? null,
      })
      await mutate()
    } finally {
      setBusy(null)
    }
  }

  async function cancel() {
    setBusy('cancel')
    try {
      await del(`/api/alerts/${id}/respond`)
      router.replace('/alerts')
    } catch {
      setBusy(null)
    }
  }

  if (!live || arrived) {
    return (
      <AppShell>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-success/15 text-success">
            <Check className="h-10 w-10" strokeWidth={2.5} />
          </span>
          <h1 className="mt-6 text-balance font-display text-2xl font-semibold text-foreground">
            {live ? t.responder.arrivedTitle : t.realtime.closedTitle}
          </h1>
          <p className="mt-2 max-w-xs text-pretty text-sm leading-relaxed text-muted-foreground">
            {live ? t.responder.arrivedMsg : t.realtime.closedSub}
          </p>
        {live && (alert.victimPhone || alert.victimEmergencyPhone) && (
          <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
            {alert.victimPhone && (
              <CallLink
                tone="victim"
                phone={alert.victimPhone}
                label={t.responder.callVictim}
              />
            )}
            {alert.victimEmergencyPhone && (
              <CallLink
                tone="contact"
                phone={alert.victimEmergencyPhone}
                name={alert.victimEmergencyName}
                label={t.responder.callEmergencyContact}
              />
            )}
          </div>
        )}
          <Button
            onClick={() => router.push('/home')}
            className="mt-4 h-12 rounded-2xl bg-coral px-6 text-primary-foreground hover:bg-coral/90"
          >
            {t.responder.backHome}
          </Button>
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <AuthTopBar onBack={() => router.push(`/alerts/${id}`)} />

      <header className="mt-4">
        <p className="text-xs font-medium uppercase tracking-wide text-coral">
          {t.responder.helping}
        </p>
        <h1 className="mt-1 text-balance font-display text-2xl font-semibold text-foreground">
          {alert.victimName} · {emergencyLabel(alert.type, lang)}
        </h1>
      </header>

      <div className="relative mt-4 h-[38vh] w-full overflow-hidden rounded-3xl border border-border">
          <LiveMap victim={victim} you={position} />
          {victim && <ExternalNavLinks lat={victim.lat} lng={victim.lng} />}
        {state !== 'ok' && state !== 'pending' && (
          <div className="absolute inset-x-3 bottom-3 z-[500] flex flex-col gap-1 rounded-2xl bg-card/95 px-3 py-2 text-xs font-medium text-foreground shadow-lg">
            <span className="flex items-center gap-2">
              <MapPinOff className="h-4 w-4 shrink-0 text-coral" />
              {t.realtime.gpsOff}
            </span>
            <button
              type="button"
              onClick={retry}
              className="min-h-11 self-start text-sm font-semibold text-coral"
            >
              {t.realtime.retryLocation}
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5" aria-live="polite">
        <div className="rounded-2xl border border-border bg-card p-3.5">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Navigation className="h-3.5 w-3.5 text-coral" />
            {t.responder.distanceLabel}
          </p>
          <p dir="ltr" className="mt-1 text-xl font-semibold text-foreground">
            {meters != null ? formatDistance(meters) : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-3.5">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Timer className="h-3.5 w-3.5 text-coral" />
            {t.responder.etaLabel}
          </p>
          <p className="mt-1 text-xl font-semibold text-foreground">
            {meters != null ? `${etaMinutes(meters)} ${t.responder.min}` : '—'}
          </p>
        </div>
      </div>

      {others > 0 && (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4 text-success" />
          {others} {others === 1 ? t.responder.othersOne : t.responder.othersMany}
        </p>
      )}

      <div className="mt-auto flex flex-col gap-2.5 pt-6">
          {alert.victimPhone && (
            <CallLink
              tone="victim"
              phone={alert.victimPhone}
              label={t.responder.callVictim}
            />
          )}
          {alert.victimEmergencyPhone && (
            <CallLink
              tone="contact"
            phone={alert.victimEmergencyPhone}
            name={alert.victimEmergencyName}
            label={t.responder.callEmergencyContact}
          />
        )}
        <Button
          size="lg"
          onClick={markArrived}
          disabled={busy !== null}
          className="h-14 w-full rounded-2xl bg-success text-base font-semibold text-primary-foreground hover:bg-success/90"
        >
          {busy === 'arrive' ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Check className="h-5 w-5" />
          )}
          {t.responder.arrived}
        </Button>
        <button
          type="button"
          onClick={cancel}
          disabled={busy !== null}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
          {t.responder.cancel}
        </button>
      </div>
    </AppShell>
  )
}
