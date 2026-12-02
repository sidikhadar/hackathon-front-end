import { EMERGENCY_TYPES } from '@/lib/emergencies'
import type { Lang } from '@/lib/i18n'

export function getEmergency(id: string) {
  return EMERGENCY_TYPES.find((e) => e.id === id) ?? EMERGENCY_TYPES[5]
}

export function emergencyLabel(id: string, lang: Lang) {
  const e = getEmergency(id)
  return lang === 'ar' ? e.labelAr : e.label
}

/** « il y a 3 min » / « منذ 3 دقائق » */
export function timeAgo(iso: string, lang: Lang) {
  const diffS = Math.round((new Date(iso).getTime() - Date.now()) / 1000)
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  const abs = Math.abs(diffS)
  if (abs < 60) return rtf.format(Math.round(diffS), 'second')
  if (abs < 3600) return rtf.format(Math.round(diffS / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diffS / 3600), 'hour')
  return rtf.format(Math.round(diffS / 86400), 'day')
}

/** Telephone international -> affichage lisible (+222 42 00 00 00). */
export function formatPhone(phone: string) {
  const m = phone.match(/^\+222(\d{2})(\d{2})(\d{2})(\d{2})$/)
  return m ? `+222 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone
}

/** Estimation a pied (~80 m/min), minimum 1 min. */
export function etaMinutes(meters: number) {
  return Math.max(1, Math.round(meters / 80))
}
