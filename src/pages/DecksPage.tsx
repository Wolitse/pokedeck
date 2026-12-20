import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { nextRotation, rotatesNext, type Db } from '../data';
import { importDeck } from '../deckText';
import { checkDeck, deckStats, isLegal } from '../legality';
import { deleteDeck, newDeck, saveDeck, useDecks, useStore } from '../store';
import { CardImage } from '../components/CardBits';

export function DecksPage({ db }: { db: Db }) {
  const decks = useDecks();
  const { session } = useStore();
  const nav = useNavigate();
  const [importing, setImporting] = useState(false);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [unknown, setUnknown] = useState<string[]>([]);

  const doImport = () => {
    const r = importDeck(db, text);
    if (!r.entries.length) {
      setUnknown(r.unknown.length ? r.unknown : ['Aucune carte reconnue.']);
      return;
    }
    const d = newDeck(name || 'Deck importé');
    saveDeck({ ...d, cards: r.entries });
    if (r.unknown.length) alert(`Cartes non trouvées en Standard :\n${r.unknown.join('\n')}`);
    nav(`/decks/${d.id}`);
  };

  return (
    <main className="page">
      <div className="row">
        <h1>Mes decks</h1>
        <div className="spacer" />
        <button onClick={() => setImporting((v) => !v)}>Importer</button>
        <button className="primary" onClick={() => nav(`/decks/${newDeck().id}`)}>+ Nouveau deck</button>
      </div>
      {!session && <p className="muted small">Decks enregistrés sur cet appareil. Connecte-toi pour les synchroniser.</p>}
      {importing && (
        <section className="panel">
          <p className="muted small">Colle une liste PTCG Live ou Limitless (ex. « 4 Ultra Ball MEG 131 »).</p>
          <input placeholder="Nom du deck" value={name} onChange={(e) => setName(e.target.value)} />
          <textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} />
          {unknown.length > 0 && <p className="error small">{unknown.join(' · ')}</p>}
          <button className="primary" onClick={doImport}>Créer le deck</button>
        </section>
      )}
      <div className="deck-list">
        {decks.map((d) => {
          const issues = checkDeck(db, d.cards);
          const stats = deckStats(db, d.cards);
          const next = nextRotation(db);
          const leaving = d.cards.reduce((n, e) => {
            const c = db.byId.get(e.id);
            return n + (c && rotatesNext(db, c) ? e.count : 0);
          }, 0);
          const cover = d.cards
            .map((e) => db.byId.get(e.id))
            .find((c) => c?.category === 'Pokemon' && /ex$|^Mega /.test(c.nameEn ?? c.name)) ?? db.byId.get(d.cards[0]?.id);
          return (
            <div key={d.id} className="deck-item">
            <Link to={`/decks/${d.id}`} className="deck-card">
              <div className="deck-cover">{cover && <CardImage card={cover} />}</div>
              <div>
                <strong>{d.name}</strong>
                <p className="muted small">
                  {stats.total}/60 · {stats.pokemon} Pokémon · {stats.trainer} Dresseurs · {stats.energy} Énergies
                </p>
                <span className={isLegal(issues) ? 'pill ok' : 'pill ko'}>{isLegal(issues) ? 'Légal Standard' : 'Non légal'}</span>
                {next && leaving > 0 && <p className="rot-text small">⟳ {leaving} carte{leaving > 1 ? 's' : ''} sortent en {next.label}</p>}
              </div>
            </Link>
            <button
              className="danger deck-delete"
              onClick={() => confirm(`Supprimer le deck « ${d.name} » ?`) && deleteDeck(d.id)}
            >
              Supprimer
            </button>
            </div>
          );
        })}
        {!decks.length && <p className="muted">Aucun deck pour l'instant.</p>}
      </div>
    </main>
  );
}
