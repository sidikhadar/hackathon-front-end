'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Ban, Flag, Loader2, Phone, Trash2, Undo2 } from 'lucide-react'
import { useLanguage } from '@/lib/i18n'
import { del, fetcher, patch } from '@/lib/api-client'
import { emergencyLabel } from '@/lib/format'
import type { AdminReport, AdminUser } from '@/lib/server/moderation'

type Data = { users: AdminUser[]; reports: AdminReport[] }

function formatDate(iso: string, lang: string) {
  return new Date(iso).toLocaleString(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function UserRow({ u, onChange }: { u: AdminUser; onChange: () => void }) {
  const { lang } = useLanguage()
  const ar = lang === 'ar'
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const isAdmin = u.role === 'admin'

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    try {
      await fn()
      onChange()
    } catch {
      window.alert(ar ? 'فشلت العملية.' : 'L’action a échoué.')
    } finally {
      setBusy(false)
      setConfirmDelete(false)
    }
  }

  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{u.name}</p>
          {u.phone && (
            <a
              href={`tel:${u.phone}`}
              dir="ltr"
              className="inline-flex min-h-9 items-center gap-1.5 font-mono text-sm text-muted-foreground"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              {u.phone}
            </a>
          )}
          {u.neighborhood && (
            <p className="text-xs text-muted-foreground">{u.neighborhood}</p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {isAdmin && (
            <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-medium text-success">
              Admin
            </span>
          )}
          {u.banned && (
            <span className="rounded-full bg-coral/15 px-2.5 py-0.5 text-xs font-medium text-coral">
              {ar ? 'محظور' : 'Banni'}
            </span>
          )}
          {u.reports > 0 && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Flag className="h-3 w-3" aria-hidden="true" />
              {u.reports}
            </span>
          )}
        </div>
      </div>

      {!isAdmin &&
        (confirmDelete ? (
          <div className="mt-3 flex flex-col gap-2 rounded-xl bg-coral/10 p-3">
            <p className="text-sm text-foreground">
              {ar
                ? `حذف حساب ${u.name} نهائيًا؟`
                : `Supprimer définitivement le compte de ${u.name} ?`}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={busy}
                className="min-h-11 flex-1 rounded-xl border border-border text-sm font-semibold text-foreground"
              >
                {ar ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="button"
                onClick={() => run(() => del(`/api/admin/users/${u.id}`))}
                disabled={busy}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-coral text-sm font-semibold text-primary-foreground"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {ar ? 'حذف' : 'Supprimer'}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() =>
                run(() => patch(`/api/admin/users/${u.id}`, { banned: !u.banned }))
              }
              disabled={busy}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold text-foreground"
            >
              {u.banned ? (
                <Undo2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Ban className="h-4 w-4" aria-hidden="true" />
              )}
              {u.banned ? (ar ? 'رفع الحظر' : 'Débannir') : ar ? 'حظر' : 'Bannir'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-coral/40 text-sm font-semibold text-coral"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {ar ? 'حذف' : 'Supprimer'}
            </button>
          </div>
        ))}
    </li>
  )
}

export function AdminModeration({ view, search }: { view: 'reports' | 'users'; search: string }) {
  const { lang } = useLanguage()
  const ar = lang === 'ar'
  const { data, isLoading, mutate } = useSWR<Data>('/api/admin/users', fetcher, {
    refreshInterval: 20000,
  })

  if (isLoading || !data) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-7 w-7 animate-spin text-coral" />
      </div>
    )
  }

  const query = search.trim().toLocaleLowerCase().replace(/^#/, '')
  const matches = (...values: (string | number | null)[]) =>
    values.some((value) => String(value ?? '').toLocaleLowerCase().includes(query))

  if (view === 'reports') {
    const reports = data.reports.filter((r) =>
      matches(r.alertId, r.reportedName, r.reportedPhone, r.reporterName),
    )
    if (reports.length === 0) {
      return (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          {query ? (ar ? 'لا توجد نتائج.' : 'Aucun résultat pour cette recherche.') : (ar ? 'لا توجد بلاغات.' : 'Aucun signalement.')}
        </p>
      )
    }
    return (
      <ul className="mt-6 flex flex-col gap-3 pb-6">
        {reports.map((r) => (
          <li key={r.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {r.reportedName}
                  {r.reportedBanned && (
                    <span className="ms-2 rounded-full bg-coral/15 px-2 py-0.5 text-xs font-medium text-coral">
                      {ar ? 'محظور' : 'Banni'}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {emergencyLabel(r.alertType, lang)} · #{r.alertId}
                </p>
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatDate(r.createdAt, lang)}
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {ar ? 'أبلغ عنه: ' : 'Signalé par : '}
              <span className="text-foreground">{r.reporterName}</span>
            </p>
            {r.reason && (
              <p className="mt-2 rounded-xl bg-secondary/60 p-3 text-sm leading-relaxed text-foreground">
                {r.reason}
              </p>
            )}
          </li>
        ))}
      </ul>
    )
  }

  const users = data.users.filter((u) => matches(u.name, u.phone))
  if (users.length === 0) {
    return (
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {query ? (ar ? 'لا توجد نتائج.' : 'Aucun résultat pour cette recherche.') : (ar ? 'لا توجد حسابات.' : 'Aucun compte.')}
      </p>
    )
  }

  return (
    <ul className="mt-6 flex flex-col gap-3 pb-6">
      {users.map((u) => (
        <UserRow key={u.id} u={u} onChange={() => mutate()} />
      ))}
    </ul>
  )
}
