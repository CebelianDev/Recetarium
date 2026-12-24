import { useEffect, useRef, useState } from 'react';
import type { Category, Difficulty, Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { BrandMark } from '../../../shared/ui/BrandMark';
import {
  EmptyState,
  RecipeGridCard,
  RecipeImage,
  RecipeWideCard,
} from '../../../shared/ui/RecipeCards';
import { HOME_CHIPS, useHomeFeed } from '../application/useHomeFeed';
import { HomeFiltersDropdown } from './HomeFiltersDropdown';
import type { SearchFilters, TimeFilter } from '../../search/domain/searchTypes';

interface HomePageProps {
  recipes: Recipe[];
  onOpenRecipe: (id: string) => void;
  onOpenSearch: (query?: string) => void;
  onSeeAll: () => void;
}

export function HomePage({
  recipes,
  onOpenRecipe,
  onOpenSearch,
  onSeeAll,
}: HomePageProps) {
  const [filters, setFilters] = useState<SearchFilters>({
    query: '',
    time: null,
    difficulty: null,
    category: null,
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchbarRef = useRef<HTMLDivElement>(null);

  const { featured, list, chip, setChip } = useHomeFeed(recipes, filters);

  const toggleTime = (t: TimeFilter) =>
    setFilters((f) => ({ ...f, time: f.time === t ? null : t }));
  const toggleDifficulty = (d: Difficulty) =>
    setFilters((f) => ({ ...f, difficulty: f.difficulty === d ? null : d }));
  const toggleCategory = (c: Category) =>
    setFilters((f) => ({ ...f, category: f.category === c ? null : c }));

  // Cerrar el desplegable al tocar fuera de él.
  useEffect(() => {
    if (!filtersOpen) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (searchbarRef.current && !searchbarRef.current.contains(e.target as Node)) {
        setFiltersOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [filtersOpen]);

  const gridRecipes = list.slice(0, 2);
  const wideRecipes = list.slice(2);

  return (
    <main className="page with-nav">
      <header className="screen-head top-xl">
        <div className="head-left">
          <BrandMark small />
          <div className="head-text">
            <span className="head-kicker">Tu cuaderno de cocina</span>
            <span className="head-title">Recetarium</span>
          </div>
        </div>
      </header>

      <div className="stack">
        <div ref={searchbarRef} className="searchbar-wrap">
          <form
            className="searchbar"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              onOpenSearch(filters.query.trim() || undefined);
            }}
          >
            <Icon name="search" size={20} style={{ color: 'var(--ink)' }} />
            <input
              type="search"
              aria-label="Buscar recetas o ingredientes"
              placeholder="Buscar pasta, pollo, postres..."
              value={filters.query}
              onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
            />
            <button
              type="button"
              className="sb-iconbtn"
              aria-label="Abrir filtros"
              aria-expanded={filtersOpen}
              aria-haspopup="true"
              onClick={() => setFiltersOpen((o) => !o)}
            >
              <Icon name="tune" size={18} />
            </button>
          </form>
          {filtersOpen && (
            <HomeFiltersDropdown
              filters={filters}
              onToggleTime={toggleTime}
              onToggleDifficulty={toggleDifficulty}
              onToggleCategory={toggleCategory}
            />
          )}
        </div>

        <div className="row-scroll" aria-label="Categorías rápidas">
          {HOME_CHIPS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={chip === c}
              className={`chip${chip === c ? ' selected' : ''}`}
              onClick={() => setChip(c)}
            >
              {c}
            </button>
          ))}
        </div>

        {featured && (
          <section className="stack-md" aria-labelledby="featured-heading">
            <div className="section-head">
              <h2 id="featured-heading" className="section-title" style={{ margin: 0 }}>
                Para cocinar hoy
              </h2>
              <span className="day-badge">
                <Icon name="auto_awesome" size={14} />
                Receta del día
              </span>
            </div>

            <button
              type="button"
              className="featured-card"
              onClick={() => onOpenRecipe(featured.id)}
            >
              <span className="featured-media">
                <RecipeImage recipe={featured} className="featured-img" />
                <span className="featured-gradient" />
                <span className="featured-time">
                  <Icon name="schedule" size={16} />
                  {featured.minutes} min
                </span>
                <span className="featured-title-row">
                  <span className="featured-title">{featured.title}</span>
                  <span className="diff-chip">{featured.difficulty}</span>
                </span>
              </span>
              <span className="featured-foot">
                <span className="featured-desc">{featured.description}</span>
                <span className="arrow-circle">
                  <Icon name="arrow_forward" size={20} />
                </span>
              </span>
            </button>
          </section>
        )}

        <section className="stack-md" aria-labelledby="popular-heading">
          <div className="section-head">
            <h2 id="popular-heading" className="section-title" style={{ margin: 0 }}>
              Recetas caseras
            </h2>
            <button type="button" className="link-btn" onClick={onSeeAll}>
              Ver todas
            </button>
          </div>

          {list.length === 0 ? (
            <EmptyState
              icon="search_off"
              title="Nada por aquí todavía"
              text="Prueba con otra categoría rápida."
            />
          ) : (
            <>
              <div className="grid-2">
                {gridRecipes.map((r) => (
                  <RecipeGridCard key={r.id} recipe={r} onOpen={() => onOpenRecipe(r.id)} />
                ))}
              </div>
              {wideRecipes.map((r) => (
                <RecipeWideCard
                  key={r.id}
                  recipe={r}
                  showCategory
                  onOpen={() => onOpenRecipe(r.id)}
                />
              ))}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
