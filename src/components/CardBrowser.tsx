import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Db } from '../data';
import type { Card } from '../types';
import { CardImage, RotationBadge, TYPE_FR, TYPES, UsageBadge } from './CardBits';
import { rotatesNext } from '../data';

export interface Filters {
  q: string;
  category: '' | Card['category'];
  type: string;
  sort: 'popular' | 'name' | 'recent';
  rotation: '' | 'leaving' | 'staying';
  upcoming: boolean;
}

export const defaultFilters: Filters = { q: '', category: '', type: '', sort: 'popular', rotation: '', upcoming: false };

function searchable(c: Card): string {
  return [c.name, c.nameEn, c.effect, ...(c.attacks ?? []).flatMap((a) => [a.name, a.effect]), ...(c.abilities ?? []).flatMap((a) => [a.name, a.effect]), c.trainerType]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export function useFilteredCards(db: Db, f: Filters): Card[] {
  const pool = useMemo(() => (f.upcoming ? [...db.cards, ...db.upcoming] : db.cards), [db, f.upcoming]);
  const index = useMemo(() => new Map(pool.map((c) => [c, searchable(c)])), [pool]);
  return useMemo(() => {
    const terms = f.q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = pool.filter((c) => {
      if (f.category && c.category !== f.category) return false;
      if (f.type && !(c.types ?? []).includes(f.type) && (c.nameEn ?? c.name) !== `${f.type} Energy`) return false;
      if (f.rotation && rotatesNext(db, c) !== (f.rotation === 'leaving')) return false;
      if (!terms.length) return true;
      const name = c.name.toLowerCase();
      const text = index.get(c)!;
      return terms.every((t) => name.includes(t) || text.includes(t));
    });
    const rate = (c: Card) => db.meta.cards[c.id]?.rate ?? 0;
    const date = (c: Card) => c.prints.reduce((d, p) => (p.date && p.date > d ? p.date : d), '');
    if (f.sort === 'popular') list.sort((a, b) => rate(b) - rate(a) || a.name.localeCompare(b.name));
    else if (f.sort === 'recent') list.sort((a, b) => date(b).localeCompare(date(a)) || a.name.localeCompare(b.name));
    else list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    // Searching by name: put name matches first.
    if (terms.length) {
      const q = f.q.toLowerCase();
      list.sort((a, b) => Number(b.name.toLowerCase().includes(q)) - Number(a.name.toLowerCase().includes(q)));
    }
    return list;
  }, [db, f, index, pool]);
}

export function FilterBar({
  value,
  onChange,
  rotationLabel,
  allowUpcoming,
}: {
  value: Filters;
  onChange: (f: Filters) => void;
  rotationLabel?: string;
  /** Offer a toggle to include cards from upcoming expansions. */
  allowUpcoming?: boolean;
}) {
  const set = (p: Partial<Filters>) => onChange({ ...value, ...p });
  return (
    <div className="filters">
      <input type="search" placeholder="Nom, attaque, texte…" value={value.q} onChange={(e) => set({ q: e.target.value })} />
      <div className="chips">
        {([['', 'Tout'], ['Pokemon', 'Pokémon'], ['Trainer', 'Dresseurs'], ['Energy', 'Énergies']] as const).map(([k, label]) => (
          <button key={k} className={value.category === k ? 'chip on' : 'chip'} onClick={() => set({ category: k })}>
            {label}
          </button>
        ))}
        {allowUpcoming && (
          <button className={value.upcoming ? 'chip on' : 'chip'} onClick={() => set({ upcoming: !value.upcoming })}>
            + Cartes à venir
          </button>
        )}
      </div>
      <select value={value.type} onChange={(e) => set({ type: e.target.value })} aria-label="Type">
        <option value="">Tous types</option>
        {TYPES.map((t) => <option key={t} value={t}>{TYPE_FR[t]}</option>)}
      </select>
      <select value={value.sort} onChange={(e) => set({ sort: e.target.value as Filters['sort'] })} aria-label="Tri">
        <option value="popular">Plus jouées</option>
        <option value="name">Nom</option>
        <option value="recent">Plus récentes</option>
      </select>
      {rotationLabel && (
        <select value={value.rotation} onChange={(e) => set({ rotation: e.target.value as Filters['rotation'] })} aria-label="Rotation">
          <option value="">Rotation : toutes</option>
          <option value="leaving">Sortent en {rotationLabel}</option>
          <option value="staying">Restent après {rotationLabel}</option>
        </select>
      )}
    </div>
  );
}

const PAGE = 60;

export function CardGrid({
  db,
  cards,
  onPick,
  onAdd,
  badge,
}: {
  db: Db;
  cards: Card[];
  onPick: (c: Card) => void;
  /** When set, each tile gets a separate "+" button; tapping the card itself only opens it. */
  onAdd?: (c: Card) => void;
  badge?: (c: Card) => ReactNode;
}) {
  const [limit, setLimit] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => setLimit(PAGE), [cards]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setLimit((l) => l + PAGE), { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [cards]);
  return (
    <>
      <p className="muted small">{cards.length} cartes</p>
      <div className="grid">
        {cards.slice(0, limit).map((c) => (
          <div key={c.id} className="tile">
            <button className="tile-open" onClick={() => onPick(c)} title={c.name}>
              <CardImage card={c} />
            </button>
            <UsageBadge db={db} card={c} />
            <RotationBadge db={db} card={c} />
            {badge?.(c)}
            {onAdd && (
              <button className="tile-add" onClick={() => onAdd(c)} aria-label={`Ajouter ${c.name}`}>
                +
              </button>
            )}
          </div>
        ))}
      </div>
      {limit < cards.length && <div ref={sentinel} className="sentinel" />}
    </>
  );
}
