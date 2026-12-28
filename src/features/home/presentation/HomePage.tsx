import type { Recipe } from '../../../shared/domain/types';
import { Icon } from '../../../shared/ui/Icon';
import { BrandMark } from '../../../shared/ui/BrandMark';
import { EmptyState, RecipeGridCard, RecipeImage } from '../../../shared/ui/RecipeCards';
import { useHomeFeed } from '../application/useHomeFeed';
import type { SearchPrefill } from '../../search/domain/searchTypes';

interface HomePageProps {
  recipes: Recipe[];
  onOpenRecipe: (id: string) => void;
  /** Abre la colección de una fila como subpantalla de Inicio («Ver todo»). */
  onOpenCollection: (title: string, prefill: SearchPrefill) => void;
  onToggleFavorite: (id: string) => void;
}

export function HomePage({ recipes, onOpenRecipe, onOpenCollection, onToggleFavorite }: HomePageProps) {
  const { rails, surprise, rerollSurprise } = useHomeFeed(recipes);

  return (
    <main className="page with-nav">
      <header className="screen-head top-xl">
        <div className="head-left">
          <BrandMark small />
          <div className="head-text">
            <span className="head-kicker">Tu cuaderno de cocina</span>
            <span className="head-title">Recetarium</span>
          </div>
        </div>
      </header>

      {recipes.length === 0 ? (
        <EmptyState
          icon="menu_book"
          title="Aún no hay recetas"
          text="Crea tu primera receta o búscala en Explorar y aparecerá aquí, organizada en filas."
        />
      ) : (
        <div className="stack">
          {surprise && (
            <section className="stack-md" aria-labelledby="surprise-heading">
              <div className="section-head">
                <h2 id="surprise-heading" className="section-title" style={{ margin: 0 }}>
                  ¡Sorpréndeme!
                </h2>
                <button type="button" className="link-btn" onClick={rerollSurprise}>
                  Otra al azar
                </button>
              </div>

              <div className="featured-card">
                <button
                  type="button"
                  className="featured-main"
                  onClick={() => onOpenRecipe(surprise.id)}
                >
                  <span className="featured-media">
                    <RecipeImage recipe={surprise} className="featured-img" />
                    <span className="card-shade" aria-hidden="true" />
                    <span className="card-time-pill featured-time">
                      <Icon name="schedule" size={14} />
                      {surprise.minutes} min
                    </span>
                  </span>
                  <span className="featured-body">
                    <span className="featured-head">
                      <span className="featured-title">{surprise.title}</span>
                      <span className="featured-arrow">
                        <Icon name="arrow_forward" size={20} />
                      </span>
                    </span>
                    <span className="featured-meta">
                      <span className="diff-indicator" data-difficulty={surprise.difficulty}>
                        <span className="diff-dot" aria-hidden="true" />
                        {surprise.difficulty}
                      </span>
                      <span className="meta-sep" aria-hidden="true">
                        ·
                      </span>
                      <span>{surprise.portions} porc.</span>
                    </span>
                    <span className="featured-desc">{surprise.description}</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={`icon-btn fav-toggle featured-fav${surprise.favorite ? ' active' : ''}`}
                  aria-label={surprise.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(surprise.id);
                  }}
                >
                  <Icon name="chef_hat" size={20} />
                </button>
              </div>
            </section>
          )}

          {rails.map((rail) => (
            <section key={rail.id} className="stack-md" aria-label={rail.title}>
              <div className="section-head">
                <h2 className="section-title" style={{ margin: 0 }}>
                  {rail.title}
                </h2>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => onOpenCollection(rail.title, rail.prefill)}
                >
                  Ver todo
                </button>
              </div>
              <div className="rail-scroll">
                {rail.recipes.map((r) => (
                  <div key={r.id} className="rail-item">
                    <RecipeGridCard
                      recipe={r}
                      onOpen={() => onOpenRecipe(r.id)}
                      isFavorite={Boolean(r.favorite)}
                      onToggleFavorite={onToggleFavorite}
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
