import type { Card } from '../domain/card'

export type ImageSourceMode = 'external' | 'cloudflare'

export class CardImageResolver {
  private readonly mode: ImageSourceMode
  private readonly cloudflareBaseUrl: string

  constructor(
    mode: ImageSourceMode,
    cloudflareBaseUrl: string,
  ) {
    this.mode = mode
    this.cloudflareBaseUrl = cloudflareBaseUrl
  }

  resolve(card: Card): string {
    if (this.mode === 'cloudflare' && this.cloudflareBaseUrl && card.image.fileName) {
      return `${this.cloudflareBaseUrl.replace(/\/$/, '')}/${card.image.fileName}`
    }

    return card.image.externalUrl
  }
}

export const cardImageResolver = new CardImageResolver(
  (import.meta.env.VITE_IMAGE_SOURCE as ImageSourceMode | undefined) ?? 'external',
  (import.meta.env.VITE_CLOUDFLARE_IMAGE_BASE as string | undefined) ?? '',
)
