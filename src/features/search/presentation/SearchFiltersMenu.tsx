import type { Category, Difficulty } from '../../../shared/domain/types';
import { CATEGORIES } from '../../../shared/domain/types';
import { ESTILO_TAGS, FACETS, makeTag } from '../../../shared/domain/taxonomy';
import { TIME_OPTIONS, type SearchFilters, type TimeFilter } from '../domain/searchTypes';

const DIFFICULTIES: Difficulty[] = ['Fácil', 'Media', 'Elaborada'];

interface SearchFiltersMenuProps {
  filters: SearchFilters;
  resultCount: number;
  onToggleTime: (t: TimeFilter) => void;
  onToggleDifficulty: (d: Difficulty) => void;
  onToggleCategory: (c: Category) => void;
  onToggleTag: (tag: string) => void;
  onClearFilters: () => void;
  onClose: () => void;
}

/** Menú desplegable del buscador con todas las opciones de filtrado. */
export function SearchFiltersMenu({
  filters,
  resultCount,
  onToggleTime,
  onToggleDifficulty,
  onToggleCategory,
  onToggleTag,
  onClearFilters,
  onClose,
}: SearchFiltersMenuProps) {
  const hasActiveFilters =
    filters.time !== null ||
    filters.difficulty !== null ||
    filters.category !== null ||
    filters.tags.length > 0;

  return (
    <div className="filters-dropdown" id="search-filters-menu" role="group" aria-label="Filtros de búsqueda">
      <div className="filters-dropdown-scroll">
        <div className="filter-group">
          <span className="filter-label">Tiempo de preparación</span>
          <div className="chip-row">
            {TIME_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={filters.time === o.value}
                className={`chip sm card-chip${filters.time === o.value ? ' selected' : ''}`}
                onClick={() => onToggleTime(o.value)}
              >
                {o.label}
              </button>
            ))}
            {ESTILO_TAGS.map((o) => {
              const tag = `estilo:${o.value}`;
              const selected = filters.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={selected}
                  className={`chip sm card-chip${selected ? ' selected' : ''}`}
                  onClick={() => onToggleTag(tag)}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="filter-group">
          <span className="filter-label">Dificultad</span>
          <div className="chip-row">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={filters.difficulty === d}
                className={`chip sm card-chip${filters.difficulty === d ? ' selected' : ''}`}
                onClick={() => onToggleDifficulty(d)}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-group">
          <span className="filter-label">Tipo de plato</span>
          <div className="chip-row">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={filters.category === c}
                className={`chip sm card-chip${filters.category === c ? ' selected' : ''}`}
                onClick={() => onToggleCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {FACETS.map((facet) => (
          <div className="filter-group" key={facet.id}>
            <span className="filter-label">{facet.label}</span>
            <div className="chip-row">
              {facet.values.map((v) => {
                const tag = makeTag(facet.id, v.value);
                const selected = filters.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selected}
                    className={`chip sm card-chip${selected ? ' selected' : ''}`}
                    onClick={() => onToggleTag(tag)}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="filters-dropdown-foot">
        <button
          type="button"
          className="filters-clear"
          onClick={onClearFilters}
          disabled={!hasActiveFilters}
        >
          Limpiar filtros
        </button>
        <button type="button" className="filters-apply" onClick={onClose}>
          Ver {resultCount} {resultCount === 1 ? 'receta' : 'recetas'}
        </button>
      </div>
    </div>
  );
}
