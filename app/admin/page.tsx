/* ============================================================================
   app/admin/page.tsx — ADMINISTRATION
   ----------------------------------------------------------------------------
   Pour chaque alerte : la victime et le journal permanent de toutes les
   personnes qui ont repondu (nom + telephone), meme si elles ont annule.
   ============================================================================ */

'use client'

import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { Loader2, Phone, ShieldCheck } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { useLanguage } from '@/lib/i18n'
import { fetcher } from '@/lib/api-client'
import { emergencyLabel, getEmergency } from '@/lib/format'
import type { AdminAlert } from '@/lib/server/admin'

const ACTION_LABEL: Record<string, { fr: string; ar: string; cls: string }> = {
  coming: { fr: 'En route', ar: 'في الطريق', cls: 'bg-coral/15 text-coral' },
  arrived: { fr: 'Arrivé', ar: 'وصل', cls: 'bg-success/15 text-success' },
  cancelled: {
    fr: 'A annulé',
    ar: 'ألغى',
    cls: 'bg-muted text-muted-foreground',
  },
}

function formatDate(iso: string, lang: string) {
  return new Date(iso).toLocaleString(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function PhoneLink({ phone }: { phone: string | null }) {
  if (!phone) return <span className="text-sm text-muted-foreground">—</span>
  return (
    <a
      href={`tel:${phone}`}
      dir="ltr"
      className="inline-flex min-h-11 items-center gap-1.5 font-mono text-sm font-medium text-foreground underline-offset-4 hover:underline"
    >
      <Phone className="h-4 w-4 text-coral" aria-hidden="true" />
      {phone}
    </a>
  )
}

function AlertCard({ item }: { item: AdminAlert }) {
  const { lang } = useLanguage()
  const ar = lang === 'ar'
  const type = getEmergency(item.type)

  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${type.tint}1f`, color: type.tint }}
          aria-hidden="true"
        >
          <type.Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-semibold text-foreground">
            {emergencyLabel(item.type, lang)} · #{item.id}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatDate(item.createdAt, lang)}
            {item.neighborhood ? ` · ${item.neighborhood}` : ''}
          </p>
        </div>
      </div>

      <div className="mt-3 rounded-xl bg-secondary/60 p-3">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {ar ? 'صاحب التنبيه' : 'Victime'}
        </p>
        <p className="mt-0.5 truncate text-sm font-semibold text-foreground">
          {item.victimName}
        </p>
        <PhoneLink phone={item.victimPhone} />
      </div>

      <p className="mt-4 text-xs uppercase tracking-wide text-muted-foreground">
        {ar ? 'المستجيبون' : 'Personnes qui ont répondu'} ({item.log.length})
      </p>
      {item.log.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {ar ? 'لا أحد' : 'Personne'}
        </p>
      ) : (
        <ul className="mt-2 flex flex-col divide-y divide-border">
          {item.log.map((l, i) => {
            const a = ACTION_LABEL[l.action] ?? ACTION_LABEL.coming
            return (
              <li key={i} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {l.name}
                  </p>
                  <PhoneLink phone={l.phone} />
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${a.cls}`}
                  >
                    {ar ? a.ar : a.fr}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(l.createdAt, lang)}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </li>
  )
}

export default function AdminPage() {
  const router = useRouter()
  const { t } = useLanguage()
  const { data, isLoading, error } = useSWR<AdminAlert[]>(
    '/api/admin/alerts',
    fetcher,
    { refreshInterval: 15000 },
  )

  return (
    <AppShell>
      <AuthTopBar onBack={() => router.push('/home')} />

      <header className="mt-8 flex items-center gap-3">
        <ShieldCheck className="h-7 w-7 text-coral" aria-hidden="true" />
        <div>
          <h1 className="font-display text-3xl font-semibold text-foreground">
            {t.menu.admin}
          </h1>
          <p className="text-pretty text-sm text-muted-foreground">
            {t.menu.adminSub}
          </p>
        </div>
      </header>

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-coral" />
        </div>
      ) : error ? (
        <p
          role="alert"
          className="mt-8 rounded-2xl bg-destructive/10 p-4 text-sm text-destructive"
        >
          {error.status === 403 ? 'Accès réservé aux administrateurs.' : t.errors.network}
        </p>
      ) : (
        <ul className="mt-6 flex flex-col gap-4 pb-6">
          {(data ?? []).map((item) => (
            <AlertCard key={item.id} item={item} />
          ))}
        </ul>
      )}
    </AppShell>
  )
}
