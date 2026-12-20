import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useDb } from './data';
import { useAuthSync, useStore } from './store';
import { CardsPage } from './pages/CardsPage';
import { DecksPage } from './pages/DecksPage';
import { DeckEditor } from './pages/DeckEditor';
import { MetaPage } from './pages/MetaPage';
import { AccountPage } from './pages/AccountPage';
import { UpcomingPage } from './pages/UpcomingPage';

export default function App() {
  const db = useDb();
  const { session } = useStore();
  useAuthSync();
  return (
    <HashRouter>
      <header className="topbar">
        <span className="logo">PokéDeck</span>
        <nav>
          <NavLink to="/cards">Cartes</NavLink>
          <NavLink to="/decks">Decks</NavLink>
          <NavLink to="/meta">Méta</NavLink>
          <NavLink to="/upcoming">À venir</NavLink>
          <NavLink to="/account">{session ? '●' : 'Compte'}</NavLink>
        </nav>
      </header>
      {!db ? (
        <main className="page"><p className="muted">Chargement des cartes…</p></main>
      ) : (
        <Routes>
          <Route path="/cards" element={<CardsPage db={db} />} />
          <Route path="/decks" element={<DecksPage db={db} />} />
          <Route path="/decks/:id" element={<DeckEditor db={db} />} />
          <Route path="/meta" element={<MetaPage db={db} />} />
          <Route path="/upcoming" element={<UpcomingPage db={db} />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="*" element={<Navigate to="/cards" replace />} />
        </Routes>
      )}
    </HashRouter>
  );
}
