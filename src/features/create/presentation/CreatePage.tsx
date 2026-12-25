import { useRef, useState } from 'react';
import type { Aisle, Category, Difficulty, Recipe } from '../../../shared/domain/types';
import {
  FACETS,
  deriveTagsFromCategory,
  makeTag,
} from '../../../shared/domain/taxonomy';
import { Icon } from '../../../shared/ui/Icon';

interface CreatePageProps {
  /** Si viene, el formulario edita esta receta; si no, crea una nueva. */
  initial?: Recipe;
  onSave: (recipe: Recipe) => void;
  onCancel: () => void;
}

const DIFFICULTIES: Difficulty[] = ['Fácil', 'Media', 'Elaborada'];
const CATEGORY_OPTIONS: Category[] = [
  'Almuerzos',
  'Desayunos',
  'Sopas y cremas',
  'Postres',
  'Vegano',
];

const DAIRY_HINTS = ['huevo', 'queso', 'leche', 'yogur', 'nata', 'mantequilla'];
const PANTRY_HINTS = [
  'pasta',
  'arroz',
  'harina',
  'aceite',
  'lenteja',
  'garbanzo',
  'azúcar',
  'levadura',
  'caldo',
  'sal',
  'comino',
  'especia',
];

function aisleFor(name: string): Aisle {
  const n = name.toLowerCase();
  if (DAIRY_HINTS.some((h) => n.includes(h))) return 'Lácteos y huevos';
  if (PANTRY_HINTS.some((h) => n.includes(h))) return 'Despensa y pasta';
  return 'Frescos y verdura';
}

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'receta'
  );
}

function parseMinutes(text: string): number {
  const match = text.match(/\d+/);
  const value = match ? parseInt(match[0], 10) : NaN;
  return Number.isFinite(value) && value > 0 ? value : 30;
}

export function CreatePage({ initial, onSave, onCancel }: CreatePageProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [titleError, setTitleError] = useState(false);
  const [timeText, setTimeText] = useState(initial ? `${initial.minutes} min` : '30 min');
  const [servings, setServings] = useState(initial?.portions ?? 4);
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.difficulty ?? 'Fácil');
  const [category, setCategory] = useState<Category>(initial?.category ?? 'Almuerzos');
  const [tags, setTags] = useState<string[]>(
    initial?.tags && initial.tags.length > 0
      ? initial.tags
      : deriveTagsFromCategory(initial?.category ?? 'Almuerzos'),
  );
  const toggleTag = (tag: string) =>
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  const [ingredients, setIngredients] = useState<string[]>(
    initial ? initial.ingredients.map((i) => `${i.amount} · ${i.name}`) : [''],
  );
  const [steps, setSteps] = useState<string[]>(initial ? [...initial.steps] : ['']);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [photo, setPhoto] = useState<string | null>(initial?.image ?? null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isEditing = Boolean(initial);

  const handlePhoto = (file: File | undefined) => {
    if (!file) return;
    // Comprimir antes de guardar: máx. 1200 px JPEG para no saturar la BD.
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      URL.revokeObjectURL(url);
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setPhoto(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.src = url;
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setTitleError(true);
      return;
    }
    const minutes = parseMinutes(timeText);
    const parsedIngredients = ingredients
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [left, ...rest] = line.split('·');
        const hasAmount = rest.length > 0 && left.trim().length > 0;
        const name = (hasAmount ? rest.join('·') : line).trim();
        const amount = hasAmount ? left.trim() : '';
        return { name, amount, aisle: aisleFor(name) };
      });
    const parsedSteps = steps.map((s) => s.trim()).filter(Boolean);
    const portions = Number.isFinite(servings) && servings > 0 ? Math.round(servings) : 2;

    const recipe: Recipe = {
      id: initial?.id ?? `${slugify(cleanTitle)}-${Date.now().toString(36)}`,
      title: cleanTitle,
      description:
        initial?.description ??
        `Receta casera de ${cleanTitle.toLowerCase()}, lista en ${minutes} minutos.`,
      minutes,
      portions,
      difficulty,
      category,
      tags,
      origin: initial?.origin ?? 'user',
      externalId: initial?.externalId,
      badge: initial?.badge,
      image: photo,
      ingredients: parsedIngredients,
      steps: parsedSteps,
      notes: notes.trim() || undefined,
      createdByUser: true,
      featured: initial?.featured ?? false,
    };
    onSave(recipe);
  };

  return (
    <main className="page subpage">
      <header className="screen-head" style={{ borderBottom: '1px solid var(--border)' }}>
        <button type="button" className="icon-btn" aria-label="Cancelar y volver" onClick={onCancel}>
          <Icon name="close" size={22} />
        </button>
        <h1 className="t-headline-md grow text-center" style={{ margin: 0 }}>
          {isEditing ? 'Editar receta' : 'Nueva receta'}
        </h1>
        <span style={{ width: 44 }} aria-hidden="true" />
      </header>

      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <span className="field-label">Foto del plato</span>
          <button
            type="button"
            className="photo-drop"
            onClick={() => fileRef.current?.click()}
          >
            {photo ? (
              <img src={photo} alt="" />
            ) : (
              <>
                <Icon name="add_a_photo" size={32} style={{ color: 'var(--ink)' }} />
                <span className="t-label-lg">Añadir fotografía</span>
                <span className="t-body-md c-muted">Opcional · Toca para elegir</span>
              </>
            )}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => handlePhoto(e.target.files?.[0])}
          />
        </div>

        <div className="field">
          <label htmlFor="recipe-title" className="field-label">
            Título de la receta
          </label>
          <input
            id="recipe-title"
            type="text"
            className={`input${titleError ? ' input-error' : ''}`}
            placeholder="Ej. Lentejas estofadas de la abuela"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setTitleError(false);
            }}
          />
          {titleError && (
            <span className="t-body-md" style={{ color: 'var(--error)' }}>
              Ponle un título a tu receta.
            </span>
          )}
        </div>

        <div className="field-grid-2">
          <div className="field">
            <label htmlFor="recipe-time" className="field-label">
              Tiempo (min)
            </label>
            <input
              id="recipe-time"
              type="text"
              inputMode="numeric"
              className="input mono"
              value={timeText}
              onChange={(e) => setTimeText(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="recipe-servings" className="field-label">
              Porciones
            </label>
            <input
              id="recipe-servings"
              type="number"
              min={1}
              className="input"
              value={servings}
              onChange={(e) => setServings(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="field">
          <span className="field-label">Dificultad</span>
          <div className="seg">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={difficulty === d}
                onClick={() => setDifficulty(d)}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="recipe-category" className="field-label">
            Categoría
          </label>
          <select
            id="recipe-category"
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
          >
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="field" style={{ border: 'none', margin: 0, padding: 0 }}>
          <legend className="field-label">Etiquetas (opcional)</legend>
          <span className="t-body-md c-muted">
            Aparecerá en estas filas de Inicio y en estos filtros de Explorar.
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 12 }}>
            {FACETS.map((facet) => (
              <div key={facet.id}>
                <span className="filter-label">{facet.label}</span>
                <div className="chip-row" style={{ marginTop: 8 }}>
                  {facet.values.map((v) => {
                    const tag = makeTag(facet.id, v.value);
                    const selected = tags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={selected}
                        className={`chip sm card-chip${selected ? ' selected' : ''}`}
                        onClick={() => toggleTag(tag)}
                      >
                        {v.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </fieldset>

        <section aria-labelledby="ing-form-heading" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="section-head">
            <h2 id="ing-form-heading" className="t-headline-md" style={{ margin: 0 }}>
              Ingredientes
            </h2>
            <button
              type="button"
              className="add-link"
              onClick={() => setIngredients((rows) => [...rows, ''])}
            >
              <Icon name="add" size={18} />
              Añadir
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {ingredients.map((line, i) => (
              <div key={i} className="form-row-card">
                <input
                  type="text"
                  aria-label={`Ingrediente ${i + 1}`}
                  placeholder="Ej. 300 g · Lentejas pardinas"
                  value={line}
                  onChange={(e) =>
                    setIngredients((rows) => rows.map((r, j) => (j === i ? e.target.value : r)))
                  }
                />
                <button
                  type="button"
                  className="row-remove"
                  aria-label="Quitar ingrediente"
                  onClick={() =>
                    setIngredients((rows) => rows.filter((_, j) => j !== i))
                  }
                >
                  <Icon name="delete" size={18} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="steps-form-heading" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="section-head">
            <h2 id="steps-form-heading" className="t-headline-md" style={{ margin: 0 }}>
              Pasos de preparación
            </h2>
            <button
              type="button"
              className="add-link"
              onClick={() => setSteps((rows) => [...rows, ''])}
            >
              <Icon name="add" size={18} />
              Añadir paso
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {steps.map((step, i) => (
              <div key={i} className="step-row">
                <Icon name="drag_indicator" size={20} className="c-ink2" style={{ marginTop: 2 }} />
                <div className="step-row-main">
                  <span className="step-row-kicker">Paso {i + 1}</span>
                  <textarea
                    aria-label={`Paso ${i + 1}`}
                    rows={2}
                    placeholder="Describe este paso…"
                    value={step}
                    onChange={(e) =>
                      setSteps((rows) => rows.map((r, j) => (j === i ? e.target.value : r)))
                    }
                  />
                </div>
                <button
                  type="button"
                  className="row-remove"
                  aria-label="Eliminar paso"
                  onClick={() => setSteps((rows) => rows.filter((_, j) => j !== i))}
                >
                  <Icon name="close" size={18} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <div className="field">
          <label htmlFor="recipe-notes" className="field-label">
            Notas de cocina (opcional)
          </label>
          <textarea
            id="recipe-notes"
            className="input"
            rows={3}
            placeholder="Trucos, sustituciones o acompañamientos..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="form-actions">
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary">
            Guardar receta
          </button>
        </div>
      </form>
    </main>
  );
}
