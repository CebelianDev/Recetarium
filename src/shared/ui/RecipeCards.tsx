import type { ReactNode } from 'react';
import type { Recipe } from '../domain/types';
import { Icon } from './Icon';
import { ChefHatIcon } from './ChefHatIcon';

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
        <ChefHatIcon size={20} />
      </button>
    </div>
  );
}

/** Tarjeta horizontal ancha (Inicio/Búsqueda): misma estética que las filas de recetas. */
export function RecipeWideCard({
  recipe,
  onOpen,
  isFavorite = false,
  onToggleFavorite,
}: {
  recipe: Recipe;
  onOpen: () => void;
  /** Conservado por compatibilidad: el diseño de fila siempre muestra la categoría. */
  showCategory?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
}) {
  return (
    <div className="recipe-row-card">
      <button type="button" className="recipe-row-main" onClick={onOpen}>
        <span className="recipe-row-media">
          <RecipeImage recipe={recipe} className="recipe-row-img" />
          <span className="card-shade" aria-hidden="true" />
          <span className="card-time-pill recipe-row-time">
            <Icon name="schedule" size={12} />
            {recipe.minutes} min
          </span>
        </span>
        <span className="recipe-row-body">
          <span className="recipe-row-eyebrow">{recipe.category}</span>
          <span className="recipe-row-title">{recipe.title}</span>
          <span className="recipe-row-meta">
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
      {onToggleFavorite && (
        <div className="row-actions">
          <button
            type="button"
            className={`icon-btn fav-toggle${isFavorite ? ' active' : ''}`}
            aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(recipe.id);
            }}
          >
            <ChefHatIcon size={20} />
          </button>
        </div>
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
        <span className="recipe-row-media">
          <RecipeImage recipe={recipe} className="recipe-row-img" />
          <span className="card-shade" aria-hidden="true" />
          <span className="card-time-pill recipe-row-time">
            <Icon name="schedule" size={12} />
            {recipe.minutes} min
          </span>
        </span>
        <span className="recipe-row-body">
          <span className="recipe-row-eyebrow">{recipe.category}</span>
          <span className="recipe-row-title">{recipe.title}</span>
          <span className="recipe-row-meta">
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
