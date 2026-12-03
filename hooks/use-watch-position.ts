'use client'

import { useEffect, useRef, useState } from 'react'
import { distanceMeters } from '@/lib/geo'

export type GeoPoint = { lat: number; lng: number; accuracy: number }
export type GeoState = 'pending' | 'ok' | 'denied' | 'unavailable'

/**
 * Suit la position GPS en continu. `onSignificantMove` n'est appele que
 * si l'on a bouge d'au moins `minMeters` ou apres `minIntervalMs`, pour
 * limiter les envois au serveur et la batterie.
 */
export function useWatchPosition({
  enabled = true,
  onSignificantMove,
  minMeters = 15,
  minIntervalMs = 8000,
}: {
  enabled?: boolean
  onSignificantMove?: (p: GeoPoint) => void
  minMeters?: number
  minIntervalMs?: number
} = {}) {
  const [position, setPosition] = useState<GeoPoint | null>(null)
  const [state, setState] = useState<GeoState>('pending')
  const [attempt, setAttempt] = useState(0)
  const [highAccuracy, setHighAccuracy] = useState(true)
  const last = useRef<{ p: GeoPoint; t: number } | null>(null)
  const callback = useRef(onSignificantMove)
  callback.current = onSignificantMove

  useEffect(() => {
    if (!enabled) return
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setState('unavailable')
      return
    }
    setState('pending')
    const id = navigator.geolocation.watchPosition(
      (raw) => {
        const p = {
          lat: raw.coords.latitude,
          lng: raw.coords.longitude,
          accuracy: Math.round(raw.coords.accuracy),
        }
        setPosition(p)
        setState('ok')
        const prev = last.current
        const now = Date.now()
        if (
          !prev ||
          distanceMeters(prev.p, p) >= minMeters ||
          now - prev.t >= minIntervalMs
        ) {
          last.current = { p, t: now }
          callback.current?.(p)
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setState('denied')
          return
        }
        // Indoors the precise GPS often times out; fall back to Wi-Fi/cell positioning.
        if (highAccuracy) {
          setHighAccuracy(false)
          return
        }
        setState('unavailable')
      },
      { enableHighAccuracy: highAccuracy, maximumAge: 5000, timeout: 15000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [enabled, minMeters, minIntervalMs, attempt, highAccuracy])

  return {
    position,
    state,
    retry: () => {
      setHighAccuracy(true)
      setAttempt((n) => n + 1)
    },
  }
}
