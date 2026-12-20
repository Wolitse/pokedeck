import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { imageUrl, pct, rotationOf, rotatesNext, usageOf, type Db } from '../data';
import type { Card, UpcomingInfo } from '../types';

const TYPE_COLORS: Record<string, string> = {
  Grass: '#3fa34d', Fire: '#e4572e', Water: '#2d8fe0', Lightning: '#f2c12e', Psychic: '#9b59b6',
  Fighting: '#b5651d', Darkness: '#2f3e46', Metal: '#8d99ae', Fairy: '#e84a9a', Dragon: '#b8860b', Colorless: '#d9d9d9',
};
const TYPE_LETTER: Record<string, string> = {
  Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P', Fighting: 'F', Darkness: 'D',
  Metal: 'M', Fairy: 'Y', Dragon: 'N', Colorless: 'C',
};
export const TYPES = Object.keys(TYPE_COLORS);
/** French names of the energy types (the interface is in French). */
export const TYPE_FR: Record<string, string> = {
  Grass: 'Plante', Fire: 'Feu', Water: 'Eau', Lightning: 'Électrique', Psychic: 'Psy', Fighting: 'Combat',
  Darkness: 'Obscurité', Metal: 'Métal', Fairy: 'Fée', Dragon: 'Dragon', Colorless: 'Incolore',
};
const typeFr = (t: string) => TYPE_FR[t] ?? t;

export function EnergyIcon({ type, size = 18 }: { type: string; size?: number }) {
  return (
    <span
      className="energy"
      title={typeFr(type)}
      style={{ background: TYPE_COLORS[type] ?? '#888', width: size, height: size, fontSize: size * 0.55, color: type === 'Colorless' || type === 'Lightning' ? '#222' : '#fff' }}
    >
      {TYPE_LETTER[type] ?? '?'}
    </span>
  );
}

export function CardImage({ card, quality = 'low' }: { card: Card; quality?: 'low' | 'high' }) {
  const src = imageUrl(card, quality);
  if (src) return <img className="card-img" src={src} alt={card.name} loading="lazy" decoding="async" />;
  const type = card.name.replace(' Energy', '');
  return (
    <div className="card-img card-fallback" style={{ background: TYPE_COLORS[type] ?? '#555' }}>
      <EnergyIcon type={type} size={56} />
      <span>{card.name}</span>
    </div>
  );
}

const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/** Small corner tag on cards that leave Standard at the next rotation. */
export function RotationBadge({ db, card }: { db: Db; card: Card }) {
  if (card.upcoming) {
    const d = new Date(card.upcoming.date).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
    return <span className="new-badge" title={`Arrive avec ${card.upcoming.en}`}>À venir · {d}</span>;
  }
  if (!rotatesNext(db, card)) return null;
  const r = rotationOf(db, card)!;
  return (
    <span className="rot-badge" title={`Sort du Standard en ${r.label}${r.official ? '' : ' (date estimée)'}`}>
      ⟳ {r.label.replace(/^\w+ /, '')}
    </span>
  );
}

function StandardPanel({ db, card, upcoming }: { db: Db; card: Card; upcoming?: UpcomingInfo }) {
  if (upcoming) {
    return (
      <section className="panel">
        <h3>Standard</h3>
        <p>
          Pas encore jouable : arrive avec <strong>{upcoming.en}</strong> le <strong>{fmtDate(upcoming.date)}</strong>.
        </p>
        <p className="muted small">
          Texte traduit de la version japonaise ({upcoming.jpName}) : traduction non officielle, le texte anglais final peut différer.
          {card.alreadyKnown && ' Une carte du même nom existe déjà en Standard (nouvelle version ou réimpression).'}
        </p>
      </section>
    );
  }
  const r = rotationOf(db, card);
  const next = rotatesNext(db, card);
  return (
    <section className={next ? 'panel rot-panel' : 'panel'}>
      <h3>Standard</h3>
      {r ? (
        <p>
          {next ? 'Sort du Standard ' : 'Jouable jusqu’à la rotation de '}
          <strong>{next ? `en ${r.label}` : r.label}</strong> (marque {r.mark}
          {r.official ? ', date officielle' : ', date estimée'}).
        </p>
      ) : card.basicEnergy ? (
        <p>Énergie de base : toujours jouable, ne sort jamais du Standard.</p>
      ) : (
        <p className="muted">Date de sortie du Standard inconnue (marque {card.regulationMark ?? '?'}).</p>
      )}
      {r && !r.official && (
        <p className="muted small">La Pokémon Company n'a pas encore annoncé cette rotation : date estimée d'après les années précédentes.</p>
      )}
    </section>
  );
}

export function UsageBadge({ db, card }: { db: Db; card: Card }) {
  const u = usageOf(db, card);
  if (!u) return null;
  return (
    <span className="usage" title={`Jouée dans ${pct(u.rate)} des decks de tournoi, ${u.avg} ex. en moyenne`}>
      {pct(u.rate)}
    </span>
  );
}

const CATEGORY_FR: Record<string, string> = { Pokemon: 'Pokémon', Trainer: 'Dresseur', Energy: 'Énergie' };
const TRAINER_FR: Record<string, string> = { Item: 'Objet', Supporter: 'Supporter', Stadium: 'Stade', Tool: 'Outil' };

export function cardSubtitle(c: Card): string {
  if (c.category === 'Pokemon') return [c.stage === 'Basic' ? 'De base' : c.stage?.replace('Stage', 'Niveau '), c.hp && `${c.hp} PV`].filter(Boolean).join(' · ');
  if (c.category === 'Trainer') return [TRAINER_FR[c.trainerType ?? ''] ?? c.trainerType, c.aceSpec && 'ACE SPEC'].filter(Boolean).join(' · ');
  return c.basicEnergy ? 'Énergie de base' : 'Énergie spéciale';
}

export function CardText({ card }: { card: Card }) {
  return (
    <div className="card-text">
      <div className="card-text-head">
        <h2>{card.name}</h2>
        {card.types?.map((t) => <EnergyIcon key={t} type={t} />)}
      </div>
      <p className="muted">
        {CATEGORY_FR[card.category]} · {cardSubtitle(card)}
        {card.evolveFrom && ` · évolue de ${card.evolveFrom}`}
        {card.regulationMark && ` · marque ${card.regulationMark}`}
      </p>
      {card.abilities?.map((a) => (
        <div key={a.name} className="move">
          <div className="move-head">
            <span className="tag ability">{a.type === 'Ability' || !a.type ? 'Talent' : a.type}</span>
            <strong>{a.name}</strong>
          </div>
          <p>{a.effect}</p>
        </div>
      ))}
      {card.attacks?.map((a) => (
        <div key={a.name} className="move">
          <div className="move-head">
            <span className="cost">{a.cost?.map((t, i) => <EnergyIcon key={i} type={t} size={16} />)}</span>
            <strong>{a.name}</strong>
            {a.damage !== undefined && <span className="damage">{a.damage}</span>}
          </div>
          {a.effect && <p>{a.effect}</p>}
        </div>
      ))}
      {card.effect && <p className="effect">{card.effect}</p>}
      {card.category === 'Pokemon' && (
        <p className="muted small">
          Faiblesse : {card.weaknesses?.map((w) => `${typeFr(w.type)} ${w.value ?? ''}`).join(', ') || '—'} · Résistance :{' '}
          {card.resistances?.map((w) => `${typeFr(w.type)} ${w.value ?? ''}`).join(', ') || '—'} · Retraite : {card.retreat ?? 0}
        </p>
      )}
    </div>
  );
}

export function CardModal({
  db,
  card,
  onClose,
  children,
  actions,
  upcoming,
}: {
  db: Db;
  card: Card;
  onClose: () => void;
  children?: ReactNode;
  /** Sticky bar at the bottom of the modal (always visible on phones). */
  actions?: ReactNode;
  /** Set for cards from a not-yet-released expansion. */
  upcoming?: UpcomingInfo;
}) {
  upcoming ??= card.upcoming;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const u = usageOf(db, card);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Fermer">×</button>
        <div className="modal-img">
          <CardImage card={card} quality="high" />
        </div>
        <div className="modal-body">
          <CardText card={card} />
          <StandardPanel db={db} card={card} upcoming={upcoming} />
          {!upcoming && <section className="panel">
            <h3>En tournoi</h3>
            {u ? (
              <>
                <p>
                  Jouée dans <strong>{pct(u.rate)}</strong> des decks ({u.avg} ex. en moyenne) sur les {db.meta.days} derniers jours.
                </p>
                <p className="muted small">Surtout dans : {u.top.join(', ')}</p>
              </>
            ) : (
              <p className="muted">Pas vue dans les decklists récentes.</p>
            )}
          </section>}
          {children}
          <details>
            <summary>{card.prints.length} impression(s)</summary>
            <ul className="prints">
              {card.prints.map((p) => (
                <li key={p.id}>
                  {p.setName} ({p.set} {p.number}) · {p.rarity}
                </li>
              ))}
            </ul>
          </details>
        </div>
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}
