import { useState } from 'react';
import { signIn, signOut, sync, useStore, verifyCode } from '../store';
import { supabase } from '../supabase';

export function AccountPage() {
  const { session, syncing, error } = useStore();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [code, setCode] = useState('');

  if (!supabase) {
    return (
      <main className="page">
        <h1>Compte</h1>
        <p className="muted">La synchronisation n'est pas encore configurée : tes decks restent sur cet appareil.</p>
      </main>
    );
  }
  return (
    <main className="page narrow">
      <h1>Compte</h1>
      {session ? (
        <section className="panel">
          <p>Connecté : <strong>{session.user.email}</strong></p>
          <p className="muted small">{syncing ? 'Synchronisation…' : 'Tes decks sont synchronisés entre tes appareils.'}</p>
          {error && <p className="error small">{error}</p>}
          <div className="row">
            <button onClick={() => sync()}>Synchroniser</button>
            <button onClick={() => signOut()}>Se déconnecter</button>
          </div>
        </section>
      ) : sent ? (
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr('');
            try {
              await verifyCode(email, code.trim());
            } catch (x) {
              setErr((x as Error).message);
            }
          }}
        >
          <p>Un email a été envoyé à <strong>{email}</strong>. Tape le code qu'il contient.</p>
          <input inputMode="numeric" autoComplete="one-time-code" placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="primary">Se connecter</button>
          <button type="button" onClick={() => setSent(false)}>Changer d'email</button>
          {err && <p className="error small">{err}</p>}
        </form>
      ) : (
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr('');
            try {
              await signIn(email);
              setSent(true);
            } catch (x) {
              setErr((x as Error).message);
            }
          }}
        >
          <p className="muted small">Connexion sans mot de passe : tu reçois un code par email.</p>
          <input type="email" required placeholder="ton@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="primary">Recevoir le code</button>
          {err && <p className="error small">{err}</p>}
        </form>
      )}
    </main>
  );
}
