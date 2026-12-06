'use client'

import { useState } from 'react'
import { BellRing, HeartHandshake, MapPin, ShieldCheck } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { BrandLogo } from '@/components/brand-logo'
import { LanguageSwitcher } from '@/components/language-switcher'
import WelcomePage from '@/components/welcome-page'
import { useLanguage } from '@/lib/i18n'

const content = {
  fr: {
    skip: 'Passer',
    next: 'Suivant',
    start: 'Commencer',
    step: 'Étape',
    of: 'sur',
    note: 'En cas de danger immédiat, contactez aussi les services d’urgence.',
    slides: [
      { title: 'Ensemble, plus proches', description: 'Rijal Lghayth vous relie aux personnes de votre quartier pour vous entraider quand cela compte.' },
      { title: 'Demandez de l’aide', description: 'En cas d’urgence, choisissez votre situation et envoyez une alerte aux voisins proches.' },
      { title: 'Répondez présent', description: 'Recevez les alertes à proximité et indiquez si vous pouvez aider. Activez la localisation et les notifications selon vos besoins.' },
    ],
  },
  ar: {
    skip: 'تخطي',
    next: 'التالي',
    start: 'ابدأ',
    step: 'الخطوة',
    of: 'من',
    note: 'في حالة الخطر المباشر، اتصل أيضاً بخدمات الطوارئ.',
    slides: [
      { title: 'معاً، أقرب لبعضنا', description: 'يربطك رجال الغيث بأشخاص من حيك للتعاون وتقديم المساعدة عند الحاجة.' },
      { title: 'اطلب المساعدة', description: 'في حالة الطوارئ، اختر نوع الحالة وأرسل تنبيهاً إلى الجيران القريبين.' },
      { title: 'كن عوناً لجيرانك', description: 'استقبل التنبيهات القريبة وأخبر الآخرين إذا كنت تستطيع المساعدة. فعّل الموقع والإشعارات حسب حاجتك.' },
    ],
  },
} as const

const icons = [HeartHandshake, BellRing, MapPin]

export function Onboarding({ seen }: { seen: boolean }) {
  const { lang } = useLanguage()
  const [finished, setFinished] = useState(seen)
  const [step, setStep] = useState(0)
  const copy = content[lang]
  const Icon = icons[step]

  function finish() {
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `rl-intro=1; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
    setFinished(true)
  }

  if (finished) return <WelcomePage />

  return (
    <AppShell>
      <div className="flex w-full items-center justify-between gap-3">
        <LanguageSwitcher />
        <button type="button" onClick={finish} className="min-h-11 rounded-full px-4 text-sm font-semibold text-muted-foreground hover:text-foreground">
          {copy.skip}
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-5 py-5 text-center">
        <BrandLogo size={125} priority />
        <div className="flex w-full flex-col items-center gap-4 rounded-3xl border border-border bg-card p-6">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-coral/15 text-coral">
            <Icon className="h-8 w-8" aria-hidden="true" />
          </span>
          <div aria-live="polite" className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-coral">{`${copy.step} ${step + 1} ${copy.of} ${copy.slides.length}`}</p>
            <h1 className="font-display text-3xl font-semibold text-foreground text-balance">{copy.slides[step].title}</h1>
            <p className="text-base leading-relaxed text-muted-foreground text-pretty">{copy.slides[step].description}</p>
          </div>
        </div>
        <div aria-hidden="true" className="flex items-center justify-center gap-2">
          {copy.slides.map((slide, index) => (
            <span key={slide.title} className={index === step ? 'h-2 w-7 rounded-full bg-coral' : 'h-2 w-2 rounded-full bg-muted-foreground/40'} />
          ))}
        </div>
      </div>

      <div className="flex w-full flex-col gap-4">
        <button type="button" onClick={() => step === copy.slides.length - 1 ? finish() : setStep(step + 1)} className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-coral px-5 text-base font-semibold text-primary-foreground transition-colors hover:bg-coral/90">
          {step === copy.slides.length - 1 ? copy.start : copy.next}
        </button>
        <p className="flex items-start justify-center gap-2 text-center text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          {copy.note}
        </p>
      </div>
    </AppShell>
  )
}
