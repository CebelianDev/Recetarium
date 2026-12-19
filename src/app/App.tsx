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
  | { name: 'shopping' };

const TAB_ROUTES: Record<TabId, Route> = {
  home: { name: 'home' },
  categories: { name: 'categories' },
  shopping: { name: 'shopping' },
  myrecipes: { name: 'myrecipes' },
};

const ROUTE_TABS: Partial<Record<Route['name'], TabId | null>> = {
  home: 'home',
  categories: 'categories',
  shopping: 'shopping',
  myrecipes: 'myrecipes',
  detail: null,
};

export default function App() {
  const store = useRecetarium();
  const { state } = store;

  const [route, setRoute] = useState<Route>({ name: 'home' });
  const [, setHistory] = useState<Route[]>([]);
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
      if (recipe && !window.confirm(`¿Eliminar «${recipe.title}»?`)) return;
      store.deleteRecipe(id);
    },
    [state, store],
  );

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

      {route.name === 'shopping' && (
        <ShoppingPage
          recipes={state.recipes}
          shopping={state.shopping}
          onBack={back}
          onToggleRecipe={store.toggleShoppingRecipe}
          onAddRecipe={store.saveRecipeToShopping}
          onRemoveItem={store.removeShoppingItem}
          onToggleChecked={store.toggleShoppingChecked}
          onAddExtra={store.addShoppingExtra}
          onClearChecks={store.clearShoppingChecks}
        />
      )}

      {showNav && (
        <BottomNav
          active={activeTab}
          shoppingCount={state.shopping.selectedRecipeIds.length}
          onTab={goTab}
        />
      )}
    </div>
  );
}
