import { useEffect, useState } from 'react';
import type { Recipe } from '../../../shared/domain/types';
import { scaleAmount, servingsFactor } from '../../../shared/domain/amounts';
import { parseStepDuration } from '../../../shared/domain/duration';
import { CookTimerBar, CookTimerPill } from './CookTimer';
import { useCookTimers } from './useCookTimers';
import { Icon } from '../../../shared/ui/Icon';
import { AppHeader } from '../../../shared/ui/AppHeader';
import { ChefHatIcon } from '../../../shared/ui/ChefHatIcon';
import { FractionText } from '../../../shared/ui/FractionText';
import { EmptyState, RecipeImage } from '../../../shared/ui/RecipeCards';

export interface CookOpenRequest {
  recipeId: string;
  stepIndex: number;
  /** Acción pulsada en la notificación nativa: abrir el banner o «Detener». */
  actionId: string;
  requestId: number;
}

interface DetailPageProps {
  recipe: Recipe | undefined;
  servings: number;
  inShopping: boolean;
  onChangeServings: (servings: number) => void;
  onSaveToShopping: () => void;
  onBack: () => void;
  /** Solo para recetas del catálogo importado: eliminarlas de la app. */
  onDelete?: (id: string) => void;
  onToggleFavorite?: (id: string) => void;
  /** Petición de abrir Modo Chef en un paso concreto desde la notificación. */
  cookRequest?: CookOpenRequest | null;
  onCookRequestHandled?: () => void;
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
  onToggleFavorite,
  cookRequest,
  onCookRequestHandled,
}: DetailPageProps) {
  const [tab, setTab] = useState<'ingredientes' | 'pasos'>('ingredientes');
  const [cookOpen, setCookOpen] = useState(false);
  const [cookStep, setCookStep] = useState(0);
  const timers = useCookTimers(recipe?.id ?? '', recipe?.title ?? '', recipe?.steps ?? []);

  // Abrir Modo Chef en el paso indicado al pulsar la notificación nativa.
  useEffect(() => {
    if (!cookRequest || !recipe || cookRequest.recipeId !== recipe.id) return;
    const step = Math.max(0, Math.min(recipe.steps.length - 1, cookRequest.stepIndex));
    setCookOpen(true);
    setCookStep(step);
    // El aviso ya se atendió (banner o botón «Detener»): limpiar temporizador y notificación.
    timers.dismiss(step);
    onCookRequestHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cookRequest, recipe?.id, recipe?.steps.length]);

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

  const openCookMode = () => {
    setCookStep(0);
    setCookOpen(true);
  };

  const lastStep = cookStep >= recipe.steps.length - 1;
  const factor = servingsFactor(servings, recipe.portions);
  const adjusted = servings !== recipe.portions;
  const currentStepText = recipe.steps[cookStep] ?? '';
  const stepDuration = parseStepDuration(currentStepText);
  const currentTimer = stepDuration ? timers.getTimer(cookStep, stepDuration.seconds) : null;

  return (
    <main className="page subpage">
      <AppHeader
        left={
          <button type="button" className="icon-btn" aria-label="Volver" onClick={onBack}>
            <Icon name="arrow_back" size={22} />
          </button>
        }
        right={
          <div className="row-actions">
            {!recipe.createdByUser && onToggleFavorite && (
              <button
                type="button"
                className={`icon-btn fav-toggle${recipe.favorite ? ' active' : ''}`}
                aria-label={recipe.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                onClick={() => onToggleFavorite?.(recipe.id)}
              >
                <ChefHatIcon size={20} />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                className="icon-btn"
                aria-label="Eliminar receta"
                onClick={() => onDelete(recipe.id)}
              >
                <Icon name="delete" size={20} />
              </button>
            )}
          </div>
        }
      />

      <div className="stack">
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="detail-hero">
            <RecipeImage recipe={recipe} className="detail-img" eager />
            <span className="detail-gradient" />
            <span className="detail-badge">{recipe.badge ?? recipe.category}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h1 className="t-display detail-title" style={{ margin: 0 }}>
              {recipe.title}
            </h1>
            <p className="t-body-lg c-ink2" style={{ margin: 0 }}>
              <FractionText text={recipe.description} />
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

          <div className="detail-actions">
            <button type="button" className="btn-primary" onClick={openCookMode}>
              <Icon name="skillet" size={20} />
              Modo Chef
            </button>
            <button type="button" className="btn-secondary" onClick={onSaveToShopping}>
              <Icon name={inShopping ? 'check_circle' : 'shopping_basket'} size={20} />
              {inShopping ? 'Guardada en la cesta' : 'Añadir a la cesta'}
            </button>
          </div>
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
                <div key={`${ing.name}-${i}`} className="check-row detail-ingredient">
                  <span className="check-name">{ing.name}</span>
                  <span className="check-amount num">
                    <FractionText text={scaleAmount(ing.amount, factor)} />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div role="tabpanel" style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
              {recipe.steps.map((step, i) => (
                <article key={i} className="step-card">
                  <span className="step-kicker">
                    Paso {i + 1} de {recipe.steps.length}
                  </span>
                  <p className="step-text">
                    <FractionText text={step} />
                  </p>
                </article>
              ))}
              {recipe.notes && (
                <div className="notes-card">
                  <span className="t-label-lg">Notas de cocina</span>
                  <p className="t-body-md c-muted" style={{ margin: 0 }}>
                    <FractionText text={recipe.notes} />
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {cookOpen && (
        <div className="cook-overlay" role="dialog" aria-label="Modo Chef">
          <div className="cook-head">
            <span className="t-label-lg">Modo Chef</span>
            <button
              type="button"
              className="icon-btn"
              style={{ background: 'var(--soft)' }}
              aria-label="Cerrar Modo Chef"
              onClick={() => setCookOpen(false)}
            >
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="cook-body">
            <div className="cook-counter-row">
              <span className="cook-counter num">
                Paso {cookStep + 1} / {recipe.steps.length}
              </span>
              {stepDuration && currentTimer && (
                <CookTimerPill
                  key={cookStep}
                  stepLabel={`Paso ${cookStep + 1}`}
                  timer={currentTimer}
                  onStart={(seconds) => timers.start(cookStep, seconds)}
                />
              )}
            </div>
            <p className="cook-text">
              <FractionText text={currentStepText} />
            </p>
          </div>
          <div className="cook-foot">
            {stepDuration && currentTimer && currentTimer.status !== 'ready' && (
              <CookTimerBar
                timer={currentTimer}
                onPause={() => timers.pause(cookStep)}
                onResume={() => timers.resume(cookStep)}
                onRestart={() => timers.start(cookStep, currentTimer.total)}
                onDismiss={() => timers.dismiss(cookStep)}
              />
            )}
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
        </div>
      )}
    </main>
  );
}
