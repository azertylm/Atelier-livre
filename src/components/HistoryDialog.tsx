import { useEffect, useState } from 'react';
import type { BookProject } from '../types/book';
import { countWords, chapterBody } from '../utils/manuscript';
import { listSnapshots, type Snapshot } from '../utils/storage';

export function HistoryDialog({ project, onRestore, onClose }: { project: BookProject; onRestore: (p: BookProject) => void; onClose: () => void }) {
  const [rows, setRows] = useState<Snapshot[] | null>(null);
  useEffect(() => {
    void listSnapshots(project.id).then(setRows);
  }, [project.id]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Versions enregistrées" className="no-print fixed inset-0 z-[2000] bg-black/60 overflow-y-auto p-4">
      <div className="max-w-md mx-auto bg-[#f4e8cf] text-[#2c1a0e] rounded-2xl p-5 space-y-3">
        <h2 className="font-serif-book text-xl font-semibold">Versions de ce livre</h2>
        <p className="text-sm">Copies gardées sur cet appareil (10 au plus). Pour une copie à l’abri ailleurs, utilisez la sauvegarde .json.</p>
        {rows?.length === 0 && <p className="text-sm">Aucune version pour l’instant. La première est créée dès que vous modifiez le livre.</p>}
        <ul className="space-y-2">
          {rows?.map((r) => (
            <li key={r.key} className="flex items-center justify-between gap-2 text-sm border-b border-[#2c1a0e]/15 pb-2">
              <span>
                {new Date(r.savedAt).toLocaleString('fr-FR')}
                <br />
                {r.project.chapters.length} chap. · {r.project.chapters.reduce((n, c) => n + countWords(chapterBody(c)), 0).toLocaleString('fr-FR')} mots
              </span>
              <button
                type="button"
                className="min-h-11 px-3 rounded-lg border border-[#2c1a0e]/30 font-semibold cursor-pointer"
                onClick={() => {
                  if (window.confirm('Remplacer le livre actuel par cette version ? La version actuelle sera gardée dans la liste.')) onRestore(r.project);
                }}
              >
                Restaurer
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onClose} className="min-h-11 w-full rounded-xl bg-[#7a2e22] text-white font-semibold cursor-pointer">
          Fermer
        </button>
      </div>
    </div>
  );
}
