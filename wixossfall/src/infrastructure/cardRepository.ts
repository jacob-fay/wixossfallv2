import type { Card } from '../domain/card'

export class CardRepository {
  private static cardsPromise: Promise<Card[]> | null = null

  static async loadAll(): Promise<Card[]> {
    if (!CardRepository.cardsPromise) {
      CardRepository.cardsPromise = fetch('/cards.json').then(async (response) => {
        if (!response.ok) {
          throw new Error(`Failed to load cards.json (${response.status})`)
        }
        return (await response.json()) as Card[]
      })
    }
    return CardRepository.cardsPromise
  }
}
