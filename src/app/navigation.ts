import type { TabId } from './Layout';
import type { SearchPrefill } from '../features/search/domain/searchTypes';

export type Route =
  | { name: 'home' }
  | { name: 'explore' }
  | { name: 'collection'; title: string; prefill: SearchPrefill }
  | { name: 'detail'; id: string }
  | { name: 'create'; editId?: string }
  | { name: 'myrecipes' }
  | { name: 'pantry' }
  | { name: 'pantry-results' }
  | { name: 'shopping' };

export const TAB_ROUTES: Record<TabId, Route> = {
  home: { name: 'home' },
  explore: { name: 'explore' },
  myrecipes: { name: 'myrecipes' },
  pantry: { name: 'pantry' },
  shopping: { name: 'shopping' },
};

export interface NavState {
  route: Route;
  /** Rutas apiladas; la raíz de cada pestaña siempre tiene el historial vacío. */
  history: Route[];
}

export type NavAction =
  | { type: 'openTab'; tab: TabId }
  | { type: 'push'; route: Route }
  | { type: 'back' }
  | { type: 'resetTo'; history: Route[]; route: Route };

export const initialNavState: NavState = { route: { name: 'home' }, history: [] };

/** Pestaña activa solo cuando estamos en la raíz de una pestaña. */
export function tabOfRoute(route: Route): TabId | null {
  switch (route.name) {
    case 'home':
      return 'home';
    case 'explore':
      return 'explore';
    case 'myrecipes':
      return 'myrecipes';
    case 'pantry':
      return 'pantry';
    case 'shopping':
      return 'shopping';
    default:
      return null;
  }
}

/**
 * Navegación de una sola pila: las pestañas son raíces (vacían el historial) y
 * las subpantallas se apilan. Un único reducer evita setState anidados y
 * mantiene sincronizados ruta e historial en cada transición.
 */
export function navigationReducer(state: NavState, action: NavAction): NavState {
  switch (action.type) {
    case 'openTab':
      return { route: TAB_ROUTES[action.tab], history: [] };
    case 'push':
      return { route: action.route, history: [...state.history, state.route] };
    case 'back': {
      if (state.history.length === 0) return initialNavState;
      const previous = state.history[state.history.length - 1];
      return { route: previous, history: state.history.slice(0, -1) };
    }
    case 'resetTo':
      return { route: action.route, history: action.history };
  }
}
