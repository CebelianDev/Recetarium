import { useState } from 'react';
import type { Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { EmptyState, RecipeImage } from '../../../shared/ui/RecipeCards';

interface DetailPageProps {
  recipe: Recipe | undefined;
  isFavorite: boolean;
  inShopping: boolean;
  onToggleFavorite: () => void;
  onToggleShopping: () => void;
  onBack: () => void;
}

export function DetailPage({
  recipe,
  isFavorite,
  inShopping,
  onToggleFavorite,
  onToggleShopping,
  onBack,
}: DetailPageProps) {
  const [tab, setTab] = useState<'ingredientes' | 'pasos'>('ingredientes');
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [cookOpen, setCookOpen] = useState(false);
  const [cookStep, setCookStep] = useState(0);

  if (!recipe) {
    return (
      <main className="page with-nav">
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

  return (
    <main className="page with-nav">
      <header className="screen-head">
        <button type="button" className="icon-btn" aria-label="Volver" onClick={onBack}>
          <Icon name="arrow_back" size={22} />
        </button>
        <span className="t-label-lg c-ink2 grow text-center">{recipe.badge ?? recipe.category}</span>
        <div className="row-actions">
          <button
            type="button"
            className="fav-toggle"
            aria-pressed={isFavorite}
            aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            onClick={onToggleFavorite}
          >
            <Icon name="favorite" size={22} filled={isFavorite} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Compartir receta"
            onClick={handleShare}
          >
            <Icon name="share" size={20} />
          </button>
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
              <span className="meta-value num">{recipe.portions} porc.</span>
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
          <button type="button" className="btn-secondary" onClick={onToggleShopping}>
            <Icon name={inShopping ? 'check_circle' : 'shopping_basket'} size={20} />
            {inShopping ? 'En la lista de la compra' : 'Añadir a la compra'}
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
                  <span className="check-amount num">{ing.amount}</span>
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
