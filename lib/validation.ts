import { z } from 'zod'

export const EMERGENCY_IDS = [
  'agression',
  'malaise',
  'incendie',
  'voiture',
  'enfant',
  'autre',
] as const

const lat = z.number().finite().min(-90).max(90)
const lng = z.number().finite().min(-180).max(180)

/** Telephone : 8 a 15 chiffres, "+" et espaces toleres a la saisie. */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s.-]/g, ''))
  .pipe(z.string().regex(/^\+?\d{8,15}$/))

const cleanText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    // supprime les caracteres de controle (hors retour a la ligne)
    .transform((v) => v.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ''))

export const positionSchema = z.object({ lat, lng }).strict()

export const profileSchema = z
  .object({
    phone: phoneSchema,
    neighborhood: cleanText(80).optional().default(''),
    emergencyName: cleanText(80).optional().default(''),
    emergencyPhone: z
      .union([phoneSchema, z.literal('')])
      .optional()
      .default(''),
  })
  .strict()

export const createProfileSchema = profileSchema
  .extend({ verificationToken: z.string().min(20).max(100) })
  .strict()

const mauritanianPhone = z.string().trim().regex(/^\+222\d{8}$/)
const otpChannel = z.enum(['sms', 'whatsapp']).optional().default('sms')

export const otpSendSchema = z
  .object({
    phone: mauritanianPhone,
    language: z.enum(['fr', 'ar']).optional().default('fr'),
    channel: otpChannel,
  })
  .strict()

export const otpVerifySchema = z
  .object({
    phone: mauritanianPhone,
    code: z.string().regex(/^\d{6}$/),
    channel: otpChannel,
  })
  .strict()

export const passwordResetSchema = otpVerifySchema
  .extend({ password: z.string().min(8).max(128) })
  .strict()

export const profileUpdateSchema = z
  .object({
    name: cleanText(60).pipe(z.string().min(2)).optional(),
    neighborhood: cleanText(80).optional(),
    emergencyName: cleanText(80).optional(),
    emergencyPhone: z.union([phoneSchema, z.literal('')]).optional(),
  })
  .strict()

export const createAlertSchema = z
  .object({
    type: z.enum(EMERGENCY_IDS),
    lat: lat.nullable().optional(),
    lng: lng.nullable().optional(),
    note: cleanText(280).optional(),
  })
  .strict()

export const respondSchema = z
  .object({
    status: z.enum(['coming', 'arrived']).optional(),
    lat: lat.nullable().optional(),
    lng: lng.nullable().optional(),
  })
  .strict()
