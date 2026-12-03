'use client'

import { useEffect, useRef, useState } from 'react'

export type PushState = 'loading' | 'unsupported' | 'ios-install' | 'default' | 'granted' | 'denied'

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
  const seen = useRef<Set<number> | null>(null)

  useEffect(() => {
    if (detectState() === 'granted') subscribe().catch(() => {})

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

  return null
}

async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration('/sw.js')
  return (await reg?.pushManager.getSubscription()) ?? null
}

/** Permission des notifications, utilisee dans Parametres. Le son est joue des l'activation pour tester. */
export function usePushPermission() {
  const [state, setState] = useState<PushState>('loading')
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const s = detectState()
    setState(s)
    if (s === 'granted') {
      currentSubscription()
        .then((sub) => setOn(sub !== null))
        .catch(() => setOn(false))
    }
  }, [])

  const enable = async () => {
    getAudio()?.resume()
    playAlertSound()
    // Browsers block the permission prompt inside an embedded preview, so open the app in its own tab.
    if (window.self !== window.top) {
      window.open(window.location.href, '_blank', 'noopener')
      return
    }
    setBusy(true)
    try {
      const perm =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission()
      setState(perm as PushState)
      if (perm === 'granted') {
        await subscribe()
        setOn(true)
      }
    } catch {
      setState(detectState())
    } finally {
      setBusy(false)
    }
  }

  const disable = async () => {
    setBusy(true)
    try {
      const sub = await currentSubscription()
      if (sub) {
        await fetch('/api/push', {
          method: 'DELETE',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        })
        await sub.unsubscribe()
      }
    } catch {
      // ignore: the toggle still reflects the user's choice
    } finally {
      setOn(false)
      setBusy(false)
    }
  }

  const toggle = () => {
    if (busy) return
    void (on ? disable() : enable())
  }

  return { state, on, busy, toggle, enable }
}
