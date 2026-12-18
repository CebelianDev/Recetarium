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

/** Tarjeta de rejilla 2 columnas (Inicio): foto, badge de tiempo, título y meta. */
export function RecipeGridCard({ recipe, onOpen }: { recipe: Recipe; onOpen: () => void }) {
  return (
    <button type="button" className="recipe-grid-card" onClick={onOpen}>
      <span className="recipe-grid-media">
        <RecipeImage recipe={recipe} className="recipe-grid-img" />
        <span className="recipe-time-badge">{recipe.minutes} min</span>
      </span>
      <span className="recipe-grid-body">
        <span className="recipe-grid-title">{recipe.title}</span>
        <span className="recipe-grid-meta">
          {recipe.difficulty} · {recipe.portions} porc.
        </span>
      </span>
    </button>
  );
}

/** Tarjeta horizontal ancha (Inicio/Búsqueda): foto pequeña + título + meta. */
export function RecipeWideCard({
  recipe,
  onOpen,
  showCategory = false,
}: {
  recipe: Recipe;
  onOpen: () => void;
  showCategory?: boolean;
}) {
  return (
    <button type="button" className="recipe-wide-card" onClick={onOpen}>
      <RecipeImage recipe={recipe} className="recipe-wide-img" />
      <span className="recipe-wide-body">
        {showCategory && <span className="recipe-wide-eyebrow">{recipe.category}</span>}
        <span className="recipe-wide-title">{recipe.title}</span>
        <span className="recipe-wide-meta">
          {recipe.minutes} min · {recipe.difficulty} · {recipe.portions} porc.
        </span>
      </span>
    </button>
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
            {recipe.minutes} min · {recipe.difficulty}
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
