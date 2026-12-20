// Builds public/data/cards.json (Standard-legal cards) and public/data/meta.json
// (tournament popularity). Sources: TCGdex (cards) and Limitless play API (decklists).
// Usage: node scripts/build-data.mjs [--skip-cards] [--skip-meta]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public', 'data');
const CONFIG = JSON.parse(await readFile(path.join(ROOT, 'src', 'format.json'), 'utf8'));
const TCGDEX = 'https://api.tcgdex.net/v2/en';
const LIMITLESS = 'https://play.limitlesstcg.com/api';
const args = new Set(process.argv.slice(2));

async function getJson(url, tries = 4) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'pokedeck-personal-app' } });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.json();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((res) => setTimeout(res, (String(e.message).startsWith("429") ? 15000 : 800) * (i + 1)));
    }
  }
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

const LIMITLESS_IMG = 'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci';
const LIMITLESS_ENERGY_SETS = new Set(['SVE', 'MEE']);
const BASIC_ENERGY = /^(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Fairy) Energy$/;

/** Identity of a card for the "same name / same text" rules. */
function textKey(c) {
  if (c.category === 'Pokemon') {
    return JSON.stringify([c.name, c.hp, c.stage, (c.abilities || []).map((a) => [a.name, a.effect]), (c.attacks || []).map((a) => [a.name, a.damage, a.effect, a.cost])]);
  }
  return JSON.stringify([c.name, c.effect ?? '']);
}

async function buildCards() {
  const marks = new Set(CONFIG.legalRegulationMarks);
  const series = await Promise.all(CONFIG.series.map((s) => getJson(`${TCGDEX}/series/${s}`)));
  const setBriefs = series.flatMap((s) => s.sets);
  const sets = await pool(setBriefs, 6, (s) => getJson(`${TCGDEX}/sets/${s.id}`));
  const setInfo = new Map(sets.map((s) => [s.id, { id: s.id, name: s.name, code: s.abbreviation?.official ?? s.id.toUpperCase(), releaseDate: s.releaseDate }]));
  const ids = sets.flatMap((s) => s.cards.map((c) => c.id));
  console.log(`${sets.length} sets, ${ids.length} prints to fetch`);
  let done = 0;
  const details = await pool(ids, 24, async (id) => {
    const c = await getJson(`${TCGDEX}/cards/${encodeURIComponent(id)}`);
    if (++done % 500 === 0) console.log(`  ${done}/${ids.length}`);
    return c;
  });

  const groups = new Map();
  // Pass 1: cards with a legal regulation mark (and basic energies) define the legal pool.
  // Pass 2: older prints with the exact same name and text are legal too (reprint rule).
  const isLegal = (c) => (c.category === 'Energy' && BASIC_ENERGY.test(c.name)) || marks.has(c.regulationMark);
  const ordered = [...details.filter(isLegal), ...details.filter((c) => !isLegal(c))];
  for (const c of ordered) {
    const basicEnergy = c.category === 'Energy' && BASIC_ENERGY.test(c.name);
    const key = textKey(c);
    let g = groups.get(key);
    if (!g && !isLegal(c)) continue;
    if (!g) {
      g = {
        name: c.name,
        category: c.category,
        hp: c.hp,
        types: c.types,
        stage: c.stage,
        evolveFrom: c.evolveFrom,
        abilities: c.abilities,
        attacks: c.attacks,
        weaknesses: c.weaknesses,
        resistances: c.resistances,
        retreat: c.retreat,
        effect: c.effect,
        trainerType: c.trainerType,
        energyType: c.energyType,
        basicEnergy,
        aceSpec: /ace spec/i.test(c.rarity ?? '') || /ACE SPEC/.test(c.effect ?? ''),
        regulationMark: c.regulationMark,
        prints: [],
      };
      groups.set(key, g);
    }
    const s = setInfo.get(c.set.id);
    // TCGdex has no scans for basic Energy sets: use the official scans hosted by Limitless.
    const image = c.image ?? (basicEnergy && LIMITLESS_ENERGY_SETS.has(s.code) ? `${LIMITLESS_IMG}/${s.code}/${s.code}_${String(c.localId).padStart(3, '0')}_R_EN` : null);
    g.prints.push({ id: c.id, set: s.code, setName: s.name, number: c.localId, rarity: c.rarity, image, date: s.releaseDate, illustrator: c.illustrator });
    if (/ace spec/i.test(c.rarity ?? '')) g.aceSpec = true;
  }
  const cards = [...groups.values()].map((g) => {
    // Main print = oldest regular print (usually the cleanest art for reading the text).
    g.prints.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.id.localeCompare(b.id, undefined, { numeric: true }));
    // Prefer the most recent print that has an image as the main one.
    const withImg = g.prints.filter((p) => p.image);
    g.id = (withImg.at(-1) ?? g.prints.at(-1)).id;
    for (const k of Object.keys(g)) if (g[k] === undefined) delete g[k];
    return g;
  });
  cards.sort((a, b) => a.name.localeCompare(b.name));
  console.log(`${cards.length} unique Standard cards (${cards.reduce((n, c) => n + c.prints.length, 0)} prints)`);
  await writeFile(path.join(OUT, 'cards.json'), JSON.stringify({ updated: new Date().toISOString(), format: CONFIG, cards }));
  return cards;
}

async function buildMeta(cards) {
  const since = Date.now() - CONFIG.metaDays * 86400e3;
  const tournaments = [];
  for (let page = 1; page <= 20; page++) {
    const list = await getJson(`${LIMITLESS}/tournaments?game=PTCG&format=STANDARD&limit=100&page=${page}`);
    if (!list.length) break;
    tournaments.push(...list.filter((t) => t.players >= CONFIG.metaMinPlayers));
    if (new Date(list.at(-1).date).getTime() < since) break;
  }
  const recent = tournaments.filter((t) => new Date(t.date).getTime() >= since);
  console.log(`${recent.length} tournaments (>= ${CONFIG.metaMinPlayers} players, last ${CONFIG.metaDays} days)`);

  const byPrint = new Map();
  const byName = new Map();
  for (const c of cards) {
    for (const p of c.prints) byPrint.set(`${p.set}-${String(Number(p.number) || p.number)}`, c.id);
    byName.set(c.name, byName.has(c.name) ? null : c.id); // null = ambiguous name
  }

  const usage = new Map(); // cardId -> { decks, copies, top }
  const archetypes = new Map();
  let decks = 0;
  let unmatched = new Map();
  await pool(recent, 2, async (t) => {
    let standings;
    try {
      standings = await getJson(`${LIMITLESS}/tournaments/${t.id}/standings`);
    } catch {
      return;
    }
    standings
      .filter((s) => s.decklist && (s.placing ?? 9999) <= CONFIG.metaTopPlacings)
      .forEach((s) => {
        decks++;
        const arch = s.deck?.name ?? 'Other';
        archetypes.set(arch, (archetypes.get(arch) ?? 0) + 1);
        const seen = new Map();
        for (const e of [...(s.decklist.pokemon ?? []), ...(s.decklist.trainer ?? []), ...(s.decklist.energy ?? [])]) {
          const id = byPrint.get(`${e.set}-${String(Number(e.number) || e.number)}`) ?? byName.get(e.name) ?? cards.find((c) => c.name === e.name)?.id;
          if (!id) {
            unmatched.set(e.name, (unmatched.get(e.name) ?? 0) + 1);
            continue;
          }
          seen.set(id, (seen.get(id) ?? 0) + e.count);
        }
        for (const [id, n] of seen) {
          const u = usage.get(id) ?? { decks: 0, copies: 0, archetypes: new Map() };
          u.decks++;
          u.copies += n;
          u.archetypes.set(arch, (u.archetypes.get(arch) ?? 0) + 1);
          usage.set(id, u);
        }
      });
  });
  if (unmatched.size) console.log('Unmatched (top 10):', [...unmatched].sort((a, b) => b[1] - a[1]).slice(0, 10));
  const meta = {
    updated: new Date().toISOString(),
    tournaments: recent.length,
    decks,
    days: CONFIG.metaDays,
    archetypes: [...archetypes].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([name, n]) => ({ name, share: n / decks })),
    cards: Object.fromEntries(
      [...usage].map(([id, u]) => [
        id,
        {
          rate: +(u.decks / decks).toFixed(4),
          avg: +(u.copies / u.decks).toFixed(2),
          top: [...u.archetypes].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a]) => a),
        },
      ]),
    ),
  };
  await writeFile(path.join(OUT, 'meta.json'), JSON.stringify(meta));
  console.log(`meta: ${decks} decklists, ${usage.size} cards seen`);
}

await mkdir(OUT, { recursive: true });
let cards;
if (args.has('--skip-cards') && existsSync(path.join(OUT, 'cards.json'))) {
  cards = JSON.parse(await readFile(path.join(OUT, 'cards.json'), 'utf8')).cards;
} else {
  cards = await buildCards();
}
if (!args.has('--skip-meta')) {
  try {
    await buildMeta(cards);
  } catch (e) {
    // Keep the previous meta.json (committed) rather than failing the whole build.
    console.warn('Meta refresh failed, keeping previous meta.json:', e.message);
  }
}
