/* ============================================================================
   app/admin/page.tsx — ADMINISTRATION
   ----------------------------------------------------------------------------
   Pour chaque alerte : la victime et le journal permanent de toutes les
   personnes qui ont repondu (nom + telephone), meme si elles ont annule.
   ============================================================================ */

'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import {
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { AdminModeration } from '@/components/admin-moderation'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { OtpInput } from '@/components/otp-input'
import { useLanguage } from '@/lib/i18n'
import { ApiError, del, fetcher, post } from '@/lib/api-client'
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

type AdminView = 'alerts' | 'reports' | 'users'

const TABS: { key: AdminView; fr: string; ar: string }[] = [
  { key: 'alerts', fr: 'Alertes', ar: 'التنبيهات' },
  { key: 'reports', fr: 'Signalements', ar: 'البلاغات' },
  { key: 'users', fr: 'Comptes', ar: 'الحسابات' },
]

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

function LocationLink({
  lat,
  lng,
  compact = false,
}: {
  lat: number | null
  lng: number | null
  compact?: boolean
}) {
  const { lang } = useLanguage()
  if (lat == null || lng == null) {
    return compact ? null : (
      <p className="mt-1 text-sm text-muted-foreground">
        {lang === 'ar' ? 'الموقع غير متوفر' : 'Position GPS indisponible'}
      </p>
    )
  }
  const coords = `${lat.toFixed(5)}, ${lng.toFixed(5)}`
  return (
    <a
      href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
      target="_blank"
      rel="noopener noreferrer"
      dir="ltr"
      className="inline-flex min-h-11 items-center gap-1.5 font-mono text-sm text-foreground underline-offset-4 hover:underline"
    >
      <MapPin className="h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
      <span className="truncate">{coords}</span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">
        {lang === 'ar' ? 'فتح في الخريطة' : 'Ouvrir dans Google Maps'}
      </span>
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
        <LocationLink lat={item.lat} lng={item.lng} />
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
                  <LocationLink lat={l.lat} lng={l.lng} compact />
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

function AlertResults({ alerts, search }: { alerts: AdminAlert[]; search: string }) {
  const { lang } = useLanguage()
  const query = search.trim()
  const [debouncedQuery, setDebouncedQuery] = useState(query)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300)
    return () => clearTimeout(timer)
  }, [query])

  const { data, error, isLoading } = useSWR<AdminAlert[]>(
    debouncedQuery ? `/api/admin/alerts?q=${encodeURIComponent(debouncedQuery)}` : null,
    fetcher,
    { refreshInterval: 15000, shouldRetryOnError: false },
  )
  const results = query ? data : alerts

  if (query && (query !== debouncedQuery || isLoading)) {
    return <p role="status" className="mt-6 text-center text-sm text-muted-foreground">{lang === 'ar' ? 'جارٍ البحث…' : 'Recherche en cours…'}</p>
  }
  if (query && error) {
    return <p role="alert" className="mt-6 text-center text-sm text-destructive">{lang === 'ar' ? 'تعذر البحث.' : 'Impossible de rechercher les alertes.'}</p>
  }
  if (!results?.length) {
    return <p role="status" className="mt-6 text-center text-sm text-muted-foreground">{query ? (lang === 'ar' ? 'لا توجد نتائج.' : 'Aucun résultat pour cette recherche.') : (lang === 'ar' ? 'لا توجد تنبيهات.' : 'Aucune alerte.')}</p>
  }

  return (
    <ul className="mt-6 flex flex-col gap-4 pb-6">
      {results.map((item) => <AlertCard key={item.id} item={item} />)}
    </ul>
  )
}

const PIN_ERRORS: Record<string, { fr: string; ar: string }> = {
  invalid_pin: { fr: 'Code PIN incorrect.', ar: 'الرمز غير صحيح.' },
  too_many_attempts: {
    fr: 'Trop de tentatives. Réessayez dans 15 minutes.',
    ar: 'محاولات كثيرة. أعد المحاولة بعد 15 دقيقة.',
  },
  pin_not_configured: {
    fr: "Le code PIN admin n'est pas encore configuré.",
    ar: 'لم يتم إعداد رمز المشرف بعد.',
  },
}

function PinGate({ onUnlocked }: { onUnlocked: () => void }) {
  const { lang } = useLanguage()
  const ar = lang === 'ar'
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pin.length !== 6 || busy) return
    setBusy(true)
    setErr(null)
    try {
      await post('/api/admin/unlock', { pin })
      onUnlocked()
    } catch (error) {
      const code = error instanceof ApiError ? error.code : 'network'
      const msg = PIN_ERRORS[code]
      setErr(msg ? (ar ? msg.ar : msg.fr) : ar ? 'خطأ في الشبكة.' : 'Erreur réseau.')
      setPin('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mt-10 flex flex-col gap-6 rounded-2xl border border-border bg-card p-5"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-coral/15 text-coral">
          <KeyRound className="h-7 w-7" aria-hidden="true" />
        </span>
        <h2 className="font-display text-xl font-semibold text-foreground">
          {ar ? 'رمز المشرف' : 'Code PIN administrateur'}
        </h2>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          {ar
            ? 'أدخل الرمز المكون من 6 أرقام لرؤية أرقام الهواتف.'
            : 'Entrez votre code à 6 chiffres pour voir les numéros.'}
        </p>
      </div>

      <div dir="ltr">
        <OtpInput value={pin} onChange={setPin} />
      </div>

      {err && (
        <p role="alert" className="text-center text-sm text-destructive">
          {err}
        </p>
      )}

      <button
        type="submit"
        disabled={pin.length !== 6 || busy}
        className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-coral font-semibold text-primary-foreground transition-opacity disabled:opacity-50"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {ar ? 'فتح' : 'Déverrouiller'}
      </button>
    </form>
  )
}

export default function AdminPage() {
  const router = useRouter()
  const { t, lang } = useLanguage()
  const { data, isLoading, error, mutate } = useSWR<AdminAlert[]>(
    '/api/admin/alerts',
    fetcher,
    { refreshInterval: 15000, shouldRetryOnError: false },
  )
  const locked = error?.status === 423
  const [view, setView] = useState<AdminView>('alerts')
  const [search, setSearch] = useState('')

  async function lock() {
    setSearch('')
    await del('/api/admin/unlock').catch(() => null)
    mutate()
  }

  return (
    <AppShell>
      <AuthTopBar onBack={() => router.push('/home')} />

      <header className="mt-8 flex items-center gap-3">
        <ShieldCheck className="h-7 w-7 text-coral" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-semibold text-foreground">
            {t.menu.admin}
          </h1>
          <p className="text-pretty text-sm text-muted-foreground">
            {t.menu.adminSub}
          </p>
        </div>
        {data && (
          <button
            type="button"
            onClick={lock}
            aria-label={lang === 'ar' ? 'قفل' : 'Verrouiller'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-muted-foreground"
          >
            <Lock className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </header>

      {locked ? (
        <PinGate onUnlocked={() => mutate()} />
      ) : isLoading ? (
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
        <>
          <div
            role="tablist"
            aria-label={lang === 'ar' ? 'أقسام الإدارة' : 'Sections admin'}
            className="mt-6 grid grid-cols-3 gap-1 rounded-2xl border border-border bg-card p-1"
          >
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={view === tab.key}
                onClick={() => setView(tab.key)}
                className={`min-h-11 rounded-xl text-sm font-semibold transition-colors ${
                  view === tab.key
                    ? 'bg-coral text-primary-foreground'
                    : 'text-muted-foreground'
                }`}
              >
                {lang === 'ar' ? tab.ar : tab.fr}
              </button>
            ))}
          </div>

          <div className="mt-5 flex min-h-12 items-center gap-3 rounded-xl border border-border bg-card px-4">
            <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="admin-search" className="sr-only">
              {lang === 'ar' ? 'البحث بالاسم أو الرقم' : 'Rechercher par nom ou numéro'}
            </label>
            <input
              id="admin-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              maxLength={100}
              placeholder={lang === 'ar' ? 'الاسم أو رقم الهاتف أو التنبيه' : 'Nom, téléphone ou n° d’alerte'}
              className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>
          {view !== 'alerts' && search.trim() && (
            <p className="mt-2 text-xs text-muted-foreground">
              {lang === 'ar' ? 'البحث ضمن العناصر المعروضة مؤخراً.' : 'Recherche parmi les éléments récents affichés.'}
            </p>
          )}

          {view === 'alerts' ? (
            <AlertResults alerts={data ?? []} search={search} />
          ) : (
            <AdminModeration view={view} search={search} />
          )}
        </>
      )}
    </AppShell>
  )
}
