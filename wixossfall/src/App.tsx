import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { cardSearchService } from './application/cardSearchService'
import { DEFAULT_SEARCH_STATE, routeStateService } from './application/routeStateService'
import type { Card, SearchState } from './domain/card'
import { cardImageResolver } from './infrastructure/imageResolver'
import { CardRepository } from './infrastructure/cardRepository'
import { Tooltip } from './presentation/components/Tooltip'

type Route =
  | { kind: 'home' }
  | { kind: 'card'; slug: string }

const PAGE_SIZE = 24

function parseRoute(pathname: string): Route {
  const match = pathname.match(/^\/card\/([^/]+)\/?$/)
  if (match) {
    return { kind: 'card', slug: decodeURIComponent(match[1]) }
  }
  return { kind: 'home' }
}

function applyStructuredFilters(cards: Card[], state: SearchState): Card[] {
  return cards.filter((card) => {
    if (state.type !== 'all' && !card.maintype.toLowerCase().includes(state.type.toLowerCase())) {
      return false
    }

    if (state.color !== 'all' && !card.colors.includes(state.color)) {
      return false
    }

    if (state.format !== 'all' && !card.formats.includes(state.format)) {
      return false
    }

    return true
  })
}

function sortCards(cards: Card[], sort: SearchState['sort']): Card[] {
  const sorted = [...cards]
  sorted.sort((a, b) => {
    switch (sort) {
      case 'name-desc':
        return b.name.localeCompare(a.name)
      case 'set-asc':
        return a.setCode.localeCompare(b.setCode) || a.cardCode.localeCompare(b.cardCode)
      case 'set-desc':
        return b.setCode.localeCompare(a.setCode) || b.cardCode.localeCompare(a.cardCode)
      case 'name-asc':
      default:
        return a.name.localeCompare(b.name)
    }
  })
  return sorted
}

function App() {
  const [cards, setCards] = useState<Card[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.pathname))
  const [searchState, setSearchState] = useState<SearchState>(() =>
    routeStateService.parseSearchState(window.location.search),
  )
  const [hover, setHover] = useState<{ card: Card; x: number; y: number } | null>(null)

  useEffect(() => {
    let active = true
    CardRepository.loadAll()
      .then((loaded) => {
        if (!active) return
        setCards(loaded)
      })
      .catch((loadError) => {
        if (!active) return
        setError(loadError instanceof Error ? loadError.message : 'Unknown load error')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname))
      setSearchState(routeStateService.parseSearchState(window.location.search))
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (route.kind !== 'home') {
      return
    }
    const params = routeStateService.toSearchParams(searchState)
    const query = params.toString()
    const targetUrl = query ? `/?${query}` : '/'
    const currentUrl = `${window.location.pathname}${window.location.search}`
    if (currentUrl !== targetUrl) {
      window.history.replaceState({}, '', targetUrl)
    }
  }, [route.kind, searchState])

  const filteredCards = useMemo(() => {
    const textSearched = cardSearchService.search(cards, searchState.q)
    const structurallyFiltered = applyStructuredFilters(textSearched, searchState)
    return sortCards(structurallyFiltered, searchState.sort)
  }, [cards, searchState])

  const pageCount = Math.max(1, Math.ceil(filteredCards.length / PAGE_SIZE))
  const currentPage = Math.min(searchState.page, pageCount)
  const pageCards = filteredCards.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  useEffect(() => {
    if (searchState.page !== currentPage) {
      setSearchState((prev) => ({ ...prev, page: currentPage }))
    }
  }, [currentPage, searchState.page])

  const cardBySlug = useMemo(() => {
    const map = new Map<string, Card>()
    for (const card of cards) map.set(card.slug, card)
    return map
  }, [cards])

  const currentCard = route.kind === 'card' ? cardBySlug.get(route.slug) : undefined

  const uniqueTypes = useMemo(
    () => Array.from(new Set(cards.map((card) => card.maintype).filter(Boolean))).sort(),
    [cards],
  )
  const uniqueColors = useMemo(
    () => Array.from(new Set(cards.flatMap((card) => card.colors).filter(Boolean))).sort(),
    [cards],
  )
  const uniqueFormats = useMemo(
    () => Array.from(new Set(cards.flatMap((card) => card.formats).filter(Boolean))).sort(),
    [cards],
  )

  const navigate = (to: string) => {
    window.history.pushState({}, '', to)
    setRoute(parseRoute(window.location.pathname))
    setSearchState(routeStateService.parseSearchState(window.location.search))
  }

  if (loading) {
    return <main className="app-shell">Loading cards…</main>
  }

  if (error) {
    return <main className="app-shell">Failed to load cards: {error}</main>
  }

  if (route.kind === 'card') {
    if (!currentCard) {
      return (
        <main className="app-shell card-detail-page">
          <p>Card not found.</p>
          <a href="/" onClick={(event) => { event.preventDefault(); navigate('/') }}>
            Back to search
          </a>
        </main>
      )
    }

    return (
      <main className="app-shell card-detail-page">
        <a
          className="back-link"
          href={`/${window.location.search || ''}`}
          onClick={(event) => {
            event.preventDefault()
            navigate(`/${window.location.search || ''}`)
          }}
        >
          ← Back to search
        </a>
        <section className="card-detail">
          <img src={cardImageResolver.resolve(currentCard)} alt={currentCard.name} loading="lazy" />
          <div>
            <h1>{currentCard.name}</h1>
            <p><strong>Card code:</strong> {currentCard.cardCode}</p>
            <p><strong>Set:</strong> {currentCard.setCode}</p>
            <p><strong>Type:</strong> {currentCard.maintype}{currentCard.subtype ? ` / ${currentCard.subtype}` : ''}</p>
            <p><strong>Colors:</strong> {currentCard.colors.join(', ') || 'None'}</p>
            <p><strong>Formats:</strong> {currentCard.formats.join(', ') || 'Unknown'}</p>
            <p className="card-text"><strong>Text:</strong> {currentCard.text || 'No text available.'}</p>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="app-shell">
      <header className="header">
        <h1>WIXOSS Card Search</h1>
        <p>Shareable card pages and persistent filters are enabled via URL routing.</p>
      </header>

      <section className="controls">
        <label>
          Search
          <input
            type="text"
            value={searchState.q}
            onChange={(event) => setSearchState((prev) => ({ ...prev, q: event.target.value, page: 1 }))}
            placeholder="name, text, or filters like type:LRIG color:W"
          />
        </label>
        <label>
          Type
          <select
            value={searchState.type}
            onChange={(event) => setSearchState((prev) => ({ ...prev, type: event.target.value, page: 1 }))}
          >
            <option value="all">All</option>
            {uniqueTypes.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </label>
        <label>
          Color
          <select
            value={searchState.color}
            onChange={(event) => setSearchState((prev) => ({ ...prev, color: event.target.value, page: 1 }))}
          >
            <option value="all">All</option>
            {uniqueColors.map((color) => (
              <option key={color} value={color}>{color}</option>
            ))}
          </select>
        </label>
        <label>
          Format
          <select
            value={searchState.format}
            onChange={(event) => setSearchState((prev) => ({ ...prev, format: event.target.value, page: 1 }))}
          >
            <option value="all">All</option>
            {uniqueFormats.map((format) => (
              <option key={format} value={format}>{format}</option>
            ))}
          </select>
        </label>
        <label>
          Sort
          <select
            value={searchState.sort}
            onChange={(event) =>
              setSearchState((prev) => ({ ...prev, sort: event.target.value as SearchState['sort'], page: 1 }))
            }
          >
            <option value="name-asc">Name (A-Z)</option>
            <option value="name-desc">Name (Z-A)</option>
            <option value="set-asc">Set (A-Z)</option>
            <option value="set-desc">Set (Z-A)</option>
          </select>
        </label>
      </section>

      <section className="results-summary">
        <p>
          Showing {pageCards.length} of {filteredCards.length} matching cards.
        </p>
      </section>

      <section className="card-grid">
        {pageCards.map((card) => {
          const cardUrl = `/card/${encodeURIComponent(card.slug)}${window.location.search}`
          return (
            <a
              key={card.id}
              className="card-tile"
              href={cardUrl}
              onClick={(event) => {
                event.preventDefault()
                navigate(cardUrl)
              }}
              onMouseEnter={(event) =>
                setHover({ card, x: event.clientX, y: event.clientY })
              }
              onMouseMove={(event) =>
                setHover((current) => (current ? { ...current, x: event.clientX, y: event.clientY } : current))
              }
              onMouseLeave={() => setHover(null)}
            >
              <img src={cardImageResolver.resolve(card)} alt={card.name} loading="lazy" />
              <h2>{card.name}</h2>
              <p>{card.cardCode} · {card.setCode}</p>
            </a>
          )
        })}
      </section>

      <nav className="pagination" aria-label="Pagination">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => setSearchState((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
        >
          Previous
        </button>
        <span>Page {currentPage} of {pageCount}</span>
        <button
          type="button"
          disabled={currentPage >= pageCount}
          onClick={() => setSearchState((prev) => ({ ...prev, page: Math.min(pageCount, prev.page + 1) }))}
        >
          Next
        </button>
      </nav>

      {hover ? <Tooltip text={hover.card.text} x={hover.x} y={hover.y} /> : null}
    </main>
  )
}

export default App
