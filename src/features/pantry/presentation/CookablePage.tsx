import { useMemo, useState } from 'react';
import type { PantryState, Recipe, ShoppingState } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { EmptyState, RecipeImage } from '../../../shared/ui/RecipeCards';
import { canonicalIngredientKey } from '../../../shared/domain/ingredients';
import { buildShoppingItems } from '../../../shared/domain/shoppingList';
import { getCookableGroups, type CookStatus } from '../domain/pantry';

type ResultsFilter = 'all' | 'ready' | 'almost';

interface CookablePageProps {
  recipes: Recipe[];
  pantry: PantryState;
  shopping: ShoppingState;
  /** Raciones elegidas por receta (solo en memoria); si falta, se usa recipe.portions. */
  servings: Record<string, number>;
  onBack: () => void;
  onOpenRecipe: (id: string) => void;
  onChangeServings: (recipeId: string, servings: number) => void;
  onAddMissing: (recipeId: string, ingredientNames: string[], servings?: number) => void;
}

const MIN_SERVINGS = 1;
const MAX_SERVINGS = 30;

const MATCH_CLASS: Record<CookStatus, string> = {
  ready: 'ok',
  almost: 'warn',
  ideas: 'off',
};

export function CookablePage({
  recipes,
  pantry,
  shopping,
  servings,
  onBack,
  onOpenRecipe,
  onChangeServings,
  onAddMissing,
}: CookablePageProps) {
  const [filter, setFilter] = useState<ResultsFilter>('all');

  const groups = useMemo(
    () => getCookableGroups(recipes, pantry.owned),
    [recipes, pantry.owned],
  );

  const inShoppingKeys = useMemo(
    () =>
      new Set(
        buildShoppingItems(recipes, shopping).map((item) =>
          canonicalIngredientKey(item.name),
        ),
      ),
    [recipes, shopping],
  );

  const sections = [
    {
      key: 'ready' as const,
      title: 'Puedes cocinar ahora',
      items: groups.ready,
      countClass: 'lime',
    },
    {
      key: 'almost' as const,
      title: 'Casi lista',
      items: groups.almost,
      countClass: '',
    },
    {
      key: 'ideas' as const,
      title: 'Otras ideas',
      items: groups.ideas,
      countClass: '',
    },
  ].filter((section) => (filter === 'all' || filter === section.key) && section.items.length > 0);

  return (
    <main className="page with-nav">
      <header className="screen-head">
        <button type="button" className="icon-btn" aria-label="Volver" onClick={onBack}>
          <Icon name="arrow_back" size={22} />
        </button>
        <div className="head-text grow text-center">
          <span className="head-kicker">Despensa</span>
          <h1 className="head-title" style={{ margin: 0 }}>
            Qué cocinar
          </h1>
        </div>
        <span
          className="aisle-count lime num"
          style={{ minWidth: 40, textAlign: 'center' }}
          aria-label={`${pantry.owned.length} ingredientes en casa`}
        >
          {pantry.owned.length}
        </span>
      </header>

      <div className="stack">
        <div className="chip-row" role="group" aria-label="Filtrar recetas">
          <button
            type="button"
            className={`chip sm${filter === 'all' ? ' selected' : ''}`}
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            Todas · {groups.all.length}
          </button>
          <button
            type="button"
            className={`chip sm${filter === 'ready' ? ' selected' : ''}`}
            aria-pressed={filter === 'ready'}
            onClick={() => setFilter('ready')}
          >
            Completas · {groups.ready.length}
          </button>
          <button
            type="button"
            className={`chip sm${filter === 'almost' ? ' selected' : ''}`}
            aria-pressed={filter === 'almost'}
            onClick={() => setFilter('almost')}
          >
            Casi · {groups.almost.length}
          </button>
        </div>

        {sections.length === 0 ? (
          recipes.length === 0 ? (
            <EmptyState
              icon="menu_book"
              title="No hay recetas todavía"
              text="Crea una receta en Recetas para ver qué puedes cocinar con lo que tienes en casa."
            />
          ) : (
            <EmptyState
              icon="search_off"
              title="Nada en esta sección"
              text="Prueba con otro filtro o añade más ingredientes a tu despensa."
            />
          )
        ) : (
          sections.map((section) => (
            <section
              key={section.key}
              className="pantry-result-section"
              aria-label={section.title}
            >
              <div className="pantry-result-head">
                <h2 className="pantry-result-title">{section.title}</h2>
                <span className={`aisle-count ${section.countClass}`}>
                  {section.items.length}
                </span>
              </div>

              <div className="pantry-result-list">
                {section.items.map((entry) => {
                  const { recipe, total, ownedCount, missing, status } = entry;
                  // Raciones: las ajustadas en la sesión o, si ya está en la compra,
                  // las que se guardaron allí (para no comprar de menos al cambiarlas).
                  const portions =
                    servings[recipe.id] ??
                    (shopping.selectedRecipeIds.includes(recipe.id)
                      ? shopping.servingsByRecipe?.[recipe.id]
                      : undefined) ??
                    recipe.portions;
                  const percent = total > 0 ? Math.round((ownedCount / total) * 100) : 100;
                  const pendingMissing = missing.filter(
                    (name) => !inShoppingKeys.has(canonicalIngredientKey(name)),
                  );

                  return (
                    <article key={recipe.id} className="pantry-card">
                      <button
                        type="button"
                        className="pantry-card-open"
                        onClick={() => onOpenRecipe(recipe.id)}
                      >
                        <RecipeImage recipe={recipe} className="pantry-card-img" />
                        <span className="pantry-card-body">
                          <span className="pantry-card-top">
                            <span className="pantry-card-title">{recipe.title}</span>
                            <span className={`pantry-match ${MATCH_CLASS[status]}`}>
                              {ownedCount}/{total}
                            </span>
                          </span>
                          <span className="pantry-card-sub">
                            {missing.length === 0 ? (
                              <>
                                <span className="pantry-ok-dot" aria-hidden="true" />
                                No falta nada · {recipe.minutes} min
                              </>
                            ) : (
                              <>
                                Te {missing.length === 1 ? 'falta' : 'faltan'}{' '}
                                {missing.length}{' '}
                                {missing.length === 1 ? 'ingrediente' : 'ingredientes'}
                              </>
                            )}
                          </span>
                          <span className="pantry-bar" aria-hidden="true">
                            <i
                              className={missing.length === 0 ? 'full' : undefined}
                              style={{ width: `${percent}%` }}
                            />
                          </span>
                        </span>
                      </button>

                      <div className="pantry-servings">
                        <span className="pantry-servings-label">Raciones</span>
                        <div className="meta-stepper">
                          <button
                            type="button"
                            className="meta-step"
                            aria-label={`Quitar una ración a ${recipe.title}`}
                            disabled={portions <= MIN_SERVINGS}
                            onClick={() =>
                              onChangeServings(recipe.id, Math.max(MIN_SERVINGS, portions - 1))
                            }
                          >
                            <Icon name="remove" size={16} />
                          </button>
                          <span className="meta-value">{portions} porc.</span>
                          <button
                            type="button"
                            className="meta-step"
                            aria-label={`Añadir una ración a ${recipe.title}`}
                            disabled={portions >= MAX_SERVINGS}
                            onClick={() =>
                              onChangeServings(recipe.id, Math.min(MAX_SERVINGS, portions + 1))
                            }
                          >
                            <Icon name="add" size={16} />
                          </button>
                        </div>
                      </div>

                      {pendingMissing.length > 0 && (
                        <div className="pantry-missing">
                          {pendingMissing.map((name) => (
                            <button
                              key={name}
                              type="button"
                              className="pantry-missing-chip"
                              aria-label={`Añadir ${name} a la compra`}
                              onClick={() => onAddMissing(recipe.id, [name], portions)}
                            >
                              {name}
                              <Icon name="add" size={14} />
                            </button>
                          ))}
                          {pendingMissing.length > 1 && (
                            <button
                              type="button"
                              className="pantry-add-all"
                              onClick={() => onAddMissing(recipe.id, pendingMissing, portions)}
                            >
                              <Icon name="add_shopping_cart" size={14} />
                              Añadir todos
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </main>
  );
}
