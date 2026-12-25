import { useState } from 'react';
import type { Recipe } from '../../../shared/domain/types';
import { scaleAmount, servingsFactor } from '../../../shared/domain/amounts';
import { Icon } from '../../../shared/ui/Icon';
import { FractionText } from '../../../shared/ui/FractionText';
import { EmptyState, RecipeImage } from '../../../shared/ui/RecipeCards';

interface DetailPageProps {
  recipe: Recipe | undefined;
  servings: number;
  inShopping: boolean;
  onChangeServings: (servings: number) => void;
  onSaveToShopping: () => void;
  onBack: () => void;
  /** Solo para recetas del catálogo importado: eliminarlas de la app. */
  onDelete?: (id: string) => void;
}

const MIN_SERVINGS = 1;
const MAX_SERVINGS = 30;

export function DetailPage({
  recipe,
  servings,
  inShopping,
  onChangeServings,
  onSaveToShopping,
  onBack,
  onDelete,
}: DetailPageProps) {
  const [tab, setTab] = useState<'ingredientes' | 'pasos'>('ingredientes');
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [cookOpen, setCookOpen] = useState(false);
  const [cookStep, setCookStep] = useState(0);

  if (!recipe) {
    return (
      <main className="page subpage">
        <EmptyState
          icon="search_off"
          title="Receta no encontrada"
          text="Puede que la hayas eliminado."
        />
        <button type="button" className="btn-secondary" onClick={onBack}>
          Volver
        </button>
      </main>
    );
  }

  const toggleChecked = (index: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const openCookMode = () => {
    setCookStep(0);
    setCookOpen(true);
  };

  const handleShare = async () => {
    try {
      await navigator.share({
        title: recipe.title,
        text: `${recipe.title} — ${recipe.description}`,
      });
    } catch {
      // Sin Web Share (o cancelado): copiar al portapapeles si se puede.
      try {
        await navigator.clipboard.writeText(`${recipe.title} — ${recipe.description}`);
      } catch {
        /* sin portapapeles disponible */
      }
    }
  };

  const lastStep = cookStep >= recipe.steps.length - 1;
  const factor = servingsFactor(servings, recipe.portions);
  const adjusted = servings !== recipe.portions;

  return (
    <main className="page subpage">
      <header className="screen-head">
        <button type="button" className="icon-btn" aria-label="Volver" onClick={onBack}>
          <Icon name="arrow_back" size={22} />
        </button>
        <span className="t-label-lg c-ink2 grow text-center">{recipe.badge ?? recipe.category}</span>
        <div className="row-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label="Compartir receta"
            onClick={handleShare}
          >
            <Icon name="share" size={20} />
          </button>
          {recipe.origin === 'themealdb' && onDelete && (
            <button
              type="button"
              className="icon-btn"
              aria-label="Eliminar del catálogo"
              onClick={() => onDelete(recipe.id)}
            >
              <Icon name="delete" size={20} />
            </button>
          )}
        </div>
      </header>

      <div className="stack">
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="detail-hero">
            <RecipeImage recipe={recipe} className="detail-img" />
            <span className="detail-gradient" />
            <span className="detail-badge">{recipe.badge ?? recipe.category}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h1 className="t-display" style={{ margin: 0 }}>
              {recipe.title}
            </h1>
            <p className="t-body-lg c-ink2" style={{ margin: 0 }}>
              {recipe.description}
            </p>
          </div>

          <div className="meta-strip">
            <div className="meta-cell">
              <Icon name="schedule" size={20} />
              <span className="meta-value num">{recipe.minutes} min</span>
              <span className="meta-label">Tiempo</span>
            </div>
            <div className="meta-cell mid">
              <Icon name="restaurant" size={20} />
              <div className="meta-stepper">
                <button
                  type="button"
                  className="meta-step"
                  aria-label="Quitar una ración"
                  disabled={servings <= MIN_SERVINGS}
                  onClick={() => onChangeServings(Math.max(MIN_SERVINGS, servings - 1))}
                >
                  <Icon name="remove" size={16} />
                </button>
                <span className="meta-value num">{servings} porc.</span>
                <button
                  type="button"
                  className="meta-step"
                  aria-label="Añadir una ración"
                  disabled={servings >= MAX_SERVINGS}
                  onClick={() => onChangeServings(Math.min(MAX_SERVINGS, servings + 1))}
                >
                  <Icon name="add" size={16} />
                </button>
              </div>
              <span className="meta-label">Raciones</span>
            </div>
            <div className="meta-cell">
              <Icon name="skillet" size={20} />
              <span className="meta-value">{recipe.difficulty}</span>
              <span className="meta-label">Dificultad</span>
            </div>
          </div>

          <button type="button" className="btn-primary" onClick={openCookMode}>
            <Icon name="skillet" size={20} />
            Empezar modo cocina
          </button>
          <button type="button" className="btn-secondary" onClick={onSaveToShopping}>
            <Icon name={inShopping ? 'check_circle' : 'shopping_basket'} size={20} />
            {inShopping
              ? 'Guardada en la lista de la compra'
              : 'Añadir a la lista de la compra'}
          </button>
        </section>

        <section aria-label="Contenido de la receta">
          <div className="tabs" role="tablist" aria-label="Secciones de la receta">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'ingredientes'}
              className="tab"
              onClick={() => setTab('ingredientes')}
            >
              <Icon name="grocery" size={18} />
              Ingredientes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'pasos'}
              className="tab"
              onClick={() => setTab('pasos')}
            >
              <Icon name="format_list_numbered" size={18} />
              Pasos
            </button>
          </div>

          {tab === 'ingredientes' ? (
            <div role="tabpanel" style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {adjusted && (
                <div className="scaled-hint">
                  <Icon name="tune" size={16} />
                  <span>
                    Cantidades para {servings} {servings === 1 ? 'ración' : 'raciones'}
                  </span>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => onChangeServings(recipe.portions)}
                  >
                    Restablecer
                  </button>
                </div>
              )}
              {recipe.ingredients.map((ing, i) => (
                <label key={`${ing.name}-${i}`} className="check-row">
                  <span className="check-left">
                    <input
                      type="checkbox"
                      checked={checked.has(i)}
                      onChange={() => toggleChecked(i)}
                    />
                    <span className="check-name">{ing.name}</span>
                  </span>
                  <span className="check-amount num">
                    <FractionText text={scaleAmount(ing.amount, factor)} />
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <div role="tabpanel" style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
              {recipe.steps.map((step, i) => (
                <article key={i} className="step-card">
                  <span className="step-kicker">
                    Paso {i + 1} de {recipe.steps.length}
                  </span>
                  <p className="step-text">{step}</p>
                </article>
              ))}
              {recipe.notes && (
                <div className="notes-card">
                  <span className="t-label-lg">Notas de cocina</span>
                  <p className="t-body-md c-muted" style={{ margin: 0 }}>
                    {recipe.notes}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {cookOpen && (
        <div className="cook-overlay" role="dialog" aria-label="Modo cocina">
          <div className="cook-head">
            <span className="t-label-lg">Modo cocina</span>
            <button
              type="button"
              className="icon-btn"
              style={{ background: 'var(--soft)' }}
              aria-label="Cerrar modo cocina"
              onClick={() => setCookOpen(false)}
            >
              <Icon name="close" size={22} />
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <span className="cook-counter num">
              Paso {cookStep + 1} / {recipe.steps.length}
            </span>
            <p className="cook-text">{recipe.steps[cookStep]}</p>
          </div>
          <div className="cook-actions">
            <button
              type="button"
              className="btn-secondary"
              disabled={cookStep === 0}
              onClick={() => setCookStep((s) => Math.max(0, s - 1))}
            >
              Anterior
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                if (lastStep) setCookOpen(false);
                else setCookStep((s) => s + 1);
              }}
            >
              {lastStep ? 'Terminar' : 'Siguiente paso'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
