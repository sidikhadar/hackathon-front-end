import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'

// ===== Tables Better Auth (noms en camelCase, ne pas renommer) =====
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  role: text('role'),
  banned: boolean('banned').default(false),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

// ===== Tables de l'application =====

// Profil : telephone, quartier, contact d'urgence, derniere position connue
export const profile = pgTable('profile', {
  userId: text('userId').primaryKey(),
  phone: text('phone').notNull().unique(),
  neighborhood: text('neighborhood'),
  emergencyName: text('emergencyName'),
  emergencyPhone: text('emergencyPhone'),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  locationUpdatedAt: timestamp('locationUpdatedAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// Alerte lancee par un utilisateur (status: active | resolved)
export const alert = pgTable('alert', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  type: text('type').notNull(),
  status: text('status').notNull().default('active'),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  note: text('note'),
  reachM: integer('reachM').notNull().default(5000),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  resolvedAt: timestamp('resolvedAt'),
})

// Voisin qui repond a une alerte (status: coming | arrived)
export const alertResponse = pgTable('alert_response', {
  id: serial('id').primaryKey(),
  alertId: integer('alertId').notNull(),
  userId: text('userId').notNull(),
  status: text('status').notNull().default('coming'),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// Journal permanent (jamais supprime) de chaque reponse a une alerte, pour
// l'administration. Nom et telephone sont copies au moment de l'action.
// action: coming | arrived | cancelled
export const responseLog = pgTable('response_log', {
  id: serial('id').primaryKey(),
  alertId: integer('alertId').notNull(),
  userId: text('userId').notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  action: text('action').notNull(),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Signalement d'une fausse alerte (un seul par personne et par alerte).
export const alertReport = pgTable('alert_report', {
  id: serial('id').primaryKey(),
  alertId: integer('alertId').notNull(),
  reporterId: text('reporterId').notNull(),
  reportedUserId: text('reportedUserId').notNull(),
  reason: text('reason'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Abonnement Web Push d'un appareil (un utilisateur peut en avoir plusieurs).
export const pushSubscription = pgTable('push_subscription', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Secrets generes par le serveur (ex: cles VAPID pour les notifications).
export const appSecret = pgTable('app_secret', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})
