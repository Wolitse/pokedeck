import { useState } from 'react';
import { pct, type Db } from '../data';
import type { Card } from '../types';
import { CardImage, CardModal } from '../components/CardBits';

export function MetaPage({ db }: { db: Db }) {
  const [open, setOpen] = useState<Card | null>(null);
  const top = Object.entries(db.meta.cards)
    .sort((a, b) => b[1].rate - a[1].rate)
    .slice(0, 60)
    .map(([id, u]) => ({ c: db.byId.get(id)!, u }))
    .filter((x) => x.c);
  const max = db.meta.archetypes[0]?.share ?? 1;
  return (
    <main className="page">
      <h1>Méta Standard</h1>
      <p className="muted small">
        {db.meta.decks} decklists (top {32} de {db.meta.tournaments} tournois en ligne Limitless de 32+ joueurs, {db.meta.days} derniers jours). Mis à jour le{' '}
        {new Date(db.meta.updated).toLocaleDateString('fr-FR')}.
      </p>
      <section className="panel">
        <h3>Archétypes les plus joués</h3>
        {db.meta.archetypes.slice(0, 15).map((a) => (
          <div key={a.name} className="bar-row">
            <span>{a.name}</span>
            <div className="bar"><div style={{ width: `${(a.share / max) * 100}%` }} /></div>
            <span className="muted small">{pct(a.share)}</span>
          </div>
        ))}
      </section>
      <h3>Cartes les plus jouées</h3>
      <div className="meta-list">
        {top.map(({ c, u }, i) => (
          <button key={c.id} className="meta-row" onClick={() => setOpen(c)}>
            <span className="rank">{i + 1}</span>
            <span className="thumb"><CardImage card={c} /></span>
            <span className="grow">
              <strong>{c.name}</strong>
              <span className="muted small"> · {u.avg} ex. en moyenne · {u.top.slice(0, 2).join(', ')}</span>
            </span>
            <span className="usage-big">{pct(u.rate)}</span>
          </button>
        ))}
      </div>
      {open && <CardModal db={db} card={open} onClose={() => setOpen(null)} />}
    </main>
  );
}
