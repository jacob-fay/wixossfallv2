import type { Card } from '../domain/card'

interface ParsedQuery {
  freeTerms: string[]
  filters: Map<string, string[]>
}

export class CardSearchService {
  private tokenize(query: string): string[] {
    return query.match(/"[^"]+"|\S+/g) ?? []
  }

  private parse(query: string): ParsedQuery {
    const freeTerms: string[] = []
    const filters = new Map<string, string[]>()

    for (const rawToken of this.tokenize(query)) {
      const token = rawToken.replaceAll('"', '').trim()
      const index = token.indexOf(':')
      if (index > 0) {
        const key = token.slice(0, index).toLowerCase()
        const value = token.slice(index + 1).toLowerCase()
        if (value) {
          const existing = filters.get(key) ?? []
          existing.push(value)
          filters.set(key, existing)
        }
      } else if (token) {
        freeTerms.push(token.toLowerCase())
      }
    }

    return { freeTerms, filters }
  }

  private evaluateFilter(card: Card, key: string, value: string): boolean {
    switch (key) {
      case 'type':
        return card.type.toLowerCase().includes(value) || card.maintype.toLowerCase().includes(value)
      case 'set':
        return card.setCode.toLowerCase().includes(value)
      case 'color':
        return card.colors.some((color) => color.toLowerCase() === value)
      case 'format':
        return card.formats.some((format) => format.toLowerCase() === value)
      case 'name':
        return card.name.toLowerCase().includes(value)
      case 'text':
        return card.text.toLowerCase().includes(value)
      default:
        return true
    }
  }

  search(cards: Card[], query: string): Card[] {
    const parsed = this.parse(query)
    if (!parsed.freeTerms.length && !parsed.filters.size) {
      return cards
    }

    return cards.filter((card) => {
      for (const [key, values] of parsed.filters.entries()) {
        if (!values.some((value) => this.evaluateFilter(card, key, value))) {
          return false
        }
      }

      const blob = `${card.name} ${card.text} ${card.type} ${card.subtype} ${card.cardCode}`.toLowerCase()
      return parsed.freeTerms.every((term) => blob.includes(term))
    })
  }
}

export const cardSearchService = new CardSearchService()
