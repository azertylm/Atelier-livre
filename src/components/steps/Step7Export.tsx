import React, { useState } from 'react';
import {
  ArrowLeft,
  BookDown,
  FileText,
  Loader2,
  Printer,
  Sparkles,
  X,
} from 'lucide-react';
import type { BookProject, BookStats } from '../../types/book';
import { requestPublisherLetter } from '../../utils/api';
import { sanitizeFilename, splitParagraphs } from '../../utils/bookLogic';
import { buildPrintableBookHtml, buildPublisherDossierHtml } from '../../utils/dossierGenerator';
import { generateEpubBlob } from '../../utils/epubGenerator';
import { triggerFileDownload } from '../../utils/storage';
import { VoiceField } from '../VoiceField';

interface Step7ExportProps {
  project: BookProject;
  stats: BookStats;
  onUpdate: (patch: Partial<BookProject>) => void;
  onPrevStep: () => void;
  onNotify: (msg: string) => void;
}

export const Step7Export: React.FC<Step7ExportProps> = ({
  project,
  stats,
  onUpdate,
  onPrevStep,
  onNotify,
}) => {
  const [isExportingEpub, setIsExportingEpub] = useState(false);
  const [isGeneratingLetter, setIsGeneratingLetter] = useState(false);
  const [isExportingDossier, setIsExportingDossier] = useState(false);
  const [isExportingBookHtml, setIsExportingBookHtml] = useState(false);
  const [printPreviewMode, setPrintPreviewMode] = useState<null | 'book' | 'dossier'>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const updateDossier = (patch: Partial<BookProject['dossier']>) => {
    onUpdate({ dossier: { ...project.dossier, ...patch } });
  };

  const handleDownloadEpub = async () => {
    setErrorMessage(null);
    setIsExportingEpub(true);
    try {
      const { blob, filename } = await generateEpubBlob(project);
      triggerFileDownload(blob, filename);
      onNotify(`Ebook EPUB 3 téléchargé (${filename}).`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Impossible de générer l'ebook EPUB pour le moment."
      );
    } finally {
      setIsExportingEpub(false);
    }
  };

  const handleDownloadBookHtml = async () => {
    setErrorMessage(null);
    setIsExportingBookHtml(true);
    try {
      const html = await buildPrintableBookHtml(project);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const filename = `${sanitizeFilename(project.title, 'mon-livre')}-impression.html`;
      triggerFileDownload(blob, filename);
      onNotify(`Version imprimable téléchargée (${filename}).`);
    } catch {
      setErrorMessage("Impossible de préparer l'édition imprimable.");
    } finally {
      setIsExportingBookHtml(false);
    }
  };

  const handleDownloadDossierHtml = async () => {
    setErrorMessage(null);
    setIsExportingDossier(true);
    try {
      const html = await buildPublisherDossierHtml(project);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const filename = `dossier-editeur-${sanitizeFilename(project.title, 'mon-livre')}.html`;
      triggerFileDownload(blob, filename);
      onNotify(`Dossier Éditeur téléchargé (${filename}). Ouvrez-le pour imprimer en PDF.`);
    } catch {
      setErrorMessage('Impossible de préparer le dossier éditeur.');
    } finally {
      setIsExportingDossier(false);
    }
  };

  const handleGenerateLetter = async () => {
    setErrorMessage(null);
    setIsGeneratingLetter(true);
    try {
      const result = await requestPublisherLetter({
        title: project.title || 'Livre sans titre',
        subtitle: project.subtitle,
        authorName: project.authorName || 'Auteur indépendant',
        genre: project.genre,
        audience: project.audience,
        mood: project.mood,
        rawIdea: project.rawIdea,
        coreMessage: project.coreMessage,
        backCoverText: project.backCover.blurbText,
        authorBio: project.backCover.authorBio,
        totalWords: stats.totalBookWords,
        estimatedPages: stats.estimatedPages,
        chapterCount: stats.chapterCount,
        blindModeUsed: project.artisticPactMode,
      });

      updateDossier({
        coverLetter: result.coverLetter,
        intentionNote: result.intentionNote,
      });
      onNotify('Lettre d’accompagnement et note d’intention rédigées pour votre dossier éditeur.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erreur lors de la génération.');
    } finally {
      setIsGeneratingLetter(false);
    }
  };

  const primaryCover = project.covers.find((c) => c.role === 'primary') || project.covers[0];
  const secondaryCovers = project.covers.filter((c) => c.role === 'secondary').slice(0, 2);

  return (
    <div className="space-y-10">
      <header className="no-print space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Étape 7 sur 7 · Publication & soumission
        </p>
        <h1 className="font-serif-book text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white tracking-tight text-balance">
          Export Complet & Dossier Éditeur
        </h1>
        <p className="text-slate-700 dark:text-slate-300 max-w-3xl leading-relaxed">
          Votre livre est prêt à exister hors de l’atelier : générez votre ebook EPUB 3 complet,
          imprimez la maquette livre en PDF ou téléchargez votre dossier éditeur prêt à être envoyé
          aux maisons d’édition.
        </p>
      </header>

      {/* Clean unboxed manuscript metrics strip */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-4 gap-6 py-4 border-y border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Volume total</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-950 dark:text-white mt-0.5">
            {stats.totalBookWords.toLocaleString('fr-FR')} mots
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Pagination estimée</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-950 dark:text-white mt-0.5">
            ~{stats.estimatedPages} pages
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Chapitres prêts</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-950 dark:text-white mt-0.5">
            {stats.chapterCount} chapitres
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Couvertures retenues</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-950 dark:text-white mt-0.5">
            {(primaryCover ? 1 : 0) + secondaryCovers.length} piste(s)
          </p>
        </div>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="no-print p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm"
        >
          {errorMessage}
        </p>
      )}

      {/* 3 Primary Client-Side Exports */}
      <section className="no-print grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* 1. EPUB 3 */}
        <article className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#4a2f1b] dark:bg-indigo-600 text-white flex items-center justify-center">
              <BookDown size={22} aria-hidden="true" />
            </div>
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              1. Ebook complet (.epub)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Fichier EPUB 3 valide généré directement dans votre navigateur : couverture, page de
              titre, mentions, sommaire cliquable, chapitres, mot de la fin, annexe optionnelle et
              4e de couverture.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadEpub}
            disabled={isExportingEpub}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#4a2f1b] hover:bg-[#4a3b28] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold disabled:opacity-60 cursor-pointer"
          >
            {isExportingEpub ? (
              <Loader2 size={18} className="animate-spin" aria-hidden="true" />
            ) : (
              <BookDown size={18} aria-hidden="true" />
            )}
            <span>{isExportingEpub ? 'Assemblage EPUB…' : 'Télécharger l’Ebook (.epub)'}</span>
          </button>
        </article>

        {/* 2. Printable Book / PDF */}
        <article className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white flex items-center justify-center">
              <Printer size={22} aria-hidden="true" />
            </div>
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              2. Livre imprimable (PDF)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Mise en page livre soignée avec marges confortables, typographie littéraire et sauts
              de page propres entre chaque chapitre.
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setPrintPreviewMode('book')}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#7a5a2c] hover:bg-[#5f4521] text-white font-semibold cursor-pointer"
            >
              <Printer size={17} aria-hidden="true" />
              <span>Aperçu & Imprimer en PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadBookHtml}
              disabled={isExportingBookHtml}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span>Télécharger le livre (.html)</span>
            </button>
          </div>
        </article>

        {/* 3. Publisher Dossier */}
        <article className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 flex items-center justify-center">
              <FileText size={22} aria-hidden="true" />
            </div>
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              3. Dossier Éditeur complet
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Lettre d’accompagnement, fiche technique, note d’intention, architecture en chapitres,
              4e de couverture, planche des couvertures retenues et coordonnées auteur.
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleDownloadDossierHtml}
              disabled={isExportingDossier}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {isExportingDossier ? (
                <Loader2 size={17} className="animate-spin" aria-hidden="true" />
              ) : (
                <FileText size={17} aria-hidden="true" />
              )}
              <span>Télécharger le Dossier (.html)</span>
            </button>
            <button
              type="button"
              onClick={() => setPrintPreviewMode('dossier')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span>Aperçu & Imprimer le Dossier</span>
            </button>
          </div>
        </article>
      </section>

      {/* Publisher Dossier Preparation Editor */}
      <section className="no-print bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="font-serif-book text-2xl font-semibold text-slate-950 dark:text-white">
              Préparer votre Dossier Éditeur
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Personnalisez la lettre au comité de lecture, la note d’intention et vos coordonnées.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerateLetter}
            disabled={isGeneratingLetter}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#4a2f1b] hover:bg-[#4a3b28] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold text-sm disabled:opacity-60 cursor-pointer"
          >
            {isGeneratingLetter ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles size={16} aria-hidden="true" />
            )}
            <span>
              {isGeneratingLetter
                ? 'Rédaction en cours…'
                : 'Générer la lettre et la note d’intention'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <VoiceField
            id="dossier-cover-letter"
            label="Lettre d’accompagnement personnalisée"
            value={project.dossier.coverLetter}
            onChange={(coverLetter) => updateDossier({ coverLetter })}
            placeholder="Madame, Monsieur, j'ai le plaisir de soumettre à votre comité de lecture..."
            multiline
            rows={8}
          />

          <VoiceField
            id="dossier-intention-note"
            label="Note d’intention éditoriale"
            value={project.dossier.intentionNote}
            onChange={(intentionNote) => updateDossier({ intentionNote })}
            placeholder="Expliquez la genèse, le ton et la singularité de votre ouvrage..."
            multiline
            rows={8}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div>
            <label htmlFor="author-email" className="block text-xs font-semibold mb-1">
              Courriel de contact
            </label>
            <input
              id="author-email"
              type="email"
              value={project.dossier.authorEmail}
              onChange={(e) => updateDossier({ authorEmail: e.target.value })}
              placeholder="prenom.nom@exemple.fr"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="author-phone" className="block text-xs font-semibold mb-1">
              Téléphone
            </label>
            <input
              id="author-phone"
              type="tel"
              value={project.dossier.authorPhone}
              onChange={(e) => updateDossier({ authorPhone: e.target.value })}
              placeholder="06 00 00 00 00"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="author-city" className="block text-xs font-semibold mb-1">
              Ville / Région
            </label>
            <input
              id="author-city"
              type="text"
              value={project.dossier.authorCity}
              onChange={(e) => updateDossier({ authorCity: e.target.value })}
              placeholder="Lyon, France"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="author-web" className="block text-xs font-semibold mb-1">
              Site ou portfolio
            </label>
            <input
              id="author-web"
              type="url"
              value={project.dossier.authorWebsite}
              onChange={(e) => updateDossier({ authorWebsite: e.target.value })}
              placeholder="https://..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Bottom Navigation */}
      <div className="no-print flex justify-start pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Retour à l’Habillage & Annexes</span>
        </button>
      </div>

      {/* IN-APP FULLSCREEN PRINT PREVIEW OVERLAY (replaces window.open cleanly) */}
      {printPreviewMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            printPreviewMode === 'book'
              ? 'Aperçu imprimable du livre'
              : 'Aperçu imprimable du dossier éditeur'
          }
          className="print-only-container fixed inset-0 z-50 bg-slate-900/75 overflow-y-auto p-4 sm:p-8"
        >
          <div className="max-w-3xl mx-auto bg-white text-[#17191f] rounded-2xl shadow-2xl overflow-hidden">
            <div className="no-print sticky top-0 z-10 bg-[#4a2f1b] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <span className="font-semibold text-sm">
                {printPreviewMode === 'book'
                  ? 'Aperçu d’impression — Livre complet'
                  : 'Aperçu d’impression — Dossier Éditeur'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7a5a2c] hover:bg-[#5f4521] text-white text-sm font-semibold cursor-pointer"
                >
                  <Printer size={15} />
                  <span>Imprimer / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintPreviewMode(null)}
                  aria-label="Fermer l'aperçu d'impression"
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {printPreviewMode === 'book' ? (
              <div className="p-8 sm:p-14 font-serif-book space-y-12">
                {primaryCover && (
                  <div className="text-center">
                    <img
                      src={primaryCover.imageUrl}
                      alt={`Couverture de ${project.title}`}
                      referrerPolicy="no-referrer"
                      className="max-w-[360px] w-full mx-auto rounded shadow"
                    />
                  </div>
                )}

                <section className="print-page-break text-center py-12 space-y-4">
                  <p className="uppercase tracking-[0.2em] text-sm text-slate-600">
                    {project.authorName || 'Auteur indépendant'}
                  </p>
                  <h2 className="text-4xl font-semibold">{project.title || 'Livre sans titre'}</h2>
                  {project.matter.showSubtitleOnTitlePage && project.subtitle && (
                    <p className="italic text-lg text-slate-600">{project.subtitle}</p>
                  )}
                  {project.matter.epigraph && (
                    <blockquote className="pt-8 italic text-slate-700 max-w-md mx-auto">
                      « {project.matter.epigraph} »
                      {project.matter.epigraphAuthor && (
                        <span className="block not-italic text-sm text-slate-500 mt-1">
                          — {project.matter.epigraphAuthor}
                        </span>
                      )}
                    </blockquote>
                  )}
                  <p className="pt-10 text-sm text-slate-500">{project.matter.publicationDate}</p>
                </section>

                {project.matter.dedication.trim() && (
                  <section className="print-page-break text-right italic py-16 text-lg">
                    {project.matter.dedication}
                  </section>
                )}

                {project.chapters.map((ch, idx) => {
                  const prose = ch.literaryText.trim() || ch.shortDraft.trim() || ch.summary.trim();
                  return (
                    <article key={ch.id} className="print-page-break space-y-4">
                      <div className="text-center pb-6">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                          Chapitre {idx + 1}
                        </p>
                        <h3 className="text-2xl font-semibold mt-2">{ch.title}</h3>
                      </div>
                      {splitParagraphs(prose).map((para, pIdx) => (
                        <p key={pIdx} className="leading-[1.8] text-justify indent-6 first:indent-0">
                          {para}
                        </p>
                      ))}
                    </article>
                  );
                })}

                {project.matter.finalWord.trim() && (
                  <section className="print-page-break text-center py-16 space-y-4">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Mot de la fin</p>
                    <p className="italic text-lg max-w-lg mx-auto leading-relaxed">
                      {project.matter.finalWord}
                    </p>
                  </section>
                )}

                {project.matter.includeShortDraftAppendix &&
                  project.chapters.some((c) => c.shortDraft.trim()) && (
                    <section className="print-page-break space-y-6">
                      <div className="text-center pb-4">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Annexe</p>
                        <h3 className="text-2xl font-semibold mt-1">Version courte originale</h3>
                      </div>
                      {project.chapters.map(
                        (ch, idx) =>
                          ch.shortDraft.trim() && (
                            <div key={ch.id} className="space-y-2">
                              <h4 className="font-semibold text-base">
                                {idx + 1}. {ch.title}
                              </h4>
                              {splitParagraphs(ch.shortDraft).map((p, pIdx) => (
                                <p key={pIdx} className="text-sm leading-relaxed text-justify">
                                  {p}
                                </p>
                              ))}
                            </div>
                          )
                      )}
                    </section>
                  )}
              </div>
            ) : (
              /* Dossier Éditeur Preview */
              <div className="p-8 sm:p-12 font-serif-book space-y-8">
                <div className="border-b-2 border-[#4a2f1b] pb-5">
                  <p className="font-sans text-xs uppercase tracking-[0.16em] text-slate-500">
                    Dossier de soumission éditoriale
                  </p>
                  <h2 className="text-3xl font-semibold mt-1">{project.title || 'Manuscrit'}</h2>
                  {project.subtitle && <p className="italic text-slate-600">{project.subtitle}</p>}
                  <p className="text-sm mt-2">
                    Par <strong>{project.authorName || 'Auteur'}</strong> · {project.genre} ·{' '}
                    {stats.totalBookWords.toLocaleString('fr-FR')} mots (~{stats.estimatedPages} pages)
                  </p>
                </div>

                <section className="space-y-2">
                  <h3 className="text-lg font-semibold border-b border-slate-200 pb-1">
                    1. Lettre d’accompagnement
                  </h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed">
                    {project.dossier.coverLetter || 'Lettre d’accompagnement à compléter.'}
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-lg font-semibold border-b border-slate-200 pb-1">
                    2. Note d’intention
                  </h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed">
                    {project.dossier.intentionNote || project.coreMessage || project.rawIdea}
                  </p>
                </section>

                <section className="print-page-break space-y-3">
                  <h3 className="text-lg font-semibold border-b border-slate-200 pb-1">
                    3. Architecture en chapitres
                  </h3>
                  {project.chapters.map((ch, idx) => (
                    <div key={ch.id} className="print-avoid-break pb-2 border-b border-slate-100">
                      <p className="font-semibold text-sm">
                        Chapitre {idx + 1} — {ch.title}
                      </p>
                      {ch.summary && <p className="text-xs text-slate-700">{ch.summary}</p>}
                    </div>
                  ))}
                </section>

                <section className="space-y-2">
                  <h3 className="text-lg font-semibold border-b border-slate-200 pb-1">
                    4. Quatrième de couverture
                  </h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed bg-[#f6ecd6] p-4 rounded-lg border border-slate-200">
                    {project.backCover.blurbText || 'À compléter.'}
                  </p>
                </section>

                {(primaryCover || secondaryCovers.length > 0 || project.backCover.imageUrl) && (
                  <section className="print-page-break space-y-3">
                    <h3 className="text-lg font-semibold border-b border-slate-200 pb-1">
                      5. Planche des couvertures retenues
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      {primaryCover && (
                        <figure className="text-center">
                          <img
                            src={primaryCover.imageUrl}
                            alt="Couverture principale"
                            referrerPolicy="no-referrer"
                            className="w-full aspect-[3/4] object-cover rounded border"
                          />
                          <figcaption className="font-sans text-xs mt-1 font-semibold">
                            Couverture principale
                          </figcaption>
                        </figure>
                      )}
                      {secondaryCovers.map((cov, idx) => (
                        <figure key={cov.id} className="text-center">
                          <img
                            src={cov.imageUrl}
                            alt={`Piste secondaire ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full aspect-[3/4] object-cover rounded border"
                          />
                          <figcaption className="font-sans text-xs mt-1">
                            Piste secondaire {idx + 1}
                          </figcaption>
                        </figure>
                      ))}
                      {project.backCover.imageUrl && (
                        <figure className="text-center">
                          <img
                            src={project.backCover.imageUrl}
                            alt="Quatrième de couverture"
                            referrerPolicy="no-referrer"
                            className="w-full aspect-[3/4] object-cover rounded border"
                          />
                          <figcaption className="font-sans text-xs mt-1">
                            4e de couverture
                          </figcaption>
                        </figure>
                      )}
                    </div>
                  </section>
                )}

                <section className="space-y-2">
                  <h3 className="text-lg font-semibold border-b border-slate-200 pb-1">
                    6. Coordonnées de l’auteur
                  </h3>
                  <div className="font-sans text-sm space-y-0.5">
                    <p className="font-semibold">{project.authorName}</p>
                    {project.dossier.authorEmail && <p>Courriel : {project.dossier.authorEmail}</p>}
                    {project.dossier.authorPhone && <p>Téléphone : {project.dossier.authorPhone}</p>}
                    {project.dossier.authorCity && <p>Ville : {project.dossier.authorCity}</p>}
                    {project.dossier.authorWebsite && <p>Site : {project.dossier.authorWebsite}</p>}
                  </div>
                </section>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
