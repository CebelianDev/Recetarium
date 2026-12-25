import { useMemo } from 'react';
import type { Recipe } from '../../../shared/domain/types';
import { recipeMatchesTag, tagLabel } from '../../../shared/domain/taxonomy';
import type { SearchFilters } from '../domain/searchTypes';

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

function matchesTime(minutes: number, time: SearchFilters['time']): boolean {
  switch (time) {
    case 'le15':
      return minutes <= 15;
    case 'lt30':
      return minutes < 30;
    case 'gt45':
      return minutes > 45;
    default:
      return true;
  }
}

export function useSearchRecipes(recipes: Recipe[], filters: SearchFilters): Recipe[] {
  return useMemo(() => {
    const q = normalize(filters.query.trim());
    return recipes.filter((r) => {
      if (filters.difficulty && r.difficulty !== filters.difficulty) return false;
      if (filters.category && r.category !== filters.category) return false;
      if (!matchesTime(r.minutes, filters.time)) return false;
      if (filters.tags?.some((t) => !recipeMatchesTag(r, t))) return false;
      if (q) {
        const tagText = (r.tags ?? []).map(tagLabel).join(' ');
        const tokens = q.split(/\s+/).filter(Boolean);
        const haystack = normalize(
          `${r.title} ${r.description} ${r.category} ${tagText} ${r.ingredients.map((i) => i.name).join(' ')}`,
        );
        if (!tokens.every((token) => haystack.includes(token))) return false;
      }
      return true;
    });
  }, [recipes, filters]);
}
