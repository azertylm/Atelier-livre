import { useState } from 'react';
import { modeStatique } from '../../static/staticApi';
import { enregistrerCle, useCleGemini } from '../hooks/useCleGemini';

/** Saisie facultative de la clé Gemini du visiteur. Repliée par défaut, gardée sur cet appareil. */
export function CleGemini() {
  const { cle } = useCleGemini();
  const [saisie, setSaisie] = useState(cle);
  const [retour, setRetour] = useState('');
  const [ouvert, setOuvert] = useState(false);
  if (!modeStatique) return null;

  const enregistrer = () => {
    enregistrerCle(saisie);
    setRetour(
      saisie.trim()
        ? 'Clé enregistrée sur cet appareil.'
        : cle
          ? 'Clé retirée de cet appareil.'
          : 'Aucune clé saisie. Vous pouvez continuer sans.'
    );
  };

  return (
    <details
      open={ouvert}
      onToggle={(e) => setOuvert(e.currentTarget.open)}
      className="no-print w-full max-w-6xl mx-auto px-4 sm:px-6 mt-2 text-sm"
    >
      <summary className="cursor-pointer font-semibold py-1">
        {cle ? 'Aide IA ✓ clé enregistrée' : 'Aide IA (facultative)'}
      </summary>
      <div className="mt-2 flex flex-col sm:flex-row gap-2">
        <input
          type="password"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          placeholder="Collez votre clé gratuite Google AI Studio"
          aria-label="Clé Gemini"
          className="flex-1 min-w-0 rounded-lg border border-black/20 px-3 py-2 bg-white text-black"
        />
        <button type="button" onClick={enregistrer} className="rounded-lg bg-[#7a2e22] text-white px-4 py-2 font-semibold">
          Enregistrer
        </button>
        <button type="button" onClick={() => setOuvert(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">
          Fermer
        </button>
      </div>
      {retour && <p role="status" className="mt-1 font-semibold">{retour}</p>}
      <p className="mt-1 opacity-70">
        Clé gratuite : <a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a>. Elle reste sur votre appareil.
        Quand vous utilisez un bouton IA ou la voix Kore, le texte concerné est envoyé à Google.
      </p>
    </details>
  );
}
