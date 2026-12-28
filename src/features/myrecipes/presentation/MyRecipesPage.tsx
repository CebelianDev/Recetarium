import type { Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { BrandMark } from '../../../shared/ui/BrandMark';
import { EmptyState, RecipeRowCard } from '../../../shared/ui/RecipeCards';

interface MyRecipesPageProps {
  recipes: Recipe[];
  onOpenRecipe: (id: string) => void;
  onCreate: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

export function MyRecipesPage({
  recipes,
  onOpenRecipe,
  onCreate,
  onEdit,
  onDelete,
  onToggleFavorite,
}: MyRecipesPageProps) {
  const mine = recipes.filter((r) => r.createdByUser);
  const favorites = recipes.filter((r) => r.favorite);

  return (
    <main className="page with-nav">
      <header className="screen-head top-xl">
        <div className="head-left">
          <BrandMark small />
          <div className="head-text">
            <span className="head-kicker">Tu cuaderno personal</span>
            <span className="head-title">Mis recetas</span>
          </div>
        </div>
      </header>

      <div className="stack">
        <button type="button" className="btn-primary" onClick={onCreate}>
          <Icon name="add" size={20} />
          Crear nueva receta
        </button>

        <section className="stack-md" aria-labelledby="own-recipes-heading">
          <div className="section-head">
            <h2 id="own-recipes-heading" className="section-title" style={{ margin: 0 }}>
              Recetas propias
            </h2>
            <span className="count-mono num">
              {mine.length} {mine.length === 1 ? 'receta' : 'recetas'}
            </span>
          </div>

          {mine.length === 0 ? (
            <EmptyState
              icon="menu_book"
              title="Todavía no tienes recetas propias"
              text="Crea tu primera receta con el botón de arriba y aparecerá aquí."
            />
          ) : (
            <div className="results-list">
              {mine.map((r) => (
                <RecipeRowCard key={r.id} recipe={r} onOpen={() => onOpenRecipe(r.id)}>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ background: 'var(--soft)' }}
                      aria-label="Editar receta"
                      onClick={() => onEdit(r.id)}
                    >
                      <Icon name="edit" size={20} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ background: 'var(--soft)' }}
                      aria-label="Eliminar receta"
                      onClick={() => onDelete(r.id)}
                    >
                      <Icon name="delete" size={20} />
                    </button>
                  </div>
                </RecipeRowCard>
              ))}
            </div>
          )}
        </section>

        <section className="stack-md" aria-labelledby="favorites-heading">
          <div className="section-head">
            <h2 id="favorites-heading" className="section-title" style={{ margin: 0 }}>
              Favoritos
            </h2>
            <span className="count-mono num">
              {favorites.length} {favorites.length === 1 ? 'receta' : 'recetas'}
            </span>
          </div>

          {favorites.length === 0 ? (
            <EmptyState
              icon="star"
              title="Aún no hay favoritas"
              text="Marca recetas con el icono de sobre para guardarlas aquí."
            />
          ) : (
            <div className="results-list">
              {favorites.map((r) => (
                <RecipeRowCard key={r.id} recipe={r} onOpen={() => onOpenRecipe(r.id)}>
                  <div className="row-actions">
                    <button
                      type="button"
                      className={`icon-btn fav-toggle${r.favorite ? ' active' : ''}`}
                      aria-label={r.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                      onClick={() => onToggleFavorite(r.id)}
                    >
                      <Icon name="chef_hat" size={20} />
                    </button>
                  </div>
                </RecipeRowCard>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
