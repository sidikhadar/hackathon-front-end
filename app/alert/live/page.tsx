'use client'

/**
 * VUE VICTIME — /alert/live?id=123
 * Suit en direct (rafraichi toutes les 4 s) les voisins qui viennent aider,
 * avec leur position sur une vraie carte. "Je suis en securite" cloture.
 */

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import useSWR from 'swr'
import {
  ArrowLeft,
  Check,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
} from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/i18n'
import { fetcher, post } from '@/lib/api-client'
import type { AlertDetail } from '@/lib/api-types'
import { formatDistance } from '@/lib/geo'
import { cn } from '@/lib/utils'

const LiveMap = dynamic(() => import('@/components/live-map'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-secondary">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-coral border-t-transparent" />
    </div>
  ),
})

export default function LiveAlertPage() {
  return (
    <Suspense fallback={<FullLoader />}>
      <LiveAlertContent />
    </Suspense>
  )
}

function FullLoader() {
  return (
    <AppShell>
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-coral" />
      </div>
    </AppShell>
  )
}

function LiveAlertContent() {
  const router = useRouter()
  const params = useSearchParams()
  const { t } = useLanguage()
  const [resolving, setResolving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // Sans ?id, on retrouve l'alerte active de l'utilisateur.
  const { data: list } = useSWR<{ myActiveId: number | null }>(
    params.get('id') ? null : '/api/alerts',
    fetcher,
  )
  const id = params.get('id') ?? list?.myActiveId ?? null

  const { data: alert, error } = useSWR<AlertDetail>(
    id ? `/api/alerts/${id}` : null,
    fetcher,
    { refreshInterval: 4000 },
  )

  if (list && !list.myActiveId && !params.get('id')) {
    router.replace('/home')
    return <FullLoader />
  }
  if (error) {
    return (
      <AppShell>
        <div className="flex flex-1 flex-col items-center justify-center py-20 text-center">
          <p className="text-base text-muted-foreground">{t.errors.notFound}</p>
          <Button
            className="mt-6 h-12 rounded-2xl bg-coral text-primary-foreground"
            onClick={() => router.push('/home')}
          >
            {t.responder.backHome}
          </Button>
        </div>
      </AppShell>
    )
  }
  if (!alert) return <FullLoader />

  const victim =
    alert.lat != null && alert.lng != null
      ? { lat: alert.lat, lng: alert.lng }
      : null
  const helpers = alert.responders
    .filter((r) => r.lat != null && r.lng != null)
    .map((r) => ({
      id: r.userId,
      lat: r.lat!,
      lng: r.lng!,
      arrived: r.status === 'arrived',
    }))
  const enRoute = alert.responders.length

  async function handleResolve() {
    setResolving(true)
    try {
      await post(`/api/alerts/${alert!.id}/resolve`)
      router.replace('/home')
    } catch {
      setResolving(false)
    }
  }

  return (
    <AppShell className="!px-0 !pb-0">
      <div className="flex items-center justify-between gap-3 px-5 pt-1">
        <button
          type="button"
          onClick={() => router.push('/home')}
          aria-label={t.common.back}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card/80 text-foreground backdrop-blur transition-colors hover:bg-accent rtl:rotate-180"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="text-center">
          <p className="font-display text-lg font-semibold leading-none text-foreground">
            {t.live.title}
          </p>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-coral motion-safe:animate-pulse" />
            {t.realtime.live}
          </p>
        </div>
        <span className="h-11 w-11" />
      </div>

      <div className="relative mt-3 h-[42vh] w-full overflow-hidden">
        <LiveMap victim={victim} helpers={helpers} />

        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-[500] flex justify-center">
          <div
            className="flex items-center gap-2 rounded-full border border-success/30 bg-card/90 px-4 py-2 shadow-lg backdrop-blur"
            aria-live="polite"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
            </span>
            <span className="text-sm font-semibold text-foreground">
              {enRoute} {enRoute <= 1 ? t.live.enRouteOne : t.live.enRouteMany}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col rounded-t-3xl border-t border-border bg-background px-5 pt-5">
        <h2 className="mb-3 font-display text-lg font-semibold text-foreground">
          {t.live.neighborsTitle}
        </h2>

        {alert.responders.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-4 py-6 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-coral" />
            <p className="text-sm font-semibold text-foreground">
              {t.realtime.waiting}
            </p>
            <p className="text-xs text-muted-foreground">
              {t.realtime.waitingSub}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5 overflow-y-auto pb-4">
            {alert.responders.map((r) => {
              const arrived = r.status === 'arrived'
              return (
                <li
                  key={r.userId}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border p-3',
                    arrived
                      ? 'border-success/40 bg-success/10'
                      : 'border-border bg-card',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                      arrived
                        ? 'bg-success text-primary-foreground'
                        : 'bg-secondary text-foreground',
                    )}
                    aria-hidden
                  >
                    {r.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {r.name}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      {arrived ? (
                        <>
                          <Check className="h-3 w-3 text-success" />
                          {t.realtime.arrived}
                        </>
                      ) : r.distanceM != null ? (
                        <>
                          <Navigation className="h-3 w-3 text-coral" />
                          {t.live.away}{' '}
                          <span dir="ltr">{formatDistance(r.distanceM)}</span>
                        </>
                      ) : (
                        <>
                          <MapPin className="h-3 w-3" />
                          {t.realtime.noPosition}
                        </>
                      )}
                    </p>
                  </div>
                  {r.phone && (
                    <a
                      href={`tel:${r.phone}`}
                      aria-label={`${t.realtime.call} ${r.name}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-coral text-primary-foreground transition-transform active:scale-95"
                    >
                      <Phone className="h-4 w-4" />
                    </a>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <div className="mt-auto border-t border-border py-4">
          <Button
            size="lg"
            onClick={() => setConfirmOpen(true)}
            disabled={resolving || alert.status !== 'active'}
            className="h-14 w-full rounded-2xl bg-success text-base font-semibold text-primary-foreground hover:bg-success/90"
          >
            <ShieldCheck className="h-5 w-5" />
            {t.live.resolved}
          </Button>
        </div>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-[1000] flex items-end justify-center sm:items-center">
          <button
            type="button"
            aria-label={t.live.confirmNo}
            onClick={() => !resolving && setConfirmOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm motion-safe:animate-in motion-safe:fade-in"
          />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-safe-title"
            aria-describedby="confirm-safe-text"
            className="relative w-full max-w-[440px] rounded-t-3xl border border-border bg-card px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 text-center shadow-2xl motion-safe:animate-in motion-safe:slide-in-from-bottom-8 sm:rounded-3xl"
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success">
              <ShieldCheck className="h-7 w-7" />
            </span>
            <h2
              id="confirm-safe-title"
              className="mt-4 text-balance font-display text-xl font-semibold text-foreground"
            >
              {t.live.confirmTitle}
            </h2>
            <p
              id="confirm-safe-text"
              className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground"
            >
              {t.live.confirmText}
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <Button
                size="lg"
                onClick={handleResolve}
                disabled={resolving}
                className="h-14 w-full rounded-2xl bg-success text-base font-semibold text-primary-foreground hover:bg-success/90"
              >
                {resolving ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Check className="h-5 w-5" />
                )}
                {t.live.confirmYes}
              </Button>
              <Button
                size="lg"
                variant="outline"
                autoFocus
                onClick={() => setConfirmOpen(false)}
                disabled={resolving}
                className="h-14 w-full rounded-2xl text-base font-semibold"
              >
                {t.live.confirmNo}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}
