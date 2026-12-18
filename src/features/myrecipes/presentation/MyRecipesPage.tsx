import type { Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { EmptyState, RecipeRowCard } from '../../../shared/ui/RecipeCards';

interface MyRecipesPageProps {
  recipes: Recipe[];
  favoritesCount: number;
  onOpenRecipe: (id: string) => void;
  onCreate: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onOpenFavorites: () => void;
}

export function MyRecipesPage({
  recipes,
  favoritesCount,
  onOpenRecipe,
  onCreate,
  onEdit,
  onDelete,
  onOpenFavorites,
}: MyRecipesPageProps) {
  const mine = recipes.filter((r) => r.createdByUser);

  return (
    <main className="page with-nav">
      <header className="screen-head top-xl">
        <div className="head-left">
          <span className="brand-badge sm">
            <Icon name="skillet" size={22} />
          </span>
          <div className="head-text">
            <span className="head-kicker">Tu cuaderno personal</span>
            <span className="head-title">Mis recetas</span>
          </div>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Ver recetas favoritas"
          onClick={onOpenFavorites}
        >
          <Icon name="favorite" size={22} filled />
        </button>
      </header>

      <div className="stack">
        <section className="profile-card" aria-label="Resumen de perfil">
          <div className="profile-top">
            <span className="avatar">
              <Icon name="person" size={28} />
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <h2 className="t-headline-md" style={{ margin: 0 }}>
                Cocina de Lucía
              </h2>
              <p className="t-body-md c-muted num" style={{ margin: 0 }}>
                {mine.length} {mine.length === 1 ? 'receta creada' : 'recetas creadas'} ·{' '}
                {favoritesCount} favoritas
              </p>
            </div>
          </div>
          <button type="button" className="btn-primary" onClick={onCreate}>
            <Icon name="add" size={20} />
            Crear nueva receta
          </button>
        </section>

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
      </div>
    </main>
  );
}
