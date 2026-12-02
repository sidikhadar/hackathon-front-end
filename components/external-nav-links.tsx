'use client'

import { useLanguage } from '@/lib/i18n'

type Props = {
  lat: number
  lng: number
  className?: string
}

export function ExternalNavLinks({ lat, lng, className = '' }: Props) {
  const { t } = useLanguage()
  const dest = `${lat.toFixed(6)},${lng.toFixed(6)}`

  const links = [
    {
      href: `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=walking`,
      label: t.responder.openGoogleMaps,
      icon: '/icons/google-maps.png',
    },
    {
      href: `https://maps.apple.com/?daddr=${dest}&dirflg=w`,
      label: t.responder.openAppleMaps,
      icon: '/icons/apple-maps.png',
    },
  ]

  return (
    <div className={`absolute end-3 top-3 z-[500] flex gap-2 ${className}`}>
      {links.map((link) => (
        <a
          key={link.href}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={link.label}
          title={link.label}
          className="block h-11 w-11 overflow-hidden rounded-[11px] shadow-lg ring-1 ring-black/20 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <img
            src={link.icon}
            alt=""
            aria-hidden="true"
            width={44}
            height={44}
            className="h-full w-full scale-[1.04] object-cover"
          />
        </a>
      ))}
    </div>
  )
}
