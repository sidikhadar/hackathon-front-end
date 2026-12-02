/** Distance en metres entre deux points GPS (formule de haversine). */
export function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
) {
  const R = 6_371_000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(h)))
}

/** Rayon dans lequel un voisin voit une alerte. */
export const NEARBY_RADIUS_M = 5000

/** Position par defaut (Nouakchott) quand le GPS est indisponible. */
export const DEFAULT_CENTER = { lat: 18.0858, lng: -15.9785 }

export function formatDistance(m: number | null | undefined) {
  if (m == null) return null
  return m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`
}
