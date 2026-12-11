/** Fil entre les livres et l'atelier : revenir écrire, ou commencer sa propre suite. */
import { useState } from 'react';

const ATELIER = 'https://alphabette.eu/le-cycle-du-caillou-bleu';
const FERME = 'atelier_livre_bandeau_ferme';

export function BandeauSaga({ tome }: { tome: string | null }) {
  const [ferme, setFerme] = useState(() => {
    try {
      return localStorage.getItem(FERME) === '1';
    } catch {
      return false;
    }
  });
  if (ferme) return null;
  const fermer = () => {
    try {
      localStorage.setItem(FERME, '1');
    } catch {
      // stockage indisponible
    }
    setFerme(true);
  };
  return (
    <aside aria-label="Le Cycle du Caillou Bleu" className="no-print w-full max-w-6xl mx-auto px-4 sm:px-6 pt-2">
      <div className="rounded-xl border border-[#7a5a2c]/40 bg-white/70 dark:bg-white/5 pl-3 flex items-center gap-2 text-sm">
        <p className="flex-1 min-w-0 m-0 py-1">
          {tome ? <strong>Votre suite du Tome {tome}. </strong> : <strong>Le Cycle du Caillou Bleu. </strong>}
          <a className="underline font-semibold" href={`${ATELIER}/tome-${tome ?? '5'}/atelier/`}>
            {tome ? 'Continuer à écrire' : 'Écrire ma suite'}
          </a>
        </p>
        <button type="button" onClick={fermer} aria-label="Fermer ce bandeau" className="w-11 h-11 shrink-0 text-lg cursor-pointer">
          ✕
        </button>
      </div>
    </aside>
  );
}
