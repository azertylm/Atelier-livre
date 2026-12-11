import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Feather,
  Loader2,
  Lock,
  Sparkles,
} from 'lucide-react';
import type { BookProject } from '../../types/book';
import { requestLiteraryChapter } from '../../utils/api';
import { countWords } from '../../utils/bookLogic';
import { VoiceField } from '../VoiceField';
import { useCleGemini } from '../../hooks/useCleGemini';
import { adoptValidatedDrafts, resumeDraft, wouldOverwrite } from '../../utils/manuscript';
import { AiNote } from '../AiNote';
import { ChapterFileButton } from '../ManuscriptImport';
import { ReadAloud } from '../ReadAloud';

interface Step3LiteraryEditionProps {
  project: BookProject;
  onUpdate: (patch: Partial<BookProject>) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onNotify: (msg: string) => void;
}

export const Step3LiteraryEdition: React.FC<Step3LiteraryEditionProps> = ({
  project,
  onUpdate,
  onPrevStep,
  onNextStep,
  onNotify,
}) => {
  const activeIdx = Math.min(project.activeChapterIndex, Math.max(0, project.chapters.length - 1));
  const activeChapter = project.chapters[activeIdx];

  const [isGenerating, setIsGenerating] = useState(false);
  const [customGuidance, setCustomGuidance] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { aiOk } = useCleGemini();

  // À l'entrée : les premiers jets validés deviennent la base de la grande édition.
  useEffect(() => {
    const { chapters, count } = adoptValidatedDrafts(project.chapters);
    if (!count) return;
    onUpdate({ chapters, matter: { ...project.matter, includeShortDraftAppendix: false } });
    onNotify(`${count} chapitre(s) repris de votre premier jet.`);
    // Une seule fois par arrivée sur l'étape.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!activeChapter) return null;

  const resumeOne = () => {
    if (wouldOverwrite(activeChapter) && !window.confirm('Remplacer votre texte d’édition par le premier jet ? Vos retouches de ce chapitre seront perdues.')) return;
    updateActiveChapter(resumeDraft(activeChapter));
    onNotify(`Premier jet repris pour le chapitre ${activeIdx + 1}.`);
  };

  const resumeAll = () => {
    const changed = project.chapters.filter(wouldOverwrite).length;
    if (changed && !window.confirm(`${changed} chapitre(s) ont été retravaillés. Les remplacer par le premier jet ?`)) return;
    onUpdate({ chapters: project.chapters.map(resumeDraft) });
    onNotify('Premier jet repris pour tout le livre.');
  };

  const updateActiveChapter = (patch: Partial<typeof activeChapter>) => {
    const next = project.chapters.map((ch, idx) => (idx === activeIdx ? { ...ch, ...patch } : ch));
    onUpdate({ chapters: next });
  };

  const handleGenerateChapter = async () => {
    setErrorMessage(null);
    if (activeChapter.literaryText.trim() && !window.confirm('L’IA va remplacer le texte actuel de ce chapitre. Continuer ?')) return;
    setIsGenerating(true);
    try {
      const previousContext = project.chapters
        .slice(Math.max(0, activeIdx - 2), activeIdx)
        .map((ch, idx) => {
          const source = ch.literaryText.trim() || ch.shortDraft.trim() || ch.summary.trim();
          return `Chapitre ${Math.max(0, activeIdx - 2) + idx + 1} (${ch.title}) : ${source.slice(-650)}`;
        })
        .join('\n\n');

      const { text } = await requestLiteraryChapter({
        title: project.title || 'Livre sans titre',
        genre: project.genre,
        mood: project.mood,
        rawIdea: project.rawIdea,
        coreMessage: project.coreMessage,
        values: project.values,
        chapterTitle: activeChapter.title,
        chapterSummary: activeChapter.summary,
        threadEcho: activeChapter.threadEcho,
        shortDraft: activeChapter.shortDraft,
        previousContext,
        narrativeThreads: project.narrativeThreads,
        chapterNumber: activeIdx + 1,
        totalChapters: project.chapters.length,
        customGuidance: customGuidance.trim() || undefined,
      });

      updateActiveChapter({
        literaryText: text,
        literaryValidated: false,
        sealedInPact: project.artisticPactMode,
      });
      setCustomGuidance('');
      onNotify(
        project.artisticPactMode
          ? `Chapitre ${activeIdx + 1} tissé et scellé dans le Pacte Artistique (${countWords(text)} mots).`
          : `Grande édition rédigée pour le chapitre ${activeIdx + 1} (${countWords(text)} mots).`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erreur lors de la rédaction littéraire.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePactNextChapter = () => {
    const nextChapters = project.chapters.map((ch, idx) =>
      idx === activeIdx ? { ...ch, literaryValidated: true, sealedInPact: true } : ch
    );
    if (activeIdx < project.chapters.length - 1) {
      onUpdate({ chapters: nextChapters, activeChapterIndex: activeIdx + 1 });
      onNotify(`Chapitre ${activeIdx + 1} scellé. En route vers le chapitre ${activeIdx + 2}.`);
    } else {
      onUpdate({ chapters: nextChapters });
      onNotify('Tous les chapitres du Pacte Artistique sont scellés ! Passez à la couverture.');
    }
  };

  const handleValidateNormal = () => {
    const nextChapters = project.chapters.map((ch, idx) =>
      idx === activeIdx ? { ...ch, literaryValidated: true } : ch
    );
    const nextIdx = activeIdx < project.chapters.length - 1 ? activeIdx + 1 : activeIdx;
    onUpdate({ chapters: nextChapters, activeChapterIndex: nextIdx });
    onNotify(`Chapitre ${activeIdx + 1} validé.`);
  };

  const chapterWords = countWords(activeChapter.literaryText);

  return (
    <div className="space-y-8">
      <header className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              Étape 3 sur 7 · Écriture littéraire complète
            </p>
            <h1 className="font-serif-book text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white tracking-tight text-balance">
              La Grande Édition Littéraire
            </h1>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              Chaque chapitre prend ici son ampleur romanesque : scènes immersives, dialogues
              naturels, personnages récurrents et surprises qui se répondent.
            </p>
          </div>

          {/* Signature Toggle: Mode Pacte Artistique */}
          <div className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 max-w-sm space-y-2">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {project.artisticPactMode ? (
                  <EyeOff size={18} className="text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
                ) : (
                  <Eye size={18} className="text-slate-600 dark:text-slate-400 shrink-0" aria-hidden="true" />
                )}
                <span className="font-semibold text-sm text-slate-950 dark:text-white">
                  Mode Pacte Artistique
                </span>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={project.artisticPactMode}
                aria-label="Activer ou désactiver le Mode Pacte Artistique (Créer sans lire)"
                onClick={() => {
                  const next = !project.artisticPactMode;
                  onUpdate({ artisticPactMode: next });
                  onNotify(
                    next
                      ? "Mode Pacte Artistique activé : le texte est voilé pour préserver le mystère de l'œuvre."
                      : 'Mode lecture libre activé : vous pouvez lire et retoucher chaque paragraphe.'
                  );
                }}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  project.artisticPactMode ? 'bg-amber-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    project.artisticPactMode ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
              <strong>Créer sans lire :</strong> offrez votre livre comme une œuvre artistique
              intacte, sans en dévoiler la prose pendant la création.
            </p>
          </div>
        </div>
      </header>

      <div className="space-y-3">
        <p className="rounded-xl border border-[#7a5a2c]/40 px-4 py-3 text-sm">
          Repris de votre premier jet, modifiez librement, l’original reste en annexe si vous le gardez.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={resumeOne} disabled={!activeChapter.shortDraft.trim()} className="min-h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold disabled:opacity-40 cursor-pointer">
            Reprendre le premier jet (ce chapitre)
          </button>
          <button type="button" onClick={resumeAll} disabled={!project.chapters.some((c) => c.shortDraft.trim())} className="min-h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold disabled:opacity-40 cursor-pointer">
            Reprendre tout le livre
          </button>
        </div>
        <AiNote />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Chapter Selector */}
        <aside className="lg:col-span-4 space-y-2" aria-label="Chapitres de la grande édition">
          {project.chapters.map((ch, idx) => {
            const selected = idx === activeIdx;
            const words = countWords(ch.literaryText);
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
                    {words > 0
                      ? project.artisticPactMode
                        ? `Scellé · ${words} mots`
                        : ch.literaryValidated
                          ? `Validé · ${words} mots`
                          : `${words} mots`
                      : 'En attente'}
                  </span>
                </div>
                <p className="font-serif-book font-semibold text-slate-950 dark:text-white mt-1 line-clamp-2">
                  {ch.title}
                </p>
              </button>
            );
          })}
        </aside>

        {/* Main Writing / Blind Pact Area */}
        <div className="lg:col-span-8">
          {project.artisticPactMode ? (
            /* BLIND MODE — SEALED ARTISTIC PACT CARD */
            <div
              data-testid="pact-sealed-card"
              className="bg-white dark:bg-[#2a1a0f] border border-amber-300/70 dark:border-amber-700/60 rounded-2xl p-6 sm:p-8 space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-mono-num font-semibold text-amber-800 dark:text-amber-300">
                    Pacte Artistique · Chapitre {activeIdx + 1} sur {project.chapters.length}
                  </p>
                  <h2 className="font-serif-book text-2xl font-semibold text-slate-950 dark:text-white mt-1">
                    {activeChapter.title}
                  </h2>
                </div>
                <div className="text-right font-mono-num">
                  <div className="text-2xl font-semibold text-slate-950 dark:text-white">
                    {chapterWords.toLocaleString('fr-FR')}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">mots écrits</div>
                </div>
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm"
                >
                  {errorMessage}
                </p>
              )}

              {/* Masked / Blurred Prose Envelope */}
              <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#f6ecd6] dark:bg-[#0e1420] p-6 sm:p-8 overflow-hidden min-h-[260px] flex flex-col items-center justify-center text-center">
                {chapterWords > 0 && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 p-6 font-serif-book text-sm leading-relaxed text-slate-500 dark:text-slate-500 blur-md opacity-45 select-none pointer-events-none overflow-hidden text-left"
                  >
                    {activeChapter.literaryText.slice(0, 1200)}
                  </div>
                )}

                <div className="relative z-10 max-w-md space-y-4 bg-white/90 dark:bg-[#2a1a0f]/90 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-2xl p-6 shadow-sm">
                  <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 flex items-center justify-center mx-auto">
                    <Lock size={22} aria-hidden="true" />
                  </div>
                  {chapterWords > 0 ? (
                    <>
                      <h3 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
                        Chapitre {activeIdx + 1} protégé par le Pacte
                      </h3>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        <strong>{chapterWords.toLocaleString('fr-FR')} mots</strong> sont prêts dans
                        cette enveloppe scellée. Le texte demeure voilé pour que vous puissiez offrir
                        ce livre sans l’avoir lu.
                      </p>
                    </>
                  ) : (
                    <>
                      <h3 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
                        Prêt à tisser le chapitre {activeIdx + 1} à l’aveugle
                      </h3>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        Lancez la rédaction littéraire : le chapitre sera écrit dans la continuité
                        exacte des précédents et immédiatement scellé.
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Pact Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
                <button
                  type="button"
                  onClick={handleGenerateChapter}
                  disabled={isGenerating || !aiOk}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {isGenerating ? (
                    <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles size={18} aria-hidden="true" />
                  )}
                  <span>
                    {isGenerating
                      ? 'Écriture du chapitre en cours…'
                      : chapterWords > 0
                        ? 'Tisser une nouvelle version scellée'
                        : `Écrire le chapitre ${activeIdx + 1} sans le lire`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handlePactNextChapter}
                  disabled={chapterWords === 0 || isGenerating}
                  className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-base disabled:opacity-40 cursor-pointer shadow-sm"
                >
                  <CheckCircle2 size={20} aria-hidden="true" />
                  <span>
                    {activeIdx < project.chapters.length - 1
                      ? 'OUI, passer au chapitre suivant'
                      : 'OUI, sceller le dernier chapitre'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            /* NORMAL LITERARY READING & EDITING DESK */
            <div className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="space-y-1">
                  <p className="text-xs font-mono-num text-[#7a5a2c] dark:text-indigo-400 font-semibold">
                    Chapitre {activeIdx + 1} sur {project.chapters.length} ·{' '}
                    {chapterWords.toLocaleString('fr-FR')} mots
                  </p>
                  <h2 className="font-serif-book text-2xl font-semibold text-slate-950 dark:text-white">
                    {activeChapter.title}
                  </h2>
                  {activeChapter.threadEcho && (
                    <p className="text-sm italic text-slate-600 dark:text-slate-400">
                      Fil rouge : {activeChapter.threadEcho}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleGenerateChapter}
                  disabled={isGenerating || !aiOk}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#4a2f1b] hover:bg-[#4a3b28] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold text-sm disabled:opacity-60 cursor-pointer shrink-0"
                >
                  {isGenerating ? (
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Feather size={16} aria-hidden="true" />
                  )}
                  <span>
                    {isGenerating
                      ? 'Rédaction littéraire en cours…'
                      : chapterWords > 0
                        ? 'IA : réécrire ce chapitre'
                        : 'IA : rédiger ce chapitre'}
                  </span>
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

              <div className="space-y-2">
                <label
                  htmlFor="literary-guidance"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Consigne d’atelier avant génération (optionnel)
                </label>
                <input
                  id="literary-guidance"
                  type="text"
                  value={customGuidance}
                  onChange={(e) => setCustomGuidance(e.target.value)}
                  placeholder="Ex. Insiste sur le dialogue près du feu, fais réapparaître la clé en cuivre..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-4 py-2.5 text-sm"
                />
              </div>

              <VoiceField
                id={`literary-text-${activeChapter.id}`}
                label="Manuscrit du chapitre"
                value={activeChapter.literaryText}
                onChange={(literaryText) => updateActiveChapter({ literaryText })}
                placeholder="Écrivez ou collez ici votre chapitre..."
                multiline
                rows={16}
              />

              <div className="flex flex-wrap items-start gap-3">
                <ChapterFileButton current={activeChapter.literaryText} onText={(literaryText) => updateActiveChapter({ literaryText })} onNotify={onNotify} />
                <ReadAloud key={activeChapter.id} text={activeChapter.literaryText} what={`chapitre ${activeIdx + 1}, ${activeChapter.title}`} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  {activeChapter.literaryValidated
                    ? 'Chapitre validé pour l’édition finale.'
                    : 'Prenez le temps de relire ou de retoucher votre texte.'}
                </span>
                <button
                  type="button"
                  onClick={handleValidateNormal}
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
          )}
        </div>
      </div>

      {/* Bottom Step Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Retour au Premier Jet</span>
        </button>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#7a5a2c] hover:bg-[#5f4521] text-white font-semibold cursor-pointer"
        >
          <span>Passer à l’étape 4 : L’Atelier Couverture</span>
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
