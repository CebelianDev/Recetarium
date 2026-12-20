import { useMemo, useState } from 'react';
import type { PantryQuantity, PantryState, Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { EmptyState } from '../../../shared/ui/RecipeCards';
import {
  capitalizeIngredient,
  formatPantryQuantity,
  normalizeIngredient,
  PANTRY_UNIT_OPTIONS,
} from '../../../shared/domain/ingredients';
import {
  buildPantryCatalog,
  filterPantryCatalog,
  getCookableGroups,
  groupPantryCatalog,
  type PantryCatalogItem,
} from '../domain/pantry';

interface PantryPageProps {
  recipes: Recipe[];
  pantry: PantryState;
  onOpenCookable: () => void;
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
  onOpenCookable,
  onToggleOwned,
  onAddOwned,
  onRemoveOwned,
  onSetQuantity,
}: PantryPageProps) {
  const [query, setQuery] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [draftUnit, setDraftUnit] = useState<PantryQuantity['unit']>('uds');

  const catalog = useMemo(
    () => buildPantryCatalog(recipes, pantry.owned),
    [recipes, pantry.owned],
  );
  const readyCount = useMemo(
    () => getCookableGroups(recipes, pantry.owned).ready.length,
    [recipes, pantry.owned],
  );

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
      <header className="screen-head">
        <div className="head-left">
          <div className="head-text">
            <span className="head-kicker">Lo que tienes en casa</span>
            <h1 className="head-title" style={{ margin: 0 }}>
              Despensa
            </h1>
          </div>
        </div>
      </header>

      <div className="stack">
        <button type="button" className="banner-dark" onClick={onOpenCookable}>
          <span className="pantry-banner-text">
            <span className="banner-eyebrow">
              {ownedCount} {ownedCount === 1 ? 'ingrediente' : 'ingredientes'} en casa
            </span>
            <span className="banner-title">
              {readyCount} {readyCount === 1 ? 'receta completa' : 'recetas completas'}
            </span>
            <span className="pantry-banner-sub">Ver qué puedes cocinar</span>
          </span>
          <span className="banner-arrow">
            <Icon name="arrow_forward" size={20} />
          </span>
        </button>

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
