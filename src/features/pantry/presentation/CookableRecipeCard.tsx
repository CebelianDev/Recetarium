import { Icon } from '../../../shared/ui/Icon';
import { RecipeImage } from '../../../shared/ui/RecipeCards';
import { canonicalIngredientKey } from '../../../shared/domain/ingredients';
import type { CookStatus, RecipeCookability } from '../domain/pantry';

const MIN_SERVINGS = 1;
const MAX_SERVINGS = 30;

const MATCH_CLASS: Record<CookStatus, string> = {
  ready: 'ok',
  almost: 'warn',
  ideas: 'off',
};

interface CookableRecipeCardProps {
  entry: RecipeCookability;
  portions: number;
  inShoppingKeys: Set<string>;
  onOpenRecipe: (id: string) => void;
  onChangeServings: (recipeId: string, servings: number) => void;
  onAddMissing: (recipeId: string, ingredientNames: string[], servings?: number) => void;
}

export function CookableRecipeCard({
  entry,
  portions,
  inShoppingKeys,
  onOpenRecipe,
  onChangeServings,
  onAddMissing,
}: CookableRecipeCardProps) {
  const { recipe, total, ownedCount, missing, status } = entry;
  const percent = total > 0 ? Math.round((ownedCount / total) * 100) : 100;
  const pendingMissing = missing.filter(
    (name) => !inShoppingKeys.has(canonicalIngredientKey(name)),
  );

  return (
    <article className="pantry-card">
      <button type="button" className="pantry-card-open" onClick={() => onOpenRecipe(recipe.id)}>
        <RecipeImage recipe={recipe} className="pantry-card-img" />
        <span className="pantry-card-body">
          <span className="pantry-card-top">
            <span className="pantry-card-title">{recipe.title}</span>
            <span className={`pantry-match ${MATCH_CLASS[status]}`}>
              {ownedCount}/{total}
            </span>
          </span>
          <span className="pantry-card-sub">
            {missing.length === 0 ? (
              <>
                <span className="pantry-ok-dot" aria-hidden="true" />
                No falta nada · {recipe.minutes} min
              </>
            ) : (
              <>
                Te {missing.length === 1 ? 'falta' : 'faltan'} {missing.length}{' '}
                {missing.length === 1 ? 'ingrediente' : 'ingredientes'}
              </>
            )}
          </span>
          <span className="pantry-bar" aria-hidden="true">
            <i
              className={missing.length === 0 ? 'full' : undefined}
              style={{ width: `${percent}%` }}
            />
          </span>
        </span>
      </button>

      <div className="pantry-servings">
        <span className="pantry-servings-label">Raciones</span>
        <div className="meta-stepper">
          <button
            type="button"
            className="meta-step"
            aria-label={`Quitar una ración a ${recipe.title}`}
            disabled={portions <= MIN_SERVINGS}
            onClick={() => onChangeServings(recipe.id, Math.max(MIN_SERVINGS, portions - 1))}
          >
            <Icon name="remove" size={16} />
          </button>
          <span className="meta-value">{portions} porc.</span>
          <button
            type="button"
            className="meta-step"
            aria-label={`Añadir una ración a ${recipe.title}`}
            disabled={portions >= MAX_SERVINGS}
            onClick={() => onChangeServings(recipe.id, Math.min(MAX_SERVINGS, portions + 1))}
          >
            <Icon name="add" size={16} />
          </button>
        </div>
      </div>

      {pendingMissing.length > 0 && (
        <div className="pantry-missing">
          {pendingMissing.map((name) => (
            <button
              key={name}
              type="button"
              className="pantry-missing-chip"
              aria-label={`Añadir ${name} a la compra`}
              onClick={() => onAddMissing(recipe.id, [name], portions)}
            >
              {name}
              <Icon name="add" size={14} />
            </button>
          ))}
          {pendingMissing.length > 1 && (
            <button
              type="button"
              className="pantry-add-all"
              onClick={() => onAddMissing(recipe.id, pendingMissing, portions)}
            >
              <Icon name="add_shopping_cart" size={14} />
              Añadir todos
            </button>
          )}
        </div>
      )}
    </article>
  );
}
