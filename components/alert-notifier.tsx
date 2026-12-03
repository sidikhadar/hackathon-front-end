'use client'

import { useEffect, useRef, useState } from 'react'
import { BellRing, BellOff, Check } from 'lucide-react'
import { useLanguage } from '@/lib/i18n'

type PushState = 'loading' | 'unsupported' | 'ios-install' | 'default' | 'granted' | 'denied'

let audioCtx: AudioContext | null = null

function getAudio() {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    audioCtx = new Ctx()
  }
  return audioCtx
}

/** Petite sirene a deux tons (~1,6 s) jouee quand une alerte arrive. */
export function playAlertSound() {
  const ctx = getAudio()
  if (!ctx) return
  if (ctx.state === 'suspended') void ctx.resume()
  const now = ctx.currentTime
  const gain = ctx.createGain()
  gain.connect(ctx.destination)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.35, now + 0.05)
  gain.gain.setValueAtTime(0.35, now + 1.5)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.65)
  const osc = ctx.createOscillator()
  osc.type = 'square'
  for (let i = 0; i < 4; i++) {
    osc.frequency.setValueAtTime(i % 2 === 0 ? 880 : 660, now + i * 0.4)
  }
  osc.connect(gain)
  osc.start(now)
  osc.stop(now + 1.7)
  navigator.vibrate?.([400, 150, 400, 150, 800])
}

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

function detectState(): PushState {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return ios && !standalone ? 'ios-install' : 'unsupported'
  }
  return Notification.permission as PushState
}

async function subscribe() {
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  const res = await fetch('/api/push', { cache: 'no-store' })
  if (!res.ok) throw new Error('key')
  const { publicKey } = (await res.json()) as { publicKey: string }
  const existing = await reg.pushManager.getSubscription()
  const sub =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }))
  await fetch('/api/push', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(sub.toJSON()),
  })
}

/**
 * Active les notifications push et joue un son quand une nouvelle alerte
 * de voisin apparait pendant que l'app est ouverte.
 */
export function AlertNotifier({ alertIds }: { alertIds: number[] | undefined }) {
  const { t } = useLanguage()
  const [state, setState] = useState<PushState>('loading')
  const [busy, setBusy] = useState(false)
  const seen = useRef<Set<number> | null>(null)

  useEffect(() => {
    const s = detectState()
    setState(s)
    if (s === 'granted') subscribe().catch(() => {})

    const unlock = () => {
      const ctx = getAudio()
      if (ctx?.state === 'suspended') void ctx.resume()
    }
    window.addEventListener('pointerdown', unlock, { once: true })

    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === 'alert-push') playAlertSound()
    }
    navigator.serviceWorker?.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      navigator.serviceWorker?.removeEventListener('message', onMessage)
    }
  }, [])

  useEffect(() => {
    if (!alertIds) return
    if (seen.current === null) {
      seen.current = new Set(alertIds)
      return
    }
    const fresh = alertIds.filter((id) => !seen.current!.has(id))
    alertIds.forEach((id) => seen.current!.add(id))
    if (fresh.length > 0) playAlertSound()
  }, [alertIds])

  const enable = async () => {
    setBusy(true)
    getAudio()?.resume()
    try {
      const perm = await Notification.requestPermission()
      setState(perm as PushState)
      if (perm === 'granted') {
        await subscribe()
        playAlertSound()
      }
    } catch {
      setState(detectState())
    } finally {
      setBusy(false)
    }
  }

  const runTest = async () => {
    playAlertSound()
    setBusy(true)
    try {
      await subscribe()
      await fetch('/api/push/test', { method: 'POST' })
    } catch {
      // Le son a deja ete joue ; la notification systeme est un bonus.
    } finally {
      setBusy(false)
    }
  }

  if (state === 'loading' || state === 'unsupported') return null

  if (state === 'granted') {
    return (
      <div className="flex w-full items-center gap-2 rounded-xl bg-success/10 px-3.5 py-2.5 text-sm text-success">
        <Check className="h-4 w-4 shrink-0" aria-hidden />
        <span className="flex-1">{t.home.notifOn}</span>
        <button
          type="button"
          onClick={runTest}
          disabled={busy}
          className="min-h-11 rounded-lg px-2 text-xs font-medium underline underline-offset-2 disabled:opacity-60"
        >
          {t.home.notifTest}
        </button>
      </div>
    )
  }

  if (state === 'denied' || state === 'ios-install') {
    return (
      <div className="flex w-full items-start gap-2 rounded-xl bg-muted px-3.5 py-3 text-sm text-muted-foreground">
        <BellOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p className="leading-relaxed">
          {state === 'denied' ? t.home.notifDenied : t.home.notifIos}
        </p>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={enable}
      disabled={busy}
      className="card-premium flex min-h-14 w-full items-center gap-3 p-3.5 text-start disabled:opacity-60"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-coral/15 text-coral">
        <BellRing className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-sm font-semibold text-foreground">{t.home.notifEnable}</span>
        <span className="block text-xs text-muted-foreground">{t.home.notifSub}</span>
      </span>
    </button>
  )
}
