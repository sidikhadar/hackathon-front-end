import { NextResponse } from 'next/server'
import { handle } from '@/lib/server/session'
import { sendCode } from '@/lib/server/chinqit'
import { findUserIdByPhone, startCooldown } from '@/lib/server/phone-verification'
import { otpSendSchema } from '@/lib/validation'

export const POST = handle(async (req: Request) => {
  const { phone, language, channel } = otpSendSchema.parse(await req.json())
  await findUserIdByPhone(phone)
  await startCooldown(phone)
  await sendCode(phone, language, channel)
  return NextResponse.json({ sent: true })
})
