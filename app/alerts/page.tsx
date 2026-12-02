/* ============================================================================
   app/alerts/page.tsx — ALERTES DES VOISINS (donnees reelles)
   Liste les alertes actives dans un rayon de 5 km, rafraichie toutes les 8 s.
   ============================================================================ */

'use client'

import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { MapPin, ChevronRight, BellOff, Loader2, Users } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { useLanguage } from '@/lib/i18n'
import { fetcher } from '@/lib/api-client'
import type { AlertSummary } from '@/lib/api-types'
import { formatDistance } from '@/lib/geo'
import { emergencyLabel, getEmergency, timeAgo } from '@/lib/format'

export default function AlertsPage() {
  const router = useRouter()
  const { t, lang, dir } = useLanguage()
  const { data, isLoading } = useSWR<{ alerts: AlertSummary[] }>(
    '/api/alerts',
    fetcher,
    { refreshInterval: 8000 },
  )
  const alerts = data?.alerts ?? []

  return (
    <AppShell>
      <AuthTopBar onBack={() => router.push('/home')} />

      <header className="mt-8">
        <h1 className="text-balance font-display text-3xl font-semibold text-foreground">
          {t.alerts.title}
        </h1>
        <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
          {t.alerts.subtitle}
        </p>
      </header>

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-coral" />
        </div>
      ) : alerts.length === 0 ? (
        <div className="mt-10 flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border px-6 py-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-success/15 text-success">
            <BellOff className="h-6 w-6" />
          </span>
          <p className="font-semibold text-foreground">{t.alerts.empty}</p>
          <p className="text-sm text-muted-foreground">{t.realtime.emptySub}</p>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-3 pb-4">
          {alerts.map((a) => {
            const e = getEmergency(a.type)
            const Icon = e.Icon
            return (
              <li key={a.id}>
                <button
                  onClick={() => router.push(`/alerts/${a.id}`)}
                  className="card-premium flex w-full items-center gap-3 p-3 text-start transition-transform active:scale-[0.99]"
                >
                  <span
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${e.tint} 18%, transparent)`,
                      color: e.tint,
                    }}
                  >
                    <Icon className="h-6 w-6" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {emergencyLabel(a.type, lang)} · {a.victimName}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                      {a.distanceM != null && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-coral" />
                          <span dir="ltr">{formatDistance(a.distanceM)}</span>
                        </span>
                      )}
                      <span>{timeAgo(a.createdAt, lang)}</span>
                      {a.respondersCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-success">
                          <Users className="h-3.5 w-3.5" />
                          {a.respondersCount}
                        </span>
                      )}
                    </p>
                  </div>
                  <ChevronRight
                    className={
                      dir === 'rtl'
                        ? 'h-5 w-5 shrink-0 rotate-180 text-muted-foreground'
                        : 'h-5 w-5 shrink-0 text-muted-foreground'
                    }
                  />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </AppShell>
  )
}
