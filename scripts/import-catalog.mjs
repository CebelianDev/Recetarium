#!/usr/bin/env node
/**
 * Generación única (Fase 2) del catálogo externo: cosecha TheMealDB,
 * traduce título/pasos con el endpoint gratuito de Google (gtx, troceado,
 * secuencial, con reintentos y caché reanudable), etiqueta cada receta con
 * la taxonomía de la app y escribe src/shared/data/catalog.ts.
 * La app en runtime NO usa este script ni la red: importa el resultado a
 * Dexie una vez (ver db.ts) y las recetas son borrables como cualquiera.
 *
 * Uso:
 *   node scripts/import-catalog.mjs harvest   # descarga + frecuencias
 *   node scripts/import-catalog.mjs build     # traduce + genera catalog.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { INGREDIENT_DICT } from './ingredient-dict.mjs';

const BASE = 'https://www.themealdb.com/api/json/v1/1';
const CACHE_DIR = new URL('./.cache/', import.meta.url).pathname;
const RAW_CACHE = `${CACHE_DIR}raw-meals.json`;
const TRANS_CACHE = `${CACHE_DIR}translations.json`;
const OUT_FILE = new URL('../src/shared/data/catalog.ts', import.meta.url).pathname;
const CATALOG_VERSION = 18;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, { tries = 6 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Recetarium catalog importer (dev script)' },
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      lastErr = e;
      const wait = Math.min(60000, 1000 * 2 ** attempt);
      console.warn(`  reintento ${attempt + 1} tras ${wait}ms (${e.message})`);
      await sleep(wait);
    }
  }
  throw lastErr;
}

/* ------------------------------- Cosecha ------------------------------- */

async function harvest() {
  mkdirSync(CACHE_DIR, { recursive: true });
  const cats = (await fetchJson(`${BASE}/list.php?c=list`)).meals.map((c) => c.strCategory);
  const ids = new Set();
  for (const c of cats) {
    const meals = (await fetchJson(`${BASE}/filter.php?c=${encodeURIComponent(c)}`)).meals ?? [];
    for (const m of meals) ids.add(m.idMeal);
    console.log(`categoria ${c}: ${meals.length}`);
  }
  console.log(`ids unicos: ${ids.size}`);
  const done = existsSync(RAW_CACHE) ? JSON.parse(readFileSync(RAW_CACHE, 'utf8')) : {};
  const pending = [...ids].filter((id) => !done[id]);
  console.log(`pendientes de lookup: ${pending.length}`);
  let n = 0;
  // La API aguanta paralelismo suave; con reintentos ante 429.
  const queue = [...pending];
  const workers = Array.from({ length: 3 }, async () => {
    while (queue.length > 0) {
      const id = queue.shift();
      const data = await fetchJson(`${BASE}/lookup.php?i=${id}`);
      const meal = data.meals?.[0];
      if (meal) done[id] = meal;
      n++;
      if (n % 50 === 0) {
        writeFileSync(RAW_CACHE, JSON.stringify(done));
        console.log(`  ${n}/${pending.length}`);
      }
    }
  });
  await Promise.all(workers);
  writeFileSync(RAW_CACHE, JSON.stringify(done));
  console.log(`guardado: ${Object.keys(done).length} recetas en cache`);

  const freq = new Map();
  for (const m of Object.values(done)) {
    for (let i = 1; i <= 20; i++) {
      const ing = (m[`strIngredient${i}`] ?? '').trim().toLowerCase();
      if (ing) freq.set(ing, (freq.get(ing) ?? 0) + 1);
    }
  }
  const sorted = [...freq.entries()].sort((a, b) => b[1] - a[1]);
  writeFileSync(`${CACHE_DIR}ingredients-freq.txt`, sorted.map(([k, v]) => `${v}\t${k}`).join('\n'));
  console.log(`ingredientes unicos: ${freq.size} (frecuencias en .cache/ingredients-freq.txt)`);
  console.log('top 40:', sorted.slice(0, 40).map(([k, v]) => `${k}(${v})`).join(', '));
}

/* ------------------------------ Traducción ------------------------------ */

let transFailures = 0;

async function translateChunk(text, { from = 'en', to = 'es' } = {}) {
  if (!text.trim() || from === to) return text;
  const params = new URLSearchParams({ client: 'gtx', sl: from, tl: to, dt: 't', q: text });
  const url = `https://translate.googleapis.com/translate_a/single?${params}`;
  const waits = [1000, 3000, 8000, 20000, 45000, 90000];
  for (let attempt = 0; attempt <= waits.length; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36',
        },
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      await sleep(350); // ritmo suave: el endpoint limita por IP
      return (data[0] ?? []).map((seg) => seg?.[0] ?? '').join('');
    } catch (e) {
      if (attempt >= waits.length) {
        transFailures++;
        console.warn(`  TRADUCCION FALLO (${e.message}), texto conservado en ingles`);
        return text;
      }
      const wait = waits[attempt];
      console.warn(`  traductor ${e.message}: espero ${wait / 1000}s (intento ${attempt + 1})`);
      await sleep(wait);
    }
  }
  return text;
}

/** Agrupa pasos en bloques <= maxChars conservando la unidad (paso) de cada pieza. */
function chunkSteps(steps, maxChars = 1100) {
  const chunks = [];
  let current = [];
  let len = 0;
  for (const step of steps) {
    if (step.length > maxChars) {
      if (current.length) chunks.push(current);
      chunks.push([step]);
      current = [];
      len = 0;
      continue;
    }
    if (len + step.length > maxChars && current.length > 0) {
      chunks.push(current);
      current = [];
      len = 0;
    }
    current.push(step);
    len += step.length + 2;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

async function translateTitle(title, cache) {
  if (cache[title]) return cache[title];
  const out = await translateChunk(title);
  cache[title] = out.trim() || title;
  return cache[title];
}

/** Traduce títulos en lotes (uno por línea); si el conteo no cuadra, uno a uno. */
async function translateTitlesBatch(titles, cache) {
  const pending = [...new Set(titles)].filter((t) => t && !cache[t]);
  const chunks = [];
  let current = [];
  let len = 0;
  for (const t of pending) {
    if (len + t.length > 1100 && current.length) { chunks.push(current); current = []; len = 0; }
    current.push(t);
    len += t.length + 1;
  }
  if (current.length) chunks.push(current);
  for (const chunk of chunks) {
    const translated = await translateChunk(chunk.join('\n'));
    const lines = translated.split('\n').map((s) => s.trim()).filter(Boolean);
    if (lines.length === chunk.length) {
      chunk.forEach((t, i) => { cache[t] = lines[i] || t; });
    } else {
      for (const t of chunk) await translateTitle(t, cache);
    }
  }
}

async function translateSteps(steps, cache, cacheKey) {
  if (cache[cacheKey]) return cache[cacheKey];
  const out = [];
  for (const chunk of chunkSteps(steps)) {
    const joined = chunk.join('\n\n');
    const translated = await translateChunk(joined);
    const parts = translated.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
    if (parts.length === chunk.length) out.push(...parts);
    else out.push(translated.trim()); // conteo distinto: se conserva el bloque entero
  }
  const result = out.length ? out : steps;
  cache[cacheKey] = result;
  return result;
}

/* ---------------------- Normalización y etiquetado ---------------------- */

const MEAT_WORDS = [
  'beef', 'pork', 'chicken', 'lamb', 'turkey', 'duck', 'bacon', 'ham', 'sausage',
  'salami', 'pepperoni', 'prosciutto', 'veal', 'fish', 'salmon', 'tuna', 'cod',
  'haddock', 'prawns', ' prawn', 'shrimp', 'crab', 'lobster', 'squid', 'mussel',
  'clam', 'oyster', 'anchovy', 'sardine', 'tilapia', 'meatballs', 'meat',
];
const DAIRY_EGG_WORDS = [
  'milk', 'cheese', 'butter', 'cream', 'yogurt', 'yoghurt', 'egg', 'mayonnaise',
  'buttermilk', 'mascarpone', 'mozzarella', 'parmesan', 'ghee', 'custard',
];
const GLUTEN_WORDS = [
  'wheat', 'bread', 'breadcrumbs', 'couscous', 'bulgur', 'soy sauce', 'barley',
  'rye', 'beer', 'puff pastry', 'pie crust', 'pasta', 'spaghetti', 'penne',
  'macaroni', 'noodles', 'noodle', 'flour',
];
const CARB_WORDS = [
  'sugar', 'honey', 'rice', 'pasta', 'potato', 'bread', 'oats', 'maple syrup',
  'agave', 'quinoa',
];
const KETO_FAT_WORDS = ['avocado', 'cheese', 'egg', 'nuts', 'almond', 'olive oil', 'butter', 'cream', 'bacon', 'salmon'];

function containsAny(text, words) {
  return words.some((w) => text.includes(w));
}

const AREA_TO_COCINA = {
  Italian: 'italiana', Spanish: 'espanola', Mexican: 'mexicana', Japanese: 'japonesa',
  Chinese: 'asiatica', Thai: 'asiatica', Vietnamese: 'asiatica', Korean: 'asiatica',
  Filipino: 'asiatica', Indonesian: 'asiatica', Malaysian: 'asiatica', Indian: 'india',
  American: 'americana', Canadian: 'americana', Hawaiian: 'americana',
  French: 'francesa', British: 'francesa', Irish: 'francesa',
  Mediterranean: 'mediterranea', Greek: 'mediterranea', Turkish: 'mediterranea',
  Moroccan: 'mediterranea', Algerian: 'mediterranea', Tunisian: 'mediterranea',
  Egyptian: 'mediterranea', Lebanese: 'mediterranea', Israeli: 'mediterranea',
  Croatian: 'mediterranea', Portuguese: 'mediterranea', Polish: 'mediterranea',
  Russian: 'mediterranea', Ukrainian: 'mediterranea', Dutch: 'mediterranea',
};

function estimateMinutes(instructions, category) {
  const text = instructions.toLowerCase();
  let total = 0;
  const rangeRe = /(\d+)\s*(?:-|to)\s*(\d+)\s*(hours?|hrs?|minutes?|mins?)/g;
  const consumed = [];
  let m;
  while ((m = rangeRe.exec(text))) {
    const v = parseInt(m[2], 10) * (m[3].startsWith('h') ? 60 : 1);
    total += v;
    consumed.push(m.index);
  }
  const singleRe = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|minutes?|mins?)\b/g;
  while ((m = singleRe.exec(text))) {
    if (consumed.some((i) => Math.abs(i - m.index) < 25)) continue;
    total += parseFloat(m[1]) * (m[2].startsWith('h') ? 60 : 1);
  }
  if (total > 0) return Math.min(300, Math.max(5, Math.round(total)));
  const base = { Breakfast: 15, Dessert: 50, Side: 30, Starter: 25, Pasta: 30 }[category] ?? 45;
  return base;
}

function seasonTagsFromIngredients(ingsLower, titleLower) {
  const hay = `${titleLower} ${ingsLower.join(' ')}`;
  const tags = [];
  const has = (words) => words.some((w) => hay.includes(w));
  if (has(['strawberr', 'asparagus', 'elderflower', 'rhubarb', 'spring onion', 'peas'])) tags.push('temporada:primavera');
  if (has(['peach', 'melon', 'watermelon', 'zucchini', 'courgette', 'corn', 'tomato', 'basil', 'nectarine', 'plum'])) tags.push('temporada:verano');
  if (has(['pumpkin', 'squash', 'apple', 'pear', 'mushroom', 'chestnut', 'sweet potato'])) tags.push('temporada:otono');
  if (has(['orange', 'clementine', 'cabbage', 'kale', 'leek', 'parsnip', 'turnip', 'brussels'])) tags.push('temporada:invierno');
  return tags;
}

const MEASURE_PHRASES = [
  [/^to taste$/i, 'al gusto'],
  [/^for serving$/i, 'para servir'],
  [/^to serve$/i, 'para servir'],
  [/^for garnish$/i, 'para decorar'],
  [/^garnish$/i, 'para decorar'],
  [/^for topping$/i, 'para cubrir'],
  [/^topping$/i, 'para cubrir'],
  [/^for brushing$/i, 'para pincelar'],
  [/^for greasing$/i, 'para engrasar'],
  [/^for frying$/i, 'para freír'],
  [/^for cooking$/i, 'para cocinar'],
  [/^as required$/i, 'al gusto'],
  [/^top$/i, 'para cubrir'],
  [/^fry$/i, 'para freír'],
  [/^handful$/i, 'Un puñado'],
  [/^knob$/i, 'Una nuez'],
  [/^dash$/i, 'Un chorro'],
  [/^splash$/i, 'Un chorro'],
  [/^drizzle$/i, 'Un chorrito'],
  [/^sprinkling$/i, 'Una pizca'],
  [/^chopped$/i, ''],
  [/^pinch$/i, 'Una pizca'],
];

const MEASURE_WORDS = {
  chopped: 'picado', sliced: 'en rodajas', diced: 'en dados', crushed: 'machacado',
  minced: 'muy picado', grated: 'rallado', beaten: 'batido', peeled: 'pelado',
  finely: 'finamente', thinly: 'finamente', fresh: 'fresco', whole: 'entero',
  large: 'grande', medium: 'mediano', small: 'pequeño', handful: 'puñado',
  knob: 'nuez', dash: 'chorro', splash: 'chorro', leaves: 'hojas', zest: 'ralladura',
  juice: 'zumo', stalks: 'tallos', heads: 'cabezas', rashers: 'lonchas',
  fillets: 'filetes', pieces: 'trozos', piece: 'trozo', sprigs: 'ramitas',
  bunches: 'manojos', bunch: 'manojo', cloves: 'dientes', clove: 'diente',
  cans: 'latas', slices: 'lonchas', scoops: 'cucharadas', of: 'de', to: 'a',
  teaspoon: 'cdtas', teaspoons: 'cdtas', tablespoon: 'cdas', tablespoons: 'cdas',
  tbsp: 'cdas', tbs: 'cdas', tblsp: 'cdas', tbls: 'cdas', tsp: 'cdtas',
  cups: 'tazas', cup: 'taza',
  can: 'lata', jar: 'tarro', packet: 'paquete', bag: 'bolsa', bottle: 'botella',
  head: 'cabeza', bulb: 'bulbo', leaf: 'hoja', ounce: 'onza', ounces: 'onzas',
  oz: 'onzas', lb: 'libras', lbs: 'libras', ground: 'molido', dried: 'seco',
  half: 'medio', halves: 'mitades', one: 'uno', and: 'y', with: 'con', into: 'en',
  in: 'en', inch: 'pulgada', inches: 'pulgadas', soaked: 'remojado',
  overnight: 'toda la noche', trimmed: 'recortado', roughly: 'en trozos grandes',
  reserve: 'reservar', fronds: 'las hojas', deseeded: 'sin semillas',
  rinsed: 'enjuagado', lightly: 'ligeramente', gently: 'suavemente',
  coarsely: 'en trozos', bashed: 'machacado', break: 'romper', shells: 'cáscaras',
  blanched: 'escaldado', briefly: 'brevemente', boiling: 'hirviendo',
  stewing: 'para guisar', palm: 'de palma', pounded: 'machacado',
  thickness: 'grosor', lengthways: 'a lo largo', cubes: 'cubos', chunks: 'trozos',
  strips: 'tiras', crumbled: 'desmenuzado', toasted: 'tostado',
  dissolved: 'disuelto', warm: 'templada', melted: 'fundido', patted: 'secado',
  dry: 'seco', seeded: 'sin semillas', garlic: 'ajo', milk: 'leche',
  water: 'agua', butter: 'mantequilla', or: 'u', soft: 'blando', light: 'claro',
  cure: 'curado', cured: 'curado', tips: 'puntas', thumb: 'pulgar',
  sized: 'de tamaño', serve: 'servir', the: 'la', halved: 'en mitades',
  other: 'otra', any: 'las', cut: 'cortado', thick: 'de grosor',
  sprig: 'ramita', garnish: 'para decorar', drizzle: 'chorrito', for: 'para',
  glaze: 'glaseado', sprinking: 'una pizca', spinkling: 'una pizca',
  sprinkling: 'una pizca', dusting: 'espolvoreado', shredded: 'rallado',
  thin: 'finas', required: 'necesaria', pack: 'paquete', package: 'paquete',
  sticks: 'ramas', stick: 'rama', parts: 'partes', part: 'parte',
  handfull: 'puñado', handfulls: 'puñados', handfuls: 'puñados',
  boiled: 'hervido', steamed: 'al vapor', skinned: 'sin piel',
  skinnless: 'sin piel', boneless: 'deshuesado', grams: 'gramos',
  tubs: 'tarrinas', tins: 'latas', stalk: 'tallo', mashed: 'machacado',
  frying: 'para freír', wedges: 'gajos', milliliters: 'mililitros',
  millilitres: 'mililitros', pods: 'vainas', drops: 'gotas', drop: 'gota',
  seperated: 'separado', separated: 'separado',
  // oxlint-disable-next-line unicorn/no-thenable -- clave de diccionario, no es una promesa
  then: 'luego',
  tinned: 'en conserva', torn: 'troceado', taste: 'gusto',
  grating: 'ralladura', quartered: 'en cuartos', very: 'muy', cubed: 'en dados',
  marble: 'canica', meaty: 'carnoso', shanks: 'codillos', freshly: 'recién',
  neutral: 'neutro', fine: 'fino', shavings: 'virutas', florets: 'ramilletes',
  cooking: 'cocinar', waxy: 'ceroso', square: 'cuadrada', mild: 'suave',
  skin: 'piel', tail: 'cola', shaved: 'en láminas', knobs: 'nueces',
  yolkes: 'yemas', yolk: 'yema', white: 'blanco', shot: 'vasito',
  shots: 'vasitos', free: 'camperos', tin: 'lata', pod: 'vaina',
  red: 'rojo', fry: 'freír', new: 'nuevas', top: 'parte superior',
};
const UNIT_SINGULAR = {
  cdas: 'cda', cdtas: 'cdta', tazas: 'taza', latas: 'lata', lonchas: 'loncha',
  dientes: 'diente',
};
/** Palabras que solo aportan tamaño/preparación: si son todo el resto, se descartan. */
const DESCRIPTOR_ONLY = new Set([
  'chopped', 'sliced', 'diced', 'crushed', 'minced', 'grated', 'beaten', 'peeled',
  'finely', 'thinly', 'fresh', 'whole', 'large', 'medium', 'small',
]);

function translateMeasureTail(tail) {
  // Sustituye palabra a palabra conservando números y puntuación («3oz» -> «3onzas»).
  return tail
    .replace(/free-range/gi, 'camperos')
    .replace(/[A-Za-z]+/g, (w) => MEASURE_WORDS[w.toLowerCase()] ?? w);
}

function isDescriptorOnly(tail) {
  const words = tail.toLowerCase().replace(/\.$/, '').split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every((w) => DESCRIPTOR_ONLY.has(w));
}

/** Convierte una medida en inglés a cantidad española («2 cdas», «225 g»). */
const FRACTION_GLYPHS_LIST = [
  [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'],
  [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'],
];

/** Formatea un valor como glifo de fracción pegado a la parte entera («1½», «½»). */
function formatQtyValue(value) {
  if (value === null || !Number.isFinite(value)) return null;
  const whole = Math.floor(value);
  const frac = value - whole;
  if (frac < 0.02) return String(whole);
  for (const [f, glyph] of FRACTION_GLYPHS_LIST) {
    // Con espacio («1 ½»): pegado («1½») se lee como «11/2».
    if (Math.abs(frac - f) < 0.02) return whole > 0 ? `${whole} ${glyph}` : glyph;
  }
  if (Math.abs(frac - 1) < 0.02) return String(whole + 1);
  return String(Math.round(value * 100) / 100);
}

function formatQtyRaw(raw) {
  if (raw.includes('-')) return raw.split('-').map((p) => formatQtyRaw(p.trim())).join('-');
  return formatQtyValue(parseQty(raw)) ?? raw;
}

/** Unifica cualquier fracción suelta («1 /4», «1 1/2», «1/2») a glifo en el texto final. */
function normalizeFractionsInText(text) {
  return text
    .replace(/(\d+)\s+(\d+)\s*\/\s*(\d+)/g, (m, w, n, d) =>
      formatQtyValue(parseInt(w, 10) + parseInt(n, 10) / parseInt(d, 10)) ?? m,
    )
    .replace(/(\d+)\s*\/\s*(\d+)/g, (m, n, d) =>
      formatQtyValue(parseInt(n, 10) / parseInt(d, 10)) ?? `${n}/${d}`,
    )
    // Glifo pegado a la cifra («2½onzas»): siempre con espacio («2 ½ onzas»).
    .replace(/(\d)([¼½¾⅓⅔⅛⅜⅝⅞])/g, '$1 $2')
    .replace(/([¼½¾⅓⅔⅛⅜⅝⅞])([A-Za-zÁÉÍÓÚáéíóú])/g, '$1 $2');
}

function convertMeasure(raw) {
  // «1-⅓ cups» / «2-½ cups»: guion entre entero y fracción => número mixto.
  const fixed = (raw ?? '').trim().replace(/^(\d+)\s*[-–—]\s*(?=\d+\/\d+|[¼½¾⅓⅔⅛⅜⅝⅞])/, '$1 ');
  return normalizeFractionsInText(convertMeasureRaw(fixed));
}

/** Corrige medidas mal transcritas en TheMealDB (clave: idMeal:índiceIngrediente). */
const MEASURE_OVERRIDES = {
  // La receta original (Scandinavian Cookbook) usa 1/3 taza en la masa y 1/3 en la crema.
  '53119:3': '⅓ cup',
  '53119:9': '⅓ cup',
};

function convertMeasureRaw(raw) {
  const text = (raw ?? '').trim();
  if (!text) return '';
  for (const [re, es] of MEASURE_PHRASES) {
    if (re.test(text)) return es;
  }
  const lower = text.toLowerCase();
  const unitMap = [
    [/^(tablespoons?|tbsp|tbsps?|tbs|tblsp|tbls)\b\.?/, 'cdas'],
    [/^teaspoons?\b|^tsp\b/, 'cdtas'],
    [/^cups?\b/, 'tazas'],
    [/^pinch(es)?\b/, 'pizca'],
    [/^cloves?\b/, 'dientes'],
    [/^cans?\b/, 'latas'],
    [/^slices?\b/, 'lonchas'],
    [/^sprigs?\b/, 'ramitas'],
    [/^bunch(es)?\b/, 'manojo'],
    [/^scoops?\b/, 'cucharadas'],
    [/^grams?\b|^g\b/, 'g'],
    [/^kilograms?\b|^kg\b/, 'kg'],
    [/^millilitres?\b|^milliliters?\b|^ml\b/, 'ml'],
    [/^litres?\b|^liters?\b|^l\b/, 'l'],
  ];
  // Cantidad inicial: mezcla «1 1/2», fracción «1/2», decimal o rango.
  const qtyMatch = text.match(/^(\d+\s+\d+\/\d+|\d+\s+[¼½¾⅓⅔⅛⅜⅝⅞]|\d+\/\d+|[¼½¾⅓⅔⅛⅜⅝⅞]|\d+(?:\.\d+)?(?:-\d+)?)\s*(.*)$/);
  if (qtyMatch) {
    const qtyRaw = formatQtyRaw(qtyMatch[1]);
    const rest = qtyMatch[2].trim();
    const restLower = rest.toLowerCase();
    const qtyValue = parseQty(qtyMatch[1]);
    // onzas/libras se convierten a gramos
    if (/^ounces?\b|^oz\b/.test(restLower) && qtyValue !== null) {
      return `${Math.round(qtyValue * 28)} g`;
    }
    if (/^pounds?\b|^lbs?\b/.test(restLower) && qtyValue !== null) {
      return `${Math.round(qtyValue * 454)} g`;
    }
    if (/^quarts?\b/.test(restLower) && qtyValue !== null) {
      return `${Math.round(qtyValue * 946)} ml`;
    }
    if (/^pints?\b/.test(restLower) && qtyValue !== null) {
      return `${Math.round(qtyValue * 568)} ml`;
    }
    for (const [re, unit] of unitMap) {
      const unitMatch = restLower.match(re);
      if (unitMatch) {
        const tail = rest.slice(unitMatch[0].length).trim();
        const unitEs = qtyValue !== null && qtyValue <= 1 ? (UNIT_SINGULAR[unit] ?? unit) : unit;
        return `${qtyRaw} ${unitEs}${tail ? ` ${translateMeasureTail(tail)}` : ''}`.trim();
      }
    }
    if (isDescriptorOnly(rest)) return qtyRaw;
    return `${qtyRaw} ${translateMeasureTail(rest)}`.trim();
  }
  const onlyUnit = unitMap.find(([re]) => re.test(lower));
  if (onlyUnit) {
    const tail = text.replace(/^[a-z]+\.?/i, '').trim();
    return `${onlyUnit[1]}${tail ? ` ${translateMeasureTail(tail)}` : ''}`;
  }
  return translateMeasureTail(text);
}

const UNICODE_FRACTIONS = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };

function parseQty(qty) {
  if (UNICODE_FRACTIONS[qty] !== undefined) return UNICODE_FRACTIONS[qty];
  const mixedGlyph = qty.match(/^(\d+)\s+([¼½¾⅓⅔⅛⅜⅝⅞])$/);
  if (mixedGlyph) return parseInt(mixedGlyph[1], 10) + UNICODE_FRACTIONS[mixedGlyph[2]];
  const range = qty.match(/^(\d+(?:\.\d+)?)-(\d+)$/);
  if (range) return parseFloat(range[2]);
  const mixed = qty.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return parseInt(mixed[1], 10) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10);
  const frac = qty.match(/^(\d+)\/(\d+)$/);
  if (frac) return parseInt(frac[1], 10) / parseInt(frac[2], 10);
  const n = parseFloat(qty);
  return Number.isFinite(n) ? n : null;
}

/**
 * TheMealDB omite a veces la unidad en la medida («1», «2», «½»). En la
 * mayoría de casos son piezas contables; se les añade ud/uds. Esta lista
 * reúne los ingredientes en los que la cantidad sin unidad no es una pieza
 * clara (especias, líquidos, masas, salsas…) y se dejan tal cual para revisar.
 */
const NON_COUNTABLE_INGREDIENTS = new Set([
  'beef brisket',
  'beef stock',
  'beef stock concentrate',
  'canned tomatoes',
  'cardamom',
  'cayenne pepper',
  'cheese',
  'chicken stock',
  'chilli powder',
  'cinnamon',
  'coriander',
  'cumin',
  'dill',
  'fennel',
  'fresh thyme',
  'fried ripe bananas',
  'fruit mix',
  'garlic powder',
  'ginger',
  'lamb stock',
  'lemon juice',
  'lemon zest',
  'mint',
  'noodles',
  'nutmeg',
  'orange zest',
  'parsley',
  'passion fruit pulp',
  'pepper',
  'pico de gallo sauce',
  'pork',
  'rapeseed oil',
  'salt',
  'shortcrust pastry',
  'soy sauce',
  'sugar',
  'sweetcorn',
  'thyme',
  'vanilla',
  'yellow masarepa',
]);

const BARE_QTY_RE = /^[¼½¾⅓⅔⅛⅜⅝⅞\d\s.,/-]+$/;

/** «1» -> «1 ud», «3» -> «3 uds»; deja intactas las medidas con unidad o en revisión. */
function addCountUnitIfBare(amount, rawName) {
  const text = (amount ?? '').trim();
  if (!text || !BARE_QTY_RE.test(text)) return amount;
  if (NON_COUNTABLE_INGREDIENTS.has(rawName.trim().toLowerCase())) return amount;
  const value = parseQty(text.replace(/\s*[-–—]\s*/g, '-'));
  const unit = value !== null && value > 1 ? 'uds' : 'ud';
  return `${text} ${unit}`;
}

const STRIP_PREFIXES = ['fresh ', 'chopped ', 'finely chopped ', 'dried ', 'large ', 'medium ', 'small ', 'whole ', 'ground '];

function translateIngredientName(en) {
  const key = en.trim().toLowerCase().replace(/\s+/g, ' ');
  if (INGREDIENT_DICT[key]) return INGREDIENT_DICT[key];
  for (const p of STRIP_PREFIXES) {
    if (key.startsWith(p) && INGREDIENT_DICT[key.slice(p.length)]) {
      return INGREDIENT_DICT[key.slice(p.length)];
    }
  }
  return en.trim();
}

const MEAT_AISLE = ['beef','pork','chicken','lamb','turkey','duck','bacon','ham','sausage','salami','pepperoni','prosciutto','veal','steak','meat','mince','fish','salmon','tuna','cod','prawn','shrimp','crab','lobster','squid','mussel','clam','oyster','anchovy','sardine','seafood'];
const DAIRY_AISLE = ['milk','cheese','butter','cream','yogurt','yoghurt','egg','ghee','mascarpone','mozzarella','parmesan','buttermilk'];
const SPICE_AISLE = ['cumin','paprika','turmeric','cinnamon','oregano','thyme','rosemary','basil','parsley','coriander','cardamom','nutmeg','cloves','saffron','chili','chilli','curry','sauce','ketchup','mustard','vinegar','mayonnaise','spice','herb','bay leaves','sumac','zaatar'];
const PANTRY_AISLE = ['flour','rice','pasta','spaghetti','penne','macaroni','sugar','lentil','bean','chickpea','couscous','oat','breadcrumbs','stock','oil','nuts','almond','walnut','peanut','seed','honey','jam','chocolate','cocoa','quinoa','bulgur','tahini','lentils'];

function aisleFor(enLower) {
  if (enLower.includes('frozen')) return 'Congelados';
  if (containsAny(enLower, MEAT_AISLE)) return 'Carne y pescado';
  if (containsAny(enLower, DAIRY_AISLE)) return 'Lácteos y huevos';
  if (containsAny(enLower, SPICE_AISLE)) return 'Especias y salsas';
  if (containsAny(enLower, PANTRY_AISLE)) return 'Despensa y pasta';
  return 'Frescos y verdura';
}

/** Quita la numeración inicial del paso («02. », «1) »): la UI ya numera cada paso. */
function cleanStepNumbering(step) {
  let out = step.trim();
  let prev;
  do {
    prev = out;
    out = out.replace(/^(?:step\s*)?\d{1,3}\s*[.)]\s*/i, '');
  } while (out !== prev);
  return out;
}

function normalizeMeal(m, translatedTitle, rawSteps) {
  const translatedSteps = rawSteps.map(cleanStepNumbering).filter(Boolean);
  const titleLower = (m.strMeal ?? '').toLowerCase();
  const cat = m.strCategory ?? 'Miscellaneous';
  const ingsEn = [];
  const ingredients = [];
  for (let i = 1; i <= 20; i++) {
    const name = (m[`strIngredient${i}`] ?? '').trim();
    if (!name) continue;
    ingsEn.push(name.toLowerCase());
    const override = MEASURE_OVERRIDES[`${m.idMeal}:${i}`];
    ingredients.push({
      name: translateIngredientName(name),
      amount: addCountUnitIfBare(
        convertMeasure(override ?? m[`strMeasure${i}`] ?? ''),
        name,
      ),
      aisle: aisleFor(name.toLowerCase()),
    });
  }
  const hay = ingsEn.join(' | ');
  const hasMeat = containsAny(hay, MEAT_WORDS);
  const hasDairyEgg = containsAny(hay, DAIRY_EGG_WORDS);
  const hasGluten = ingsEn.some(
    (ing) => !ing.includes('gluten-free') && !ing.includes('rice flour') && containsAny(ing, GLUTEN_WORDS),
  );
  const hasCarb = containsAny(hay, CARB_WORDS);
  const hasKetoFat = containsAny(hay, KETO_FAT_WORDS) || hasDairyEgg;

  const tags = new Set();
  // Momento y tipo según categoría de origen
  if (cat === 'Breakfast') tags.add('momento:desayuno');
  else if (cat === 'Dessert') { tags.add('momento:merienda'); tags.add('dulce:postre'); }
  else if (cat === 'Starter') { tags.add('tipo:entrantes'); tags.add('momento:comida'); }
  else if (cat === 'Side') { tags.add('momento:comida'); tags.add('momento:cena'); }
  else { tags.add('momento:comida'); tags.add('momento:cena'); if (cat === 'Beef' || cat === 'Chicken' || cat === 'Pork' || cat === 'Lamb' || cat === 'Goat' || cat === 'Seafood') tags.add('momento:almuerzo'); }
  if (cat === 'Pasta') tags.add('tipo:pasta');
  if (cat === 'Vegetarian' || cat === 'Vegan') tags.add('momento:comida');

  // Tipo por nombre
  if (/soup|crema/.test(titleLower)) tags.add('tipo:sopas');
  if (/salad|ensalada/.test(titleLower)) tags.add('tipo:ensaladas');
  if (/stew|curry|goulash|ragout|chili/.test(titleLower)) tags.add('tipo:guisos');

  // Dulce: subtipo por nombre
  if (cat === 'Dessert') {
    if (/cookie|biscuit|brownie|muffin|cupcake/.test(titleLower)) tags.add('dulce:bolleria');
    if (/cake|pie|tart|pastry|pudding|brownie|muffin|cupcake/.test(titleLower)) tags.add('dulce:pasteleria');
    if (/cake|brownie|muffin|cupcake/.test(titleLower)) tags.add('dulce:reposteria');
    if (/ice cream|gelato|sorbet/.test(titleLower)) tags.add('dulce:helados');
  }

  // Dieta inferida por ingredientes (manda sobre la categoría de origen)
  if (!hasMeat && !hasDairyEgg) { tags.add('dieta:vegana'); tags.add('dieta:vegetariana'); }
  else if (!hasMeat) tags.add('dieta:vegetariana');
  if (cat === 'Vegan' && !hasMeat && !hasDairyEgg) { tags.add('dieta:vegana'); tags.add('dieta:vegetariana'); }
  if (cat === 'Vegetarian' && !hasMeat) tags.add('dieta:vegetariana');
  if (!hasGluten) tags.add('dieta:sin-gluten');
  if (!hasCarb && hasKetoFat && cat !== 'Dessert') tags.add('dieta:keto');

  // Cocina por área
  const cocina = AREA_TO_COCINA[m.strArea];
  if (cocina) tags.add(`cocina:${cocina}`);

  for (const t of seasonTagsFromIngredients(ingsEn, titleLower)) tags.add(t);
  // Las etiquetas de temporada guardadas por si acaso no se usan en Inicio salvo la actual.

  const minutes = estimateMinutes(m.strInstructions ?? '', cat);
  const stepCount = translatedSteps.length;
  const difficulty = stepCount >= 9 || minutes >= 75 ? 'Elaborada' : minutes >= 35 || stepCount >= 6 ? 'Media' : 'Fácil';
  const portions = cat === 'Dessert' ? 8 : cat === 'Breakfast' ? 2 : cat === 'Side' ? 6 : 4;
  const primaryCategory =
    cat === 'Breakfast' ? 'Desayunos'
    : cat === 'Dessert' ? 'Postres'
    : cat === 'Vegan' ? 'Vegano'
    : tags.has('tipo:sopas') ? 'Sopas y cremas'
    : 'Almuerzos';

  const cocinaLabel = { italiana: 'italiana', mexicana: 'mexicana', japonesa: 'japonesa', asiatica: 'asiática', americana: 'americana', francesa: 'francesa', mediterranea: 'mediterránea', espanola: 'española', india: 'india' }[cocina];
  const description = `Receta ${cocinaLabel ? `de cocina ${cocinaLabel} de ` : `casera de `}${translatedTitle.toLowerCase()}, lista en ${minutes} minutos.`;

  return {
    id: `themealdb-${m.idMeal}`,
    title: translatedTitle,
    description,
    minutes,
    portions,
    difficulty,
    category: primaryCategory,
    tags: [...tags].sort(),
    origin: 'themealdb',
    externalId: `themealdb:${m.idMeal}`,
    // Imagen local optimizada (ver scripts/catalog-images.mjs).
    image: `/catalog-images/themealdb-${m.idMeal}.webp`,
    ingredients,
    steps: translatedSteps,
    createdByUser: false,
    featured: false,
  };
}

/* --------------------------------- Build --------------------------------- */

async function build() {
  if (!existsSync(RAW_CACHE)) throw new Error('Falta la cosecha: ejecuta primero `harvest`.');
  mkdirSync(CACHE_DIR, { recursive: true });
  const raw = JSON.parse(readFileSync(RAW_CACHE, 'utf8'));
  const meals = Object.values(raw).sort((a, b) => Number(a.idMeal) - Number(b.idMeal));
  console.log(`construyendo desde ${meals.length} recetas cosechadas`);

  const trans = existsSync(TRANS_CACHE) ? JSON.parse(readFileSync(TRANS_CACHE, 'utf8')) : {};
  trans.titles = trans.titles ?? {};
  trans.steps = trans.steps ?? {};

  await translateTitlesBatch(meals.map((m) => m.strMeal ?? ''), trans.titles);
  writeFileSync(TRANS_CACHE, JSON.stringify(trans));
  const titlesEs = new Map(meals.map((m) => [m.idMeal, trans.titles[m.strMeal ?? ''] ?? m.strMeal]));
  console.log('titulos traducidos');

  const recipes = [];
  let doneCount = 0;
  for (const m of meals) {
    const stepsEn = (m.strInstructions ?? '')
      .split(/\r?\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const stepsEs = await translateSteps(stepsEn, trans.steps, m.idMeal);
    writeFileSync(TRANS_CACHE, JSON.stringify(trans));
    recipes.push(normalizeMeal(m, titlesEs.get(m.idMeal) ?? m.strMeal, stepsEs));
    doneCount++;
    if (doneCount % 25 === 0) console.log(`  pasos: ${doneCount}/${meals.length} (fallos traductor: ${transFailures})`);
  }

  const body = `// Catálogo externo generado por scripts/import-catalog.mjs (TheMealDB).
// La app lo importa una sola vez a Dexie; cada receta es borrable en la app.
// No editar a mano: regenerar con el script (versión en CATALOG_VERSION).
import type { Recipe } from '../domain/types';

export const CATALOG_VERSION = ${CATALOG_VERSION};

export const catalogRecipes: Recipe[] = ${JSON.stringify(recipes, null, 1)};
`;
  writeFileSync(OUT_FILE, body);
  const unknownIngs = new Set();
  for (const r of recipes) for (const ing of r.ingredients) if (/[a-z]{4,}/i.test(ing.name) && !INGREDIENT_DICT[ing.name.toLowerCase()]) unknownIngs.add(ing.name);
  console.log(`OK: ${recipes.length} recetas -> ${OUT_FILE}`);
  console.log(`fallos de traduccion (conservado EN): ${transFailures}`);
  console.log(`ingredientes sin diccionario (muestra): ${[...unknownIngs].slice(0, 20).join(', ')}`);
}

const phase = process.argv[2] ?? 'harvest';
if (phase === 'harvest') await harvest();
else if (phase === 'build') await build();
else throw new Error(`fase desconocida: ${phase} (usa harvest|build)`);
