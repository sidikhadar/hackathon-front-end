/* ============================================================================
   app/home/page.tsx — ACCUEIL APRES CONNEXION (ecran du bouton "AIDE")
   ----------------------------------------------------------------------------
   Donnees reelles :
     - profil + compteurs (voisins actifs a 5 km, personnes aidees)
     - alertes proches (badge de la cloche) et alerte en cours de l'utilisateur
     - la position GPS est partagee au serveur pour recevoir les alertes proches
   ============================================================================ */

'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { HeartHandshake, Radio, Users } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { BrandLogo } from '@/components/brand-logo'
import { HomeActions } from '@/components/home-actions'
import { EmergencySheet } from '@/components/emergency-sheet'
import { PoliceQuickCall } from '@/components/police-quick-call'
import { HomeHeader } from '@/components/home-header'
import { AlertNotifier } from '@/components/alert-notifier'
import { useLanguage } from '@/lib/i18n'
import { fetcher, post } from '@/lib/api-client'
import { useWatchPosition, type GeoPoint } from '@/hooks/use-watch-position'
import type { AlertSummary, ProfileWithStats } from '@/lib/api-types'

export default function HomePage() {
  const { t } = useLanguage()
  const [sheetOpen, setSheetOpen] = useState(false)

  const { data: me, mutate: refreshMe } = useSWR<ProfileWithStats>(
    '/api/profile',
    fetcher,
    { refreshInterval: 60000 },
  )
  const { data: feed } = useSWR<{
    alerts: AlertSummary[]
    myActiveId: number | null
  }>('/api/alerts', fetcher, { refreshInterval: 10000 })

  const sharePosition = useCallback(
    (p: GeoPoint) => {
      post('/api/location', { lat: p.lat, lng: p.lng })
        .then(() => refreshMe())
        .catch(() => {})
    },
    [refreshMe],
  )
  useWatchPosition({
    onSignificantMove: sharePosition,
    minMeters: 100,
    minIntervalMs: 60000,
  })

  const nearbyCount = feed?.alerts.filter((a) => !a.isMine).length ?? 0
  const myActiveId = feed?.myActiveId ?? null

  return (
    <AppShell className="items-center">
      <HomeHeader location={me?.neighborhood} />

      <header className="mt-4 flex w-full flex-col items-center">
        <BrandLogo size={190} priority />
      </header>

      {myActiveId !== null && (
        <Link
          href={`/alert/live?id=${myActiveId}`}
          className="mt-2 flex w-full items-center gap-3 rounded-2xl bg-coral p-4 text-primary-foreground shadow-lg transition-transform active:scale-[0.98]"
        >
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
            <Radio className="h-5 w-5" />
            <span className="absolute inset-0 rounded-full bg-white/30 motion-safe:animate-ping" />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-sm font-semibold">
              {t.realtime.ongoingTitle}
            </span>
            <span className="block text-xs opacity-90">
              {t.realtime.ongoingCta}
            </span>
          </span>
        </Link>
      )}

      <div className="flex w-full flex-1 flex-col items-center justify-center gap-5 py-6">
        <HomeActions
          onAlert={() => setSheetOpen(true)}
          nearbyCount={nearbyCount}
        />

        <p className="max-w-[17rem] text-balance text-center text-sm leading-relaxed text-muted-foreground">
          {t.home.instruction}
        </p>
      </div>

      <div className="grid w-full grid-cols-2 gap-3">
        <StatCard
          icon={<Users className="h-5 w-5" />}
          tone="success"
          value={me?.stats.neighborsNearby}
          label={t.home.neighbors}
        />
        <StatCard
          icon={<HeartHandshake className="h-5 w-5" />}
          tone="coral"
          value={me?.stats.helped}
          label={t.profile.statHelped}
        />
      </div>

      <div className="mt-3 w-full">
        <AlertNotifier alertIds={feed?.alerts.map((a) => a.id)} />
      </div>

      <div className="mt-3 w-full">
        <PoliceQuickCall />
      </div>

      <EmergencySheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </AppShell>
  )
}

function StatCard({
  icon,
  tone,
  value,
  label,
}: {
  icon: React.ReactNode
  tone: 'success' | 'coral'
  value: number | undefined
  label: string
}) {
  return (
    <div className="card-premium flex items-center gap-3 p-3.5">
      <span
        className={
          tone === 'success'
            ? 'flex h-10 w-10 items-center justify-center rounded-xl bg-success/15 text-success'
            : 'flex h-10 w-10 items-center justify-center rounded-xl bg-coral/15 text-coral'
        }
      >
        {icon}
      </span>
      <div className="min-w-0 leading-tight">
        <p dir="ltr" className="font-display text-lg font-semibold text-foreground">
          {value ?? '–'}
        </p>
        <p className="truncate text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  )
}
