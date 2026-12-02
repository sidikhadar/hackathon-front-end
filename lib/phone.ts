/**
 * Les comptes sont identifies par telephone : on le convertit en email interne
 * pour s'appuyer sur l'authentification email + mot de passe de Better Auth.
 * Partage entre client et serveur pour garantir la meme conversion.
 */
export function normalizePhone(phone: string) {
  return phone.replace(/\D/g, '')
}

export function phoneToEmail(phone: string) {
  return `${normalizePhone(phone)}@tel.rijal-lghayth.app`
}
