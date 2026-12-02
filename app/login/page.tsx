/* ============================================================================
   app/login/page.tsx — ECRAN CONNEXION
   ----------------------------------------------------------------------------
   Telephone + mot de passe, verifies par le serveur (Better Auth).
   Connexion reussie -> accueil connecte /home.
   ============================================================================ */

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AlertCircle, Info, Loader2, Lock, Phone, ShieldCheck } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { AuthTopBar } from '@/components/auth-topbar'
import { Field } from '@/components/field'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'
import { toMauritanianPhone } from '@/lib/api-client'
import { phoneToEmail } from '@/lib/phone'
import { useLanguage } from '@/lib/i18n'

export default function LoginPage() {
  const router = useRouter()
  const { t } = useLanguage()

  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showForgot, setShowForgot] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading) return
    setError(null)

    const full = toMauritanianPhone(phone)
    if (!full) {
      setError(t.errors.invalidPhone)
      return
    }

    setLoading(true)
    try {
      const { error: authError } = await authClient.signIn.email({
        email: phoneToEmail(full),
        password,
      })
      if (authError) {
        setError(
          authError.status === 429 ? t.errors.tooMany : t.errors.invalidCredentials,
        )
        setLoading(false)
        return
      }
      router.replace('/home')
      router.refresh()
    } catch {
      setError(t.errors.network)
      setLoading(false)
    }
  }

  return (
    <AppShell>
      <AuthTopBar onBack={() => router.push('/')} />

      <header className="mt-8">
        <h1 className="text-balance font-display text-3xl font-semibold text-foreground">
          {t.login.titlePhone}
        </h1>
        <p className="mt-2 max-w-[20rem] text-pretty text-sm leading-relaxed text-muted-foreground">
          {t.login.subtitlePhone}
        </p>
      </header>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-1 flex-col" noValidate>
        <div className="flex flex-col gap-5">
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

          <div className="flex flex-col gap-2">
            <Field
              label={t.login.passwordLabel}
              icon={<Lock className="h-5 w-5" />}
              type="password"
              placeholder={t.login.passwordPlaceholder}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={128}
              required
            />
            <button
              type="button"
              onClick={() => setShowForgot((v) => !v)}
              aria-expanded={showForgot}
              className="flex min-h-11 items-center self-end text-sm font-medium text-coral underline-offset-4 hover:underline"
            >
              {t.login.forgot}
            </button>
            {showForgot && (
              <p className="flex items-start gap-2 rounded-2xl bg-secondary/60 p-3 text-sm text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {t.errors.forgotInfo}
              </p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
              {error}
            </p>
          )}
        </div>

        <div className="mt-auto flex flex-col gap-4 pt-8">
          <Button
            type="submit"
            size="lg"
            disabled={loading || !phone || !password}
            aria-busy={loading}
            className="h-14 rounded-2xl bg-coral text-base font-semibold text-primary-foreground hover:bg-coral/90 disabled:opacity-60"
          >
            {loading && <Loader2 className="mr-1 h-5 w-5 animate-spin" aria-hidden="true" />}
            {t.common.login}
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            {t.login.noAccount}{' '}
            <Link
              href="/register"
              className="font-semibold text-coral underline-offset-4 hover:underline"
            >
              {t.common.register}
            </Link>
          </p>
        </div>
      </form>

      <footer className="mt-6 flex justify-center">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-success" />
          {t.welcome.secure}
        </p>
      </footer>
    </AppShell>
  )
}
