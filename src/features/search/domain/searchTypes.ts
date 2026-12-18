import type { Category, Difficulty } from '../../../shared/domain/types';

export type TimeFilter = 'le15' | 'lt30' | 'gt45';

export interface SearchFilters {
  query: string;
  time: TimeFilter | null;
  difficulty: Difficulty | null;
  category: Category | null;
}

/** Valores con los que se puede abrir la pantalla de búsqueda desde otras vistas. */
export interface SearchPrefill {
  query?: string;
  time?: TimeFilter | null;
  difficulty?: Difficulty;
  category?: Category | null;
}

export const TIME_OPTIONS: { value: TimeFilter; label: string }[] = [
  { value: 'le15', label: '15 min' },
  { value: 'lt30', label: 'Menos de 30 min' },
  { value: 'gt45', label: '+45 min' },
];

export const PROTOTYPE_DEFAULTS: SearchFilters = {
  query: 'tomate',
  time: 'lt30',
  difficulty: 'Fácil',
  category: null,
};
