'use client'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code)
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
      cache: 'no-store',
    })
  } catch {
    throw new ApiError(0, 'network')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.href = '/login'
    }
    throw new ApiError(res.status, data?.error ?? 'error')
  }
  return data as T
}

export const fetcher = <T>(url: string) => request<T>(url)

export function post<T>(url: string, body?: unknown) {
  return request<T>(url, {
    method: 'POST',
    body: JSON.stringify(body ?? {}),
  })
}

export function del<T>(url: string) {
  return request<T>(url, { method: 'DELETE' })
}

export function patch<T>(url: string, body: unknown) {
  return request<T>(url, { method: 'PATCH', body: JSON.stringify(body) })
}

/** Saisie locale (8 chiffres) -> format international mauritanien. */
export function toMauritanianPhone(local: string) {
  const digits = local.replace(/\D/g, '').replace(/^222(?=\d{8}$)/, '')
  return digits.length === 8 ? `+222${digits}` : null
}

/** Position GPS actuelle, ou null si refusee / indisponible. */
export function getCurrentPosition(timeout = 10000) {
  return new Promise<{ lat: number; lng: number; accuracy: number } | null>(
    (resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve(null)
        return
      }
      navigator.geolocation.getCurrentPosition(
        (p) =>
          resolve({
            lat: p.coords.latitude,
            lng: p.coords.longitude,
            accuracy: p.coords.accuracy,
          }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout, maximumAge: 15000 },
      )
    },
  )
}
