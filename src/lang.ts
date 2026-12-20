import { useSyncExternalStore } from 'react';

/** Language of the cards (names, texts, scans). The interface itself is always in French. */
export type Lang = 'en' | 'fr';

const KEY = 'pokedeck.lang';
const listeners = new Set<() => void>();
let lang: Lang = localStorage.getItem(KEY) === 'fr' ? 'fr' : 'en';

export function getLang(): Lang {
  return lang;
}

export function setLang(l: Lang) {
  lang = l;
  localStorage.setItem(KEY, l);
  listeners.forEach((f) => f());
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => lang,
  );
}
