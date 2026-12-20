import { useEffect, useSyncExternalStore } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Deck } from './types';

// Decks live in localStorage (works offline) and are synced with Supabase when signed in.
// Conflicts are resolved per deck: the most recent `updated_at` wins. Deletions are soft
// (`deleted: true`) so they propagate to other devices.

const KEY = 'pokedeck.decks';
type State = { decks: Deck[]; session: Session | null; syncing: boolean; error: string | null };

let state: State = { decks: readLocal(), session: null, syncing: false, error: null };
const listeners = new Set<() => void>();

function readLocal(): Deck[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
}

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  if (patch.decks) localStorage.setItem(KEY, JSON.stringify(state.decks));
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useStore(): State {
  return useSyncExternalStore(subscribe, () => state);
}

export function useDecks(): Deck[] {
  const s = useStore();
  return s.decks.filter((d) => !d.deleted).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export function getDeck(id: string): Deck | undefined {
  return state.decks.find((d) => d.id === id && !d.deleted);
}

export function saveDeck(deck: Deck) {
  const d = { ...deck, updated_at: new Date().toISOString() };
  set({ decks: [...state.decks.filter((x) => x.id !== d.id), d] });
  void pushRemote([d]);
  return d;
}

export function deleteDeck(id: string) {
  const d = state.decks.find((x) => x.id === id);
  if (d) saveDeck({ ...d, deleted: true });
}

export function newDeck(name = 'Nouveau deck'): Deck {
  return saveDeck({ id: crypto.randomUUID(), name, cards: [], updated_at: '' });
}

async function pushRemote(decks: Deck[]) {
  if (!supabase || !state.session) return;
  const { error } = await supabase.from('decks').upsert(
    decks.map((d) => ({ id: d.id, name: d.name, cards: d.cards, notes: d.notes ?? null, updated_at: d.updated_at, deleted: !!d.deleted })),
  );
  if (error) set({ error: error.message });
}

export async function sync() {
  if (!supabase || !state.session) return;
  set({ syncing: true, error: null });
  const { data, error } = await supabase.from('decks').select('id,name,cards,notes,updated_at,deleted');
  if (error) {
    set({ syncing: false, error: error.message });
    return;
  }
  const remote = new Map((data as Deck[]).map((d) => [d.id, d]));
  const merged = new Map<string, Deck>();
  const toPush: Deck[] = [];
  for (const d of state.decks) {
    const r = remote.get(d.id);
    if (!r || d.updated_at > r.updated_at) {
      merged.set(d.id, d);
      toPush.push(d);
    } else merged.set(d.id, { ...r, notes: r.notes ?? undefined });
  }
  for (const r of remote.values()) if (!merged.has(r.id)) merged.set(r.id, { ...r, notes: r.notes ?? undefined });
  set({ decks: [...merged.values()], syncing: false });
  if (toPush.length) await pushRemote(toPush);
}

/** Wires the Supabase session into the store; call once at the app root. */
export function useAuthSync() {
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      set({ session: data.session });
      void sync();
    });
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      const changed = session?.user.id !== state.session?.user.id;
      set({ session });
      if (changed) void sync();
    });
    const onFocus = () => void sync();
    window.addEventListener('focus', onFocus);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener('focus', onFocus);
    };
  }, []);
}

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Supabase non configuré');
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email ou mot de passe incorrect.' : error.message);
}

/** Creates the account. Returns true when Supabase asks to confirm the email first. */
export async function signUp(email: string, password: string): Promise<boolean> {
  if (!supabase) throw new Error('Supabase non configuré');
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
  });
  if (error) throw error;
  return !data.session;
}

export async function signOut() {
  await supabase?.auth.signOut();
}
