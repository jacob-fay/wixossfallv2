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
  maintype: string
  type: string
  subtype: string
  colors: string[]
  text: string
  formats: string[]
  image: CardImageMeta
}

export interface SearchState {
  q: string
  type: string
  color: string
  format: string
  sort: 'name-asc' | 'name-desc' | 'set-asc' | 'set-desc'
  page: number
}
