import { useMemo, useState } from 'react';
import type { Category, Recipe } from '../../../shared/domain/types';
import { useSearchRecipes } from '../../search/application/useSearchRecipes';
import type { SearchFilters } from '../../search/domain/searchTypes';

export type HomeChip = 'Todas' | 'Rápidas' | Category;

export const HOME_CHIPS: HomeChip[] = ['Todas', 'Rápidas', 'Desayunos', 'Postres'];

export function useHomeFeed(recipes: Recipe[], filters: SearchFilters = { query: '', time: null, difficulty: null, category: null }) {
  const [chip, setChip] = useState<HomeChip>('Todas');

  const searchResults = useSearchRecipes(recipes, filters);

  // La destacada se toma del conjunto ya filtrado por búsqueda y filtros.
  const featured = useMemo(
    () => searchResults.find((r) => r.featured) ?? searchResults[0] ?? null,
    [searchResults],
  );

  const list = useMemo(() => {
    const pool = searchResults.filter((r) => r.id !== featured?.id);
    switch (chip) {
      case 'Todas':
        return pool;
      case 'Rápidas':
        return pool.filter((r) => r.minutes <= 20);
      default:
        return pool.filter((r) => r.category === chip);
    }
  }, [searchResults, chip, featured]);

  return { featured, list, chip, setChip };
}
