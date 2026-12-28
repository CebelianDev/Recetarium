import { useEffect, useRef, useState } from 'react';
import type { Category, Difficulty, Recipe } from '../../../shared/domain/types';
import { BrandMark } from '../../../shared/ui/BrandMark';
import { Icon } from '../../../shared/ui/Icon';
import { EmptyState, RecipeWideCard } from '../../../shared/ui/RecipeCards';
import { useSearchRecipes } from '../application/useSearchRecipes';
import {
  filtersFromPrefill,
  type SearchFilters,
  type TimeFilter,
} from '../domain/searchTypes';
import { SearchFiltersMenu } from './SearchFiltersMenu';

interface SearchPageProps {
  recipes: Recipe[];
  onOpenRecipe: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

const SUGGESTIONS = ['limón', 'calabaza', 'huevos'];

/** Explorar es pestaña raíz: tiene buscador propio y filtros desplegables. */
export function SearchPage({ recipes, onOpenRecipe, onToggleFavorite }: SearchPageProps) {
  const [filters, setFilters] = useState<SearchFilters>(() => filtersFromPrefill());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const results = useSearchRecipes(recipes, filters);

  const toggleTime = (t: TimeFilter) =>
    setFilters((f) => ({ ...f, time: f.time === t ? null : t }));
  const toggleDifficulty = (d: Difficulty) =>
    setFilters((f) => ({ ...f, difficulty: f.difficulty === d ? null : d }));
  const toggleCategory = (c: Category) =>
    setFilters((f) => ({ ...f, category: f.category === c ? null : c }));
  const toggleTag = (tag: string) =>
    setFilters((f) => ({
      ...f,
      tags: f.tags.includes(tag) ? f.tags.filter((t) => t !== tag) : [...f.tags, tag],
    }));

  const clearFilters = () =>
    setFilters((f) => ({ ...f, time: null, difficulty: null, category: null, tags: [] }));
  const clearAll = () => {
    setFilters({ query: '', time: null, difficulty: null, category: null, tags: [] });
    setFiltersOpen(false);
  };

  const activeFilterCount =
    (filters.time ? 1 : 0) +
    (filters.difficulty ? 1 : 0) +
    (filters.category ? 1 : 0) +
    filters.tags.length;

  const hasFilters = filters.query.trim() !== '' || activeFilterCount > 0;

  useEffect(() => {
    if (!filtersOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!filtersRef.current?.contains(e.target as Node)) setFiltersOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFiltersOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [filtersOpen]);

  return (
    <main className="page with-nav">
      <header className="screen-head top-xl">
        <div className="head-left">
          <BrandMark small />
          <div className="head-text">
            <span className="head-kicker">Por nombre, alimento o tipo</span>
            <span className="head-title">Explorar</span>
          </div>
        </div>
        {hasFilters && (
          <button type="button" className="link-btn" onClick={clearAll}>
            Limpiar
          </button>
        )}
      </header>

      <div className="stack">
        <section aria-label="Campo de búsqueda" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="searchbar-wrap" ref={filtersRef}>
            <form
              className={`searchbar${filtersOpen ? ' active' : ''}`}
              role="search"
              onSubmit={(e) => e.preventDefault()}
            >
              <Icon name="search" size={20} style={{ color: 'var(--ink)' }} />
              <input
                type="search"
                aria-label="Buscar por nombre, alimento o tipo"
                placeholder="Prueba con 'calabaza', 'pasta' o 'rápida'"
                value={filters.query}
                onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
              />
              <button
                ref={toggleRef}
                type="button"
                className={`filters-toggle${filtersOpen ? ' open' : ''}${activeFilterCount > 0 ? ' has-filters' : ''}`}
                aria-label={
                  activeFilterCount > 0
                    ? `Filtros (${activeFilterCount} activos)`
                    : 'Abrir filtros'
                }
                aria-expanded={filtersOpen}
                aria-controls="search-filters-menu"
                onClick={() => setFiltersOpen((open) => !open)}
              >
                <Icon name="tune" size={20} />
                {activeFilterCount > 0 && <span className="filters-count">{activeFilterCount}</span>}
              </button>
            </form>

            {filtersOpen && (
              <SearchFiltersMenu
                filters={filters}
                resultCount={results.length}
                onToggleTime={toggleTime}
                onToggleDifficulty={toggleDifficulty}
                onToggleCategory={toggleCategory}
                onToggleTag={toggleTag}
                onClearFilters={clearFilters}
                onClose={() => setFiltersOpen(false)}
              />
            )}
          </div>

          <div className="suggest-row">
            <span className="suggest-label">Sugerencias:</span>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                className="suggest-chip"
                onClick={() => setFilters((f) => ({ ...f, query: s }))}
              >
                {s}
              </button>
            ))}
          </div>
        </section>

        <section className="stack-md" aria-labelledby="results-heading">
          <div className="section-head">
            <h2 id="results-heading" className="section-title" style={{ margin: 0 }}>
              Resultados
            </h2>
            <span className="count-mono num">
              {results.length} {results.length === 1 ? 'receta' : 'recetas'}
            </span>
          </div>

          {results.length === 0 ? (
            <EmptyState
              icon="search_off"
              title="Sin recetas con estos filtros"
              text="Prueba quitando algún filtro o buscando otro ingrediente."
            />
          ) : (
            <div className="results-list">
              {results.map((r) => (
                <RecipeWideCard
                  key={r.id}
                  recipe={r}
                  onOpen={() => onOpenRecipe(r.id)}
                  isFavorite={Boolean(r.favorite)}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
