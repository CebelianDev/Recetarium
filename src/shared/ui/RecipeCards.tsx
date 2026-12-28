import type { ReactNode } from 'react';
import type { Recipe } from '../domain/types';
import { Icon } from './Icon';

export function RecipeImage({ recipe, className = '' }: { recipe: Recipe; className?: string }) {
  if (recipe.image) {
    return <img src={recipe.image} alt={recipe.title} className={className} />;
  }
  return (
    <div className={`recipe-img-fallback ${className}`} aria-hidden="true">
      <Icon name="skillet" size={36} />
    </div>
  );
}

/** Tarjeta de rejilla (Inicio): foto con degradado, badge de tiempo, título y meta. */
export function RecipeGridCard({
  recipe,
  onOpen,
  isFavorite = false,
  onToggleFavorite,
}: {
  recipe: Recipe;
  onOpen: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
}) {
  return (
    <div className="recipe-grid-card">
      <button type="button" className="recipe-grid-main" onClick={onOpen}>
        <span className="recipe-grid-media">
          <RecipeImage recipe={recipe} className="recipe-grid-img" />
          <span className="card-shade" aria-hidden="true" />
          <span className="card-time-pill">
            <Icon name="schedule" size={13} />
            {recipe.minutes} min
          </span>
        </span>
        <span className="recipe-grid-body">
          <span className="recipe-grid-title">{recipe.title}</span>
          <span className="recipe-grid-meta">
            <span className="diff-indicator" data-difficulty={recipe.difficulty}>
              <span className="diff-dot" aria-hidden="true" />
              {recipe.difficulty}
            </span>
            <span className="meta-sep" aria-hidden="true">
              ·
            </span>
            <span>{recipe.portions} porc.</span>
          </span>
        </span>
      </button>
      <button
        type="button"
        className={`recipe-grid-fav${isFavorite ? ' active' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite?.(recipe.id);
        }}
        aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
      >
        <Icon name="chef_hat" size={20} />
      </button>
    </div>
  );
}

/** Tarjeta horizontal ancha (Inicio/Búsqueda): foto pequeña + título + meta. */
export function RecipeWideCard({
  recipe,
  onOpen,
  showCategory = false,
  isFavorite = false,
  onToggleFavorite,
}: {
  recipe: Recipe;
  onOpen: () => void;
  showCategory?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
}) {
  return (
    <div className="recipe-wide-card">
      <button type="button" className="recipe-wide-main" onClick={onOpen}>
        <RecipeImage recipe={recipe} className="recipe-wide-img" />
        <span className="recipe-wide-body">
          {showCategory && <span className="recipe-wide-eyebrow">{recipe.category}</span>}
          <span className="recipe-wide-title">{recipe.title}</span>
          <span className="recipe-wide-meta">
            {recipe.minutes} min ·{' '}
            <span className="diff-indicator" data-difficulty={recipe.difficulty}>
              <span className="diff-dot" aria-hidden="true" />
              {recipe.difficulty}
            </span>{' '}
            · {recipe.portions} porc.
          </span>
        </span>
      </button>
      {onToggleFavorite && (
        <button
          type="button"
          className={`icon-btn fav-toggle recipe-wide-fav${isFavorite ? ' active' : ''}`}
          aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(recipe.id);
          }}
        >
          <Icon name="chef_hat" size={20} />
        </button>
      )}
    </div>
  );
}

/** Fila con foto + título/meta y acciones a la derecha (Favoritos, Mis recetas). */
export function RecipeRowCard({
  recipe,
  onOpen,
  children,
}: {
  recipe: Recipe;
  onOpen: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="recipe-row-card">
      <button type="button" className="recipe-row-main" onClick={onOpen}>
        <RecipeImage recipe={recipe} className="recipe-row-img" />
        <span className="recipe-row-body">
          <span className="recipe-row-title">{recipe.title}</span>
          <span className="recipe-row-meta">
            {recipe.minutes} min ·{' '}
            <span className="diff-indicator" data-difficulty={recipe.difficulty}>
              <span className="diff-dot" aria-hidden="true" />
              {recipe.difficulty}
            </span>
          </span>
        </span>
      </button>
      {children}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
}: {
  icon: string;
  title: string;
  text: string;
}) {
  return (
    <div className="empty-state">
      <Icon name={icon} size={36} className="empty-state-icon" />
      <p className="empty-state-title">{title}</p>
      <p className="empty-state-text">{text}</p>
    </div>
  );
}
