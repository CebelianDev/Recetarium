import { useState } from 'react';
import type { ShoppingState } from '../../../shared/domain/types';
import type { Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { EmptyState } from '../../../shared/ui/RecipeCards';
import { shortTitle, useShoppingList } from '../application/useShoppingList';

interface ShoppingPageProps {
  recipes: Recipe[];
  shopping: ShoppingState;
  onBack: () => void;
  onToggleRecipe: (id: string) => void;
  onToggleChecked: (key: string) => void;
  onAddExtra: (text: string) => void;
  onClearChecks: () => void;
}

export function ShoppingPage({
  recipes,
  shopping,
  onBack,
  onToggleRecipe,
  onToggleChecked,
  onAddExtra,
  onClearChecks,
}: ShoppingPageProps) {
  const [extraText, setExtraText] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const { groups, selectedRecipes, remaining } = useShoppingList(recipes, shopping);

  const notSelected = recipes.filter((r) => !shopping.selectedRecipeIds.includes(r.id));

  const submitExtra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraText.trim()) return;
    onAddExtra(extraText);
    setExtraText('');
  };

  return (
    <main className="page with-nav">
      <header className="screen-head">
        <button type="button" className="icon-btn" aria-label="Volver" onClick={onBack}>
          <Icon name="arrow_back" size={22} />
        </button>
        <h1 className="t-headline-md grow text-center" style={{ margin: 0 }}>
          Lista de la compra
        </h1>
        <button
          type="button"
          className="icon-btn"
          aria-label="Desmarcar todos los ingredientes"
          onClick={onClearChecks}
        >
          <Icon name="restart_alt" size={20} />
        </button>
      </header>

      <div className="stack">
        <section className="banner-dark" aria-label="Resumen de compra" style={{ cursor: 'default' }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="banner-eyebrow">
              {selectedRecipes.length}{' '}
              {selectedRecipes.length === 1 ? 'receta activa' : 'recetas activas'}
            </span>
            <span className="banner-title num">
              {remaining === 0 ? 'Todo en la cesta' : `${remaining} por comprar`}
            </span>
          </span>
          <span className="sum-icon">
            <Icon name="shopping_basket" size={24} />
          </span>
        </section>

        <section className="stack-md" aria-labelledby="selected-recipes-heading" style={{ gap: 8 }}>
          <div className="section-head">
            <h2 id="selected-recipes-heading" className="section-title" style={{ margin: 0 }}>
              Para cocinar
            </h2>
            <button type="button" className="link-btn" onClick={() => setPickerOpen((o) => !o)}>
              + Añadir receta
            </button>
          </div>

          {pickerOpen && (
            <div className="picker">
              {notSelected.length === 0 ? (
                <p className="t-body-md c-muted" style={{ margin: 0 }}>
                  Ya están todas las recetas en la lista.
                </p>
              ) : (
                notSelected.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="picker-item"
                    onClick={() => onToggleRecipe(r.id)}
                  >
                    <span>{r.title}</span>
                    <Icon name="add" size={20} />
                  </button>
                ))
              )}
            </div>
          )}

          {selectedRecipes.length > 0 && (
            <div className="row-scroll">
              {selectedRecipes.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed="true"
                  className="chip soft"
                  style={{ borderRadius: 'var(--radius-md)', minHeight: 40, fontSize: 12 }}
                  onClick={() => onToggleRecipe(r.id)}
                >
                  <Icon name="check_circle" size={16} />
                  {shortTitle(r.title)} · {r.portions} porc.
                </button>
              ))}
            </div>
          )}
        </section>

        <form className="quick-add" aria-label="Añadir producto extra" onSubmit={submitExtra}>
          <input
            type="text"
            aria-label="Añadir producto a la lista"
            placeholder="Añadir producto (ej. Pan rústico)..."
            value={extraText}
            onChange={(e) => setExtraText(e.target.value)}
          />
          <button type="submit" className="quick-add-btn" aria-label="Añadir producto">
            <Icon name="add" size={20} />
          </button>
        </form>

        {groups.length === 0 ? (
          <EmptyState
            icon="shopping_basket"
            title="Nada que comprar todavía"
            text="Añade una receta con «+ Añadir receta» o escribe un producto arriba."
          />
        ) : (
          <section aria-label="Ingredientes por pasillo" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {groups.map((group, gi) => (
              <div key={group.aisle} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="aisle-head">
                  <h3 className="t-title-md" style={{ margin: 0 }}>
                    {group.aisle}
                  </h3>
                  <span className={`aisle-count num${gi === 0 ? '' : ' soft'}`}>
                    {group.items.length}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {group.items.map((item) => (
                    <label
                      key={item.key}
                      className={`check-row${item.checked ? ' is-checked' : ''}`}
                    >
                      <span className="check-left">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => onToggleChecked(item.key)}
                        />
                        <span className="check-main">
                          <span className="check-name">{item.name}</span>
                          <span className="check-sub">
                            {item.checked ? 'En despensa' : item.sourceLabel}
                          </span>
                        </span>
                      </span>
                      {item.amount && <span className="check-amount num">{item.amount}</span>}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
