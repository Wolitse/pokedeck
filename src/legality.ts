import { nameEn, type Db } from './data';
import type { Card, DeckEntry } from './types';

export interface Issue {
  level: 'error' | 'warning';
  message: string;
}

export interface DeckStats {
  total: number;
  pokemon: number;
  trainer: number;
  energy: number;
  basics: number;
}

/** Maps entries to each card's current id (merging duplicates), so old print ids keep working. */
export function normalizeEntries(db: Db, entries: DeckEntry[]): DeckEntry[] {
  const m = new Map<string, number>();
  for (const e of entries) {
    const id = db.byId.get(e.id)?.id ?? e.id;
    m.set(id, (m.get(id) ?? 0) + e.count);
  }
  return [...m].map(([id, count]) => ({ id, count }));
}

export function deckStats(db: Db, entries: DeckEntry[]): DeckStats {
  const s = { total: 0, pokemon: 0, trainer: 0, energy: 0, basics: 0 };
  for (const e of entries) {
    const c = db.byId.get(e.id);
    s.total += e.count;
    if (!c) continue;
    if (c.category === 'Pokemon') s.pokemon += e.count;
    else if (c.category === 'Trainer') s.trainer += e.count;
    else s.energy += e.count;
    if (c.category === 'Pokemon' && c.stage === 'Basic') s.basics += e.count;
  }
  return s;
}

/** Standard-format deck checks (Pokémon TCG tournament rules). */
export function checkDeck(db: Db, entries: DeckEntry[]): Issue[] {
  const issues: Issue[] = [];
  const stats = deckStats(db, entries);
  const cards = entries.map((e) => ({ e, c: db.byId.get(e.id) }));

  if (stats.total !== 60) {
    issues.push({ level: 'error', message: `Le deck contient ${stats.total} cartes au lieu de 60.` });
  }

  const unknown = cards.filter((x) => !x.c);
  if (unknown.length) {
    issues.push({ level: 'error', message: `${unknown.length} carte(s) hors du format Standard.` });
  }

  const soon = cards.filter((x) => x.c?.upcoming);
  if (soon.length) {
    const d = new Date(soon[0].c!.upcoming!.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const n = soon.reduce((s, x) => s + x.e.count, 0);
    issues.push({
      level: 'error',
      message: `${n} carte${n > 1 ? 's' : ''} pas encore sortie${n > 1 ? 's' : ''} (${soon[0].c!.upcoming!.en}, le ${d}) : ${[...new Set(soon.map((x) => x.c!.name))].join(', ')}.`,
    });
  }

  const banned = new Set(db.format.banned);
  for (const { c } of cards) {
    if (c && banned.has(nameEn(c))) issues.push({ level: 'error', message: `${c.name} est bannie en Standard.` });
  }

  // Max 4 copies per card name (basic Energy excepted), all versions combined.
  const byName = new Map<string, { n: number; label: string }>();
  for (const { e, c } of cards) {
    if (!c || c.basicEnergy) continue;
    const k = byName.get(nameEn(c)) ?? { n: 0, label: c.name };
    k.n += e.count;
    byName.set(nameEn(c), k);
  }
  for (const { n, label } of byName.values()) {
    if (n > 4) issues.push({ level: 'error', message: `${n} exemplaires de « ${label} » (maximum 4).` });
  }

  const ace = cards.filter((x) => x.c?.aceSpec).reduce((n, x) => n + x.e.count, 0);
  if (ace > 1) issues.push({ level: 'error', message: `${ace} cartes ACE SPEC (maximum 1 par deck).` });

  const radiant = cards.filter((x) => (x.c && nameEn(x.c).startsWith('Radiant '))).reduce((n, x) => n + x.e.count, 0);
  if (radiant > 1) issues.push({ level: 'error', message: `${radiant} Pokémon Radieux (maximum 1 par deck).` });

  if (stats.total > 0 && stats.basics === 0) {
    issues.push({ level: 'error', message: 'Il faut au moins 1 Pokémon de base.' });
  }

  // Soft checks: evolutions without their pre-evolution.
  const names = new Set(cards.filter((x) => x.c).map((x) => nameEn(x.c!)));
  for (const { c } of cards) {
    const from = c?.evolveFromEn ?? c?.evolveFrom;
    if (c?.category === 'Pokemon' && from && !names.has(from) && !hasRareCandyPath(c, names)) {
      issues.push({ level: 'warning', message: `${c.name} évolue de ${c.evolveFrom}, absent du deck.` });
    }
  }
  if (stats.total > 0 && stats.energy === 0) {
    issues.push({ level: 'warning', message: 'Aucune carte Énergie.' });
  }
  return issues;
}

function hasRareCandyPath(c: Card, names: Set<string>): boolean {
  return c.stage === 'Stage2' && names.has('Rare Candy');
}

export function isLegal(issues: Issue[]) {
  return !issues.some((i) => i.level === 'error');
}
