import type { Category, Difficulty } from '../../../shared/domain/types';
import { CATEGORIES } from '../../../shared/domain/types';
import { TIME_OPTIONS, type SearchFilters, type TimeFilter } from '../../search/domain/searchTypes';

const DIFFICULTIES: Difficulty[] = ['Fácil', 'Media', 'Elaborada'];

interface HomeFiltersDropdownProps {
  filters: SearchFilters;
  onToggleTime: (t: TimeFilter) => void;
  onToggleDifficulty: (d: Difficulty) => void;
  onToggleCategory: (c: Category) => void;
}

/** Desplegable inline con las opciones de búsqueda (tiempo, dificultad y tipo de plato). */
export function HomeFiltersDropdown({
  filters,
  onToggleTime,
  onToggleDifficulty,
  onToggleCategory,
}: HomeFiltersDropdownProps) {
  return (
    <div className="filters-dropdown" role="group" aria-label="Opciones de búsqueda">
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
    </div>
  );
}
