import { useMemo, useState } from 'react';
import type { PantryQuantity, PantryState, Recipe, ShoppingState } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { AppHeader } from '../../../shared/ui/AppHeader';
import { EmptyState } from '../../../shared/ui/RecipeCards';
import {
  canonicalIngredientKey,
  capitalizeIngredient,
  formatPantryQuantity,
  normalizeIngredient,
  PANTRY_UNIT_OPTIONS,
} from '../../../shared/domain/ingredients';
import { buildShoppingItems } from '../../../shared/domain/shoppingList';
import {
  buildPantryCatalog,
  filterPantryCatalog,
  getCookableGroups,
  groupPantryCatalog,
  type PantryCatalogItem,
} from '../domain/pantry';
import { CookableRecipeCard } from './CookableRecipeCard';

interface PantryPageProps {
  recipes: Recipe[];
  pantry: PantryState;
  shopping: ShoppingState;
  /** Raciones elegidas por receta (solo en memoria); si falta, se usa recipe.portions. */
  servings: Record<string, number>;
  onOpenRecipe: (id: string) => void;
  onChangeServings: (recipeId: string, servings: number) => void;
  onAddMissing: (recipeId: string, ingredientNames: string[], servings?: number) => void;
  onToggleOwned: (name: string) => void;
  onAddOwned: (name: string) => void;
  onRemoveOwned: (name: string) => void;
  onSetQuantity: (name: string, quantity: PantryQuantity | null) => void;
}

/** Deja solo dígitos y un único separador decimal (normalizado a coma). */
function sanitizeQuantityInput(value: string): string {
  const cleaned = value.replace(/[^\d,.]/g, '').replace(/\./g, ',');
  const [integer, ...decimals] = cleaned.split(',');
  return decimals.length > 0 ? `${integer},${decimals[0]}` : integer;
}

export function PantryPage({
  recipes,
  pantry,
  shopping,
  servings,
  onOpenRecipe,
  onChangeServings,
  onAddMissing,
  onToggleOwned,
  onAddOwned,
  onRemoveOwned,
  onSetQuantity,
}: PantryPageProps) {
  const [query, setQuery] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [draftUnit, setDraftUnit] = useState<PantryQuantity['unit']>('uds');
  const [recipesExpanded, setRecipesExpanded] = useState(false);

  const catalog = useMemo(
    () => buildPantryCatalog(recipes, pantry.owned),
    [recipes, pantry.owned],
  );
  const cookableGroups = useMemo(
    () => getCookableGroups(recipes, pantry.owned),
    [recipes, pantry.owned],
  );
  const readyCount = cookableGroups.ready.length;
  const inShoppingKeys = useMemo(
    () =>
      new Set(
        buildShoppingItems(recipes, shopping).map((item) => canonicalIngredientKey(item.name)),
      ),
    [recipes, shopping],
  );
  const inlineSections = [
    { key: 'ready' as const, title: 'Puedes cocinar ahora', items: cookableGroups.ready, countClass: 'lime' },
    { key: 'almost' as const, title: 'Casi lista', items: cookableGroups.almost, countClass: '' },
  ].filter((section) => section.items.length > 0);

  const filtered = useMemo(() => filterPantryCatalog(catalog, query), [catalog, query]);
  const groups = useMemo(() => groupPantryCatalog(filtered), [filtered]);

  const trimmedQuery = query.trim();
  const canAddCustom =
    trimmedQuery.length > 0 && normalizeIngredient(trimmedQuery).length > 0 && filtered.length === 0;
  const customLabel = capitalizeIngredient(trimmedQuery);
  const ownedCount = pantry.owned.length;
  const parsedDraft = Number(draftValue.replace(',', '.'));
  const draftValid =
    draftValue.trim() !== '' && Number.isFinite(parsedDraft) && parsedDraft > 0;

  const openQuantityEditor = (item: PantryCatalogItem) => {
    if (editingKey === item.key) {
      setEditingKey(null);
      return;
    }
    const current = pantry.quantities?.[item.key];
    setDraftValue(current ? String(current.value).replace('.', ',') : '');
    setDraftUnit(current?.unit ?? item.suggestedUnit ?? 'uds');
    setEditingKey(item.key);
  };

  const saveQuantity = (e: React.FormEvent, name: string) => {
    e.preventDefault();
    if (!draftValid) return;
    onSetQuantity(name, {
      value: Math.round(parsedDraft * 100) / 100,
      unit: draftUnit,
    });
    setEditingKey(null);
  };

  return (
    <main className="page with-nav">
      <AppHeader />

      <div className="stack">
        <div className="page-hint">
          <p className="section-title page-hint-title">¿Qué puedo cocinar con lo que tengo?</p>
          <p className="page-hint-text">
            Anota aquí los ingredientes que tienes en casa y te mostraremos las recetas que
            puedes cocinar o a las que les falta muy poco.
          </p>
        </div>

        <button
          type="button"
          className="banner-dark"
          aria-expanded={recipesExpanded}
          onClick={() => setRecipesExpanded((open) => !open)}
        >
          <span className="pantry-banner-text">
            <span className="banner-eyebrow">
              {ownedCount} {ownedCount === 1 ? 'ingrediente' : 'ingredientes'} en casa
            </span>
            <span className="banner-title">
              {readyCount} {readyCount === 1 ? 'receta completa' : 'recetas completas'}
            </span>
            <span className="pantry-banner-sub">
              {recipesExpanded ? 'Ocultar recetas' : 'Ver qué puedes cocinar'}
            </span>
          </span>
          <span className="banner-arrow">
            <Icon name={recipesExpanded ? 'expand_less' : 'expand_more'} size={22} />
          </span>
        </button>

        {recipesExpanded && (
          <div className="pantry-inline-results">
            {inlineSections.length === 0 ? (
              <p className="t-body-md c-muted" style={{ margin: 0 }}>
                Todavía no hay recetas completas ni casi listas. Añade ingredientes a tu despensa
                para ver qué puedes cocinar.
              </p>
            ) : (
              inlineSections.map((section) => (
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
                      const { recipe } = entry;
                      const portions =
                        servings[recipe.id] ??
                        (shopping.selectedRecipeIds.includes(recipe.id)
                          ? shopping.servingsByRecipe?.[recipe.id]
                          : undefined) ??
                        recipe.portions;
                      return (
                        <CookableRecipeCard
                          key={recipe.id}
                          entry={entry}
                          portions={portions}
                          inShoppingKeys={inShoppingKeys}
                          onOpenRecipe={onOpenRecipe}
                          onChangeServings={onChangeServings}
                          onAddMissing={onAddMissing}
                        />
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        )}

        <div className="pantry-search">
          <Icon name="search" size={18} style={{ color: 'var(--ink)', flexShrink: 0 }} />
          <input
            type="search"
            aria-label="Buscar o añadir un ingrediente a la despensa"
            placeholder="Buscar o añadir (ej. sal, pan)…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query.length > 0 ? (
            <button
              type="button"
              className="pantry-search-clear"
              aria-label="Borrar búsqueda"
              onClick={() => setQuery('')}
            >
              <Icon name="close" size={18} />
            </button>
          ) : (
            <span className="pantry-search-plus" aria-hidden="true">
              <Icon name="add" size={16} />
            </span>
          )}
        </div>

        {canAddCustom && (
          <>
            <button
              type="button"
              className="pantry-add-suggestion"
              onClick={() => onAddOwned(customLabel)}
            >
              <span className="pantry-add-plus">
                <Icon name="add" size={18} />
              </span>
              <span className="pantry-add-text">
                <b>Añadir «{customLabel}» a mi despensa</b>
                <small>Producto propio · no está en tus recetas</small>
              </span>
            </button>
            <p className="pantry-note">
              Se guarda en «Otros». Si un día lo quitas, toca la papelera.
            </p>
          </>
        )}

        {catalog.length === 0 ? (
          <EmptyState
            icon="kitchen"
            title="Tu despensa está vacía"
            text="Marca los ingredientes que tengas en casa o añade un producto propio con el buscador."
          />
        ) : (
          groups.map((group) => (
            <section key={group.aisle} className="pantry-group" aria-label={group.aisle}>
              <div className="aisle-head">
                <h2 className="t-title-md" style={{ margin: 0 }}>
                  {group.aisle}
                </h2>
                <span className="aisle-count num">{group.items.length}</span>
              </div>
              <div className="pantry-group-list">
                {group.items.map((item) => {
                  const quantity = item.owned ? pantry.quantities?.[item.key] : undefined;
                  const editing = item.owned && editingKey === item.key;
                  return (
                    <div
                      key={item.key}
                      className={`pantry-row${item.owned ? ' is-owned' : ''}${editing ? ' is-editing' : ''}`}
                    >
                      <div className="pantry-row-line">
                        <label className="pantry-main">
                          <input
                            type="checkbox"
                            checked={item.owned}
                            onChange={() => {
                              if (editing) setEditingKey(null);
                              onToggleOwned(item.label);
                            }}
                          />
                          <span className="pantry-label">
                            <span className="pantry-name">{item.label}</span>
                            {item.custom && (
                              <span className="pantry-tag">Añadido por ti</span>
                            )}
                          </span>
                        </label>
                        {item.owned && (
                          <button
                            type="button"
                            className={`pantry-qty-pill${quantity ? '' : ' is-empty'}`}
                            aria-label={
                              quantity
                                ? `Cambiar cantidad de ${item.label}: ${formatPantryQuantity(quantity)}`
                                : `Añadir cantidad de ${item.label}`
                            }
                            aria-expanded={editing}
                            onClick={() => openQuantityEditor(item)}
                          >
                            {quantity ? formatPantryQuantity(quantity) : '+ Cantidad'}
                          </button>
                        )}
                        {item.custom && (
                          <button
                            type="button"
                            className="check-delete"
                            aria-label={`Quitar ${item.label} de la despensa`}
                            onClick={() => {
                              if (editing) setEditingKey(null);
                              onRemoveOwned(item.label);
                            }}
                          >
                            <Icon name="delete" size={18} />
                          </button>
                        )}
                      </div>
                      {editing && (
                        <form
                          className="pantry-qty-editor"
                          onSubmit={(e) => saveQuantity(e, item.label)}
                        >
                          <input
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            aria-label={`Cantidad de ${item.label}`}
                            placeholder="Cantidad (ej. 1,5)"
                            value={draftValue}
                            onChange={(e) =>
                              setDraftValue(sanitizeQuantityInput(e.target.value))
                            }
                          />
                          <select
                            aria-label={`Unidad de ${item.label}`}
                            value={draftUnit}
                            onChange={(e) =>
                              setDraftUnit(e.target.value as PantryQuantity['unit'])
                            }
                          >
                            {PANTRY_UNIT_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="submit"
                            className="pantry-qty-save"
                            disabled={!draftValid}
                          >
                            Guardar
                          </button>
                          {quantity && (
                            <button
                              type="button"
                              className="pantry-qty-remove"
                              aria-label={`Quitar la cantidad de ${item.label}`}
                              onClick={() => {
                                onSetQuantity(item.label, null);
                                setEditingKey(null);
                              }}
                            >
                              Quitar
                            </button>
                          )}
                        </form>
                      )}
                    </div>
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
