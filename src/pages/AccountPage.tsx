import { useState } from 'react';
import { signIn, signOut, signUp, sync, useStore } from '../store';
import { supabase } from '../supabase';
import { LangSwitch } from '../components/LangSwitch';

export function AccountPage() {
  const { session, syncing, error } = useStore();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [info, setInfo] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!supabase) {
    return (
      <main className="page">
        <h1>Compte</h1>
        <section className="panel"><h3>Langue des cartes</h3><LangSwitch /></section>
        <p className="muted">La synchronisation n'est pas encore configurée : tes decks restent sur cet appareil.</p>
      </main>
    );
  }
  if (session) {
    return (
      <main className="page narrow">
        <h1>Compte</h1>
        <section className="panel"><h3>Langue des cartes</h3><LangSwitch /></section>
        <section className="panel">
          <p>Connecté : <strong>{session.user.email}</strong></p>
          <p className="muted small">{syncing ? 'Synchronisation…' : 'Tes decks sont synchronisés entre tes appareils.'}</p>
          {error && <p className="error small">{error}</p>}
          <div className="row">
            <button onClick={() => sync()}>Synchroniser</button>
            <button onClick={() => signOut()}>Se déconnecter</button>
          </div>
        </section>
      </main>
    );
  }
  return (
    <main className="page narrow">
      <h1>Compte</h1>
        <section className="panel"><h3>Langue des cartes</h3><LangSwitch /></section>
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr('');
          setInfo('');
          setBusy(true);
          try {
            if (mode === 'in') await signIn(email, password);
            else if (await signUp(email, password)) {
              setInfo('Compte créé. Clique sur le lien de confirmation reçu par email (il peut s’ouvrir dans Safari), puis reviens ici te connecter.');
              setMode('in');
            }
          } catch (x) {
            setErr((x as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="chips">
          <button type="button" className={mode === 'in' ? 'chip on' : 'chip'} onClick={() => setMode('in')}>Se connecter</button>
          <button type="button" className={mode === 'up' ? 'chip on' : 'chip'} onClick={() => setMode('up')}>Créer un compte</button>
        </div>
        <p className="muted small">Le compte sert à synchroniser tes decks entre ton Mac et ton téléphone.</p>
        <input type="email" required autoComplete="email" placeholder="ton@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input
          type="password"
          required
          minLength={6}
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          placeholder="Mot de passe (6 caractères min.)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="primary" disabled={busy}>{mode === 'in' ? 'Se connecter' : 'Créer le compte'}</button>
        {info && <p className="ok-text small">{info}</p>}
        {err && <p className="error small">{err}</p>}
      </form>
    </main>
  );
}
