import { useCallback, useEffect, useState } from 'react';
import type { Recipe } from '../shared/domain/types';
import { HomePage } from '../features/home/presentation/HomePage';
import { CategoriesPage } from '../features/categories/presentation/CategoriesPage';
import { SearchPage } from '../features/search/presentation/SearchPage';
import type { SearchPrefill } from '../features/search/domain/searchTypes';
import { DetailPage } from '../features/detail/presentation/DetailPage';
import { CreatePage } from '../features/create/presentation/CreatePage';
import { MyRecipesPage } from '../features/myrecipes/presentation/MyRecipesPage';
import { ShoppingPage } from '../features/shopping/presentation/ShoppingPage';
import { PantryPage } from '../features/pantry/presentation/PantryPage';
import { CookablePage } from '../features/pantry/presentation/CookablePage';
import { countShoppingEntries } from '../shared/domain/shoppingList';
import { Modal } from '../shared/ui/Modal';
import { Icon } from '../shared/ui/Icon';
import { BottomNav, type TabId } from './Layout';
import { useRecetarium } from './useRecetarium';

type Route =
  | { name: 'home' }
  | { name: 'categories' }
  | { name: 'search' }
  | { name: 'detail'; id: string }
  | { name: 'create'; editId?: string }
  | { name: 'myrecipes' }
  | { name: 'pantry' }
  | { name: 'pantry-results' }
  | { name: 'shopping' };

const TAB_ROUTES: Record<TabId, Route> = {
  home: { name: 'home' },
  categories: { name: 'categories' },
  myrecipes: { name: 'myrecipes' },
  pantry: { name: 'pantry' },
  shopping: { name: 'shopping' },
};

const ROUTE_TABS: Partial<Record<Route['name'], TabId | null>> = {
  home: 'home',
  categories: 'categories',
  myrecipes: 'myrecipes',
  pantry: 'pantry',
  'pantry-results': 'pantry',
  shopping: 'shopping',
  detail: null,
};

export default function App() {
  const store = useRecetarium();
  const { state } = store;

  const [route, setRoute] = useState<Route>({ name: 'home' });
  const [, setHistory] = useState<Route[]>([]);
  const [recipeToDelete, setRecipeToDelete] = useState<{ id: string; title: string } | null>(
    null,
  );
  const [searchPrefill, setSearchPrefill] = useState<{
    value: SearchPrefill | undefined;
    nonce: number;
  }>({ value: undefined, nonce: 0 });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  const goTab = useCallback((tab: TabId) => {
    setHistory([]);
    setRoute(TAB_ROUTES[tab]);
  }, []);

  const push = useCallback((next: Route) => {
    setRoute((current) => {
      setHistory((h) => [...h, current]);
      return next;
    });
  }, []);

  const back = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) {
        setRoute({ name: 'home' });
        return h;
      }
      const previous = h[h.length - 1];
      setRoute(previous);
      return h.slice(0, -1);
    });
  }, []);

  const openRecipe = useCallback(
    (id: string) => push({ name: 'detail', id }),
    [push],
  );

  const openSearch = useCallback(
    (prefill?: SearchPrefill) => {
      setSearchPrefill((s) => ({ value: prefill, nonce: s.nonce + 1 }));
      push({ name: 'search' });
    },
    [push],
  );

  const handleSaveRecipe = useCallback(
    (recipe: Recipe, isEdit: boolean) => {
      if (isEdit) store.updateRecipe(recipe);
      else store.addRecipe(recipe);
      setHistory([{ name: 'myrecipes' }]);
      setRoute({ name: 'detail', id: recipe.id });
    },
    [store],
  );

  const handleDeleteRecipe = useCallback(
    (id: string) => {
      const recipe = state?.recipes.find((r) => r.id === id);
      if (!recipe) return;
      setRecipeToDelete({ id, title: recipe.title });
    },
    [state],
  );

  const confirmDeleteRecipe = useCallback(() => {
    if (!recipeToDelete) return;
    store.deleteRecipe(recipeToDelete.id);
    setRecipeToDelete(null);
  }, [recipeToDelete, store]);

  const showNav = route.name !== 'search' && route.name !== 'create';
  const activeTab = ROUTE_TABS[route.name] ?? null;

  const detailRecipe =
    route.name === 'detail' ? state?.recipes.find((r) => r.id === route.id) : undefined;
  const detailServings = detailRecipe
    ? (store.sessionServings[detailRecipe.id] ?? detailRecipe.portions)
    : 1;
  const editingRecipe =
    route.name === 'create' && route.editId
      ? state?.recipes.find((r) => r.id === route.editId)
      : undefined;

  const shoppingCount = state ? countShoppingEntries(state.recipes, state.shopping) : 0;

  if (!state) {
    return (
      <div className="app-shell">
        <main
          className="page"
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <span className="brand-badge">
            <Icon name="skillet" size={24} />
          </span>
          <span className="t-headline-lg">Recetarium</span>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {route.name === 'home' && (
        <HomePage
          recipes={state.recipes}
          onOpenRecipe={openRecipe}
          onOpenSearch={(q) => openSearch(q ? { query: q } : {})}
          onSeeAll={() => goTab('categories')}
        />
      )}

      {route.name === 'categories' && (
        <CategoriesPage
          recipes={state.recipes}
          onOpenSearch={(prefill) => openSearch(prefill ?? {})}
        />
      )}

      {route.name === 'search' && (
        <SearchPage
          key={searchPrefill.nonce}
          recipes={state.recipes}
          initial={searchPrefill.value}
          onOpenRecipe={openRecipe}
          onBack={back}
        />
      )}

      {route.name === 'detail' && (
        <DetailPage
          recipe={detailRecipe}
          servings={detailServings}
          inShopping={
            detailRecipe ? state.shopping.selectedRecipeIds.includes(detailRecipe.id) : false
          }
          onChangeServings={(servings) =>
            detailRecipe && store.setRecipeServings(detailRecipe.id, servings)
          }
          onSaveToShopping={() =>
            detailRecipe && store.saveRecipeToShopping(detailRecipe.id, detailServings)
          }
          onBack={back}
        />
      )}

      {route.name === 'create' && (
        <CreatePage
          initial={editingRecipe}
          onSave={(recipe) => handleSaveRecipe(recipe, Boolean(editingRecipe))}
          onCancel={back}
        />
      )}

      {route.name === 'myrecipes' && (
        <MyRecipesPage
          recipes={state.recipes}
          onOpenRecipe={openRecipe}
          onCreate={() => push({ name: 'create' })}
          onEdit={(id) => push({ name: 'create', editId: id })}
          onDelete={handleDeleteRecipe}
        />
      )}

      {route.name === 'pantry' && (
        <PantryPage
          recipes={state.recipes}
          pantry={state.pantry}
          onOpenCookable={() => push({ name: 'pantry-results' })}
          onToggleOwned={store.togglePantryOwned}
          onAddOwned={store.addPantryOwned}
          onRemoveOwned={store.removePantryOwned}
          onSetQuantity={store.setPantryQuantity}
        />
      )}

      {route.name === 'pantry-results' && (
        <CookablePage
          recipes={state.recipes}
          pantry={state.pantry}
          shopping={state.shopping}
          servings={store.sessionServings}
          onBack={back}
          onOpenRecipe={openRecipe}
          onChangeServings={store.setRecipeServings}
          onAddMissing={store.addMissingToShopping}
        />
      )}

      {route.name === 'shopping' && (
        <ShoppingPage
          recipes={state.recipes}
          shopping={state.shopping}
          onToggleRecipe={store.toggleShoppingRecipe}
          onAddRecipe={store.saveRecipeToShopping}
          onRemoveItem={store.removeShoppingItem}
          onTogglePurchased={store.toggleShoppingPurchased}
          onAddExtra={store.addShoppingExtra}
          onClearPurchased={store.clearShoppingPurchased}
          onFinishShopping={store.finishShopping}
        />
      )}

      {showNav && (
        <BottomNav
          active={activeTab}
          shoppingCount={shoppingCount}
          onTab={goTab}
        />
      )}

      <Modal
        open={recipeToDelete !== null}
        title="¿Eliminar receta?"
        description={
          recipeToDelete
            ? `Se eliminará «${recipeToDelete.title}» y no se podrá recuperar.`
            : undefined
        }
        icon="delete"
        tone="danger"
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        onClose={() => setRecipeToDelete(null)}
        onConfirm={confirmDeleteRecipe}
      />
    </div>
  );
}
