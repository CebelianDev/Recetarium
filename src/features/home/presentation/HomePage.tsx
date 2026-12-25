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
}

export function HomePage({ recipes, onOpenRecipe, onOpenCollection }: HomePageProps) {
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

              <button
                type="button"
                className="featured-card"
                onClick={() => onOpenRecipe(surprise.id)}
              >
                <span className="featured-media">
                  <RecipeImage recipe={surprise} className="featured-img" />
                  <span className="featured-gradient" />
                  <span className="featured-time">
                    <Icon name="schedule" size={16} />
                    {surprise.minutes} min
                  </span>
                  <span className="featured-title-row">
                    <span className="featured-title">{surprise.title}</span>
                    <span className="diff-chip">{surprise.difficulty}</span>
                  </span>
                </span>
                <span className="featured-foot">
                  <span className="featured-desc">{surprise.description}</span>
                  <span className="arrow-circle">
                    <Icon name="arrow_forward" size={20} />
                  </span>
                </span>
              </button>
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
                    <RecipeGridCard recipe={r} onOpen={() => onOpenRecipe(r.id)} />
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
