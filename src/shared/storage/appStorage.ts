import type { AppState } from '../domain/types';

const STORAGE_KEY = 'recetarium:v1';

export function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || !Array.isArray(parsed.recipes) || !Array.isArray(parsed.favorites)) {
      return null;
    }
    return {
      recipes: parsed.recipes,
      favorites: parsed.favorites,
      shopping: {
        selectedRecipeIds: parsed.shopping?.selectedRecipeIds ?? [],
        checkedKeys: parsed.shopping?.checkedKeys ?? [],
        extras: parsed.shopping?.extras ?? [],
      },
    };
  } catch {
    return null;
  }
}

/** Borra el legado v1 una vez importado en Dexie. */
export function clearLegacyState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* sin almacenamiento disponible */
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Cuota llena (fotos grandes): se ignora y la app sigue en memoria.
  }
}
