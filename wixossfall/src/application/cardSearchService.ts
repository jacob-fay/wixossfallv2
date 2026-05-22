import type { Card } from '../domain/card'

// ---------------------------------------------------------------------------
// Token types
// ---------------------------------------------------------------------------

type FilterToken = {
  kind: 'filter'
  key: string
  value: string
  negate: boolean
}

type TermToken = {
  kind: 'term'
  value: string
  negate: boolean
}

type OrToken = { kind: 'or' }

type Token = FilterToken | TermToken | OrToken

// A segment is a list of non-OR tokens that are AND-ed together.
// The full query is an OR of segments (Scryfall-style).
type Segment = Array<FilterToken | TermToken>

// ---------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------

const FILTER_RE = /^(-?)([a-z][a-z0-9_]*):((?:"[^"]*"|[^\s]+))$/i
const QUOTED_RE = /^(-?)"([^"]*)"$/

function tokenize(query: string): Token[] {
  // Split by whitespace, keeping quoted strings together
  const raw: string[] = []
  const re = /"[^"]*"|\S+/g
  let match: RegExpExecArray | null
  while ((match = re.exec(query)) !== null) {
    raw.push(match[0])
  }

  const tokens: Token[] = []
  for (const chunk of raw) {
    const lower = chunk.toLowerCase()

    // OR keyword
    if (lower === 'or') {
      tokens.push({ kind: 'or' })
      continue
    }

    // Filter: [-]key:value or [-]key:"quoted value"
    const fm = FILTER_RE.exec(chunk)
    if (fm) {
      const negate = fm[1] === '-'
      const key = fm[2].toLowerCase()
      // Strip surrounding quotes from value
      const rawVal = fm[3]
      const value = rawVal.startsWith('"') && rawVal.endsWith('"')
        ? rawVal.slice(1, -1).toLowerCase()
        : rawVal.toLowerCase()
      tokens.push({ kind: 'filter', key, value, negate })
      continue
    }

    // Quoted plain term: [-]"quoted"
    const qm = QUOTED_RE.exec(chunk)
    if (qm) {
      tokens.push({ kind: 'term', value: qm[2].toLowerCase(), negate: qm[1] === '-' })
      continue
    }

    // Negated plain term: -word
    if (chunk.startsWith('-') && chunk.length > 1) {
      tokens.push({ kind: 'term', value: chunk.slice(1).toLowerCase(), negate: true })
      continue
    }

    // Plain term
    if (chunk) {
      tokens.push({ kind: 'term', value: lower, negate: false })
    }
  }

  return tokens
}

// ---------------------------------------------------------------------------
// Parser: split by OR into segments (each segment is AND-ed)
// ---------------------------------------------------------------------------

function parse(tokens: Token[]): Segment[] {
  const segments: Segment[] = []
  let current: Segment = []

  for (const tok of tokens) {
    if (tok.kind === 'or') {
      segments.push(current)
      current = []
    } else {
      current.push(tok)
    }
  }
  segments.push(current)

  return segments.filter((s) => s.length > 0)
}

// ---------------------------------------------------------------------------
// Evaluator
// ---------------------------------------------------------------------------

/** Check a single filter against a card. Returns true on match. */
function matchFilter(card: Card, key: string, value: string): boolean {
  switch (key) {
    // Card type: t:lrig, t:signi, t:spell, t:piece, t:key, t:arts, t:resona, t:assist
    case 't':
    case 'type': {
      const v = value.toLowerCase()
      const base = card.baseType.toLowerCase()
      const main = card.maintype.toLowerCase()
      // "signi" also matches resona (per game rules, resona are a type of signi)
      if (v === 'signi') return base === 'signi' || base === 'resona'
      // exact base match or substring in maintype
      return base === v || main.includes(v)
    }

    // LRIG type: lt:tama, lrigtype:umr
    case 'lt':
    case 'lrigtype': {
      return card.lrigType.toLowerCase().includes(value)
    }

    // SIGNI class: class:"war spirit", class:nature
    case 'class':
    case 'signiclass': {
      return card.signiClass.toLowerCase().includes(value)
    }

    // Color: color:W, c:U
    case 'color':
    case 'c': {
      const upper = value.toUpperCase()
      return card.colors.some((col) => col.toUpperCase() === upper)
    }

    // Set: set:WD01
    case 'set': {
      return card.setCode.toLowerCase().includes(value)
    }

    // Format: format:allstar, format:key, format:diva
    case 'format':
    case 'f': {
      return card.formats.some((fmt) => fmt.toLowerCase().includes(value))
    }

    // Card text / oracle: o:charge, text:burst
    case 'o':
    case 'oracle':
    case 'text': {
      return card.text.toLowerCase().includes(value)
    }

    // Name: name:tama
    case 'name':
    case 'n': {
      return card.name.toLowerCase().includes(value)
    }

    // Card code / id: id:WD01-001
    case 'id':
    case 'code': {
      return card.cardCode.toLowerCase().includes(value) || card.id.toLowerCase().includes(value)
    }

    // Has life burst: lb:yes / lb:no
    case 'lb':
    case 'lifeburst': {
      const hasLb = card.maintype.toUpperCase().includes('LB')
      return value === 'yes' || value === 'true' ? hasLb : !hasLb
    }

    // Has craft: craft:yes
    case 'craft': {
      const hasCraft = card.maintype.toUpperCase().includes('CRAFT')
      return value === 'yes' || value === 'true' ? hasCraft : !hasCraft
    }

    default:
      // Unknown filter key — skip (treat as match)
      return true
  }
}

/** Check whether a card passes a segment (all tokens ANDed). */
function passesSegment(card: Card, segment: Segment): boolean {
  // Full-text blob for free-term search
  const blob = `${card.name} ${card.text} ${card.type} ${card.subtype} ${card.cardCode} ${card.lrigType} ${card.signiClass}`.toLowerCase()

  for (const tok of segment) {
    let matches: boolean

    if (tok.kind === 'filter') {
      matches = matchFilter(card, tok.key, tok.value)
    } else {
      // Free term: search the full-text blob
      matches = blob.includes(tok.value)
    }

    // Negate if needed
    if (tok.negate ? matches : !matches) {
      return false
    }
  }

  return true
}

// ---------------------------------------------------------------------------
// Public service
// ---------------------------------------------------------------------------

export class CardSearchService {
  search(cards: Card[], query: string): Card[] {
    const trimmed = query.trim()
    if (!trimmed) return cards

    const tokens = tokenize(trimmed)
    const segments = parse(tokens)
    if (segments.length === 0) return cards

    return cards.filter((card) => segments.some((seg) => passesSegment(card, seg)))
  }
}

export const cardSearchService = new CardSearchService()
