/* ============================================================================
   app/forgot-password/page.tsx — MOT DE PASSE OUBLIE
   ----------------------------------------------------------------------------
   1. Numero -> code OTP (SMS ou WhatsApp)
   2. Code + nouveau mot de passe -> /api/password/reset
   3. Succes -> retour a /login
   ============================================================================ */

'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  MessageSquare,
  Phone,
} from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { Field } from '@/components/field'
import { OtpInput } from '@/components/otp-input'
import { Button } from '@/components/ui/button'
import { ApiError, post, toMauritanianPhone } from '@/lib/api-client'
import { useLanguage } from '@/lib/i18n'

const RESEND_SECONDS = 60

export default function ForgotPasswordPage() {
  const router = useRouter()
  const { t, lang } = useLanguage()

  const [step, setStep] = useState<'phone' | 'code' | 'success'>('phone')
  const [phone, setPhone] = useState('')
  const [channel, setChannel] = useState<'sms' | 'whatsapp'>('sms')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (resendIn <= 0) return
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [resendIn])

  const fullPhone = toMauritanianPhone(phone)

  function apiErrorMessage(err: unknown) {
    if (!(err instanceof ApiError)) return t.errors.generic
    switch (err.code) {
      case 'network':
        return t.errors.network
      case 'phone_unknown':
        return t.forgot.phoneUnknown
      case 'too_many':
        return t.errors.tooMany
      case 'invalid_phone':
        return t.errors.invalidPhone
      case 'code_invalid':
        return t.errors.codeInvalid
      case 'code_expired':
        return t.errors.codeExpired
      case 'sms_unavailable':
        return t.errors.smsUnavailable
      default:
        return t.errors.generic
    }
  }

  async function sendCode() {
    if (!fullPhone) {
      setError(t.errors.invalidPhone)
      return
    }
    setError(null)
    setLoading(true)
    try {
      await post('/api/password/send', { phone: fullPhone, language: lang, channel })
      setCode('')
      setResendIn(RESEND_SECONDS)
      setStep('code')
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault()
    if (loading || !fullPhone || code.length !== 6) return
    if (password.length < 8) {
      setError(t.errors.passwordTooShort)
      return
    }
    setError(null)
    setLoading(true)
    try {
      await post('/api/password/reset', { phone: fullPhone, code, channel, password })
      setStep('success')
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const errorBox = error && (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
      {error}
    </p>
  )

  return (
    <AppShell>
      <AuthTopBar
        onBack={() => (step === 'code' ? setStep('phone') : router.push('/login'))}
      />

      {step === 'phone' && (
        <>
          <header className="mt-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coral/15 text-coral">
              <KeyRound className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-balance font-display text-3xl font-semibold text-foreground">
              {t.forgot.title}
            </h1>
            <p className="mt-2 max-w-[20rem] text-pretty text-sm leading-relaxed text-muted-foreground">
              {t.forgot.subtitle}
            </p>
          </header>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!loading) sendCode()
            }}
            noValidate
            className="mt-8 flex flex-1 flex-col gap-5"
          >
            <Field
              label={t.login.phoneLabel}
              icon={<Phone className="h-5 w-5" />}
              prefix="+222"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="42 00 00 00"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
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
            </fieldset>

            {errorBox}

            <div className="mt-auto pt-4">
              <Button
                type="submit"
                size="lg"
                disabled={loading || !phone}
                aria-busy={loading}
                className="h-14 w-full rounded-2xl bg-coral text-base font-semibold text-primary-foreground hover:bg-coral/90 disabled:opacity-60"
              >
                {loading && <Loader2 className="mr-1 h-5 w-5 animate-spin" aria-hidden="true" />}
                {t.forgot.sendCode}
              </Button>
            </div>
          </form>
        </>
      )}

      {step === 'code' && (
        <>
          <header className="mt-8">
            <h1 className="text-balance font-display text-3xl font-semibold text-foreground">
              {t.forgot.titleCode}
            </h1>
            <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
              {channel === 'whatsapp' ? t.register.subtitleOtpWhatsapp : t.register.subtitleOtp}{' '}
              <span dir="ltr" className="font-semibold text-foreground">
                {fullPhone}
              </span>
            </p>
          </header>

          <form onSubmit={handleReset} noValidate className="mt-8 flex flex-1 flex-col gap-5">
            <div dir="ltr">
              <OtpInput value={code} onChange={setCode} />
            </div>

            <button
              type="button"
              onClick={sendCode}
              disabled={loading || resendIn > 0}
              className="min-h-11 self-center text-sm font-semibold text-coral underline-offset-4 hover:underline disabled:text-muted-foreground disabled:no-underline"
            >
              {resendIn > 0 ? `${t.login.resendIn} ${resendIn} s` : t.login.resend}
            </button>

            <Field
              label={t.forgot.newPasswordLabel}
              icon={<Lock className="h-5 w-5" />}
              type="password"
              placeholder={t.forgot.newPasswordPlaceholder}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              maxLength={128}
              required
            />

            {errorBox}

            <div className="mt-auto pt-4">
              <Button
                type="submit"
                size="lg"
                disabled={loading || code.length !== 6 || !password}
                aria-busy={loading}
                className="h-14 w-full rounded-2xl bg-coral text-base font-semibold text-primary-foreground hover:bg-coral/90 disabled:opacity-60"
              >
                {loading && <Loader2 className="mr-1 h-5 w-5 animate-spin" aria-hidden="true" />}
                {t.forgot.submit}
              </Button>
            </div>
          </form>
        </>
      )}

      {step === 'success' && (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-success text-primary-foreground">
            <CheckCircle2 className="h-12 w-12" strokeWidth={2.4} />
          </span>
          <h1 className="mt-8 text-balance font-display text-3xl font-semibold text-foreground">
            {t.forgot.successTitle}
          </h1>
          <p className="mt-2 text-pretty text-base leading-relaxed text-muted-foreground">
            {t.forgot.successSubtitle}
          </p>
          <Button
            size="lg"
            onClick={() => router.replace('/login')}
            className="mt-10 h-14 w-full rounded-2xl bg-coral text-base font-semibold text-primary-foreground hover:bg-coral/90"
          >
            {t.common.login}
          </Button>
        </div>
      )}
    </AppShell>
  )
}
