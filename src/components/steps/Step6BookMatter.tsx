import React from 'react';
import { ArrowLeft, ArrowRight, BookMarked } from 'lucide-react';
import type { BookProject } from '../../types/book';
import { countWords } from '../../utils/bookLogic';
import { VoiceField } from '../VoiceField';
import { duplicatedChapters, layoutOf, PAGE_FORMATS, type PageFormat } from '../../utils/manuscript';

interface Step6BookMatterProps {
  project: BookProject;
  onUpdate: (patch: Partial<BookProject>) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

export const Step6BookMatter: React.FC<Step6BookMatterProps> = ({
  project,
  onUpdate,
  onPrevStep,
  onNextStep,
}) => {
  const updateMatter = (patch: Partial<BookProject['matter']>) => {
    onUpdate({ matter: { ...project.matter, ...patch } });
  };

  const layout = layoutOf(project.matter);
  const duplicated = duplicatedChapters(project.chapters);
  const shortDraftChaptersCount = project.chapters.filter((ch) => countWords(ch.shortDraft) > 0).length;

  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Étape 6 sur 7 · Finitions d’un vrai livre
        </p>
        <h1 className="font-serif-book text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white tracking-tight text-balance">
          Habillage, Mot de la Fin & Annexes
        </h1>
        <p className="text-slate-700 dark:text-slate-300 max-w-3xl leading-relaxed">
          Configurez les pages liminaires, la dédicace, les mentions légales, votre phrase
          personnelle en fin de récit, et décidez d’inclure ou non votre première version courte en
          annexe.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Configuration Forms */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
            <h2 className="font-serif-book text-xl font-semibold">Taille du livre imprimé</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm font-semibold">
              {[
                { label: 'Format', value: layout.format, set: (v: string) => updateMatter({ pageFormat: v as PageFormat }), options: Object.entries(PAGE_FORMATS).map(([k, f]) => [k, f.label]) },
                { label: 'Taille des lettres', value: String(layout.fontSize), set: (v: string) => updateMatter({ fontSize: Number(v) }), options: [['10', 'Petite (10 pt)'], ['11', 'Normale (11 pt)'], ['12', 'Confortable (12 pt)'], ['14', 'Grande (14 pt)']] },
                { label: 'Interligne', value: String(layout.lineHeight), set: (v: string) => updateMatter({ lineHeight: Number(v) }), options: [['1.35', 'Serré'], ['1.5', 'Normal'], ['1.7', 'Aéré']] },
              ].map((field) => (
                <label key={field.label} className="block min-w-0">
                  {field.label}
                  <select value={field.value} onChange={(e) => field.set(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1a110a] px-2 py-2">
                    {field.options.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">Police : Georgia. Ces choix changent le nombre de pages.</p>
          </section>

          {/* Page de garde */}
          <section className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              Page de garde & exergue
            </h2>

            <label className="inline-flex items-center gap-3 cursor-pointer text-sm font-medium">
              <input
                type="checkbox"
                checked={project.matter.showSubtitleOnTitlePage}
                onChange={(e) => updateMatter({ showSubtitleOnTitlePage: e.target.checked })}
                className="w-4 h-4 rounded border-slate-400"
              />
              <span>Faire figurer le sous-titre sur la page de garde</span>
            </label>

            <VoiceField
              id="matter-epigraph"
              label="Citation en exergue (optionnelle)"
              value={project.matter.epigraph}
              onChange={(epigraph) => updateMatter({ epigraph })}
              placeholder="Une phrase choisie qui ouvre le livre avec délicatesse..."
              multiline
              rows={2}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="epigraph-author" className="block text-sm font-semibold mb-1.5">
                  Auteur de la citation
                </label>
                <input
                  id="epigraph-author"
                  type="text"
                  value={project.matter.epigraphAuthor}
                  onChange={(e) => updateMatter({ epigraphAuthor: e.target.value })}
                  placeholder="Ex. Rainer Maria Rilke"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-4 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="pub-date" className="block text-sm font-semibold mb-1.5">
                  Date d’édition
                </label>
                <input
                  id="pub-date"
                  type="text"
                  value={project.matter.publicationDate}
                  onChange={(e) => updateMatter({ publicationDate: e.target.value })}
                  placeholder="Ex. Automne 2026"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-4 py-2.5 text-sm"
                />
              </div>
            </div>
          </section>

          {/* Dédicace & Mentions */}
          <section className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              Dédicace & mentions légales
            </h2>

            <VoiceField
              id="matter-dedication"
              label="Page de dédicace (optionnelle)"
              value={project.matter.dedication}
              onChange={(dedication) => updateMatter({ dedication })}
              placeholder="À celles et ceux qui..."
              multiline
              rows={2}
            />

            <VoiceField
              id="matter-legal"
              label="Mentions légales / copyright"
              value={project.matter.legalNotice}
              onChange={(legalNotice) => updateMatter({ legalNotice })}
              placeholder="© 2026 Prénom Nom. Tous droits réservés."
              multiline
              rows={3}
            />
          </section>

          {/* Mot de la fin & Annexe */}
          <section className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              Page « Mot de la fin » & Annexe
            </h2>

            <VoiceField
              id="matter-final-word"
              label="Votre mot de la fin (sur une page dédiée)"
              helperText="Une phrase personnelle, un remerciement ou une confidence déposée à la toute fin du récit."
              value={project.matter.finalWord}
              onChange={(finalWord) => updateMatter({ finalWord })}
              placeholder="Merci d'avoir cheminé à travers ces pages..."
              multiline
              rows={4}
            />

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#2a1f14] border border-slate-200 dark:border-slate-800">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.matter.includeShortDraftAppendix}
                  onChange={(e) => updateMatter({ includeShortDraftAppendix: e.target.checked })}
                  className="w-5 h-5 mt-0.5 rounded border-slate-400 shrink-0"
                />
                <span className="space-y-1">
                  <span className="block font-semibold text-slate-950 dark:text-white">
                    Inclure en annexe la « Version courte originale » (Étape 2)
                  </span>
                  <span className="block text-sm text-slate-600 dark:text-slate-400">
                    {shortDraftChaptersCount > 0
                      ? `${shortDraftChaptersCount} chapitre(s) du premier jet seront ajoutés automatiquement en fin d’ouvrage.`
                      : 'Aucun premier jet rédigé pour l’instant à l’étape 2.'}
                  </span>
                  {project.matter.includeShortDraftAppendix && duplicated > 0 && (
                    <span role="alert" className="block text-sm font-semibold text-rose-700 dark:text-rose-400">
                      Attention : votre livre contiendra le texte deux fois ({duplicated} chapitre(s) identiques).
                    </span>
                  )}
                </span>
              </label>
            </div>
          </section>
        </div>

        {/* Right: Live Page de Garde Miniature Preview */}
        <aside className="lg:col-span-5 bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <BookMarked size={18} className="text-[#7a5a2c] dark:text-indigo-400" aria-hidden="true" />
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              Aperçu de la page de garde
            </h2>
          </div>

          <div className="aspect-[3/4] max-w-[340px] mx-auto rounded-lg border border-slate-300 dark:border-slate-700 bg-[#f9f1e0] text-[#17191f] p-8 flex flex-col justify-between text-center shadow-md">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-600">
              {project.authorName || 'Nom de l’auteur'}
            </p>

            <div className="space-y-3 my-auto">
              <h3 className="font-serif-book text-2xl font-semibold leading-snug">
                {project.title || 'Titre du livre'}
              </h3>
              {project.matter.showSubtitleOnTitlePage && project.subtitle.trim() && (
                <p className="font-serif-book italic text-sm text-slate-600">{project.subtitle}</p>
              )}
              {project.matter.epigraph.trim() && (
                <blockquote className="pt-6 text-xs italic text-slate-700 max-w-[230px] mx-auto leading-relaxed">
                  « {project.matter.epigraph} »
                  {project.matter.epigraphAuthor.trim() && (
                    <span className="block not-italic text-[11px] text-slate-500 mt-1">
                      — {project.matter.epigraphAuthor}
                    </span>
                  )}
                </blockquote>
              )}
            </div>

            <div className="space-y-1 text-[11px] text-slate-500">
              <p className="uppercase tracking-[0.14em] font-medium">
                {project.backCover.publisherName || 'Éditions Indépendantes'}
              </p>
              <p>{project.matter.publicationDate}</p>
            </div>
          </div>

          {project.matter.finalWord.trim() && (
            <div className="p-5 rounded-xl bg-[#f9f1e0] dark:bg-[#2a1f14] border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Mot de la fin</p>
              <p className="font-serif-book italic text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {project.matter.finalWord}
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Retour à la 4e de Couverture</span>
        </button>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#7a5a2c] hover:bg-[#5f4521] text-white font-semibold cursor-pointer"
        >
          <span>Passer à l’étape 7 : Export & Dossier Éditeur</span>
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
