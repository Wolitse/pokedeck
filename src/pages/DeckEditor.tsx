import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { nextRotation, pct, rotatesNext, type Db } from '../data';
import { exportDeck } from '../deckText';
import { checkDeck, deckStats, isLegal, normalizeEntries } from '../legality';
import { deleteDeck, getDeck, saveDeck, useStore } from '../store';
import type { Card, Deck } from '../types';
import { CardImage, CardModal, cardSubtitle } from '../components/CardBits';
import { CardGrid, FilterBar, defaultFilters, useFilteredCards } from '../components/CardBrowser';

const SECTIONS: { key: Card['category']; label: string }[] = [
  { key: 'Pokemon', label: 'Pokémon' },
  { key: 'Trainer', label: 'Dresseurs' },
  { key: 'Energy', label: 'Énergies' },
];

export function DeckEditor({ db }: { db: Db }) {
  const { id = '' } = useParams();
  const nav = useNavigate();
  useStore(); // re-render when a sync brings a newer version
  const stored = getDeck(id);
  const [rawDeck, setDeck] = useState<Deck | undefined>(stored);
  // Cards may be stored under an older print id: always work on current ids.
  const deck = useMemo(() => (rawDeck ? { ...rawDeck, cards: normalizeEntries(db, rawDeck.cards) } : undefined), [rawDeck, db]);
  const [filters, setFilters] = useState(defaultFilters);
  const [open, setOpen] = useState<Card | null>(null);
  const [tab, setTab] = useState<'search' | 'deck'>('search');
  const [copied, setCopied] = useState(false);
  const results = useFilteredCards(db, filters);

  useEffect(() => {
    if (stored && (!rawDeck || stored.updated_at > rawDeck.updated_at)) setDeck(stored);
  }, [stored, rawDeck]);

  const counts = useMemo(() => new Map(deck?.cards.map((e) => [e.id, e.count])), [deck]);
  if (!deck) return <main className="page"><p>Deck introuvable.</p></main>;

  const update = (patch: Partial<Deck>) => setDeck(saveDeck({ ...deck, ...patch }));
  const add = (card: Card, delta: number) => {
    const n = Math.max(0, (counts.get(card.id) ?? 0) + delta);
    const cards = deck.cards.filter((e) => e.id !== card.id);
    if (n > 0) cards.push({ id: card.id, count: n });
    update({ cards });
  };

  const issues = checkDeck(db, deck.cards);
  const stats = deckStats(db, deck.cards);
  const next = nextRotation(db);
  const leaving = deck.cards.reduce((n, e) => {
    const c = db.byId.get(e.id);
    return n + (c && rotatesNext(db, c) ? e.count : 0);
  }, 0);
  const legal = isLegal(issues);

  const remove = () => {
    if (confirm(`Supprimer le deck « ${deck.name} » ?`)) {
      deleteDeck(deck.id);
      nav('/decks');
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(exportDeck(db, deck.cards));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <main className="page editor">
      <div className="row">
        <input className="deck-name" value={deck.name} onChange={(e) => update({ name: e.target.value })} />
        <span className={legal ? 'pill ok' : 'pill ko'}>{legal ? 'Légal Standard' : 'Non légal'}</span>
        <button className="danger icon-btn" onClick={remove} aria-label="Supprimer le deck">Supprimer</button>
      </div>
      <div className="tabs mobile-only">
        <button className={tab === 'search' ? 'chip on' : 'chip'} onClick={() => setTab('search')}>Ajouter des cartes</button>
        <button className={tab === 'deck' ? 'chip on' : 'chip'} onClick={() => setTab('deck')}>Deck ({stats.total}/60)</button>
      </div>
      <div className="editor-cols">
        <section className={`editor-search ${tab === 'search' ? '' : 'hide-mobile'}`}>
          <FilterBar value={filters} onChange={setFilters} rotationLabel={next?.label} allowUpcoming />
          <CardGrid
            db={db}
            cards={results}
            onPick={setOpen}
            onAdd={(c) => add(c, 1)}
            badge={(c) => (counts.get(c.id) ? <span className="in-deck">×{counts.get(c.id)}</span> : null)}
          />
          <p className="muted small">Touche une carte pour la voir en grand, ou « + » pour l'ajouter au deck.</p>
        </section>
        <section className={`editor-deck ${tab === 'deck' ? '' : 'hide-mobile'}`}>
          <div className="panel">
            <div className="row">
              <strong className={stats.total === 60 ? 'ok-text' : 'ko-text'}>{stats.total}/60</strong>
              <span className="muted small">{stats.pokemon} Pokémon · {stats.trainer} Dresseurs · {stats.energy} Énergies</span>
            </div>
            <ul className="issues">
              {issues.map((i, k) => <li key={k} className={i.level}>{i.message}</li>)}
              {!issues.length && <li className="ok">Deck valide pour le format Standard.</li>}
            </ul>
            {next && leaving > 0 && (
              <p className="rot-text small">
                ⟳ {leaving} carte{leaving > 1 ? 's' : ''} sorte{leaving > 1 ? 'nt' : ''} du Standard en {next.label}
                {next.official ? '' : ' (date estimée)'} : badge ⟳ sur la carte.
              </p>
            )}
          </div>
          {SECTIONS.map((s) => {
            const rows = deck.cards
              .map((e) => ({ e, c: db.byId.get(e.id) }))
              .filter((x): x is { e: typeof x.e; c: Card } => x.c?.category === s.key)
              .sort((a, b) => b.e.count - a.e.count || a.c.name.localeCompare(b.c.name));
            if (!rows.length) return null;
            return (
              <div key={s.key} className="deck-section">
                <h3>{s.label} ({rows.reduce((n, r) => n + r.e.count, 0)})</h3>
                {rows.map(({ e, c }) => {
                  const u = db.meta.cards[c.id];
                  return (
                    <div key={c.id} className="deck-row">
                      <button className="thumb" onClick={() => setOpen(c)}><CardImage card={c} /></button>
                      <button className="deck-row-name" onClick={() => setOpen(c)}>
                        <span>{c.name}</span>
                        <span className="muted small">
                          {rotatesNext(db, c) && <span className="rot-text">⟳ </span>}
                          {cardSubtitle(c)}{u ? ` · ${pct(u.rate)} des decks` : ''}
                        </span>
                      </button>
                      <div className="stepper">
                        <button onClick={() => add(c, -1)} aria-label="Retirer">−</button>
                        <span>{e.count}</span>
                        <button onClick={() => add(c, 1)} aria-label="Ajouter">+</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
          <textarea placeholder="Notes" rows={3} value={deck.notes ?? ''} onChange={(e) => update({ notes: e.target.value })} />
          <div className="row">
            <button onClick={copy}>{copied ? 'Copié !' : 'Copier la liste (PTCG Live)'}</button>
          </div>
        </section>
      </div>
      {open && (
        <CardModal
          db={db}
          card={open}
          onClose={() => setOpen(null)}
          actions={
            <>
              <button onClick={() => add(open, -1)} disabled={!counts.get(open.id)} aria-label="Retirer un exemplaire">−</button>
              <span className="count">{counts.get(open.id) ?? 0} dans le deck</span>
              <button onClick={() => add(open, 1)} aria-label="Ajouter un exemplaire">+</button>
            </>
          }
        />
      )}
    </main>
  );
}
