'use client'

/**
 * PAGE DE CONFIRMATION D'ALERTE — /alert/new?type=xxx
 * Envoie une vraie alerte (POST /api/alerts) avec la position GPS reelle.
 * Si le GPS est refuse, l'alerte part quand meme, sans carte.
 */

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Loader2, MapPin, MapPinOff, Send } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Button } from '@/components/ui/button'
import { EMERGENCY_TYPES } from '@/lib/emergencies'
import { useLanguage } from '@/lib/i18n'
import { ApiError, post } from '@/lib/api-client'
import { useWatchPosition } from '@/hooks/use-watch-position'

export default function AlertConfirmPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="flex h-full w-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-coral" />
          </div>
        </AppShell>
      }
    >
      <AlertConfirmContent />
    </Suspense>
  )
}

function AlertConfirmContent() {
  const router = useRouter()
  const params = useSearchParams()
  const { t, lang } = useLanguage()

  const typeId = params.get('type') ?? 'autre'
  const emergency =
    EMERGENCY_TYPES.find((e) => e.id === typeId) ?? EMERGENCY_TYPES[5]

  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { position, state, retry } = useWatchPosition()

  const label = lang === 'ar' ? emergency.labelAr : emergency.label
  const Icon = emergency.Icon
  const gpsFailed = state === 'denied' || state === 'unavailable'
  const canSend = (position || gpsFailed) && !sending

  async function handleSend() {
    setSending(true)
    setError(null)
    try {
      const { id } = await post<{ id: number }>('/api/alerts', {
        type: emergency.id,
        lat: position?.lat ?? null,
        lng: position?.lng ?? null,
        note: message.trim() || undefined,
      })
      router.replace(`/alert/live?id=${id}`)
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'error'
      setError(
        code === 'too_many_alerts'
          ? t.errors.tooMany
          : code === 'network'
            ? t.errors.network
            : t.errors.alertFailed,
      )
      setSending(false)
    }
  }

  return (
    <AppShell>
      <div className="flex w-full items-center">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex h-11 items-center gap-1.5 rounded-full border border-border bg-card/70 pe-4 ps-3 text-sm font-medium text-foreground transition-colors hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          {t.common.back}
        </button>
      </div>

      <header className="mt-6">
        <h1 className="text-balance font-display text-3xl font-semibold text-foreground">
          {t.confirm.title}
        </h1>
        <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
          {t.confirm.subtitle}
        </p>
      </header>

      <section className="mt-6">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t.confirm.typeLabel}
        </p>
        <div className="flex items-center gap-3 rounded-3xl border border-border bg-card p-4">
          <span
            className="flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: `color-mix(in srgb, ${emergency.tint} 18%, transparent)`,
              color: emergency.tint,
            }}
          >
            <Icon className="h-6 w-6" strokeWidth={2.2} />
          </span>
          <span className="font-semibold text-foreground">{label}</span>
        </div>
      </section>

      <section className="mt-5">
        <label
          htmlFor="msg"
          className="mb-2 block text-xs font-medium uppercase tracking-wide text-muted-foreground"
        >
          {t.confirm.messageLabel}
        </label>
        <textarea
          id="msg"
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, 280))}
          maxLength={280}
          rows={3}
          placeholder={t.confirm.messagePlaceholder}
          className="w-full resize-none rounded-3xl border border-border bg-card p-4 text-base text-foreground placeholder:text-muted-foreground/70 focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/30"
        />
      </section>

      <section className="mt-5">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t.confirm.locationLabel}
        </p>
        <div
          className="flex items-center gap-3 rounded-3xl border border-border bg-card p-4"
          aria-live="polite"
        >
          <span
            className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
              gpsFailed ? 'bg-coral/15 text-coral' : 'bg-success/15 text-success'
            }`}
          >
            {state === 'pending' && (
              <span className="absolute inset-0 animate-ping rounded-2xl bg-success/20" />
            )}
            {gpsFailed ? (
              <MapPinOff className="h-6 w-6" strokeWidth={2.2} />
            ) : (
              <MapPin className="h-6 w-6" strokeWidth={2.2} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            {position ? (
              <>
                <p className="font-semibold text-foreground">
                  {t.confirm.located}
                </p>
                <p dir="ltr" className="text-sm text-muted-foreground">
                  {position.lat.toFixed(4)}, {position.lng.toFixed(4)} ·{' '}
                  {t.confirm.accuracy} ±{position.accuracy}m
                </p>
              </>
            ) : gpsFailed ? (
              <>
                <p className="text-sm font-medium text-foreground">
                  {t.realtime.noLocation}
                </p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-1 min-h-11 text-sm font-semibold text-coral underline-offset-4 hover:underline"
                >
                  {t.realtime.retryLocation}
                </button>
              </>
            ) : (
              <p className="flex items-center gap-2 font-medium text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t.confirm.locating}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="mt-auto pt-8">
        {error && (
          <p
            role="alert"
            className="mb-3 rounded-2xl bg-coral/15 px-4 py-3 text-center text-sm font-medium text-coral"
          >
            {error}
          </p>
        )}
        <p className="mb-3 text-center text-xs leading-relaxed text-muted-foreground">
          {t.confirm.reassure}
        </p>
        <Button
          size="lg"
          onClick={handleSend}
          disabled={!canSend}
          className="h-16 w-full rounded-3xl bg-coral text-lg font-semibold text-primary-foreground shadow-[0_18px_45px_-16px_rgba(255,107,74,0.75)] transition-all hover:bg-coral/90 active:scale-[0.98] disabled:opacity-60"
        >
          {sending ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              {t.confirm.sending}
            </>
          ) : (
            <>
              <Send className="h-5 w-5" />
              {t.confirm.send}
            </>
          )}
        </Button>
      </div>
    </AppShell>
  )
}
