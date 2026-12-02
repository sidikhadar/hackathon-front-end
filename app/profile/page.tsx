/* ============================================================================
   app/profile/page.tsx — PROFIL UTILISATEUR (donnees reelles, modifiable)
   ----------------------------------------------------------------------------
   - nom, quartier et contact d'urgence : modifiables (PATCH /api/profile,
     valides cote serveur)
   - telephone : affiche en lecture seule, c'est l'identifiant de connexion
   - compteurs reels : personnes aidees, alertes envoyees
   ============================================================================ */

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import {
  Phone,
  MapPin,
  Bell,
  CheckCircle2,
  Pencil,
  Check,
  Loader2,
  Lock,
} from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { useLanguage } from '@/lib/i18n'
import { fetcher, patch } from '@/lib/api-client'
import { formatPhone } from '@/lib/format'
import type { ProfileWithStats } from '@/lib/api-types'

type Draft = {
  name: string
  neighborhood: string
  emergencyName: string
  emergencyPhone: string
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')
}

export default function ProfilePage() {
  const router = useRouter()
  const { t } = useLanguage()
  const { data, isLoading, mutate } = useSWR<ProfileWithStats>(
    '/api/profile',
    fetcher,
  )

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedToast, setSavedToast] = useState(false)

  function startEdit() {
    if (!data) return
    setDraft({
      name: data.name,
      neighborhood: data.neighborhood,
      emergencyName: data.emergencyName,
      emergencyPhone: data.emergencyPhone,
    })
    setError(null)
    setEditing(true)
  }

  async function saveEdit() {
    if (!draft) return
    if (draft.name.trim().length < 2) {
      setError(t.errors.generic)
      return
    }
    setSaving(true)
    setError(null)
    try {
      await patch('/api/profile', {
        name: draft.name,
        neighborhood: draft.neighborhood,
        emergencyName: draft.emergencyName,
        emergencyPhone: draft.emergencyPhone,
      })
      await mutate()
      setEditing(false)
      setSavedToast(true)
      setTimeout(() => setSavedToast(false), 1800)
    } catch {
      setError(t.errors.generic)
    } finally {
      setSaving(false)
    }
  }

  function set<K extends keyof Draft>(key: K, value: string) {
    setDraft((d) => (d ? { ...d, [key]: value } : d))
  }

  if (isLoading || !data) {
    return (
      <AppShell>
        <AuthTopBar onBack={() => router.push('/home')} />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-coral" />
        </div>
      </AppShell>
    )
  }

  const memberSince = new Date(data.createdAt).getFullYear()

  return (
    <AppShell>
      <AuthTopBar onBack={() => router.push('/home')} />

      <header className="mt-8 flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold text-foreground">
          {t.profile.title}
        </h1>
        {!editing && (
          <button
            type="button"
            onClick={startEdit}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-secondary px-4 text-sm font-semibold text-foreground transition-colors active:bg-secondary/60"
          >
            <Pencil className="h-4 w-4" />
            {t.profile.edit}
          </button>
        )}
      </header>

      <section className="card-premium mt-6 flex flex-col items-center rounded-3xl p-6 text-center">
        <span
          aria-hidden="true"
          className="flex h-24 w-24 items-center justify-center rounded-full bg-coral/15 font-display text-3xl font-semibold text-coral ring-2 ring-coral/30"
        >
          {initials(data.name)}
        </span>

        {editing && draft ? (
          <div className="mt-4 w-full text-start">
            <FieldLabel htmlFor="p-name">{t.profile.nameLabel}</FieldLabel>
            <TextField
              id="p-name"
              value={draft.name}
              onChange={(v) => set('name', v)}
              maxLength={60}
              autoComplete="name"
            />
          </div>
        ) : (
          <>
            <h2 className="mt-4 font-display text-xl font-semibold text-foreground">
              {data.name}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {t.profile.memberSince} {memberSince}
            </p>
          </>
        )}

        {!editing && (
          <div className="mt-5 flex w-full gap-3">
            <Stat value={data.stats.helped} label={t.profile.statHelped} />
            <Stat value={data.stats.alertsSent} label={t.profile.statAlerts} />
          </div>
        )}
      </section>

      {editing && draft ? (
        <section className="card-premium mt-4 flex flex-col gap-4 rounded-3xl p-5">
          <div>
            <FieldLabel htmlFor="p-phone">{t.profile.phoneLabel}</FieldLabel>
            <div className="flex h-12 items-center gap-2 rounded-xl border border-border bg-secondary/20 px-4 text-base text-muted-foreground">
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span id="p-phone" dir="ltr">
                {formatPhone(data.phone)}
              </span>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="p-hood">{t.profile.neighborhoodLabel}</FieldLabel>
            <TextField
              id="p-hood"
              value={draft.neighborhood}
              onChange={(v) => set('neighborhood', v)}
              maxLength={80}
            />
          </div>
        </section>
      ) : (
        <section className="card-premium mt-4 flex flex-col rounded-3xl p-2">
          <InfoRow
            icon={<Phone className="h-5 w-5" />}
            label={t.profile.phoneLabel}
            value={formatPhone(data.phone)}
            ltr
          />
          <div className="mx-4 h-px bg-border" />
          <InfoRow
            icon={<MapPin className="h-5 w-5" />}
            label={t.profile.neighborhoodLabel}
            value={data.neighborhood || '–'}
          />
        </section>
      )}

      <section className="card-premium mt-4 rounded-3xl p-5">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-coral" />
          <h3 className="font-display text-base font-semibold text-foreground">
            {t.profile.emergencyTitle}
          </h3>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t.profile.emergencySub}
        </p>

        {editing && draft ? (
          <div className="mt-3 flex flex-col gap-4">
            <div>
              <FieldLabel htmlFor="p-ename">{t.profile.emergencyNameLabel}</FieldLabel>
              <TextField
                id="p-ename"
                value={draft.emergencyName}
                onChange={(v) => set('emergencyName', v)}
                maxLength={80}
              />
            </div>
            <div>
              <FieldLabel htmlFor="p-ephone">{t.profile.emergencyPhoneLabel}</FieldLabel>
              <TextField
                id="p-ephone"
                value={draft.emergencyPhone}
                onChange={(v) => set('emergencyPhone', v)}
                type="tel"
                dir="ltr"
                inputMode="tel"
                maxLength={20}
              />
            </div>
          </div>
        ) : data.emergencyPhone ? (
          <a
            href={`tel:${data.emergencyPhone}`}
            className="mt-3 flex items-center justify-between rounded-2xl bg-secondary/60 p-3 transition-colors active:bg-secondary"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {data.emergencyName || '–'}
              </p>
              <p dir="ltr" className="truncate text-sm text-muted-foreground">
                {formatPhone(data.emergencyPhone)}
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-coral/15 text-coral">
              <Phone className="h-5 w-5" />
              <span className="sr-only">{t.realtime.call}</span>
            </span>
          </a>
        ) : (
          <p className="mt-3 rounded-2xl bg-secondary/60 p-3 text-sm text-muted-foreground">
            –
          </p>
        )}
      </section>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {editing && (
        <div className="mt-6 mb-6 flex gap-3">
          <button
            type="button"
            onClick={() => setEditing(false)}
            disabled={saving}
            className="h-12 flex-1 rounded-2xl bg-secondary text-sm font-semibold text-foreground transition-colors active:bg-secondary/60 disabled:opacity-60"
          >
            {t.profile.cancelEdit}
          </button>
          <button
            type="button"
            onClick={saveEdit}
            disabled={saving}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-coral text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {t.profile.save}
          </button>
        </div>
      )}

      {!editing && <div className="mb-6" />}

      {savedToast && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-6 z-[70] flex justify-center px-6 motion-safe:animate-in motion-safe:slide-in-from-bottom-4"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-success px-5 py-3 text-sm font-semibold text-white shadow-lg">
            <CheckCircle2 className="h-5 w-5" />
            {t.profile.saved}
          </div>
        </div>
      )}
    </AppShell>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex-1 rounded-2xl bg-secondary/60 p-3">
      <p dir="ltr" className="font-display text-2xl font-semibold text-foreground">
        {value}
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

function FieldLabel({
  children,
  htmlFor,
}: {
  children: React.ReactNode
  htmlFor: string
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block px-1 text-xs font-medium text-muted-foreground"
    >
      {children}
    </label>
  )
}

function TextField({
  id,
  value,
  onChange,
  type = 'text',
  dir,
  inputMode,
  maxLength,
  autoComplete,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  type?: string
  dir?: 'ltr' | 'rtl'
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']
  maxLength?: number
  autoComplete?: string
}) {
  return (
    <input
      id={id}
      type={type}
      dir={dir}
      value={value}
      inputMode={inputMode}
      maxLength={maxLength}
      autoComplete={autoComplete}
      onChange={(e) => onChange(e.target.value)}
      className="h-12 w-full rounded-xl border border-border bg-secondary/40 px-4 text-base text-foreground outline-none transition-colors focus:border-coral focus:bg-secondary/60"
    />
  )
}

function InfoRow({
  icon,
  label,
  value,
  ltr,
}: {
  icon: React.ReactNode
  label: string
  value: string
  ltr?: boolean
}) {
  return (
    <div className="flex items-center gap-3 p-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p
          dir={ltr ? 'ltr' : undefined}
          className="truncate text-sm font-semibold text-foreground"
        >
          {value}
        </p>
      </div>
    </div>
  )
}
