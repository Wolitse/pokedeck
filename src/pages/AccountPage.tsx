import { useState } from 'react';
import { signIn, signOut, sync, useStore } from '../store';
import { supabase } from '../supabase';

export function AccountPage() {
  const { session, syncing, error } = useStore();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');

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
        <p>Un lien de connexion a été envoyé à {email}. Ouvre-le sur cet appareil.</p>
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
          <p className="muted small">Connexion par lien magique envoyé par email, sans mot de passe.</p>
          <input type="email" required placeholder="ton@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="primary">Recevoir le lien</button>
          {err && <p className="error small">{err}</p>}
        </form>
      )}
    </main>
  );
}
