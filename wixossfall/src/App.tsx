import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { cardSearchService } from './application/cardSearchService'
import { routeStateService } from './application/routeStateService'
import type { Card, SearchState } from './domain/card'
import { cardImageResolver } from './infrastructure/imageResolver'
import { CardRepository } from './infrastructure/cardRepository'
import { Tooltip } from './presentation/components/Tooltip'

// ---------------------------------------------------------------------------
// Routing
// ---------------------------------------------------------------------------

type Route =
  | { kind: 'home' }
  | { kind: 'card'; slug: string }

function parseRoute(pathname: string): Route {
  const m = pathname.match(/^\/card\/([^/]+)\/?$/)
  if (m) return { kind: 'card', slug: decodeURIComponent(m[1]) }
  return { kind: 'home' }
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PAGE_SIZE = 16

// ---------------------------------------------------------------------------
// Help modal
// ---------------------------------------------------------------------------

function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="help-overlay" onClick={onClose}>
      <div className="help-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Search Syntax</h2>
        <p style={{ marginBottom: '1rem', color: 'var(--text)' }}>
          Enter keywords or structured filters. Separate with spaces (AND logic).
          Use <code>OR</code> between groups.
        </p>
        <table>
          <thead>
            <tr>
              <th>Filter</th>
              <th>Example</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            <tr><td><code>t:</code></td><td><code>t:lrig</code></td><td>Card type: lrig, signi, spell, piece, key, arts, resona, assist</td></tr>
            <tr><td><code>lt:</code></td><td><code>lt:tama</code></td><td>LRIG type name (Tama, Umr, Iona, etc.)</td></tr>
            <tr><td><code>class:</code></td><td><code>class:"war spirit"</code></td><td>SIGNI/RESONA class (War Spirit, Nature Spirit, etc.)</td></tr>
            <tr><td><code>color:</code></td><td><code>color:W</code></td><td>Color: W (white), U (blue), B (black), R (red), G (green), C (colorless)</td></tr>
            <tr><td><code>set:</code></td><td><code>set:WD01</code></td><td>Set code (partial match)</td></tr>
            <tr><td><code>format:</code></td><td><code>format:key</code></td><td>Legal format: allstar, key, diva</td></tr>
            <tr><td><code>o:</code></td><td><code>o:charge</code></td><td>Card text / oracle text (partial match)</td></tr>
            <tr><td><code>name:</code></td><td><code>name:tama</code></td><td>Card name (partial match)</td></tr>
            <tr><td><code>lb:</code></td><td><code>lb:yes</code></td><td>Has Life Burst (yes/no)</td></tr>
          </tbody>
        </table>
        <p style={{ marginTop: '1rem', color: 'var(--text)' }}>
          Prefix with <code>-</code> to negate: <code>-t:lrig</code><br />
          Use <code>OR</code> keyword: <code>t:lrig OR t:signi</code><br />
          Phrases in quotes: <code>class:"war spirit"</code>
        </p>
        <button type="button" className="btn btn--accent close-btn" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Site Header
// ---------------------------------------------------------------------------

function SiteHeader({
  totalCards,
  onHelp,
}: {
  totalCards: number
  onHelp: () => void
}) {
  return (
    <>
      <header className="site-header">
        <div className="site-header__logo">
          <span className="site-header__title">
            WIXOSS <span>Fall</span>
          </span>
          <span className="site-header__subtitle">Card Database</span>
        </div>
        <div className="site-header__actions">
          <button type="button" className="btn" onClick={onHelp}>
            Help
          </button>
          {totalCards > 0 && (
            <span className="site-header__count">
              {totalCards.toLocaleString()} cards
            </span>
          )}
        </div>
      </header>
      <div className="site-divider" />
    </>
  )
}

// ---------------------------------------------------------------------------
// Card detail page
// ---------------------------------------------------------------------------

function CardDetailPage({
  card,
  onBack,
}: {
  card: Card
  onBack: () => void
}) {
  return (
    <section className="card-detail-page">
      <a
        className="back-link"
        href="/"
        onClick={(e) => {
          e.preventDefault()
          onBack()
        }}
      >
        ← Back to search
      </a>
      <div className="card-detail">
        <img
          className="card-detail__img"
          src={cardImageResolver.resolve(card)}
          alt={card.name}
          loading="lazy"
        />
        <div className="card-detail__meta">
          <div className="card-detail__name">{card.name}</div>
          <p className="card-detail__field"><strong>Card code:</strong> {card.cardCode}</p>
          <p className="card-detail__field"><strong>Set:</strong> {card.setCode}</p>
          <p className="card-detail__field">
            <strong>Type:</strong>{' '}
            {card.maintype}
            {card.subtype ? ` — ${card.subtype}` : ''}
          </p>
          {card.lrigType && (
            <p className="card-detail__field"><strong>LRIG type:</strong> {card.lrigType}</p>
          )}
          {card.signiClass && (
            <p className="card-detail__field"><strong>Class:</strong> {card.signiClass}</p>
          )}
          <p className="card-detail__field">
            <strong>Colors:</strong> {card.colors.join(', ') || 'None'}
          </p>
          <p className="card-detail__field">
            <strong>Formats:</strong> {card.formats.join(', ') || 'Unknown'}
          </p>
          {card.text && (
            <div className="card-detail__text">{card.text}</div>
          )}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Main App
// ---------------------------------------------------------------------------

function App() {
  const [cards, setCards] = useState<Card[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.pathname))
  const [searchState, setSearchState] = useState<SearchState>(() =>
    routeStateService.parseSearchState(window.location.search),
  )
  const [inputValue, setInputValue] = useState<string>(() =>
    routeStateService.parseSearchState(window.location.search).q,
  )
  const [hover, setHover] = useState<{ card: Card; x: number; y: number } | null>(null)
  const [showHelp, setShowHelp] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)

  // Load cards once
  useEffect(() => {
    let active = true
    CardRepository.loadAll()
      .then((loaded) => { if (active) setCards(loaded) })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : String(err)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  // Listen for browser back/forward
  useEffect(() => {
    const onPop = () => {
      const newState = routeStateService.parseSearchState(window.location.search)
      setRoute(parseRoute(window.location.pathname))
      setSearchState(newState)
      setInputValue(newState.q)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Search results
  const filteredCards = useMemo(
    () => cardSearchService.search(cards, searchState.q),
    [cards, searchState.q],
  )

  const pageCount = Math.max(1, Math.ceil(filteredCards.length / PAGE_SIZE))
  const currentPage = Math.min(searchState.page, pageCount)
  const pageCards = filteredCards.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const normalizedState = useMemo(
    () => ({ ...searchState, page: currentPage }),
    [searchState, currentPage],
  )

  // Sync state to URL
  useEffect(() => {
    if (route.kind !== 'home') return
    const params = routeStateService.toSearchParams(normalizedState)
    const query = params.toString()
    const target = query ? `/?${query}` : '/'
    const current = `${window.location.pathname}${window.location.search}`
    if (current !== target) window.history.replaceState({}, '', target)
  }, [normalizedState, route.kind])

  // Card lookup by slug
  const cardBySlug = useMemo(() => {
    const m = new Map<string, Card>()
    for (const c of cards) m.set(c.slug, c)
    return m
  }, [cards])

  const navigate = (to: string) => {
    window.history.pushState({}, '', to)
    const newRoute = parseRoute(window.location.pathname)
    const newState = routeStateService.parseSearchState(window.location.search)
    setRoute(newRoute)
    setSearchState(newState)
    setInputValue(newState.q)
  }

  const commitSearch = (q: string) => {
    setSearchState({ q, page: 1 })
  }

  const resetSearch = () => {
    setInputValue('')
    setSearchState({ q: '', page: 1 })
    inputRef.current?.focus()
  }

  // Loading / error screens
  if (loading) {
    return (
      <>
        <SiteHeader totalCards={0} onHelp={() => setShowHelp(true)} />
        <div className="loading-screen">Loading cards…</div>
      </>
    )
  }

  if (error) {
    return (
      <>
        <SiteHeader totalCards={0} onHelp={() => setShowHelp(true)} />
        <div className="loading-screen">Failed to load cards: {error}</div>
      </>
    )
  }

  // Card detail view
  if (route.kind === 'card') {
    const currentCard = cardBySlug.get(route.slug)
    if (!currentCard) {
      return (
        <>
          <SiteHeader totalCards={cards.length} onHelp={() => setShowHelp(true)} />
          <section className="card-detail-page">
            <p style={{ color: 'var(--text)' }}>Card not found.</p>
            <a className="back-link" href="/" onClick={(e) => { e.preventDefault(); navigate('/') }}>
              ← Back to search
            </a>
          </section>
          {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
        </>
      )
    }
    return (
      <>
        <SiteHeader totalCards={cards.length} onHelp={() => setShowHelp(true)} />
        <CardDetailPage
          card={currentCard}
          onBack={() => navigate(`/${window.location.search}`)}
        />
        {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
      </>
    )
  }

  // Home / search view
  return (
    <>
      <SiteHeader totalCards={cards.length} onHelp={() => setShowHelp(true)} />

      <main className="main-content">
        {/* Search bar */}
        <div className="search-area">
          <div className="search-form">
            <input
              ref={inputRef}
              className="search-input"
              type="text"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value)
                commitSearch(e.target.value)
              }}
              placeholder="Search cards… (e.g. t:lrig lt:tama)"
              aria-label="Search cards"
            />
            <button type="button" className="btn" onClick={resetSearch}>
              Reset
            </button>
          </div>
        </div>

        {/* Results info */}
        <p className="results-summary">
          {filteredCards.length.toLocaleString()} result{filteredCards.length !== 1 ? 's' : ''}
          {searchState.q && ` for "${searchState.q}"`}
        </p>

        {/* Card grid */}
        <section className="card-grid" aria-label="Card results">
          {pageCards.map((card) => {
            const imgSrc = cardImageResolver.resolve(card)
            const href = `/card/${encodeURIComponent(card.slug)}`
            return (
              <a
                key={card.id}
                className="card-tile"
                href={href}
                title={card.name}
                onClick={(e) => {
                  e.preventDefault()
                  navigate(href)
                }}
                onMouseEnter={(e) =>
                  setHover({ card, x: e.clientX, y: e.clientY })
                }
                onMouseMove={(e) =>
                  setHover((prev) => prev ? { ...prev, x: e.clientX, y: e.clientY } : prev)
                }
                onMouseLeave={() => setHover(null)}
              >
                <img
                  className="card-tile__img"
                  src={imgSrc}
                  alt={card.name}
                  loading="lazy"
                />
              </a>
            )
          })}
        </section>

        {/* Pagination */}
        <nav className="pagination" aria-label="Pagination">
          <button
            type="button"
            className="btn"
            disabled={currentPage <= 1}
            onClick={() =>
              setSearchState((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
            }
          >
            ← Previous
          </button>
          <span className="pagination__info">
            Page {currentPage} of {pageCount}
          </span>
          <button
            type="button"
            className="btn btn--accent"
            disabled={currentPage >= pageCount}
            onClick={() =>
              setSearchState((prev) => ({ ...prev, page: Math.min(pageCount, prev.page + 1) }))
            }
          >
            Next →
          </button>
        </nav>
      </main>

      {/* Hover tooltip */}
      {hover && hover.card.text && (
        <Tooltip text={hover.card.text} x={hover.x} y={hover.y} />
      )}

      {/* Help modal */}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </>
  )
}

export default App
