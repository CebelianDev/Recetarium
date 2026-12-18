import { useMemo, useState } from 'react';
import type { Category, Recipe } from '../../../shared/domain/types';

export type HomeChip = 'Todas' | 'Rápidas' | Category;

export const HOME_CHIPS: HomeChip[] = ['Todas', 'Rápidas', 'Desayunos', 'Postres'];

export function useHomeFeed(recipes: Recipe[]) {
  const [chip, setChip] = useState<HomeChip>('Todas');

  const featured = useMemo(
    () => recipes.find((r) => r.featured) ?? recipes[0],
    [recipes],
  );

  const list = useMemo(() => {
    const pool = recipes.filter((r) => r.id !== featured?.id);
    switch (chip) {
      case 'Todas':
        return pool;
      case 'Rápidas':
        return pool.filter((r) => r.minutes <= 20);
      default:
        return pool.filter((r) => r.category === chip);
    }
  }, [recipes, chip, featured]);

  return { featured, list, chip, setChip };
}
