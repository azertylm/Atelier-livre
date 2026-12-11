import { useEffect, useState } from 'react';
import { CLE_GEMINI, modeStatique } from '../../static/staticApi';

const EVENEMENT = 'al-cle-gemini';

function lire(): string {
  try {
    return localStorage.getItem(CLE_GEMINI) ?? '';
  } catch {
    return '';
  }
}

export function enregistrerCle(cle: string): void {
  try {
    if (cle.trim()) localStorage.setItem(CLE_GEMINI, cle.trim());
    else localStorage.removeItem(CLE_GEMINI);
  } catch {
    // stockage indisponible
  }
  window.dispatchEvent(new Event(EVENEMENT));
}

/** aiOk : les fonctions IA sont utilisables (serveur avec clé, ou clé du visiteur). */
export function useCleGemini() {
  const [cle, setCle] = useState(lire);
  useEffect(() => {
    const maj = () => setCle(lire());
    window.addEventListener(EVENEMENT, maj);
    return () => window.removeEventListener(EVENEMENT, maj);
  }, []);
  return { cle, aiOk: !modeStatique || Boolean(cle) };
}
