import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { handle } from '@/lib/server/session'
import { checkCode } from '@/lib/server/chinqit'
import { findUserIdByPhone } from '@/lib/server/phone-verification'
import { passwordResetSchema } from '@/lib/validation'

export const POST = handle(async (req: Request) => {
  const { phone, code, channel, password } = passwordResetSchema.parse(await req.json())
  const userId = await findUserIdByPhone(phone)
  await checkCode(phone, code, channel)

  const ctx = await auth.$context
  await ctx.internalAdapter.updatePassword(userId, await ctx.password.hash(password))
  // Deconnecte tous les appareils : si quelqu'un avait l'ancien mot de passe, il perd l'acces.
  await ctx.internalAdapter.deleteUserSessions(userId)

  return NextResponse.json({ reset: true })
})
