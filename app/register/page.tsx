/* ============================================================================
   app/register/page.tsx — ECRAN INSCRIPTION
   ----------------------------------------------------------------------------
   Cree un vrai compte (Better Auth) puis le profil (telephone, quartier,
   contact d'urgence) via /api/profile. Succes -> carte de bienvenue -> /home.
   ============================================================================ */

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  MapPin,
  Phone,
  User,
  UserPlus,
  Users,
} from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { Field } from '@/components/field'
import { PoliceQuickCall } from '@/components/police-quick-call'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'
import { ApiError, post, toMauritanianPhone } from '@/lib/api-client'
import { phoneToEmail } from '@/lib/phone'
import { useLanguage } from '@/lib/i18n'

export default function RegisterPage() {
  const router = useRouter()
  const { t } = useLanguage()

  const [step, setStep] = useState<'form' | 'success'>('form')
  const [form, setForm] = useState({
    name: '',
    phone: '',
    password: '',
    neighborhood: '',
    emergencyName: '',
    emergencyPhone: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const update =
    (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading) return
    setError(null)

    const phone = toMauritanianPhone(form.phone)
    const emergencyPhone = form.emergencyPhone
      ? toMauritanianPhone(form.emergencyPhone)
      : ''
    if (!phone || emergencyPhone === null) {
      setError(t.errors.invalidPhone)
      return
    }
    if (form.password.length < 8) {
      setError(t.errors.passwordTooShort)
      return
    }

    setLoading(true)
    try {
      const { error: authError } = await authClient.signUp.email({
        name: form.name.trim(),
        email: phoneToEmail(phone),
        password: form.password,
      })
      if (authError) {
        setError(
          authError.status === 429
            ? t.errors.tooMany
            : authError.status === 422 || authError.code?.includes('EXIST')
              ? t.errors.phoneTaken
              : t.errors.generic,
        )
        setLoading(false)
        return
      }

      await post('/api/profile', {
        phone,
        neighborhood: form.neighborhood,
        emergencyName: form.emergencyName,
        emergencyPhone,
      })
      setStep('success')
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'network'
          ? t.errors.network
          : t.errors.generic,
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppShell>
      <AuthTopBar onBack={() => router.push('/')} />

      {step === 'form' ? (
        <>
          <header className="mt-6">
            <h1 className="text-balance font-display text-3xl font-semibold text-foreground">
              {t.register.title}
            </h1>
            <p className="mt-2 max-w-[20rem] text-pretty text-sm leading-relaxed text-muted-foreground">
              {t.register.subtitle}
            </p>
          </header>

          <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-1 flex-col gap-5">
            <Field
              label={t.register.fullName}
              icon={<User className="h-5 w-5" />}
              placeholder={t.register.fullNamePlaceholder}
              autoComplete="name"
              value={form.name}
              onChange={update('name')}
              minLength={2}
              maxLength={60}
              required
            />

            <Field
              label={t.register.phoneLabel}
              icon={<Phone className="h-5 w-5" />}
              prefix="+222"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="42 00 00 00"
              value={form.phone}
              onChange={update('phone')}
              maxLength={14}
              required
            />

            <Field
              label={t.register.passwordLabel}
              icon={<Lock className="h-5 w-5" />}
              type="password"
              placeholder={t.register.passwordPlaceholder}
              autoComplete="new-password"
              value={form.password}
              onChange={update('password')}
              minLength={8}
              maxLength={128}
              required
            />

            <Field
              label={t.profile.neighborhoodLabel}
              icon={<MapPin className="h-5 w-5" />}
              placeholder="Tevragh-Zeina"
              autoComplete="address-level3"
              value={form.neighborhood}
              onChange={update('neighborhood')}
              maxLength={80}
            />

            <div className="rounded-3xl border border-border bg-card/60 p-4">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-success/15 text-success">
                  <Users className="h-4 w-4" />
                </span>
                <div className="leading-tight">
                  <p className="text-sm font-semibold text-foreground">
                    {t.register.emergencyTitle}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t.register.emergencySubtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <Field
                  label={t.register.contactName}
                  icon={<User className="h-5 w-5" />}
                  placeholder={t.register.contactNamePlaceholder}
                  value={form.emergencyName}
                  onChange={update('emergencyName')}
                  maxLength={80}
                />
                <Field
                  label={t.register.contactPhone}
                  icon={<Phone className="h-5 w-5" />}
                  prefix="+222"
                  type="tel"
                  inputMode="tel"
                  placeholder="42 00 00 00"
                  value={form.emergencyPhone}
                  onChange={update('emergencyPhone')}
                  maxLength={14}
                />
              </div>
            </div>

            <PoliceQuickCall />

            {error && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                {error}
              </p>
            )}

            <div className="mt-auto flex flex-col gap-4 pt-2">
              <Button
                type="submit"
                size="lg"
                disabled={loading || !form.name || !form.phone || !form.password}
                aria-busy={loading}
                className="h-14 rounded-2xl bg-coral text-base font-semibold text-primary-foreground hover:bg-coral/90 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="mr-1 h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <UserPlus className="mr-1 h-5 w-5" />
                )}
                {t.register.submit}
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                {t.register.haveAccount}{' '}
                <Link
                  href="/login"
                  className="font-semibold text-coral underline-offset-4 hover:underline"
                >
                  {t.common.login}
                </Link>
              </p>
            </div>
          </form>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-success text-primary-foreground shadow-[0_20px_50px_-15px_rgba(34,153,84,0.6)] motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-500">
            <CheckCircle2 className="h-12 w-12" strokeWidth={2.4} />
          </span>
          <h1 className="mt-8 text-balance font-display text-3xl font-semibold text-foreground">
            {t.register.successTitle}
          </h1>
          <p className="mt-2 text-pretty text-base text-muted-foreground">
            {t.register.successSubtitle}
          </p>
          <Button
            size="lg"
            onClick={() => {
              router.replace('/home')
              router.refresh()
            }}
            className="mt-10 h-14 w-full rounded-2xl bg-coral text-base font-semibold text-primary-foreground hover:bg-coral/90"
          >
            {t.common.continue}
            <ArrowRight className="ml-1 h-5 w-5 rtl:rotate-180" />
          </Button>
        </div>
      )}
    </AppShell>
  )
}
