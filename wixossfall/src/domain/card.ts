export interface CardImageMeta {
  externalUrl: string
  fileName: string
}

export interface Card {
  id: string
  slug: string
  name: string
  setCode: string
  cardCode: string
  /** Raw maintype from XML, e.g. "SIGNI|LB", "LRIG", "SPELL|CRAFT" */
  maintype: string
  /** Normalized base type: LRIG, SIGNI, SPELL, PIECE, KEY, ARTS, RESONA, ASSIST */
  baseType: string
  /** Full type string, e.g. "LRIG - Tama", "SIGNI - War Spirit: Armed" */
  type: string
  /** Subtype / class, e.g. "Tama", "War Spirit: Armed - Tama Limited" */
  subtype: string
  /** LRIG-type name for LRIG/ASSIST cards, e.g. "Tama", "Umr", "Iona" */
  lrigType: string
  /** Signi class for SIGNI/RESONA cards, e.g. "War Spirit: Armed" */
  signiClass: string
  colors: string[]
  text: string
  formats: string[]
  image: CardImageMeta
}

export interface SearchState {
  q: string
  page: number
}
