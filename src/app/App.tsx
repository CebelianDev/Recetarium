import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { PluginListenerHandle } from '@capacitor/core';
import type { Recipe } from '../shared/domain/types';
import { HomePage } from '../features/home/presentation/HomePage';
import { CollectionPage } from '../features/home/presentation/CollectionPage';
import { SearchPage } from '../features/search/presentation/SearchPage';
import type { SearchPrefill } from '../features/search/domain/searchTypes';
import { DetailPage, type CookOpenRequest } from '../features/detail/presentation/DetailPage';
import { CreatePage } from '../features/create/presentation/CreatePage';
import { MyRecipesPage } from '../features/myrecipes/presentation/MyRecipesPage';
import { ShoppingPage } from '../features/shopping/presentation/ShoppingPage';
import { PantryPage } from '../features/pantry/presentation/PantryPage';
import { countShoppingItems } from '../shared/domain/shoppingList';
import { Modal } from '../shared/ui/Modal';
import { BrandMark } from '../shared/ui/BrandMark';
import { BottomNav, type TabId } from './Layout';
import {
  initialNavState,
  navigationReducer,
  tabOfRoute,
  type Route,
} from './navigation';
import { useRecetarium } from './useRecetarium';

export default function App() {
  const store = useRecetarium();
  const { state } = store;

  const [nav, dispatch] = useReducer(navigationReducer, initialNavState);
  const { route, history } = nav;
  const [recipeToDelete, setRecipeToDelete] = useState<{ id: string; title: string } | null>(
    null,
  );
  const deleteModalOpenRef = useRef(false);
  deleteModalOpenRef.current = recipeToDelete !== null;

  const [cookRequest, setCookRequest] = useState<CookOpenRequest | null>(null);

  const goTab = useCallback((tab: TabId) => {
    dispatch({ type: 'openTab', tab });
  }, []);

  const push = useCallback((next: Route) => {
    dispatch({ type: 'push', route: next });
  }, []);

  const back = useCallback(() => {
    dispatch({ type: 'back' });
  }, []);

  // Al pulsar el banner de la alarma (o su botón «Detener»), abrir la receta y su paso.
  useEffect(() => {
    let cancelled = false;
    let listener: PluginListenerHandle | undefined;
    LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
      const extra = action.notification?.extra as
        | { recipeId?: unknown; stepIndex?: unknown }
        | undefined;
      if (!extra || typeof extra.recipeId !== 'string' || typeof extra.stepIndex !== 'number') {
        return;
      }
      setCookRequest({
        recipeId: extra.recipeId,
        stepIndex: extra.stepIndex,
        actionId: action.actionId,
        requestId: Date.now(),
      });
      dispatch({
        type: 'resetTo',
        history: [{ name: 'home' }],
        route: { name: 'detail', id: extra.recipeId },
      });
    })
      .then((handle) => {
        if (cancelled) handle.remove();
        else listener = handle;
      })
      .catch(() => {
        // Sin plugin nativo (web): no hay notificaciones que abrir.
      });
    return () => {
      cancelled = true;
      listener?.remove();
    };
  }, []);

  // El botón Atrás de Android sigue exactamente la misma pila que el «Volver» de la app.
  useEffect(() => {
    let cancelled = false;
    let listener: PluginListenerHandle | undefined;
    CapacitorApp.addListener('backButton', () => {
      if (deleteModalOpenRef.current) {
        setRecipeToDelete(null);
        return;
      }
      if (history.length > 0) dispatch({ type: 'back' });
      else CapacitorApp.exitApp();
    }).then((handle) => {
      if (cancelled) handle.remove();
      else listener = handle;
    });
    return () => {
      cancelled = true;
      listener?.remove();
    };
  }, [history.length]);

  useEffect(() => {
    document.querySelector('main.page')?.scrollTo(0, 0);
  }, [route]);

  const openRecipe = useCallback(
    (id: string) => push({ name: 'detail', id }),
    [push],
  );

  // «Ver todo» de una fila: subpantalla de Inicio (no cambia de pestaña).
  const openCollection = useCallback(
    (title: string, prefill: SearchPrefill) => {
      push({ name: 'collection', title, prefill });
    },
    [push],
  );

  const handleSaveRecipe = useCallback(
    (recipe: Recipe, isEdit: boolean) => {
      if (isEdit) store.updateRecipe(recipe);
      else store.addRecipe(recipe);
      dispatch({
        type: 'resetTo',
        history: [{ name: 'myrecipes' }],
        route: { name: 'detail', id: recipe.id },
      });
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

  // La barra inferior solo aparece en las 5 raíces de pestaña.
  const activeTab = tabOfRoute(route);
  const showNav = activeTab !== null;

  const detailRecipe =
    route.name === 'detail' ? state?.recipes.find((r) => r.id === route.id) : undefined;
  const detailServings = detailRecipe
    ? (store.sessionServings[detailRecipe.id] ?? detailRecipe.portions)
    : 1;
  const editingRecipe =
    route.name === 'create' && route.editId
      ? state?.recipes.find((r) => r.id === route.editId)
      : undefined;

  const shoppingCount = state ? countShoppingItems(state.recipes, state.shopping) : 0;

  if (!state) {
    return (
      <div className="app-shell">
        <main
          className="page"
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <BrandMark />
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
          onOpenCollection={openCollection}
          onToggleFavorite={store.toggleFavorite}
        />
      )}

      {route.name === 'explore' && (
        <SearchPage
          recipes={state.recipes}
          onOpenRecipe={openRecipe}
          onToggleFavorite={store.toggleFavorite}
        />
      )}

      {route.name === 'collection' && (
        <CollectionPage
          recipes={state.recipes}
          title={route.title}
          prefill={route.prefill}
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
          onDelete={handleDeleteRecipe}
          onToggleFavorite={store.toggleFavorite}
          cookRequest={cookRequest}
          onCookRequestHandled={() => setCookRequest(null)}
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
          onToggleFavorite={store.toggleFavorite}
        />
      )}

      {route.name === 'pantry' && (
        <PantryPage
          recipes={state.recipes}
          pantry={state.pantry}
          shopping={state.shopping}
          servings={store.sessionServings}
          onOpenRecipe={openRecipe}
          onChangeServings={store.setRecipeServings}
          onAddMissing={store.addMissingToShopping}
          onToggleOwned={store.togglePantryOwned}
          onAddOwned={store.addPantryOwned}
          onRemoveOwned={store.removePantryOwned}
          onSetQuantity={store.setPantryQuantity}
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
