import { useState } from 'react';
import type { BookProject, TypoCover } from '../types/book';
import { DEFAULT_TYPO, TYPO_COLORS, TYPO_MOTIFS, makeTypoCover, svgDataUrl, typoCoverSvg } from '../utils/typoCover';

export function TypoCoverPanel({ project, onUse }: { project: BookProject; onUse: (cover: ReturnType<typeof makeTypoCover>) => void }) {
  const existing = project.covers.find((c) => c.typo);
  const [typo, setTypo] = useState<TypoCover>(existing?.typo || DEFAULT_TYPO);
  const chip = (on: boolean) =>
    `min-h-11 px-3 rounded-lg border text-sm font-semibold cursor-pointer ${on ? 'border-[#7a2e22] bg-[#7a2e22] text-white' : 'border-slate-300 dark:border-slate-700'}`;
  return (
    <section className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
      <h2 className="font-serif-book text-xl font-semibold">Couverture sans IA (titre et couleurs)</h2>
      <div className="flex flex-col sm:flex-row gap-4">
        <img
          src={svgDataUrl(typoCoverSvg(project, typo))}
          alt="Aperçu de la couverture typographique"
          data-testid="typo-preview"
          className="w-44 aspect-[3/4] self-center sm:self-start rounded shadow-md"
        />
        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Couleur">
            {TYPO_COLORS.map((c) => (
              <button key={c.value} type="button" aria-pressed={typo.color === c.value} onClick={() => setTypo({ ...typo, color: c.value })} className={chip(typo.color === c.value)}>
                <span className="inline-block w-3 h-3 rounded-full mr-1.5 border border-white/60" style={{ background: c.value }} />
                {c.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Motif">
            {TYPO_MOTIFS.map((m) => (
              <button key={m.value} type="button" aria-pressed={typo.motif === m.value} onClick={() => setTypo({ ...typo, motif: m.value })} className={chip(typo.motif === m.value)}>
                {m.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm min-h-11 cursor-pointer">
            <input type="checkbox" checked={typo.octet} onChange={(e) => setTypo({ ...typo, octet: e.target.checked })} className="w-5 h-5" />
            Ajouter Octet, la petite souris
          </label>
          <button type="button" onClick={() => onUse(makeTypoCover(project, typo, existing?.id))} className="min-h-11 px-5 rounded-xl bg-[#7a2e22] text-white font-semibold cursor-pointer">
            Utiliser cette couverture
          </button>
          <p className="text-xs text-slate-600 dark:text-slate-400">Titre et auteur se mettent à jour tout seuls si vous les changez.</p>
        </div>
      </div>
    </section>
  );
}
