import { useState } from 'react';
import type { Category, Difficulty, Recipe } from '../../../shared/domain/types';
import { CATEGORIES } from '../../../shared/domain/types';
import {
  ESTILO_TAGS,
  FACETS,
  makeTag,
} from '../../../shared/domain/taxonomy';
import { BrandMark } from '../../../shared/ui/BrandMark';
import { Icon } from '../../../shared/ui/Icon';
import { EmptyState, RecipeWideCard } from '../../../shared/ui/RecipeCards';
import { useSearchRecipes } from '../application/useSearchRecipes';
import {
  TIME_OPTIONS,
  filtersFromPrefill,
  type SearchFilters,
  type TimeFilter,
} from '../domain/searchTypes';

interface SearchPageProps {
  recipes: Recipe[];
  onOpenRecipe: (id: string) => void;
}

const DIFFICULTIES: Difficulty[] = ['Fácil', 'Media', 'Elaborada'];
const SUGGESTIONS = ['limón', 'calabaza', 'huevos'];

/** Explorar es pestaña raíz: tiene buscador propio y filtros por facetas. */
export function SearchPage({ recipes, onOpenRecipe }: SearchPageProps) {
  const [filters, setFilters] = useState<SearchFilters>(() => filtersFromPrefill());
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

  const clearAll = () => setFilters({ query: '', time: null, difficulty: null, category: null, tags: [] });
  const hasFilters =
    filters.query.trim() !== '' ||
    filters.time !== null ||
    filters.difficulty !== null ||
    filters.category !== null ||
    filters.tags.length > 0;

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
          <form className="searchbar" role="search" onSubmit={(e) => e.preventDefault()}>
            <Icon name="search" size={20} style={{ color: 'var(--ink)' }} />
            <input
              type="search"
              aria-label="Buscar por nombre, alimento o tipo"
              placeholder="Prueba con 'calabaza', 'pasta' o 'rápida'"
              value={filters.query}
              onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
            />
          </form>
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

        <section className="panel" aria-labelledby="filters-heading">
          <h2 id="filters-heading" className="t-title-md" style={{ margin: 0 }}>
            Filtros
          </h2>

          <div className="filter-group">
            <span className="filter-label">Tiempo de preparación</span>
            <div className="chip-row">
              {TIME_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={filters.time === o.value}
                  className={`chip sm card-chip${filters.time === o.value ? ' selected' : ''}`}
                  onClick={() => toggleTime(o.value)}
                >
                  {o.label}
                </button>
              ))}
              {ESTILO_TAGS.map((o) => {
                const tag = `estilo:${o.value}`;
                const selected = filters.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selected}
                    className={`chip sm card-chip${selected ? ' selected' : ''}`}
                    onClick={() => toggleTag(tag)}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="filter-group">
            <span className="filter-label">Dificultad</span>
            <div className="chip-row">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={filters.difficulty === d}
                  className={`chip sm card-chip${filters.difficulty === d ? ' selected' : ''}`}
                  onClick={() => toggleDifficulty(d)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <span className="filter-label">Tipo de plato</span>
            <div className="chip-row">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={filters.category === c}
                  className={`chip sm card-chip${filters.category === c ? ' selected' : ''}`}
                  onClick={() => toggleCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {FACETS.map((facet) => (
            <div className="filter-group" key={facet.id}>
              <span className="filter-label">{facet.label}</span>
              <div className="chip-row">
                {facet.values.map((v) => {
                  const tag = makeTag(facet.id, v.value);
                  const selected = filters.tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={selected}
                      className={`chip sm card-chip${selected ? ' selected' : ''}`}
                      onClick={() => toggleTag(tag)}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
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
                <RecipeWideCard key={r.id} recipe={r} onOpen={() => onOpenRecipe(r.id)} />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
