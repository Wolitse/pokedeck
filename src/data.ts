import { useEffect, useState } from 'react';
import type { Card, FormatConfig, Meta, Rotation, UpcomingSet } from './types';
import { getLang, useLang, type Lang } from './lang';

export interface Db {
  cards: Card[];
  byId: Map<string, Card>;
  byPrint: Map<string, Card>; // "SET-number" and print id -> card
  meta: Meta;
  format: FormatConfig;
  /** Cards from upcoming expansions (not legal yet). */
  upcoming: Card[];
  lang: Lang;
  updated: string;
}

const promises = new Map<Lang, Promise<Db>>();

const normNum = (n: string) => String(Number(n) || n).toUpperCase();

interface FrText {
  name: string;
  effect?: string;
  attacks?: { name: string; effect?: string }[];
  abilities?: { name: string; effect?: string }[];
  images?: Record<string, string>;
}

/** Same card with French words and scans; game data (costs, damage, types) stays from the English card. */
function toFrench(c: Card, t: FrText | undefined, frName: Map<string, string>): Card {
  if (!t) return c;
  return {
    ...c,
    nameEn: c.name,
    evolveFromEn: c.evolveFrom,
    name: t.name,
    evolveFrom: c.evolveFrom ? (frName.get(c.evolveFrom) ?? c.evolveFrom) : undefined,
    effect: t.effect ?? c.effect,
    attacks: c.attacks?.map((a, i) => ({ ...a, name: t.attacks?.[i]?.name ?? a.name, effect: t.attacks ? t.attacks[i]?.effect : a.effect })),
    abilities: c.abilities?.map((a, i) => ({ ...a, name: t.abilities?.[i]?.name ?? a.name, effect: t.abilities?.[i]?.effect ?? a.effect })),
    prints: c.prints.map((p) => (t.images?.[p.id] ? { ...p, image: t.images[p.id] } : p)),
  };
}

export function loadDb(lang: Lang = getLang()): Promise<Db> {
  const cached = promises.get(lang);
  if (cached) return cached;
  const base = import.meta.env.BASE_URL;
  const promise = Promise.all([
    fetch(`${base}data/cards.json`).then((r) => r.json()),
    fetch(`${base}data/meta.json`).then((r) => r.json()),
    fetch(`${base}data/upcoming.json`)
      .then((r) => (r.ok ? r.json() : { sets: [] }))
      .catch(() => ({ sets: [] })),
    lang === 'fr'
      ? fetch(`${base}data/cards.fr.json`)
          .then((r): Promise<Record<string, FrText>> => (r.ok ? r.json() : Promise.resolve({})))
          .catch((): Record<string, FrText> => ({}))
      : Promise.resolve(null),
  ]).then(([c, meta, up, fr]) => {
    let cards: Card[] = c.cards;
    if (fr) {
      const frName = new Map<string, string>();
      for (const card of cards) if (fr[card.id] && !frName.has(card.name)) frName.set(card.name, fr[card.id].name);
      cards = cards.map((card) => toFrench(card, fr[card.id], frName));
      cards.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    }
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
          ? cards.find((x) => (x.nameEn ?? x.name) === card.name && x.prints.some((p) => (p.date ?? '') >= set.date))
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
    return { cards, byId, byPrint, meta: { ...meta, cards: usage }, format: c.format, updated: c.updated, upcoming, lang };
  });
  promises.set(lang, promise);
  return promise;
}

export function findPrint(db: Db, set: string, number: string): Card | undefined {
  return db.byPrint.get(`${set.toUpperCase()}-${normNum(number)}`);
}

export function useDb(): Db | null {
  const lang = useLang();
  const [db, setDb] = useState<Db | null>(null);
  useEffect(() => {
    let live = true;
    loadDb(lang).then((d) => live && setDb(d));
    return () => {
      live = false;
    };
  }, [lang]);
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

/** English name, used by the rules and the deck text format whatever the display language. */
export const nameEn = (c: Card) => c.nameEn ?? c.name;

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
