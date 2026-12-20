import { useEffect, useMemo, useState } from 'react';
import { loadUpcoming, type Db } from '../data';
import type { Card, UpcomingSet } from '../types';
import { CardModal } from '../components/CardBits';
import { CardGrid } from '../components/CardBrowser';

const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

export function UpcomingPage({ db }: { db: Db }) {
  const [sets, setSets] = useState<UpcomingSet[] | null>(null);
  const [open, setOpen] = useState<{ card: Card; set: UpcomingSet } | null>(null);
  const [category, setCategory] = useState<'' | Card['category']>('');
  const [onlyNew, setOnlyNew] = useState(false);
  useEffect(() => {
    loadUpcoming().then(setSets);
  }, []);
  // CardGrid shows tournament usage badges: upcoming cards have none, so give it an empty meta.
  const gridDb = useMemo(() => ({ ...db, meta: { ...db.meta, cards: {} } }), [db]);

  if (!sets) return <main className="page"><p className="muted">Chargement…</p></main>;
  return (
    <main className="page">
      <h1>Cartes à venir</h1>
      <p className="muted small">
        Cartes déjà sorties au Japon, qui arriveront en Standard avec les prochaines extensions anglaises. Textes traduits par Limitless (non officiels).
      </p>
      {!sets.length && <p className="muted">Aucune extension à venir pour l'instant.</p>}
      {sets.map((set) => {
        const cards = set.cards.filter((c) => (!category || c.category === category) && (!onlyNew || !c.alreadyKnown));
        return (
          <section key={set.jp}>
            <div className="panel">
              <h3>{set.en}</h3>
              <p>
                Sortie le <strong>{fmtDate(set.date)}</strong> · version japonaise : {set.jpName} ({set.jp}) · {set.cards.length} cartes
              </p>
            </div>
            <div className="filters">
              <div className="chips">
                {([['', 'Tout'], ['Pokemon', 'Pokémon'], ['Trainer', 'Dresseurs'], ['Energy', 'Énergies']] as const).map(([k, label]) => (
                  <button key={k} className={category === k ? 'chip on' : 'chip'} onClick={() => setCategory(k)}>
                    {label}
                  </button>
                ))}
                <button className={onlyNew ? 'chip on' : 'chip'} onClick={() => setOnlyNew((v) => !v)}>
                  Nouveaux noms seulement
                </button>
              </div>
            </div>
            <CardGrid
              db={gridDb}
              cards={cards}
              onPick={(card) => setOpen({ card, set })}
              badge={(c) => (c.alreadyKnown ? null : <span className="new-badge">Nouveau</span>)}
            />
          </section>
        );
      })}
      {open && <CardModal db={gridDb} card={open.card} upcoming={open.set} onClose={() => setOpen(null)} />}
    </main>
  );
}
