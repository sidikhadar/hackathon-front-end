'use client'

/**
 * CARTE TEMPS REEL (Leaflet + tuiles OpenStreetMap/CARTO).
 * Victime en corail, aidants en vert, "vous" en bleu.
 * Charge en ssr:false car Leaflet a besoin de `window`.
 */

import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Circle, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { DEFAULT_CENTER } from '@/lib/geo'

type Point = { lat: number; lng: number }
export type MapHelper = Point & { id: string; arrived?: boolean }

const pulseIcon = (variant: 'victim' | 'you', size: number) =>
  L.divIcon({
    className: '',
    html: `<div class="rl-pin rl-pin--${variant}"><span class="rl-pin__pulse"></span><span class="rl-pin__core"></span></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })

const victimIcon = pulseIcon('victim', 28)
const youIcon = pulseIcon('you', 26)
const helperIcon = (arrived: boolean) =>
  L.divIcon({
    className: '',
    html: `<div class="rl-pin rl-pin--neighbor ${arrived ? 'is-active' : 'is-idle'}"><span class="rl-pin__core"></span></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })

/**
 * Recadre la carte quand un point apparait ou disparait, mais pas a chaque
 * deplacement, pour ne pas gener l'utilisateur qui explore la carte.
 */
function FitToPoints({ points }: { points: Point[] }) {
  const map = useMap()
  const lastCount = useRef(-1)
  useEffect(() => {
    if (points.length === lastCount.current) return
    lastCount.current = points.length
    if (points.length === 0) return
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 16, { animate: true })
      return
    }
    map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), {
      // Extra bottom room so overlay badges never cover a marker.
      paddingTopLeft: [48, 48],
      paddingBottomRight: [48, 96],
      maxZoom: 17,
      animate: true,
    })
  }, [points, map])
  return null
}

export default function LiveMap({
  victim,
  helpers = [],
  you,
}: {
  victim: Point | null
  helpers?: MapHelper[]
  you?: Point | null
}) {
  const start = victim ?? you ?? DEFAULT_CENTER
  const points: Point[] = [
    ...(victim ? [victim] : []),
    ...helpers,
    ...(you ? [you] : []),
  ]

  return (
    <MapContainer
      center={[start.lat, start.lng]}
      zoom={16}
      zoomControl={false}
      className="h-full w-full"
      style={{ background: '#0c1424' }}
    >
      <TileLayer
  url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  className="rl-dark-tiles"
  maxZoom={19}
      />

      {victim && (
        <>
          <Circle
            center={[victim.lat, victim.lng]}
            radius={220}
            pathOptions={{
              color: '#ff6b4a',
              fillColor: '#ff6b4a',
              fillOpacity: 0.08,
              weight: 1,
            }}
          />
          <Marker position={[victim.lat, victim.lng]} icon={victimIcon} />
        </>
      )}

      {helpers.map((h) => (
        <Marker
          key={h.id}
          position={[h.lat, h.lng]}
          icon={helperIcon(!!h.arrived)}
        />
      ))}

      {you && <Marker position={[you.lat, you.lng]} icon={youIcon} />}

      <FitToPoints points={points} />
    </MapContainer>
  )
}
