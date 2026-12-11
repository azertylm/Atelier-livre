import { useCleGemini } from '../hooks/useCleGemini';

/** Explique avant le clic pourquoi un bouton IA est grisé. */
export function AiNote() {
  if (useCleGemini().aiOk) return null;
  return (
    <p className="text-xs text-slate-600 dark:text-slate-400">
      Les boutons IA sont grisés : ils demandent une clé Gemini (facultative, cadre « Aide IA » en haut). Tout se fait aussi à la main.
    </p>
  );
}
