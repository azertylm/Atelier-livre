/** Import d'un livre entier (collé ou en fichier), découpé selon les titres de chapitres. */
import { useRef, useState } from 'react';
import type { BookProject } from '../types/book';
import { chapterHasText, countWords, mergeImported, splitManuscript } from '../utils/manuscript';
import { readTextFile } from '../utils/textImport';

interface Props {
  project: BookProject;
  onUpdate: (patch: Partial<BookProject>) => void;
  onNotify: (msg: string) => void;
}

export function ManuscriptImport({ project, onUpdate, onNotify }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const parts = text.trim() ? splitManuscript(text) : [];
  const written = project.chapters.filter(chapterHasText).length;

  const apply = () => {
    const chapters = mergeImported(project.chapters, parts);
    onUpdate({ chapters, activeChapterIndex: written });
    setText('');
    onNotify(`${parts.length} chapitre(s) importé(s), prêts en premier jet et en grande édition.`);
  };

  return (
    <details className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
      <summary className="cursor-pointer font-semibold">J’ai déjà mon texte : l’importer d’un coup</summary>
      <div className="mt-4 space-y-3">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Collez votre manuscrit ou choisissez un fichier (.txt, .md, .docx, .odt). Chaque ligne « Chapitre 1 … » (ou un titre) commence un chapitre.
          Le fichier reste sur votre appareil.
        </p>
        <button type="button" onClick={() => file.current?.click()} className="min-h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-sm cursor-pointer">
          Choisir un fichier
        </button>
        <input
          ref={file}
          type="file"
          accept=".txt,.md,.markdown,.docx,.odt"
          className="hidden"
          aria-label="Fichier du manuscrit"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              setText(await readTextFile(f));
              setError('');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Fichier illisible.');
            }
          }}
        />
        {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">{error}</p>}
        <textarea
          lang="fr"
          spellCheck
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Manuscrit complet à découper"
          placeholder={'Chapitre 1 — La porte\nVotre texte…\n\nChapitre 2 — La clé\nVotre texte…'}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
        />
        {parts.length > 0 && (
          <div className="space-y-2 text-sm">
            <p className="font-semibold">{parts.length} chapitre(s) trouvé(s), {countWords(parts.map((p) => p.text).join(' ')).toLocaleString('fr-FR')} mots :</p>
            <ol className="list-decimal pl-5">
              {parts.map((p, i) => (
                <li key={i}>{p.title} ({countWords(p.text).toLocaleString('fr-FR')} mots)</li>
              ))}
            </ol>
            {written > 0 && <p>Vos {written} chapitre(s) déjà écrits sont gardés. Les nouveaux viennent après.</p>}
            <button type="button" onClick={apply} className="min-h-11 px-5 rounded-xl bg-[#7a2e22] text-white font-semibold cursor-pointer">
              Créer ces chapitres
            </button>
          </div>
        )}
      </div>
    </details>
  );
}

/** Remplace le texte d'un seul chapitre par celui d'un fichier. */
export function ChapterFileButton({ current, onText, onNotify }: { current: string; onText: (t: string) => void; onNotify: (m: string) => void }) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" onClick={() => file.current?.click()} className="min-h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-sm cursor-pointer">
        Importer un fichier dans ce chapitre
      </button>
      <input
        ref={file}
        type="file"
        accept=".txt,.md,.markdown,.docx,.odt"
        className="hidden"
        aria-label="Fichier du chapitre"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const t = (await readTextFile(f)).trim();
            if (current.trim() && !window.confirm('Remplacer le texte actuel de ce chapitre par celui du fichier ?')) return;
            onText(t);
            onNotify(`Texte importé (${countWords(t)} mots).`);
          } catch (err) {
            onNotify(err instanceof Error ? err.message : 'Fichier illisible.');
          }
        }}
      />
    </>
  );
}
