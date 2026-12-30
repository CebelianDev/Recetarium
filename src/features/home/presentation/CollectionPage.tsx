import { useMemo } from 'react';
import type { Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { AppHeader } from '../../../shared/ui/AppHeader';
import { EmptyState, RecipeWideCard } from '../../../shared/ui/RecipeCards';
import { useIncrementalList } from '../../../shared/ui/useIncrementalList';
import { useSearchRecipes } from '../../search/application/useSearchRecipes';
import {
  filtersFromPrefill,
  type SearchPrefill,
} from '../../search/domain/searchTypes';

interface CollectionPageProps {
  recipes: Recipe[];
  title: string;
  prefill: SearchPrefill;
  onOpenRecipe: (id: string) => void;
  onBack: () => void;
}

/**
 * Lista completa de una fila de Inicio («Ver todo»), como subpantalla de la
 * propia pestaña Inicio: se vuelve con el botón atrás a la fila de origen.
 */
export function CollectionPage({ recipes, title, prefill, onOpenRecipe, onBack }: CollectionPageProps) {
  const filters = useMemo(() => filtersFromPrefill(prefill), [prefill]);
  const results = useSearchRecipes(recipes, filters);
  const { visible, hasMore, sentinelRef } = useIncrementalList(results);

  return (
    <main className="page subpage">
      <AppHeader
        left={
          <button type="button" className="icon-btn" aria-label="Volver a Inicio" onClick={onBack}>
            <Icon name="arrow_back" size={22} />
          </button>
        }
      />

      <section className="stack-md" aria-label={title}>
        <div className="section-head">
          <span className="count-mono num">
            {results.length} {results.length === 1 ? 'receta' : 'recetas'}
          </span>
        </div>
        {results.length === 0 ? (
          <EmptyState
            icon="search_off"
            title="Nada por aquí todavía"
            text="Esta fila no tiene recetas que mostrar."
          />
        ) : (
          <div className="results-list">
            {visible.map((r) => (
              <RecipeWideCard key={r.id} recipe={r} showCategory onOpen={onOpenRecipe} />
            ))}
            {hasMore && <div ref={sentinelRef} className="list-sentinel" aria-hidden="true" />}
          </div>
        )}
      </section>
    </main>
  );
}
