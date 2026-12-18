import { useState } from 'react';
import type { Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import type { SearchPrefill } from '../../search/domain/searchTypes';

interface CategoriesPageProps {
  recipes: Recipe[];
  onOpenSearch: (prefill?: SearchPrefill) => void;
  onOpenFavorites: () => void;
}

interface CategoryDef {
  name: string;
  icon: string;
  cardClass: string;
  iconClass: string;
  count: (recipes: Recipe[]) => number;
  prefill: SearchPrefill;
}

const CATEGORY_DEFS: CategoryDef[] = [
  {
    name: 'Desayunos',
    icon: 'bakery_dining',
    cardClass: 'soft',
    iconClass: 'ink',
    count: (rs) => rs.filter((r) => r.category === 'Desayunos').length,
    prefill: { category: 'Desayunos' },
  },
  {
    name: 'Almuerzos',
    icon: 'lunch_dining',
    cardClass: 'warm',
    iconClass: 'terracotta',
    count: (rs) => rs.filter((r) => r.category === 'Almuerzos').length,
    prefill: { category: 'Almuerzos' },
  },
  {
    name: 'Sopas y cremas',
    icon: 'soup_kitchen',
    cardClass: 'warm',
    iconClass: 'ink',
    count: (rs) => rs.filter((r) => r.category === 'Sopas y cremas').length,
    prefill: { category: 'Sopas y cremas' },
  },
  {
    name: 'Postres',
    icon: 'cake',
    cardClass: 'soft',
    iconClass: 'terracotta',
    count: (rs) => rs.filter((r) => r.category === 'Postres').length,
    prefill: { category: 'Postres' },
  },
  {
    name: 'Vegano',
    icon: 'eco',
    cardClass: 'plain',
    iconClass: 'success',
    count: (rs) => rs.filter((r) => r.category === 'Vegano').length,
    prefill: { category: 'Vegano' },
  },
  {
    name: 'Rápidas',
    icon: 'bolt',
    cardClass: 'plain',
    iconClass: 'terracotta',
    count: (rs) => rs.filter((r) => r.minutes <= 20).length,
    prefill: { time: 'lt30' },
  },
];

const TIME_CHIPS: { label: string; icon: string; time: SearchPrefill['time'] }[] = [
  { label: 'Menos de 15 min', icon: 'timer', time: 'le15' },
  { label: '15–30 min', icon: 'schedule', time: 'lt30' },
  { label: 'Fuego lento', icon: 'oven_gen', time: 'gt45' },
];

export function CategoriesPage({ recipes, onOpenSearch, onOpenFavorites }: CategoriesPageProps) {
  const [query, setQuery] = useState('');

  return (
    <main className="page with-nav">
      <header className="screen-head top-xl">
        <div className="head-left">
          <span className="brand-badge sm">
            <Icon name="skillet" size={22} />
          </span>
          <div className="head-text">
            <span className="head-kicker">Explorar por tipo</span>
            <span className="head-title">Categorías</span>
          </div>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Ver recetas favoritas"
          onClick={onOpenFavorites}
        >
          <Icon name="favorite" size={22} filled />
        </button>
      </header>

      <div className="stack">
        <form
          className="searchbar"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            onOpenSearch(query.trim() ? { query: query.trim() } : undefined);
          }}
        >
          <Icon name="search" size={20} />
          <input
            type="search"
            aria-label="Buscar categoría o ingrediente"
            placeholder="Buscar categoría o ingrediente..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            className="sb-iconbtn plain"
            aria-label="Abrir filtros"
            onClick={() => onOpenSearch()}
          >
            <Icon name="tune" size={18} />
          </button>
        </form>

        <button
          type="button"
          className="banner-dark"
          aria-label="Sugerencia rápida: ir a buscar"
          onClick={() => onOpenSearch()}
        >
          <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="banner-eyebrow">Cocina de temporada</span>
            <span className="banner-title">¿Qué te apetece cocinar hoy?</span>
          </span>
          <span className="banner-arrow">
            <Icon name="arrow_forward" size={22} />
          </span>
        </button>

        <section className="stack-md" aria-labelledby="categories-heading">
          <h2 id="categories-heading" className="section-title" style={{ margin: 0 }}>
            Tipos de plato
          </h2>
          <div className="cat-grid">
            {CATEGORY_DEFS.map((c) => {
              const n = c.count(recipes);
              return (
                <button
                  key={c.name}
                  type="button"
                  className={`cat-card ${c.cardClass}`}
                  onClick={() => onOpenSearch(c.prefill)}
                >
                  <span className={`cat-icon ${c.iconClass}`}>
                    <Icon name={c.icon} size={24} />
                  </span>
                  <span className="cat-text">
                    <span className="cat-name">{c.name}</span>
                    <span className="cat-count num">
                      {n} {n === 1 ? 'receta' : 'recetas'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="stack-md" aria-labelledby="time-heading">
          <h2 id="time-heading" className="section-title" style={{ margin: 0 }}>
            Según el tiempo que tengas
          </h2>
          <div className="chip-row">
            {TIME_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                className="chip card-chip"
                onClick={() => onOpenSearch({ time: chip.time })}
              >
                <Icon name={chip.icon} size={18} />
                {chip.label}
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
