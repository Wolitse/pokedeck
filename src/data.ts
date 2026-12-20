import { useEffect, useState } from 'react';
import type { Card, FormatConfig, Meta } from './types';

export interface Db {
  cards: Card[];
  byId: Map<string, Card>;
  byPrint: Map<string, Card>; // "SET-number" and print id -> card
  meta: Meta;
  format: FormatConfig;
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
    ]).then(([c, meta]) => {
      const cards: Card[] = c.cards;
      const byId = new Map<string, Card>();
      const byPrint = new Map<string, Card>();
      for (const card of cards) {
        byId.set(card.id, card);
        for (const p of card.prints) {
          byPrint.set(p.id, card);
          byPrint.set(`${p.set.toUpperCase()}-${normNum(p.number)}`, card);
        }
      }
      return { cards, byId, byPrint, meta, format: c.format, updated: c.updated };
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

export function usageOf(db: Db, card: Card) {
  return db.meta.cards[card.id];
}

export const pct = (x: number) => `${(x * 100).toFixed(x >= 0.1 ? 0 : 1)}%`;
