'use client'

import { useState } from 'react'
import { Flag, Loader2 } from 'lucide-react'
import { useLanguage } from '@/lib/i18n'
import { ApiError, post } from '@/lib/api-client'

type State = 'idle' | 'confirm' | 'sending' | 'done' | 'already'

export function ReportAlertButton({ alertId }: { alertId: number }) {
  const { lang } = useLanguage()
  const ar = lang === 'ar'
  const [state, setState] = useState<State>('idle')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function send() {
    setState('sending')
    setError(null)
    try {
      await post(`/api/alerts/${alertId}/report`, { reason: reason.trim() || null })
      setState('done')
    } catch (err) {
      if (err instanceof ApiError && err.code === 'already_reported') {
        setState('already')
        return
      }
      setError(ar ? 'تعذر إرسال البلاغ.' : 'Impossible d’envoyer le signalement.')
      setState('confirm')
    }
  }

  if (state === 'done' || state === 'already') {
    return (
      <p className="mt-4 rounded-2xl border border-border bg-card px-4 py-3 text-center text-sm text-muted-foreground">
        {state === 'done'
          ? ar
            ? 'شكرًا، تم إرسال البلاغ إلى الإدارة.'
            : 'Merci, le signalement a été envoyé à l’administration.'
          : ar
            ? 'لقد أبلغت عن هذا التنبيه بالفعل.'
            : 'Vous avez déjà signalé cette alerte.'}
      </p>
    )
  }

  if (state === 'idle') {
    return (
      <button
        type="button"
        onClick={() => setState('confirm')}
        className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <Flag className="h-4 w-4" aria-hidden="true" />
        {ar ? 'الإبلاغ عن تنبيه كاذب' : 'Signaler une fausse alerte'}
      </button>
    )
  }

  return (
    <section
      aria-labelledby="report-title"
      className="mt-4 flex flex-col gap-3 rounded-3xl border border-coral/40 bg-card p-4"
    >
      <h2 id="report-title" className="font-display text-base font-semibold text-foreground">
        {ar ? 'هل هذا التنبيه كاذب؟' : 'Cette alerte est fausse ?'}
      </h2>
      <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
        {ar
          ? 'سيتم إرسال البلاغ إلى الإدارة. الحسابات التي تتلقى عدة بلاغات يتم حظرها تلقائيًا.'
          : 'Le signalement est envoyé à l’administration. Un compte signalé par plusieurs personnes est banni automatiquement.'}
      </p>
      <label className="sr-only" htmlFor="report-reason">
        {ar ? 'السبب' : 'Raison'}
      </label>
      <textarea
        id="report-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={300}
        rows={2}
        placeholder={ar ? 'السبب (اختياري)' : 'Raison (facultatif)'}
        className="w-full resize-none rounded-2xl border border-border bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-coral"
      />
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setState('idle')}
          disabled={state === 'sending'}
          className="min-h-12 flex-1 rounded-2xl border border-border text-sm font-semibold text-foreground"
        >
          {ar ? 'إلغاء' : 'Annuler'}
        </button>
        <button
          type="button"
          onClick={send}
          disabled={state === 'sending'}
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-coral text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {state === 'sending' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {ar ? 'تأكيد البلاغ' : 'Confirmer'}
        </button>
      </div>
    </section>
  )
}
