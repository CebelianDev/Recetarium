import { useState } from 'react';
import type { Category, Difficulty, Recipe } from '../../../shared/domain/types';
import { CATEGORIES } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { EmptyState, RecipeWideCard } from '../../../shared/ui/RecipeCards';
import { useSearchRecipes } from '../application/useSearchRecipes';
import {
  PROTOTYPE_DEFAULTS,
  TIME_OPTIONS,
  type SearchFilters,
  type SearchPrefill,
  type TimeFilter,
} from '../domain/searchTypes';

interface SearchPageProps {
  recipes: Recipe[];
  initial?: SearchPrefill;
  onOpenRecipe: (id: string) => void;
  onBack: () => void;
}

const DIFFICULTIES: Difficulty[] = ['Fácil', 'Media', 'Elaborada'];
const SUGGESTIONS = ['limón', 'calabaza', 'huevos'];

function initialFilters(prefill?: SearchPrefill): SearchFilters {
  if (!prefill) return { ...PROTOTYPE_DEFAULTS };
  return {
    query: prefill.query ?? '',
    time: prefill.time ?? null,
    difficulty: prefill.difficulty ?? null,
    category: prefill.category ?? null,
  };
}

export function SearchPage({ recipes, initial, onOpenRecipe, onBack }: SearchPageProps) {
  const [filters, setFilters] = useState<SearchFilters>(() => initialFilters(initial));
  const results = useSearchRecipes(recipes, filters);

  const toggleTime = (t: TimeFilter) =>
    setFilters((f) => ({ ...f, time: f.time === t ? null : t }));
  const toggleDifficulty = (d: Difficulty) =>
    setFilters((f) => ({ ...f, difficulty: f.difficulty === d ? null : d }));
  const toggleCategory = (c: Category) =>
    setFilters((f) => ({ ...f, category: f.category === c ? null : c }));

  const clearAll = () =>
    setFilters({ query: '', time: null, difficulty: null, category: null });

  return (
    <main className="page subpage">
      <header className="screen-head">
        <button type="button" className="icon-btn" aria-label="Volver al inicio" onClick={onBack}>
          <Icon name="arrow_back" size={22} />
        </button>
        <h1 className="t-headline-md grow text-center" style={{ margin: 0 }}>
          Buscar y filtrar
        </h1>
        <button type="button" className="link-btn" onClick={clearAll} style={{ minHeight: 44, padding: '0 8px' }}>
          Limpiar
        </button>
      </header>

      <div className="stack">
        <section aria-label="Campo de búsqueda" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <form
            className="searchbar active"
            role="search"
            onSubmit={(e) => e.preventDefault()}
          >
            <Icon name="search" size={20} style={{ color: 'var(--ink)' }} />
            <input
              type="search"
              aria-label="Buscar recetas o ingredientes"
              placeholder="Prueba con 'calabaza', 'pasta' o 'rápida'"
              value={filters.query}
              onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
            />
            <button type="submit" className="sb-iconbtn plain" aria-label="Buscar">
              <Icon name="arrow_forward" size={20} />
            </button>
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
            Filtros activos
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
                  {...{}}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
