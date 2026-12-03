export type AlertStatus = 'active' | 'resolved'
export type ResponseStatus = 'coming' | 'arrived'

export type AlertSummary = {
  id: number
  type: string
  status: AlertStatus
  createdAt: string
  resolvedAt: string | null
  /** Position partagee uniquement tant que l'alerte est active */
  lat: number | null
  lng: number | null
  distanceM: number | null
  note: string | null
  victimName: string
  neighborhood: string | null
  respondersCount: number
  isMine: boolean
  myResponse: ResponseStatus | null
}

export type Responder = {
  userId: string
  name: string
  status: ResponseStatus
  lat: number | null
  lng: number | null
  distanceM: number | null
  /** Visible uniquement par la victime */
  phone: string | null
  updatedAt: string
}

export type AlertDetail = AlertSummary & {
  /** Visible par la victime elle-meme et par les voisins qui ont repondu */
  victimPhone: string | null
  /** Contact d'urgence de la victime, memes regles de visibilite */
  victimEmergencyName: string | null
  victimEmergencyPhone: string | null
  /** La victime voit tous les aidants, un aidant ne voit que lui-meme */
  responders: Responder[]
}

export type Profile = {
  id: string
  name: string
  phone: string
  neighborhood: string
  emergencyName: string
  emergencyPhone: string
  lat: number | null
  lng: number | null
  createdAt: string
}

export type ProfileStats = {
  alertsSent: number
  helped: number
  neighborsNearby: number
}

export type ProfileWithStats = Profile & {
  stats: ProfileStats
  isAdmin?: boolean
}

export type HistoryItem = {
  id: number
  type: string
  status: AlertStatus
  role: 'victim' | 'responder'
  createdAt: string
  neighborhood: string | null
  respondersCount: number
}
