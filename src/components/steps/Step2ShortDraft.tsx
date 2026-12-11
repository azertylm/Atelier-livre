import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { BookProject } from '../../types/book';
import { requestShortDraft } from '../../utils/api';
import { countWords } from '../../utils/bookLogic';
import { VoiceField } from '../VoiceField';
import { useCleGemini } from '../../hooks/useCleGemini';
import { AiNote } from '../AiNote';
import { ChapterFileButton } from '../ManuscriptImport';
import { ReadAloud } from '../ReadAloud';

const QUICK_ADJUSTMENTS = [
  'Plus de sensibilité et d’images concrètes',
  'Moins de conseils directs, davantage de ressenti',
  'Plus immersif (lumières, sons, matières)',
  'Plus rythmé et vivant',
];

interface Step2ShortDraftProps {
  project: BookProject;
  onUpdate: (patch: Partial<BookProject>) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onNotify: (msg: string) => void;
}

export const Step2ShortDraft: React.FC<Step2ShortDraftProps> = ({
  project,
  onUpdate,
  onPrevStep,
  onNextStep,
  onNotify,
}) => {
  const activeIdx = Math.min(project.activeChapterIndex, Math.max(0, project.chapters.length - 1));
  const activeChapter = project.chapters[activeIdx];

  const [isGenerating, setIsGenerating] = useState(false);
  const [customAdjustment, setCustomAdjustment] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { aiOk } = useCleGemini();

  if (!activeChapter) return null;

  const updateActiveChapter = (patch: Partial<typeof activeChapter>) => {
    const next = project.chapters.map((ch, idx) => (idx === activeIdx ? { ...ch, ...patch } : ch));
    onUpdate({ chapters: next });
  };

  const handleGenerate = async (adjustment?: string) => {
    setErrorMessage(null);
    if (activeChapter.shortDraft.trim() && !window.confirm('L’IA va remplacer le texte de ce premier jet. Continuer ?')) return;
    setIsGenerating(true);
    try {
      const { text } = await requestShortDraft({
        title: project.title || 'Livre sans titre',
        genre: project.genre,
        mood: project.mood,
        rawIdea: project.rawIdea,
        coreMessage: project.coreMessage,
        values: project.values,
        chapterTitle: activeChapter.title,
        chapterSummary: activeChapter.summary,
        threadEcho: activeChapter.threadEcho,
        chapterNumber: activeIdx + 1,
        totalChapters: project.chapters.length,
        existingDraft: adjustment ? activeChapter.shortDraft : undefined,
        adjustment,
      });

      updateActiveChapter({ shortDraft: text, shortDraftValidated: false });
      if (adjustment) {
        setCustomAdjustment('');
        onNotify(`Premier jet ajusté pour le chapitre ${activeIdx + 1}.`);
      } else {
        onNotify(`Premier jet rédigé pour le chapitre ${activeIdx + 1}.`);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erreur lors de la rédaction.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleValidateAndAdvance = () => {
    const nextChapters = project.chapters.map((ch, idx) =>
      idx === activeIdx ? { ...ch, shortDraftValidated: true } : ch
    );
    const nextIdx = activeIdx < project.chapters.length - 1 ? activeIdx + 1 : activeIdx;
    onUpdate({ chapters: nextChapters, activeChapterIndex: nextIdx });
    onNotify(
      activeIdx < project.chapters.length - 1
        ? `Chapitre ${activeIdx + 1} validé. Passage au chapitre ${nextIdx + 1}.`
        : `Chapitre ${activeIdx + 1} validé ! Votre premier jet est complet.`
    );
  };

  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Étape 2 sur 7 · Caler le ton et la respiration
        </p>
        <h1 className="font-serif-book text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white tracking-tight text-balance">
          Le Premier Jet (Version Courte / Manifeste)
        </h1>
        <p className="text-slate-700 dark:text-slate-300 max-w-3xl leading-relaxed">
          Écrivez ou générez une première version courte et sensible chapitre par chapitre. Cette
          version originale reste précieusement conservée en mémoire pour pouvoir être jointe en annexe
          de votre livre final.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Chapter List */}
        <aside className="lg:col-span-4 space-y-2" aria-label="Liste des chapitres du premier jet">
          {project.chapters.map((ch, idx) => {
            const selected = idx === activeIdx;
            const words = countWords(ch.shortDraft);
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onUpdate({ activeChapterIndex: idx })}
                className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-white dark:bg-[#3a2d1e] border-[#7a5a2c] dark:border-indigo-400 shadow-sm'
                    : 'bg-white/60 dark:bg-[#1a110a] border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-[#3a2d1e]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-mono-num">Chapitre {idx + 1}</span>
                  <span className="font-mono-num">
                    {ch.shortDraftValidated ? 'Validé' : words > 0 ? `${words} mots` : 'À écrire'}
                  </span>
                </div>
                <p className="font-serif-book font-semibold text-slate-950 dark:text-white mt-1 line-clamp-2">
                  {ch.title}
                </p>
              </button>
            );
          })}
        </aside>

        {/* Active Chapter Short Draft Editor */}
        <div className="lg:col-span-8 bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-mono-num text-[#7a5a2c] dark:text-indigo-400 font-semibold">
                Chapitre {activeIdx + 1} sur {project.chapters.length} · {countWords(activeChapter.shortDraft)} mots
              </p>
              <h2 className="font-serif-book text-2xl font-semibold text-slate-950 dark:text-white">
                {activeChapter.title}
              </h2>
              {activeChapter.summary && (
                <p className="text-sm text-slate-600 dark:text-slate-400">{activeChapter.summary}</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleGenerate()}
              disabled={isGenerating || !aiOk}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#4a2f1b] hover:bg-[#4a3b28] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold text-sm disabled:opacity-60 cursor-pointer shrink-0"
            >
              {isGenerating ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles size={16} aria-hidden="true" />
              )}
              <span>{activeChapter.shortDraft ? 'IA : réécrire' : 'IA : proposer un jet'}</span>
            </button>
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm"
            >
              {errorMessage}
            </p>
          )}

          <AiNote />

          <VoiceField
            id={`short-draft-${activeChapter.id}`}
            label="Texte du premier jet"
            value={activeChapter.shortDraft}
            onChange={(shortDraft) => updateActiveChapter({ shortDraft })}
            placeholder="Écrivez ou collez ici le texte de ce chapitre..."
            multiline
            rows={11}
          />

          <div className="flex flex-wrap items-start gap-3">
            <ChapterFileButton current={activeChapter.shortDraft} onText={(shortDraft) => updateActiveChapter({ shortDraft })} onNotify={onNotify} />
            <ReadAloud key={activeChapter.id} text={activeChapter.shortDraft} what={`chapitre ${activeIdx + 1}, ${activeChapter.title}`} />
          </div>

          {/* Quick Style Adjustments */}
          {activeChapter.shortDraft.trim().length > 0 && (
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Ajuster rapidement le style de ce chapitre
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_ADJUSTMENTS.map((adj) => (
                  <button
                    key={adj}
                    type="button"
                    disabled={isGenerating || !aiOk}
                    onClick={() => handleGenerate(adj)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw size={12} aria-hidden="true" />
                    <span>{adj}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-2">
                <input
                  type="text"
                  value={customAdjustment}
                  onChange={(e) => setCustomAdjustment(e.target.value)}
                  placeholder="Consigne libre (ex. ajoute une odeur de pluie et ralentis la fin)..."
                  aria-label="Consigne libre d'ajustement de style"
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm"
                />
                <button
                  type="button"
                  disabled={isGenerating || !aiOk || !customAdjustment.trim()}
                  onClick={() => handleGenerate(customAdjustment.trim())}
                  className="px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-sm font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  Ajuster
                </button>
              </div>
            </div>
          )}

          {/* Validate Chapter Action */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <span className="text-sm text-slate-600 dark:text-slate-400">
              {activeChapter.shortDraftValidated
                ? 'Ce premier jet est validé et conservé pour l’annexe.'
                : 'Validez ce chapitre lorsque le ton vous ressemble.'}
            </span>
            <button
              type="button"
              onClick={handleValidateAndAdvance}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
            >
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>
                {activeIdx < project.chapters.length - 1
                  ? 'Valider et passer au chapitre suivant'
                  : 'Valider ce dernier chapitre'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Retour à l’Étincelle</span>
        </button>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#7a5a2c] hover:bg-[#5f4521] text-white font-semibold cursor-pointer"
        >
          <span>Passer à l’étape 3 : La Grande Édition</span>
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
