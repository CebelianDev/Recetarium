import { useState } from 'react';
import type { ShoppingState } from '../../../shared/domain/types';
import type { Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { FractionText } from '../../../shared/ui/FractionText';
import { EmptyState } from '../../../shared/ui/RecipeCards';
import { Modal } from '../../../shared/ui/Modal';
import { countShoppingEntries } from '../../../shared/domain/shoppingList';
import { shortTitle, useShoppingList } from '../application/useShoppingList';

interface ShoppingPageProps {
  recipes: Recipe[];
  shopping: ShoppingState;
  onToggleRecipe: (id: string) => void;
  onAddRecipe: (id: string, servings: number) => void;
  onRemoveItem: (key: string) => void;
  onTogglePurchased: (key: string) => void;
  onAddExtra: (text: string) => void;
  onClearPurchased: () => void;
  onFinishShopping: () => void;
}

export function ShoppingPage({
  recipes,
  shopping,
  onToggleRecipe,
  onAddRecipe,
  onRemoveItem,
  onTogglePurchased,
  onAddExtra,
  onClearPurchased,
  onFinishShopping,
}: ShoppingPageProps) {
  const [extraText, setExtraText] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [pickerServings, setPickerServings] = useState<Record<string, number>>({});
  const { groups, selectedRecipes, servingsOf } = useShoppingList(
    recipes,
    shopping,
  );
  // Mismo conteo que el badge de la navbar de Compra.
  const entryCount = countShoppingEntries(recipes, shopping);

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
        <span aria-hidden="true" style={{ width: 44, flexShrink: 0 }} />
        <h1 className="t-headline-md grow text-center" style={{ margin: 0 }}>
          Lista de la compra
        </h1>
        <button
          type="button"
          className="icon-btn"
          aria-label="Desmarcar todos los ingredientes comprados de la lista"
          onClick={onClearPurchased}
        >
          <Icon name="restart_alt" size={20} />
        </button>
      </header>

      <div className="stack">
        <section className="banner-dark" aria-label="Resumen de compra" style={{ cursor: 'default' }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="banner-eyebrow">En la lista</span>
            <span className="banner-title num">
              {entryCount} {entryCount === 1 ? 'elemento' : 'elementos'}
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
                notSelected.map((r) => {
                  const portions = pickerServings[r.id] ?? servingsOf(r);
                  const changePortions = (next: number) =>
                    setPickerServings((s) => ({ ...s, [r.id]: Math.min(30, Math.max(1, next)) }));
                  return (
                    <div key={r.id} className="picker-item picker-recipe">
                      <span className="picker-name">{r.title}</span>
                      <div className="picker-controls">
                        <div className="picker-stepper">
                          <button
                            type="button"
                            className="meta-step"
                            aria-label={`Quitar una ración a ${r.title}`}
                            disabled={portions <= 1}
                            onClick={() => changePortions(portions - 1)}
                          >
                            <Icon name="remove" size={16} />
                          </button>
                          <span className="picker-servings num">{portions} porc.</span>
                          <button
                            type="button"
                            className="meta-step"
                            aria-label={`Añadir una ración a ${r.title}`}
                            disabled={portions >= 30}
                            onClick={() => changePortions(portions + 1)}
                          >
                            <Icon name="add" size={16} />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="picker-add"
                          aria-label={`Añadir ${r.title} con ${portions} ${portions === 1 ? 'porción' : 'porciones'}`}
                          onClick={() => onAddRecipe(r.id, portions)}
                        >
                          Añadir
                          <Icon name="add" size={18} />
                        </button>
                      </div>
                    </div>
                  );
                })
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
                  {shortTitle(r.title)} · {servingsOf(r)} porc.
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
            {groups.map((group) => (
              <div key={group.aisle} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="aisle-head">
                  <h3 className="t-title-md" style={{ margin: 0 }}>
                    {group.aisle}
                  </h3>
                  <span className="aisle-count num">{group.items.length}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {group.items.map((item) => (
                    <div
                      key={item.key}
                      className={`check-row${item.checked ? ' is-checked' : ''}`}
                    >
                      <label className="check-left">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => onTogglePurchased(item.key)}
                        />
                        <span className="check-main">
                          <span className="check-name">{item.name}</span>
                          <span className="check-sub">
                            {item.checked ? 'En la cesta' : item.sourceLabel}
                          </span>
                        </span>
                      </label>
                      {item.amount && (
                        <span className="check-amount num">
                          <FractionText text={item.amount} />
                        </span>
                      )}
                      <button
                        type="button"
                        className="check-delete"
                        aria-label={`Quitar ${item.name} de la lista`}
                        onClick={() => onRemoveItem(item.key)}
                      >
                        <Icon name="delete" size={20} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {groups.length > 0 && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => setFinishOpen(true)}
          >
            <Icon name="check_circle" size={20} />
            Finalizar compra
          </button>
        )}
      </div>

      <Modal
        open={finishOpen}
        title="¿Finalizar la compra?"
        description="Se vaciará toda la lista de la compra. Tu despensa y tus cantidades no cambiarán."
        icon="shopping_basket"
        tone="danger"
        confirmLabel="Vaciar lista"
        cancelLabel="Cancelar"
        onClose={() => setFinishOpen(false)}
        onConfirm={() => {
          setFinishOpen(false);
          onFinishShopping();
        }}
      />
    </main>
  );
}
