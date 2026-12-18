import { useCallback, useEffect, useState } from 'react';
import type { Recipe } from '../shared/domain/types';
import { WelcomePage } from '../features/welcome/presentation/WelcomePage';
import { HomePage } from '../features/home/presentation/HomePage';
import { CategoriesPage } from '../features/categories/presentation/CategoriesPage';
import { SearchPage } from '../features/search/presentation/SearchPage';
import type { SearchPrefill } from '../features/search/domain/searchTypes';
import { DetailPage } from '../features/detail/presentation/DetailPage';
import { FavoritesPage } from '../features/favorites/presentation/FavoritesPage';
import { CreatePage } from '../features/create/presentation/CreatePage';
import { MyRecipesPage } from '../features/myrecipes/presentation/MyRecipesPage';
import { ShoppingPage } from '../features/shopping/presentation/ShoppingPage';
import { Icon } from '../shared/ui/Icon';
import { BottomNav, type TabId } from './Layout';
import { useRecetarium } from './useRecetarium';

type Route =
  | { name: 'welcome' }
  | { name: 'home' }
  | { name: 'categories' }
  | { name: 'search' }
  | { name: 'detail'; id: string }
  | { name: 'favorites' }
  | { name: 'create'; editId?: string }
  | { name: 'myrecipes' }
  | { name: 'shopping' };

const TAB_ROUTES: Record<TabId, Route> = {
  home: { name: 'home' },
  categories: { name: 'categories' },
  shopping: { name: 'shopping' },
  favorites: { name: 'favorites' },
  myrecipes: { name: 'myrecipes' },
};

const ROUTE_TABS: Partial<Record<Route['name'], TabId | null>> = {
  home: 'home',
  categories: 'categories',
  shopping: 'shopping',
  favorites: 'favorites',
  myrecipes: 'myrecipes',
  detail: null,
};

export default function App() {
  const store = useRecetarium();
  const { state } = store;

  const [route, setRoute] = useState<Route>({ name: 'welcome' });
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

  const showNav = route.name !== 'welcome' && route.name !== 'search' && route.name !== 'create';
  const activeTab = ROUTE_TABS[route.name] ?? null;

  const detailRecipe =
    route.name === 'detail' ? state?.recipes.find((r) => r.id === route.id) : undefined;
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
      {route.name === 'welcome' && (
        <WelcomePage onStart={() => goTab('home')} onExplore={() => goTab('categories')} />
      )}

      {route.name === 'home' && (
        <HomePage
          recipes={state.recipes}
          onOpenRecipe={openRecipe}
          onOpenSearch={(q) => openSearch(q ? { query: q } : {})}
          onOpenFavorites={() => goTab('favorites')}
          onSeeAll={() => goTab('categories')}
        />
      )}

      {route.name === 'categories' && (
        <CategoriesPage
          recipes={state.recipes}
          onOpenSearch={(prefill) => openSearch(prefill ?? {})}
          onOpenFavorites={() => goTab('favorites')}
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
          isFavorite={detailRecipe ? state.favorites.includes(detailRecipe.id) : false}
          inShopping={
            detailRecipe ? state.shopping.selectedRecipeIds.includes(detailRecipe.id) : false
          }
          onToggleFavorite={() => detailRecipe && store.toggleFavorite(detailRecipe.id)}
          onToggleShopping={() =>
            detailRecipe && store.toggleShoppingRecipe(detailRecipe.id)
          }
          onBack={back}
        />
      )}

      {route.name === 'favorites' && (
        <FavoritesPage
          recipes={state.recipes}
          favoriteIds={state.favorites}
          onOpenRecipe={openRecipe}
          onToggleFavorite={store.toggleFavorite}
          onOpenSearch={() => openSearch()}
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
          favoritesCount={state.favorites.length}
          onOpenRecipe={openRecipe}
          onCreate={() => push({ name: 'create' })}
          onEdit={(id) => push({ name: 'create', editId: id })}
          onDelete={handleDeleteRecipe}
          onOpenFavorites={() => goTab('favorites')}
        />
      )}

      {route.name === 'shopping' && (
        <ShoppingPage
          recipes={state.recipes}
          shopping={state.shopping}
          onBack={back}
          onToggleRecipe={store.toggleShoppingRecipe}
          onToggleChecked={store.toggleShoppingChecked}
          onAddExtra={store.addShoppingExtra}
          onClearChecks={store.clearShoppingChecks}
        />
      )}

      {showNav && <BottomNav active={activeTab} onTab={goTab} />}
    </div>
  );
}
