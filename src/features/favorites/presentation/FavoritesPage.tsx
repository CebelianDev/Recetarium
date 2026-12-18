import { useMemo, useState } from 'react';
import type { Difficulty, Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { EmptyState, RecipeRowCard } from '../../../shared/ui/RecipeCards';

type SortMode = 'recientes' | 'rapidas' | 'faciles';

interface FavoritesPageProps {
  recipes: Recipe[];
  favoriteIds: string[];
  onOpenRecipe: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onOpenSearch: () => void;
}

const DIFFICULTY_RANK: Record<Difficulty, number> = {
  Fácil: 0,
  Media: 1,
  Elaborada: 2,
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export function FavoritesPage({
  recipes,
  favoriteIds,
  onOpenRecipe,
  onToggleFavorite,
  onOpenSearch,
}: FavoritesPageProps) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('recientes');

  const favorites = useMemo(() => {
    const byId = new Map(recipes.map((r) => [r.id, r]));
    let list = favoriteIds
      .map((id) => byId.get(id))
      .filter((r): r is Recipe => Boolean(r));

    const q = normalize(query.trim());
    if (q) list = list.filter((r) => normalize(r.title).includes(q));

    if (sort === 'rapidas') list = [...list].sort((a, b) => a.minutes - b.minutes);
    if (sort === 'faciles') {
      list = [...list].sort(
        (a, b) =>
          DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] ||
          a.minutes - b.minutes,
      );
    }
    return list;
  }, [recipes, favoriteIds, query, sort]);

  const sortChips: { value: SortMode; label: string }[] = [
    { value: 'recientes', label: 'Recientes' },
    { value: 'rapidas', label: 'Más rápidas' },
    { value: 'faciles', label: 'Fáciles' },
  ];

  return (
    <main className="page with-nav">
      <header className="screen-head top-xl">
        <div className="head-left">
          <span className="brand-badge sm">
            <Icon name="skillet" size={22} />
          </span>
          <div className="head-text">
            <span className="head-kicker">Tus platos guardados</span>
            <span className="head-title">Favoritos</span>
          </div>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Buscar y filtrar recetas"
          onClick={onOpenSearch}
        >
          <Icon name="tune" size={22} />
        </button>
      </header>

      <div className="stack">
        <form className="searchbar" role="search" onSubmit={(e) => e.preventDefault()}>
          <Icon name="search" size={20} />
          <input
            type="search"
            aria-label="Buscar en tus favoritos"
            placeholder="Buscar entre tus guardadas..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>

        <div className="row-scroll" aria-label="Ordenar favoritos">
          {sortChips.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={sort === c.value}
              className={`chip sm${sort === c.value ? ' selected' : ' soft'}`}
              style={{ minHeight: 36, fontSize: 14, lineHeight: '20px', padding: '4px 16px' }}
              onClick={() => setSort(c.value)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <section className="stack-md" aria-labelledby="saved-heading">
          <div className="section-head">
            <h2 id="saved-heading" className="section-title" style={{ margin: 0 }}>
              Colección guardada
            </h2>
            <span className="count-mono num">
              {favorites.length} {favorites.length === 1 ? 'receta' : 'recetas'}
            </span>
          </div>

          {favorites.length === 0 ? (
            favoriteIds.length === 0 ? (
              <EmptyState
                icon="favorite_border"
                title="Aún no tienes favoritos"
                text="Toca el corazón en cualquier receta para guardarla aquí."
              />
            ) : (
              <EmptyState
                icon="search_off"
                title="Sin coincidencias"
                text="Prueba con otra búsqueda entre tus guardadas."
              />
            )
          ) : (
            <div className="results-list">
              {favorites.map((r) => (
                <RecipeRowCard
                  key={r.id}
                  recipe={r}
                  onOpen={() => onOpenRecipe(r.id)}
                >
                  <button
                    type="button"
                    className="fav-toggle"
                    aria-pressed="true"
                    aria-label="Quitar de favoritos"
                    onClick={() => onToggleFavorite(r.id)}
                  >
                    <Icon name="favorite" size={20} filled />
                  </button>
                </RecipeRowCard>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
