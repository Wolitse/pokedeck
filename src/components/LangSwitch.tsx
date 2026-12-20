import { setLang, useLang } from '../lang';

/** EN / FR toggle for the language of the cards. */
export function LangSwitch() {
  const lang = useLang();
  return (
    <div className="lang-switch" role="group" aria-label="Langue des cartes">
      <span className="muted small">Cartes en</span>
      {(['en', 'fr'] as const).map((l) => (
        <button key={l} className={lang === l ? 'chip on' : 'chip'} onClick={() => setLang(l)} aria-pressed={lang === l}>
          {l === 'en' ? 'Anglais' : 'Français'}
        </button>
      ))}
    </div>
  );
}
