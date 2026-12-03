import 'server-only'
import { HttpError } from '@/lib/server/session'

const BASE_URL = 'https://sms.chinqit.com/api/v2'

function apiKey() {
  const key = process.env.CHINQIT_SMS_KEY?.trim()
  if (!key) throw new HttpError(503, 'sms_unavailable')
  return key
}

async function call(path: string, body: Record<string, unknown>) {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey()}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    })
  } catch (err) {
    if (err instanceof HttpError) throw err
    console.error('[chinqit] network error', err)
    throw new HttpError(503, 'sms_unavailable')
  }
  const data = (await res.json().catch(() => ({}))) as {
    code?: string
    message?: string
  }
  return { status: res.status, data }
}

export type OtpChannel = 'sms' | 'whatsapp'

/** Envoie un code a 6 chiffres, valable 10 minutes, 3 essais. */
export async function sendCode(
  phone: string,
  language: 'fr' | 'ar',
  channel: OtpChannel,
) {
  const { status, data } = await call('/code', {
    phoneNumber: phone,
    channel,
    language,
    codeLength: 6,
    expiresIn: 600,
    maxAttempts: 3,
  })
  if (status === 200) return
  if (status === 429) throw new HttpError(429, 'too_many')
  if (status === 400) throw new HttpError(400, 'invalid_phone')
  console.error('[chinqit] send failed', status, data.code, data.message)
  throw new HttpError(503, 'sms_unavailable')
}

/** Verifie le code saisi. Leve une erreur si le code est faux ou expire. */
export async function checkCode(phone: string, otp: string, channel: OtpChannel) {
  const { status, data } = await call('/check', {
    phoneNumber: phone,
    channel,
    otp,
  })
  if (status === 200) return
  if (status === 400 && data.code === 'OTP_INVALID') {
    throw new HttpError(400, 'code_invalid')
  }
  if (status === 400 || status === 404) throw new HttpError(410, 'code_expired')
  if (status === 429) throw new HttpError(429, 'too_many')
  console.error('[chinqit] check failed', status, data.code, data.message)
  throw new HttpError(503, 'sms_unavailable')
}
