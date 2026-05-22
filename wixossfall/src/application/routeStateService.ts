import type { SearchState } from '../domain/card'

export const DEFAULT_SEARCH_STATE: SearchState = {
  q: '',
  page: 1,
}

export class RouteStateService {
  parseSearchState(search: string): SearchState {
    const params = new URLSearchParams(search)
    const pageValue = Number.parseInt(params.get('page') ?? '1', 10)

    return {
      q: params.get('q') ?? DEFAULT_SEARCH_STATE.q,
      page: Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1,
    }
  }

  toSearchParams(state: SearchState): URLSearchParams {
    const params = new URLSearchParams()
    if (state.q) params.set('q', state.q)
    if (state.page > 1) params.set('page', String(state.page))
    return params
  }
}

export const routeStateService = new RouteStateService()
