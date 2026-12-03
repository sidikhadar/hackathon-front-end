/* ============================================================================
   app/register/page.tsx — ECRAN INSCRIPTION
   ----------------------------------------------------------------------------
   Cree un vrai compte (Better Auth) puis le profil (telephone, quartier,
   contact d'urgence) via /api/profile. Succes -> carte de bienvenue -> /home.
   ============================================================================ */

'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  User,
  UserPlus,
  Users,
} from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { Field } from '@/components/field'
import { OtpInput } from '@/components/otp-input'
import { PoliceQuickCall } from '@/components/police-quick-call'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'
import { ApiError, post, toMauritanianPhone } from '@/lib/api-client'
import { phoneToEmail } from '@/lib/phone'
import { useLanguage } from '@/lib/i18n'

const RESEND_SECONDS = 60

export default function RegisterPage() {
  const router = useRouter()
  const { t, lang } = useLanguage()

  const [step, setStep] = useState<'form' | 'code' | 'success'>('form')
  const [code, setCode] = useState('')
  const [channel, setChannel] = useState<'sms' | 'whatsapp'>('sms')
  const [resendIn, setResendIn] = useState(0)

  useEffect(() => {
    if (resendIn <= 0) return
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [resendIn])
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

  function apiErrorMessage(err: unknown) {
    if (!(err instanceof ApiError)) return t.errors.generic
    switch (err.code) {
      case 'network':
        return t.errors.network
      case 'phone_taken':
        return t.errors.phoneTaken
      case 'too_many':
        return t.errors.tooMany
      case 'invalid_phone':
      case 'invalid_input':
        return t.errors.invalidPhone
      case 'code_invalid':
        return t.errors.codeInvalid
      case 'code_expired':
      case 'phone_not_verified':
        return t.errors.codeExpired
      case 'sms_unavailable':
        return t.errors.smsUnavailable
      default:
        return t.errors.generic
    }
  }

  async function sendSms(phone: string) {
    await post('/api/otp/send', { phone, language: lang, channel })
    setCode('')
    setResendIn(RESEND_SECONDS)
  }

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
      await sendSms(phone)
      setStep('code')
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    const phone = toMauritanianPhone(form.phone)
    if (!phone || loading || resendIn > 0) return
    setError(null)
    setLoading(true)
    try {
      await sendSms(phone)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    const phone = toMauritanianPhone(form.phone)
    const emergencyPhone = form.emergencyPhone
      ? toMauritanianPhone(form.emergencyPhone)
      : ''
    if (loading || !phone || emergencyPhone === null || code.length !== 6) return
    setError(null)
    setLoading(true)
    try {
      const { token } = await post<{ token: string }>('/api/otp/verify', {
        phone,
        code,
        channel,
      })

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
        verificationToken: token,
      })
      setStep('success')
    } catch (err) {
      setError(apiErrorMessage(err))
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

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium text-foreground">
                {t.register.channelLabel}
              </legend>
              <div role="radiogroup" className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: 'sms', label: t.register.channelSms, Icon: MessageSquare },
                    { value: 'whatsapp', label: t.register.channelWhatsapp, Icon: MessageCircle },
                  ] as const
                ).map(({ value, label, Icon }) => {
                  const selected = channel === value
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setChannel(value)}
                      className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition-colors ${
                        selected
                          ? 'border-coral bg-coral/15 text-foreground'
                          : 'border-border bg-card/60 text-muted-foreground'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {label}
                    </button>
                  )
                })}
              </div>
              <p className="text-xs text-muted-foreground">{t.register.channelHint}</p>
            </fieldset>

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
      ) : step === 'code' ? (
        <>
          <header className="mt-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coral/15 text-coral">
              <MessageSquare className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-balance font-display text-3xl font-semibold text-foreground">
              {t.register.titleOtp}
            </h1>
            <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
              {channel === 'whatsapp'
                ? t.register.subtitleOtpWhatsapp
                : t.register.subtitleOtp}{' '}
              <span dir="ltr" className="font-semibold text-foreground">
                {toMauritanianPhone(form.phone)}
              </span>
            </p>
          </header>

          <form onSubmit={handleVerify} noValidate className="mt-8 flex flex-1 flex-col gap-5">
            <div dir="ltr">
              <OtpInput value={code} onChange={setCode} />
            </div>

            <button
              type="button"
              onClick={handleResend}
              disabled={loading || resendIn > 0}
              className="min-h-11 self-center text-sm font-semibold text-coral underline-offset-4 hover:underline disabled:text-muted-foreground disabled:no-underline"
            >
              {resendIn > 0 ? `${t.login.resendIn} ${resendIn} s` : t.login.resend}
            </button>

            {error && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                {error}
              </p>
            )}

            <div className="mt-auto flex flex-col gap-3 pt-2">
              <Button
                type="submit"
                size="lg"
                disabled={loading || code.length !== 6}
                aria-busy={loading}
                className="h-14 rounded-2xl bg-coral text-base font-semibold text-primary-foreground hover:bg-coral/90 disabled:opacity-60"
              >
                {loading && <Loader2 className="mr-1 h-5 w-5 animate-spin" aria-hidden="true" />}
                {t.register.verify}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="lg"
                onClick={() => {
                  setError(null)
                  setStep('form')
                }}
                className="h-12 rounded-2xl text-sm text-muted-foreground"
              >
                {t.common.back}
              </Button>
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
              window.location.replace('/home')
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
