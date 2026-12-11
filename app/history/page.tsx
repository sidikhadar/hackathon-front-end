/* ============================================================================
   app/history/page.tsx — HISTORIQUE DES ALERTES (donnees reelles)
   ----------------------------------------------------------------------------
   Alertes envoyees par l'utilisateur ET alertes ou il est venu aider.
   Une alerte en cours renvoie vers le suivi en direct.
   ============================================================================ */

'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { History as HistoryIcon, CheckCircle2, Loader2 } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { useLanguage } from '@/lib/i18n'
import { fetcher } from '@/lib/api-client'
import { emergencyLabel, getEmergency } from '@/lib/format'
import type { HistoryItem } from '@/lib/api-types'

function formatDate(iso: string, lang: string) {
  const locale = lang === 'ar' ? 'ar-MA' : 'fr-FR'
  return new Date(iso).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function HistoryRow({ entry }: { entry: HistoryItem }) {
  const { t, lang } = useLanguage()
  const type = getEmergency(entry.type)
  const resolved = entry.status === 'resolved'
  const href =
    entry.role === 'victim'
      ? `/alert/live?id=${entry.id}`
      : `/alerts/${entry.id}`

  const body = (
    <>
      <span
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${type.tint}1f`, color: type.tint }}
        aria-hidden="true"
      >
        <type.Icon className="h-6 w-6" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-base font-semibold text-foreground">
          {emergencyLabel(entry.type, lang)}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {entry.role === 'victim' ? t.history.roleVictim : t.history.roleResponder}
          {' · '}{entry.victimName}
        </p>
        {entry.note && (
          <p className="mt-2 break-words whitespace-pre-wrap text-sm text-foreground">
            {entry.note}
          </p>
        )}
        <p className="mt-0.5 text-xs text-muted-foreground/80">
          {formatDate(entry.createdAt, lang)}
        </p>
      </div>

      <span
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
          resolved ? 'bg-success/15 text-success' : 'bg-coral/15 text-coral'
        }`}
      >
        {resolved ? (
          <CheckCircle2 className="h-3.5 w-3.5" />
        ) : (
          <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
        )}
        {resolved ? t.history.statusResolved : t.history.statusOngoing}
      </span>
    </>
  )

  return (
    <li>
      {resolved ? (
        <div className="card-premium flex items-center gap-4 rounded-2xl p-4">
          {body}
        </div>
      ) : (
        <Link
          href={href}
          className="card-premium flex items-center gap-4 rounded-2xl p-4 transition-transform active:scale-[0.99]"
        >
          {body}
        </Link>
      )}
    </li>
  )
}

export default function HistoryPage() {
  const router = useRouter()
  const { t } = useLanguage()
  const { data, isLoading, error } = useSWR<HistoryItem[]>(
    '/api/history',
    fetcher,
  )
  const items = data ?? []

  return (
    <AppShell>
      <AuthTopBar onBack={() => router.push('/home')} />

      <header className="mt-8">
        <h1 className="font-display text-3xl font-semibold text-foreground">
          {t.history.title}
        </h1>
        <p className="mt-1 text-pretty text-sm text-muted-foreground">
          {t.history.subtitle}
        </p>
      </header>

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-coral" />
        </div>
      ) : error ? (
        <p role="alert" className="mt-8 rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
          {t.errors.network}
        </p>
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
            <HistoryIcon className="h-8 w-8" />
          </span>
          <p className="mt-5 font-display text-lg font-semibold text-foreground">
            {t.history.empty}
          </p>
          <p className="mt-1 max-w-[16rem] text-pretty text-sm text-muted-foreground">
            {t.history.emptySub}
          </p>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-3 pb-6">
          {items.map((entry) => (
            <HistoryRow key={`${entry.role}-${entry.id}`} entry={entry} />
          ))}
        </ul>
      )}
    </AppShell>
  )
}
