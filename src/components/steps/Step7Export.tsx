import React, { useRef, useState } from 'react';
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
import { sanitizeFilename } from '../../utils/bookLogic';
import { useCleGemini } from '../../hooks/useCleGemini';
import { generateDocxBlob } from '../../utils/docxGenerator';
import { estimatePages, layoutOf } from '../../utils/manuscript';
import { exportCover } from '../../utils/typoCover';
import { AiNote } from '../AiNote';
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
  const [preview, setPreview] = useState<null | { mode: 'book' | 'dossier'; html: string }>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const { aiOk } = useCleGemini();
  const pages = estimatePages(project);
  const layout = layoutOf(project.matter);

  const openPreview = async (mode: 'book' | 'dossier') => {
    const html = await (mode === 'book' ? buildPrintableBookHtml(project) : buildPublisherDossierHtml(project));
    setPreview({ mode, html });
  };

  const handleDownloadDocx = async () => {
    setErrorMessage(null);
    try {
      const { blob, filename } = await generateDocxBlob(project);
      triggerFileDownload(blob, filename);
      onNotify(`Document Word téléchargé (${filename}).`);
    } catch {
      setErrorMessage('Impossible de préparer le document Word.');
    }
  };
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

  const primaryCover = exportCover(project);
  const secondaryCovers = project.covers.filter((c) => c.role === 'secondary' && c.id !== primaryCover.id).slice(0, 2);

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
          <p className="text-xs text-slate-500 dark:text-slate-400">Mots du manuscrit</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-950 dark:text-white mt-0.5">
            {stats.totalBookWords.toLocaleString('fr-FR')} mots
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Pagination estimée</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-950 dark:text-white mt-0.5">
            ≈ {stats.estimatedPages} pages
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Chapitres</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-950 dark:text-white mt-0.5">
            {stats.chapterCount} chapitres
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Couvertures retenues</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-950 dark:text-white mt-0.5">
            {1 + secondaryCovers.length} piste(s)
          </p>
        </div>
      </div>

      <details className="no-print text-sm">
        <summary className="cursor-pointer font-semibold">Comment ces chiffres sont calculés</summary>
        <ul className="mt-2 list-disc pl-5 space-y-1">
          <li>Mots du manuscrit : le texte des chapitres, une seule fois. La ponctuation seule n’est pas comptée.</li>
          <li>À part : annexe {stats.appendixWords.toLocaleString('fr-FR')} mots · dédicace, citation, mot de la fin {stats.extraWords} mots · 4e de couverture {stats.backCoverWords} mots.</li>
          <li>Pages (estimation) : {layout.label}, Georgia {layout.fontSize} pt, interligne {layout.lineHeight}, environ {pages.wordsPerPage} mots par page pleine. Chaque chapitre commence une nouvelle page.</li>
          <li>Chapitres {pages.chapters} + titre, mentions, sommaire, dédicace {pages.front} + mot de la fin {pages.finalWord} + annexe {pages.appendix} = {pages.total} pages, hors couverture et 4e. Le PDF réel peut varier de quelques pages.</li>
        </ul>
      </details>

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
              onClick={() => openPreview('book')}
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
            <button
              type="button"
              onClick={handleDownloadDocx}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span>Texte pour Word (.docx)</span>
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
              onClick={() => openPreview('dossier')}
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
            disabled={isGeneratingLetter || !aiOk}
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
                : 'IA : rédiger lettre et note'}
            </span>
          </button>
        </div>

        <AiNote />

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

      {/* Aperçu : exactement le fichier exporté, imprimé seul (sans la barre ni l'atelier). */}
      {preview && (
        <div role="dialog" aria-modal="true" aria-label="Aperçu avant impression" className="no-print fixed inset-0 z-[2000] bg-black/75 p-2 sm:p-6 flex flex-col">
          <div className="max-w-3xl w-full mx-auto bg-[#4a2f1b] text-white px-3 py-2 rounded-t-xl flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-sm">{preview.mode === 'book' ? 'Aperçu du livre' : 'Aperçu du dossier éditeur'}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => frame.current?.contentWindow?.print()}
                className="inline-flex items-center gap-1.5 min-h-11 px-4 rounded-lg bg-[#7a2e22] text-sm font-semibold cursor-pointer"
              >
                <Printer size={15} />
                <span>Imprimer / PDF</span>
              </button>
              <button type="button" onClick={() => setPreview(null)} aria-label="Fermer l'aperçu" className="w-11 h-11 inline-flex items-center justify-center rounded-lg bg-white/10 cursor-pointer">
                <X size={18} />
              </button>
            </div>
          </div>
          <iframe ref={frame} title="Aperçu avant impression" srcDoc={preview.html} className="flex-1 w-full max-w-3xl mx-auto bg-white rounded-b-xl" />
        </div>
      )}
    </div>
  );
};
