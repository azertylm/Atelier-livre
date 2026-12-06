import { useState } from 'react';
import { CLE_GEMINI, modeStatique } from '../../static/staticApi';

/** Saisie de la clé Gemini gratuite du visiteur (version hébergée sans serveur). Gardée sur cet appareil. */
export function CleGemini() {
  const [cle, setCle] = useState(() => {
    try {
      return localStorage.getItem(CLE_GEMINI) ?? '';
    } catch {
      return '';
    }
  });
  const [enregistree, setEnregistree] = useState(Boolean(cle));
  if (!modeStatique) return null;

  const enregistrer = () => {
    try {
      if (cle.trim()) localStorage.setItem(CLE_GEMINI, cle.trim());
      else localStorage.removeItem(CLE_GEMINI);
    } catch {
      // stockage indisponible
    }
    setEnregistree(Boolean(cle.trim()));
  };

  return (
    <details className="max-w-6xl mx-auto px-4 sm:px-6 mt-3 text-sm" open={!enregistree}>
      <summary className="cursor-pointer font-semibold">
        Clé Gemini {enregistree ? '✓ enregistrée sur cet appareil' : '— nécessaire pour l’aide à l’écriture'}
      </summary>
      <div className="mt-2 flex flex-col sm:flex-row gap-2">
        <input
          type="password"
          value={cle}
          onChange={(e) => setCle(e.target.value)}
          placeholder="Collez votre clé gratuite Google AI Studio"
          aria-label="Clé Gemini"
          className="flex-1 rounded-lg border border-black/20 px-3 py-2 bg-white text-black"
        />
        <button type="button" onClick={enregistrer} className="rounded-lg bg-[#3f51b5] text-white px-4 py-2 font-semibold">
          Enregistrer
        </button>
      </div>
      <p className="mt-1 opacity-70">
        Clé gratuite : <a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a>. Elle reste sur votre appareil.
      </p>
    </details>
  );
}
