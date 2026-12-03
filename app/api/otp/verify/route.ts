import { NextResponse } from 'next/server'
import { handle } from '@/lib/server/session'
import { checkCode } from '@/lib/server/chinqit'
import { issueVerifiedToken } from '@/lib/server/phone-verification'
import { otpVerifySchema } from '@/lib/validation'

export const POST = handle(async (req: Request) => {
  const { phone, code } = otpVerifySchema.parse(await req.json())
  await checkCode(phone, code)
  return NextResponse.json({ token: await issueVerifiedToken(phone) })
})
