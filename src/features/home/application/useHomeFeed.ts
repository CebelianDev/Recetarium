import { useCallback, useMemo, useState } from 'react';
import type { Recipe } from '../../../shared/domain/types';
import {
  FACETS,
  currentSeasonTag,
  makeTag,
  recipeMatchesTag,
} from '../../../shared/domain/taxonomy';
import type { SearchPrefill } from '../../search/domain/searchTypes';

export interface HomeRail {
  id: string;
  title: string;
  recipes: Recipe[];
  /** Destino de «Ver todo»: la colección de la fila, con este filtro aplicado. */
  prefill: SearchPrefill;
}

/** Recetas visibles por fila en Inicio (el resto, en «Ver todo»). */
const RAIL_PREVIEW_SIZE = 12;

function facetValues(facetId: string) {
  return FACETS.find((f) => f.id === facetId)?.values ?? [];
}

function pickRandom(pool: Recipe[], excludeId?: string): Recipe | null {
  if (pool.length === 0) return null;
  const candidates = pool.length > 1 ? pool.filter((r) => r.id !== excludeId) : pool;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? null;
}

/**
 * Feed de Inicio estilo catálogo en streaming: filas horizontales por faceta
 * (solo se muestran las que tienen recetas) y una recomendación al azar.
 * Sin buscador: buscar es trabajo de Explorar.
 */
export function useHomeFeed(recipes: Recipe[]) {
  const [surpriseId, setSurpriseId] = useState<string | null>(null);

  const surprise = useMemo(() => {
    const byId = recipes.find((r) => r.id === surpriseId);
    return byId ?? recipes[0] ?? null;
  }, [recipes, surpriseId]);

  const rerollSurprise = useCallback(() => {
    setSurpriseId((current) => pickRandom(recipes, current ?? undefined)?.id ?? null);
  }, [recipes]);

  const rails = useMemo<HomeRail[]>(() => {
    const byTag = (tag: string) => recipes.filter((r) => recipeMatchesTag(r, tag));
    const railFromTag = (id: string, title: string, tag: string): HomeRail => ({
      id,
      title,
      recipes: byTag(tag),
      prefill: { tags: [tag] },
    });

    const result: HomeRail[] = [];

    // Temporada actual primero: es la recomendación «de hoy».
    const seasonTag = currentSeasonTag();
    result.push(railFromTag('temporada', 'De temporada', seasonTag));

    for (const v of facetValues('momento')) {
      result.push(railFromTag(`momento-${v.value}`, v.label, makeTag('momento', v.value)));
    }

    result.push(railFromTag('rapidas', 'Rápidas', 'estilo:rapida'));
    result.push(railFromTag('laboriosas', 'Laboriosas', 'estilo:laboriosa'));
    result.push(railFromTag('faciles', 'Fáciles', 'estilo:facil'));

    for (const v of facetValues('dieta')) {
      result.push(railFromTag(`dieta-${v.value}`, v.label, makeTag('dieta', v.value)));
    }

    for (const v of facetValues('dulce')) {
      result.push(railFromTag(`dulce-${v.value}`, v.label, makeTag('dulce', v.value)));
    }

    for (const v of facetValues('cocina')) {
      result.push(railFromTag(`cocina-${v.value}`, v.label, makeTag('cocina', v.value)));
    }

    for (const v of facetValues('tipo')) {
      result.push(railFromTag(`tipo-${v.value}`, v.label, makeTag('tipo', v.value)));
    }

    // «Tendencias» locales: lo último que has guardado/creado (sin servidor no hay más).
    const recent = [...recipes]
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
      .slice(0, 8);
    if (recent.length > 0) {
      result.push({ id: 'recientes', title: 'Recién añadidas', recipes: recent, prefill: {} });
    }

    // Cada fila muestra una vista previa; el resto se ve con «Ver todo».
    return result
      .filter((r) => r.recipes.length > 0)
      .map((r) => ({ ...r, recipes: r.recipes.slice(0, RAIL_PREVIEW_SIZE) }));
  }, [recipes]);

  return { rails, surprise, rerollSurprise };
}
