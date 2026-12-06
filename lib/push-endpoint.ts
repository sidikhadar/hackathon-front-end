const exactPushHosts = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
])

export function isTrustedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint)
    const host = url.hostname.toLowerCase()
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash &&
      (exactPushHosts.has(host) ||
        host.endsWith('.push.apple.com') ||
        host.endsWith('.notify.windows.com'))
    )
  } catch {
    return false
  }
}
