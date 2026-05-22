import type { SearchState } from '../domain/card'

export const DEFAULT_SEARCH_STATE: SearchState = {
  q: '',
  type: 'all',
  color: 'all',
  format: 'all',
  sort: 'name-asc',
  page: 1,
}

export class RouteStateService {
  parseSearchState(search: string): SearchState {
    const params = new URLSearchParams(search)
    const sort = params.get('sort')
    const pageValue = Number.parseInt(params.get('page') ?? '1', 10)

    return {
      q: params.get('q') ?? DEFAULT_SEARCH_STATE.q,
      type: params.get('type') ?? DEFAULT_SEARCH_STATE.type,
      color: params.get('color') ?? DEFAULT_SEARCH_STATE.color,
      format: params.get('format') ?? DEFAULT_SEARCH_STATE.format,
      sort:
        sort === 'name-desc' || sort === 'set-asc' || sort === 'set-desc'
          ? sort
          : DEFAULT_SEARCH_STATE.sort,
      page: Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1,
    }
  }

  toSearchParams(state: SearchState): URLSearchParams {
    const params = new URLSearchParams()
    if (state.q) params.set('q', state.q)
    if (state.type !== 'all') params.set('type', state.type)
    if (state.color !== 'all') params.set('color', state.color)
    if (state.format !== 'all') params.set('format', state.format)
    if (state.sort !== DEFAULT_SEARCH_STATE.sort) params.set('sort', state.sort)
    if (state.page > 1) params.set('page', String(state.page))
    return params
  }
}

export const routeStateService = new RouteStateService()
