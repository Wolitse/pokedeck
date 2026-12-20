import { findPrint, nameEn, type Db } from './data';
import type { DeckEntry } from './types';

/** Export in the Pokémon TCG Live / Limitless text format. */
export function exportDeck(db: Db, entries: DeckEntry[]): string {
  const sections: Record<string, string[]> = { Pokemon: [], Trainer: [], Energy: [] };
  const totals: Record<string, number> = { Pokemon: 0, Trainer: 0, Energy: 0 };
  for (const e of entries) {
    const c = db.byId.get(e.id);
    if (!c) continue;
    const p = c.prints.find((x) => x.id === c.id) ?? c.prints[0];
    sections[c.category].push(`${e.count} ${nameEn(c)} ${p.set} ${Number(p.number) || p.number}`);
    totals[c.category] += e.count;
  }
  return [
    `Pokémon: ${totals.Pokemon}`,
    ...sections.Pokemon,
    '',
    `Trainer: ${totals.Trainer}`,
    ...sections.Trainer,
    '',
    `Energy: ${totals.Energy}`,
    ...sections.Energy,
    '',
    `Total Cards: ${totals.Pokemon + totals.Trainer + totals.Energy}`,
  ].join('\n');
}

export interface ImportResult {
  entries: DeckEntry[];
  unknown: string[];
}

const ENERGY_ALIASES: Record<string, string> = {
  '{G}': 'Grass', '{R}': 'Fire', '{W}': 'Water', '{L}': 'Lightning', '{P}': 'Psychic',
  '{F}': 'Fighting', '{D}': 'Darkness', '{M}': 'Metal',
};

export function importDeck(db: Db, text: string): ImportResult {
  const counts = new Map<string, number>();
  const unknown: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/^\*\s*/, '');
    const m = line.match(/^(\d+)\s+(.+)$/);
    if (!m) continue;
    const count = Number(m[1]);
    let rest = m[2].trim();
    let card;
    const withSet = rest.match(/^(.+?)\s+([A-Za-z0-9-]{2,6})\s+([A-Za-z]*\d+[a-z]?)$/);
    if (withSet) {
      card = findPrint(db, withSet[2], withSet[3]);
      rest = withSet[1];
    }
    if (!card) {
      for (const [k, v] of Object.entries(ENERGY_ALIASES)) rest = rest.replace(`Basic ${k} Energy`, `${v} Energy`);
      rest = rest.replace(/^Basic (\w+ Energy)$/, '$1');
      const candidates = db.cards.filter((c) => [nameEn(c), c.name].some((n) => n.toLowerCase() === rest.toLowerCase()));
      // Several versions with the same name: take the most played one.
      card = candidates.sort((a, b) => (db.meta.cards[b.id]?.rate ?? 0) - (db.meta.cards[a.id]?.rate ?? 0))[0];
    }
    if (!card) {
      unknown.push(line);
      continue;
    }
    counts.set(card.id, (counts.get(card.id) ?? 0) + count);
  }
  return { entries: [...counts].map(([id, count]) => ({ id, count })), unknown };
}
