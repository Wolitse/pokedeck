import { useEffect, useState } from 'react';
import type { Card, FormatConfig, Meta, Rotation, UpcomingSet } from './types';

export interface Db {
  cards: Card[];
  byId: Map<string, Card>;
  byPrint: Map<string, Card>; // "SET-number" and print id -> card
  meta: Meta;
  format: FormatConfig;
  /** Cards from upcoming expansions (not legal yet). */
  upcoming: Card[];
  updated: string;
}

let promise: Promise<Db> | null = null;

const normNum = (n: string) => String(Number(n) || n).toUpperCase();

export function loadDb(): Promise<Db> {
  if (!promise) {
    const base = import.meta.env.BASE_URL;
    promise = Promise.all([
      fetch(`${base}data/cards.json`).then((r) => r.json()),
      fetch(`${base}data/meta.json`).then((r) => r.json()),
      fetch(`${base}data/upcoming.json`)
        .then((r) => (r.ok ? r.json() : { sets: [] }))
        .catch(() => ({ sets: [] })),
    ]).then(([c, meta, up]) => {
      const cards: Card[] = c.cards;
      const byId = new Map<string, Card>();
      const byPrint = new Map<string, Card>();
      for (const card of cards) byId.set(card.id, card);
      for (const card of cards) {
        // Decks may reference an older print id (the main print changes when a card is reprinted).
        for (const p of card.prints) if (!byId.has(p.id)) byId.set(p.id, card);
        for (const p of card.prints) {
          byPrint.set(p.id, card);
          byPrint.set(`${p.set.toUpperCase()}-${normNum(p.number)}`, card);
        }
      }
      // Upcoming cards can be put in decks. Once their set is out, they resolve to the released English card.
      const upcoming: Card[] = [];
      for (const set of (up.sets ?? []) as UpcomingSet[]) {
        const released = Date.now() >= new Date(set.date).getTime();
        for (const card of set.cards) {
          const real = released
            ? cards.find((x) => x.name === card.name && x.prints.some((p) => (p.date ?? '') >= set.date))
            : undefined;
          if (real) {
            byId.set(card.id, real);
            continue;
          }
          if (released) continue;
          const u: Card = { ...card, upcoming: { en: set.en, jpName: set.jpName, date: set.date } };
          upcoming.push(u);
          byId.set(u.id, u);
        }
      }
      // Usage stats are keyed by card id at build time: re-key them on the current ids.
      const usage: Meta['cards'] = {};
      for (const [k, u] of Object.entries(meta.cards as Meta['cards'])) {
        const id = byId.get(k)?.id ?? k;
        if (!usage[id] || usage[id].rate < u.rate) usage[id] = u;
      }
      return { cards, byId, byPrint, meta: { ...meta, cards: usage }, format: c.format, updated: c.updated, upcoming };
    });
  }
  return promise;
}

export function findPrint(db: Db, set: string, number: string): Card | undefined {
  return db.byPrint.get(`${set.toUpperCase()}-${normNum(number)}`);
}

export function useDb(): Db | null {
  const [db, setDb] = useState<Db | null>(null);
  useEffect(() => {
    loadDb().then(setDb);
  }, []);
  return db;
}

export function imageUrl(card: Card, quality: 'low' | 'high' = 'low'): string | null {
  const p = card.prints.find((x) => x.id === card.id) ?? card.prints.find((x) => x.image);
  if (!p?.image) return null;
  // Limitless scans (basic Energy) are stored without extension: _LG is the light version.
  if (p.image.includes('limitlesstcg')) return quality === 'low' ? `${p.image}_LG.png` : `${p.image}.png`;
  return `${p.image}/${quality}.webp`;
}

/** When the card leaves Standard (null for basic Energy, which never rotates). */
export function rotationOf(db: Db, card: Card): Rotation | null {
  if (card.basicEnergy || !card.regulationMark) return null;
  return db.format.rotations?.find((r) => r.mark === card.regulationMark) ?? null;
}

/** The next rotation (the earliest one listed). */
export function nextRotation(db: Db): Rotation | undefined {
  return [...(db.format.rotations ?? [])].sort((a, b) => a.date.localeCompare(b.date))[0];
}

export function rotatesNext(db: Db, card: Card): boolean {
  const next = nextRotation(db);
  return !!next && rotationOf(db, card)?.mark === next.mark;
}

let upcomingPromise: Promise<UpcomingSet[]> | null = null;
export function loadUpcoming(): Promise<UpcomingSet[]> {
  upcomingPromise ??= fetch(`${import.meta.env.BASE_URL}data/upcoming.json`)
    .then((r) => (r.ok ? r.json() : { sets: [] }))
    .then((d) => d.sets ?? []);
  return upcomingPromise;
}

export function usageOf(db: Db, card: Card) {
  return db.meta.cards[card.id];
}

export const pct = (x: number) => `${(x * 100).toFixed(x >= 0.1 ? 0 : 1)}%`;
