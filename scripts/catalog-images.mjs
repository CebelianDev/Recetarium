#!/usr/bin/env node
/**
 * Descarga las imágenes del catálogo externo (TheMealDB) y las optimiza para
 * móvil: WebP de 512×512, calidad 75, en public/catalog-images/<id>.webp.
 * Los originales quedan en scripts/.cache/images/ para poder regenerar sin red.
 *
 * Uso:
 *   node scripts/catalog-images.mjs [--force] [--size=512] [--quality=75]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = resolve(ROOT, 'src/shared/data/catalog.ts');
const CACHE_DIR = resolve(ROOT, 'scripts/.cache/images');
const OUT_DIR = resolve(ROOT, 'public/catalog-images');
const CONCURRENCY = 8;

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const SIZE = Number((args.find((a) => a.startsWith('--size=')) ?? '--size=512').split('=')[1]);
const QUALITY = Number((args.find((a) => a.startsWith('--quality=')) ?? '--quality=75').split('=')[1]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Empareja cada id del catálogo con la URL original de su imagen. */
function readEntries() {
  const src = readFileSync(CATALOG, 'utf8');
  const entries = [];
  for (const block of src.split(/\n \{\n/)) {
    const id = block.match(/"id": "(themealdb-\d+)"/)?.[1];
    const url = block.match(/"image": "(https?:[^"]+)"/)?.[1];
    if (id && url) entries.push({ id, url });
  }
  return entries;
}

async function download({ id, url }) {
  const cacheFile = resolve(CACHE_DIR, `${id}.jpg`);
  if (existsSync(cacheFile) && statSync(cacheFile).size > 2000) return cacheFile;
  let lastErr;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Recetarium catalog images (dev script)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 2000) throw new Error('respuesta demasiado pequeña');
      writeFileSync(cacheFile, buf);
      return cacheFile;
    } catch (e) {
      lastErr = e;
      await sleep(800 * 2 ** attempt);
    }
  }
  throw lastErr;
}

async function convert({ id }, input) {
  const outFile = resolve(OUT_DIR, `${id}.webp`);
  if (!FORCE && existsSync(outFile) && statSync(outFile).mtimeMs >= statSync(input).mtimeMs) return false;
  await sharp(input)
    .rotate()
    .resize(SIZE, SIZE, { fit: 'cover', position: 'centre' })
    .webp({ quality: QUALITY, effort: 5 })
    .toFile(outFile);
  return true;
}

async function main() {
  mkdirSync(CACHE_DIR, { recursive: true });
  mkdirSync(OUT_DIR, { recursive: true });
  const entries = readEntries();
  if (entries.length === 0) throw new Error('No se encontraron imágenes en catalog.ts');
  console.log(`imágenes en catálogo: ${entries.length} → WebP ${SIZE}×${SIZE} q${QUALITY}`);

  let done = 0;
  let converted = 0;
  let failed = 0;
  const queue = [...entries];
  async function worker() {
    for (;;) {
      const entry = queue.shift();
      if (!entry) return;
      try {
        const input = await download(entry);
        if (await convert(entry, input)) converted++;
      } catch (e) {
        failed++;
        console.warn(`  fallo ${entry.id}: ${e.message ?? e}`);
      }
      done++;
      if (done % 50 === 0) console.log(`  ${done}/${entries.length} (convertidas: ${converted}, fallos: ${failed})`);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const files = readdirSync(OUT_DIR).filter((f) => f.endsWith('.webp'));
  const total = files.reduce((sum, f) => sum + statSync(resolve(OUT_DIR, f)).size, 0);
  console.log(`listas: ${files.length} webp, ${(total / 1024 / 1024).toFixed(1)} MB (fallos: ${failed})`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
