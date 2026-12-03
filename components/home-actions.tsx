/* ============================================================================
   home-actions.tsx — DEUX CARTES D'ACTION DE L'ACCUEIL
   ----------------------------------------------------------------------------
     - carte ALERTER  : ouvre la feuille d'urgence (envoyer une alerte)
     - carte REPONDRE : ouvre la liste des alertes des voisins (/alerts),
                        avec un badge du nombre d'alertes proches
   ============================================================================ */

'use client'

import Link from 'next/link'
import { HeartHandshake, Siren } from 'lucide-react'
import { useLanguage } from '@/lib/i18n'

export function HomeActions({
  onAlert,
  nearbyCount,
}: {
  onAlert: () => void
  nearbyCount: number
}) {
  const { t } = useLanguage()

  return (
    <div className="grid w-full grid-cols-2 gap-3">
      <button
        type="button"
        onClick={onAlert}
        className="flex min-h-44 flex-col justify-between gap-4 rounded-3xl bg-coral-gradient p-4 text-start text-primary-foreground shadow-lg transition-transform active:scale-[0.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-coral/40"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-foreground/15">
          <Siren className="h-6 w-6" />
        </span>
        <span className="flex flex-col gap-1 leading-tight">
          <span className="font-display text-2xl font-bold tracking-wide">
            {t.home.alertCardTitle}
          </span>
          <span className="text-sm font-medium text-primary-foreground/85">
            {t.home.alertCardSub}
          </span>
        </span>
      </button>

      <Link
        href="/alerts"
        className="card-premium relative flex min-h-44 flex-col justify-between gap-4 p-4 text-start transition-transform active:scale-[0.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-success/40"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success/15 text-success">
          <HeartHandshake className="h-6 w-6" />
        </span>
        {nearbyCount > 0 && (
          <span
            dir="ltr"
            aria-label={`${nearbyCount}`}
            className="absolute end-4 top-4 flex h-7 min-w-7 items-center justify-center rounded-full bg-coral px-2 text-sm font-bold text-primary-foreground"
          >
            {nearbyCount}
          </span>
        )}
        <span className="flex flex-col gap-1 leading-tight">
          <span className="font-display text-2xl font-bold tracking-wide text-foreground">
            {t.home.respondCardTitle}
          </span>
          <span className="text-sm font-medium text-muted-foreground">
            {t.home.respondCardSub}
          </span>
        </span>
      </Link>
    </div>
  )
}
