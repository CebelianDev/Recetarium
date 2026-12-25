import type { Category, Difficulty } from '../../../shared/domain/types';

export type TimeFilter = 'le15' | 'lt30' | 'gt45';

export interface SearchFilters {
  query: string;
  time: TimeFilter | null;
  difficulty: Difficulty | null;
  category: Category | null;
  /** Etiquetas por faceta («momento:cena»…) y estilos derivados («estilo:rapida»). Todas deben cumplirse. */
  tags: string[];
}

/** Valores con los que se puede abrir la pantalla de búsqueda desde otras vistas. */
export interface SearchPrefill {
  query?: string;
  time?: TimeFilter | null;
  difficulty?: Difficulty;
  category?: Category | null;
  tags?: string[];
}

export const TIME_OPTIONS: { value: TimeFilter; label: string }[] = [
  { value: 'le15', label: '15 min' },
  { value: 'lt30', label: 'Menos de 30 min' },
  { value: 'gt45', label: '+45 min' },
];

export const PROTOTYPE_DEFAULTS: SearchFilters = {
  query: '',
  time: null,
  difficulty: null,
  category: null,
  tags: [],
};

/** Convierte un prefill (p. ej. el de una fila de Inicio) en filtros completos. */
export function filtersFromPrefill(prefill?: SearchPrefill): SearchFilters {
  if (!prefill) return { ...PROTOTYPE_DEFAULTS, tags: [] };
  return {
    query: prefill.query ?? '',
    time: prefill.time ?? null,
    difficulty: prefill.difficulty ?? null,
    category: prefill.category ?? null,
    tags: prefill.tags ?? [],
  };
}
