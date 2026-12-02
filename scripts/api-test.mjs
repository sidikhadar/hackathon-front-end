// Test de bout en bout de l'API (auth, autorisation, validation, alertes).
// Usage : node scripts/api-test.mjs   (BASE=http://localhost:3000 par defaut)
// Cree des comptes de test aleatoires a chaque execution.
const BASE = process.env.BASE || 'http://localhost:3000'
let pass = 0
let fail = 0
const check = (name, cond, extra = '') => {
  if (cond) {
    pass++
    console.log('PASS', name)
  } else {
    fail++
    console.log('FAIL', name, extra)
  }
}

function client() {
  let cookie = ''
  return async (path, { method = 'GET', body } = {}) => {
    const res = await fetch(BASE + path, {
      method,
      headers: {
        'content-type': 'application/json',
        origin: BASE,
        ...(cookie ? { cookie } : {}),
      },
      body:
        body === undefined
          ? undefined
          : typeof body === 'string'
            ? body
            : JSON.stringify(body),
      redirect: 'manual',
    })
    const set = res.headers.getSetCookie?.() ?? []
    if (set.length) {
      const jar = Object.fromEntries(
        cookie
          .split('; ')
          .filter(Boolean)
          .map((c) => c.split(/=(.*)/s).slice(0, 2)),
      )
      for (const s of set) {
        const [kv] = s.split(';')
        const [k, v] = kv.split(/=(.*)/s)
        jar[k] = v
      }
      cookie = Object.entries(jar)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}=${v}`)
        .join('; ')
    }
    let data = null
    try {
      data = await res.json()
    } catch {}
    return { status: res.status, data, headers: res.headers }
  }
}

const rnd = Math.floor(Math.random() * 1e7).toString().padStart(7, '0')
const phoneA = '+2223' + rnd
const phoneB = '+2224' + rnd
const email = (p) => p.replace(/\D/g, '') + '@tel.rijal-lghayth.app'
const A = client()
const B = client()
const anon = client()

// --- Sans session
check('anon GET /api/alerts -> 401', (await anon('/api/alerts')).status === 401)
check(
  'anon POST /api/alerts -> 401',
  (await anon('/api/alerts', { method: 'POST', body: { type: 'malaise' } })).status === 401,
)
check('anon GET /api/history -> 401', (await anon('/api/history')).status === 401)
const pr = await anon('/home')
check(
  'proxy redirige /home -> /login',
  pr.status === 307 && (pr.headers.get('location') || '').includes('/login'),
  pr.status,
)

// --- Inscription
let r = await A('/api/auth/sign-up/email', {
  method: 'POST',
  body: { name: 'Aicha Test', email: email(phoneA), password: 'motdepasse1' },
})
check('A sign-up', r.status === 200, JSON.stringify(r.data))
r = await A('/api/profile', {
  method: 'POST',
  body: {
    phone: phoneA,
    neighborhood: 'Tevragh-Zeina',
    emergencyName: 'Maman',
    emergencyPhone: '+22220000000',
  },
})
check('A create profile', r.status === 201, JSON.stringify(r.data))
r = await A('/api/profile', { method: 'POST', body: { phone: phoneA } })
check('A profil en double -> 409', r.status === 409, r.status)

r = await B('/api/auth/sign-up/email', {
  method: 'POST',
  body: { name: 'Mohamed Test', email: email(phoneB), password: 'motdepasse2' },
})
check('B sign-up', r.status === 200)
r = await B('/api/profile', { method: 'POST', body: { phone: phoneA } })
check('B usurpe le tel de A -> 400', r.status === 400, r.status)
r = await B('/api/profile', { method: 'POST', body: { phone: phoneB, neighborhood: 'Ksar' } })
check('B create profile', r.status === 201)

r = await anon('/api/auth/sign-up/email', {
  method: 'POST',
  body: { name: 'X', email: email(phoneA), password: 'autremdp12' },
})
check('re-inscription meme tel refusee', r.status >= 400, r.status)

// --- Connexion
const A2 = client()
r = await A2('/api/auth/sign-in/email', {
  method: 'POST',
  body: { email: email(phoneA), password: 'mauvais' },
})
check('mauvais mot de passe -> refuse', r.status === 401, r.status)
r = await A2('/api/auth/sign-in/email', {
  method: 'POST',
  body: { email: email(phoneA), password: 'motdepasse1' },
})
check('bon mot de passe -> ok', r.status === 200)
check('session lue apres connexion', (await A2('/api/profile')).data?.name === 'Aicha Test')

// --- Validation
check(
  'type inconnu -> 400',
  (await A('/api/alerts', { method: 'POST', body: { type: 'hack' } })).status === 400,
)
check(
  'lat hors bornes -> 400',
  (await A('/api/alerts', { method: 'POST', body: { type: 'malaise', lat: 999, lng: 0 } }))
    .status === 400,
)
check(
  'champ en trop -> 400',
  (await A('/api/alerts', { method: 'POST', body: { type: 'malaise', userId: 'x' } })).status ===
    400,
)
check(
  'json invalide -> 400',
  (await A('/api/alerts', { method: 'POST', body: '{oops' })).status === 400,
)
check(
  'position invalide -> 400',
  (await A('/api/location', { method: 'POST', body: { lat: 'a', lng: 1 } })).status === 400,
)

// --- Positions
await A('/api/location', { method: 'POST', body: { lat: 18.0858, lng: -15.9785 } })
r = await B('/api/location', { method: 'POST', body: { lat: 18.0885, lng: -15.976 } })
check('B position ok', r.status === 200)

// --- Alerte
r = await A('/api/alerts', {
  method: 'POST',
  body: { type: 'malaise', lat: 18.0858, lng: -15.9785, note: 'Malaise <script>' },
})
check('A cree alerte -> 201', r.status === 201, JSON.stringify(r.data))
const alertId = r.data?.id
r = await A('/api/alerts', { method: 'POST', body: { type: 'incendie' } })
check('2e alerte renvoie la meme (pas de doublon)', r.status === 200 && r.data.id === alertId)

r = await B('/api/alerts')
const seen = r.data?.alerts?.find((a) => a.id === alertId)
check('B voit l alerte proche', !!seen)
check(
  'distance calculee (~400 m)',
  seen && seen.distanceM > 200 && seen.distanceM < 700,
  seen?.distanceM,
)
check('B ne voit pas le tel de A dans la liste', seen && !('victimPhone' in seen))
check('nom reduit au prenom', seen?.victimName === 'Aicha')

r = await B(`/api/alerts/${alertId}`)
check('B detail avant reponse: pas de tel', r.status === 200 && r.data.victimPhone === null)

check(
  'A ne peut pas repondre a sa propre alerte',
  (await A(`/api/alerts/${alertId}/respond`, { method: 'POST', body: {} })).status === 400,
)
r = await B(`/api/alerts/${alertId}/respond`, {
  method: 'POST',
  body: { lat: 18.0885, lng: -15.976 },
})
check('B repond "j arrive"', r.status === 200, JSON.stringify(r.data))
r = await B(`/api/alerts/${alertId}`)
check('B detail apres reponse: voit le tel de A', r.data?.victimPhone === phoneA, r.data?.victimPhone)
check(
  'B ne voit pas les tel des aidants',
  r.data?.responders?.length === 1 && r.data.responders[0].phone === null,
)

r = await A(`/api/alerts/${alertId}`)
check(
  'A voit B en route',
  r.data?.responders?.[0]?.name === 'Mohamed' && r.data.responders[0].status === 'coming',
  JSON.stringify(r.data?.responders),
)
check('A voit la distance de B', r.data?.responders?.[0]?.distanceM > 0)
check('A voit le tel de B', r.data?.responders?.[0]?.phone === phoneB)

await B(`/api/alerts/${alertId}/respond`, {
  method: 'POST',
  body: { lat: 18.0859, lng: -15.9786, status: 'arrived' },
})
r = await A(`/api/alerts/${alertId}`)
check(
  'position B mise a jour + arrive',
  r.data?.responders?.[0]?.status === 'arrived' && r.data.responders[0].distanceM < 50,
  JSON.stringify(r.data?.responders?.[0]),
)

// --- Autorisation
check(
  'B ne peut pas clore l alerte de A',
  (await B(`/api/alerts/${alertId}/resolve`, { method: 'POST' })).status === 404,
)
check('id invalide -> 404', (await A('/api/alerts/abc')).status === 404)
check('id inexistant -> 404', (await A('/api/alerts/99999999')).status === 404)

// --- Cloture
check(
  'A clot son alerte',
  (await A(`/api/alerts/${alertId}/resolve`, { method: 'POST' })).status === 200,
)
r = await B('/api/alerts')
check('alerte close disparait pour B', !r.data.alerts.some((a) => a.id === alertId))
r = await B(`/api/alerts/${alertId}`)
check(
  'B (aidant) garde acces mais sans position ni tel',
  r.status === 200 && r.data.lat === null && r.data.victimPhone === null,
  JSON.stringify(r.data),
)
check(
  'B ne peut plus repondre (409)',
  (await B(`/api/alerts/${alertId}/respond`, { method: 'POST', body: {} })).status === 409,
)

// --- Tiers sans lien
const C = client()
await C('/api/auth/sign-up/email', {
  method: 'POST',
  body: { name: 'Tiers', email: email('+2225' + rnd), password: 'motdepasse3' },
})
check('tiers ne voit pas une alerte close', (await C(`/api/alerts/${alertId}`)).status === 404)

// --- Historique
r = await A('/api/history')
check(
  'historique A: victime',
  r.data?.some((h) => h.id === alertId && h.role === 'victim' && h.status === 'resolved'),
)
r = await B('/api/history')
check('historique B: aidant', r.data?.some((h) => h.id === alertId && h.role === 'responder'))
r = await C('/api/history')
  check('historique tiers vide', Array.isArray(r.data) && r.data.length === 0)

  // --- Statistiques reelles
  r = await A('/api/profile')
  check('stats A: alertes envoyees', r.data?.stats?.alertsSent === 1)
  r = await B('/api/profile')
  check('stats B: personnes aidees', r.data?.stats?.helped === 1)
  check('stats B: compteur voisins numerique', Number.isInteger(r.data?.stats?.neighborsNearby))


// --- Profil
r = await A('/api/profile', { method: 'PATCH', body: { neighborhood: 'Ksar', name: 'Aicha Mint' } })
check('A modifie son profil', r.data?.neighborhood === 'Ksar' && r.data?.name === 'Aicha Mint')
check(
  'PATCH champ interdit -> 400',
  (await A('/api/profile', { method: 'PATCH', body: { phone: '+22299999999' } })).status === 400,
)

// --- Deconnexion
await A('/api/auth/sign-out', { method: 'POST', body: {} })
check('apres deconnexion -> 401', (await A('/api/profile')).status === 401)

// --- Headers
r = await anon('/')
check('header nosniff', r.headers.get('x-content-type-options') === 'nosniff')

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
