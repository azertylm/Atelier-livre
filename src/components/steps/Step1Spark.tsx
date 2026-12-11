import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { GENRE_OPTIONS, MOOD_SUGGESTIONS } from '../../data/seedBook';
import type { BookProject, Chapter } from '../../types/book';
import { requestSparkProposal } from '../../utils/api';
import { reorderChapters } from '../../utils/bookLogic';
import { VoiceField } from '../VoiceField';
import { useCleGemini } from '../../hooks/useCleGemini';
import { chapterHasText, ensureChapterCount } from '../../utils/manuscript';
import { AiNote } from '../AiNote';
import { ManuscriptImport } from '../ManuscriptImport';

interface Step1SparkProps {
  project: BookProject;
  onUpdate: (patch: Partial<BookProject>) => void;
  onNextStep: () => void;
  onNotify: (msg: string) => void;
}

export const Step1Spark: React.FC<Step1SparkProps> = ({
  project,
  onUpdate,
  onNextStep,
  onNotify,
}) => {
  const [chapterTargetCount, setChapterTargetCount] = useState<number>(
    Math.max(4, Math.min(10, project.chapters.length || 6))
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [newThread, setNewThread] = useState('');
  const { aiOk } = useCleGemini();

  const handleGenerateProposal = async () => {
    setErrorMessage(null);
    if (!project.rawIdea.trim() && !project.coreMessage.trim()) {
      setErrorMessage(
        'Décrivez au moins votre idée brute ou votre message central pour recevoir des propositions.'
      );
      return;
    }

    if (
      project.chapters.some(chapterHasText) &&
      !window.confirm('Le plan proposé par l’IA remplacera vos chapitres, y compris leur texte. Continuer ?')
    ) {
      return;
    }

    setIsGenerating(true);
    try {
      const result = await requestSparkProposal({
        rawIdea: project.rawIdea,
        coreMessage: project.coreMessage,
        values: project.values,
        audience: project.audience,
        authorName: project.authorName,
        mood: project.mood,
        genre: project.genre,
        chapterCount: chapterTargetCount,
      });

      const suggestions = (result.titleSuggestions || []).map((s, idx) => ({
        id: `sug-${Date.now()}-${idx}`,
        title: s.title,
        subtitle: s.subtitle,
        angle: s.angle,
      }));

      const chapters: Chapter[] = (result.chapters || []).map((ch, idx) => ({
        id: `ch-${Date.now()}-${idx}`,
        title: ch.title,
        summary: ch.summary,
        threadEcho: ch.threadEcho,
        shortDraft: '',
        shortDraftValidated: false,
        literaryText: '',
        literaryValidated: false,
        sealedInPact: false,
      }));

      onUpdate({
        titleSuggestions: suggestions,
        title: project.title.trim() ? project.title : suggestions[0]?.title || '',
        subtitle: project.subtitle.trim() ? project.subtitle : suggestions[0]?.subtitle || '',
        narrativeThreads: result.narrativeThreads || project.narrativeThreads,
        chapters: chapters.length > 0 ? chapters : project.chapters,
        activeChapterIndex: 0,
      });
      onNotify('3 idées de titres et un plan en chapitres ont été proposés.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erreur lors de la proposition.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateChapter = (index: number, patch: Partial<Chapter>) => {
    const next = project.chapters.map((ch, i) => (i === index ? { ...ch, ...patch } : ch));
    onUpdate({ chapters: next });
  };

  const handleAddChapter = () => {
    const num = project.chapters.length + 1;
    const next: Chapter[] = [
      ...project.chapters,
      {
        id: `ch-${Date.now()}`,
        title: `Chapitre ${num} — Nouveau moment`,
        summary: '',
        threadEcho: '',
        shortDraft: '',
        shortDraftValidated: false,
        literaryText: '',
        literaryValidated: false,
        sealedInPact: false,
      },
    ];
    onUpdate({ chapters: next });
  };

  const handleDeleteChapter = (index: number) => {
    if (project.chapters.length <= 1) {
      onNotify('Un livre comporte au moins un chapitre.');
      return;
    }
    if (
      chapterHasText(project.chapters[index]) &&
      !window.confirm(`Supprimer le chapitre ${index + 1} et tout son texte ?`)
    ) {
      return;
    }
    const next = project.chapters.filter((_, i) => i !== index);
    onUpdate({
      chapters: next,
      activeChapterIndex: Math.min(project.activeChapterIndex, next.length - 1),
    });
  };

  const handleMoveChapter = (from: number, to: number) => {
    onUpdate({ chapters: reorderChapters(project.chapters, from, to) });
  };

  const handleAddThread = () => {
    if (!newThread.trim()) return;
    onUpdate({ narrativeThreads: [...project.narrativeThreads, newThread.trim()] });
    setNewThread('');
  };

  return (
    <div className="space-y-10">
      {/* Editorial Intro */}
      <header className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Étape 1 sur 7 · Fondation de l’œuvre
        </p>
        <h1 className="font-serif-book text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white tracking-tight text-balance">
          L’Étincelle & l’Identité du Livre
        </h1>
        <p className="text-slate-700 dark:text-slate-300 max-w-3xl leading-relaxed">
          Posez ici l’âme de votre ouvrage, au clavier ou à la voix. Nous ne cherchons jamais à faire
          la leçon au lecteur : nous préparons des lieux, des visages et des fils rouges qui feront
          vivre vos idées de l’intérieur.
        </p>
        <p className="rounded-xl border border-[#7a5a2c]/40 px-4 py-3 text-sm font-semibold">
          Sans clé Gemini, vous pouvez écrire tout à la main et exporter un livre complet. L’IA est optionnelle.
        </p>
      </header>

      <ManuscriptImport project={project} onUpdate={onUpdate} onNotify={onNotify} />

      {/* Main Identity Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <VoiceField
              id="book-author"
              label="Nom de l'auteur"
              value={project.authorName}
              onChange={(authorName) => onUpdate({ authorName })}
              placeholder="Ex. Camille Laurent"
            />

            <div className="space-y-2">
              <label
                htmlFor="book-genre"
                className="block font-semibold text-slate-900 dark:text-slate-100"
              >
                Forme du livre
              </label>
              <select
                id="book-genre"
                value={project.genre}
                onChange={(e) => onUpdate({ genre: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1a110a] px-4 py-3 text-slate-900 dark:text-slate-100"
              >
                {GENRE_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <VoiceField
            id="book-raw-idea"
            label="Votre idée brute"
            helperText="Racontez librement ce qui vous habite : un lieu, une rencontre, un souvenir, un sujet qui vous tient à cœur."
            value={project.rawIdea}
            onChange={(rawIdea) => onUpdate({ rawIdea })}
            placeholder="Ex. Un horloger sur une presqu'île bretonne, un renard familier, des montres arrêtées..."
            multiline
            rows={5}
            required
          />

          <VoiceField
            id="book-core-message"
            label="Le message central (ce que le lecteur ressentira)"
            value={project.coreMessage}
            onChange={(coreMessage) => onUpdate({ coreMessage })}
            placeholder="Ex. Prendre le temps d'écouter ce que l'on croit cassé."
            multiline
            rows={3}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <VoiceField
              id="book-values"
              label="Valeurs portées"
              value={project.values}
              onChange={(values) => onUpdate({ values })}
              placeholder="Bienveillance, transmission, curiosité..."
            />
            <VoiceField
              id="book-audience"
              label="Public cible"
              value={project.audience}
              onChange={(audience) => onUpdate({ audience })}
              placeholder="Lecteurs en quête d'un récit apaisant..."
            />
          </div>

          <div className="space-y-3">
            <VoiceField
              id="book-mood"
              label="Ambiance voulue"
              value={project.mood}
              onChange={(mood) => onUpdate({ mood })}
              placeholder="Émouvant, rassurant, poétique, plein de surprises..."
            />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Suggestions d'ambiance">
              {MOOD_SUGGESTIONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onUpdate({
                      mood: project.mood.includes(preset)
                        ? project.mood
                        : project.mood.trim()
                          ? `${project.mood}, ${preset.toLowerCase()}`
                          : preset,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Primary AI Spark Action */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label htmlFor="chapter-count" className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Nombre de chapitres :
                </label>
                <select
                  id="chapter-count"
                  value={chapterTargetCount}
                  onChange={(e) => setChapterTargetCount(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1a110a] px-3 py-2 text-sm font-mono-num"
                >
                  {[3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20].map((n) => (
                    <option key={n} value={n}>
                      {n} chapitres
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={chapterTargetCount <= project.chapters.length}
                onClick={() => {
                  const chapters = ensureChapterCount(project.chapters, chapterTargetCount);
                  onUpdate({ chapters });
                  onNotify(`${chapters.length - project.chapters.length} chapitre(s) vide(s) ajouté(s). Aucun texte supprimé.`);
                }}
                className="min-h-11 px-5 rounded-xl bg-[#7a2e22] text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                {chapterTargetCount <= project.chapters.length
                  ? `Vous avez déjà ${project.chapters.length} chapitre(s)`
                  : `Créer ${chapterTargetCount} chapitres`}
              </button>

              <button
                type="button"
                onClick={handleGenerateProposal}
                disabled={isGenerating || !aiOk}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#4a2f1b] hover:bg-[#4a3b28] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles size={18} aria-hidden="true" />
                )}
                <span>
                  {isGenerating
                    ? 'Préparation des titres et du plan…'
                    : 'IA : proposer 3 titres et un plan'}
                </span>
              </button>
            </div>

            <AiNote />

            {errorMessage && (
              <p
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm"
              >
                {errorMessage}
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Title & Subtitle selection + Narrative Threads */}
        <aside className="lg:col-span-5 space-y-6 bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="space-y-4">
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              Titre retenu
            </h2>

            <VoiceField
              id="book-title"
              label="Titre du livre"
              value={project.title}
              onChange={(title) => onUpdate({ title })}
              placeholder="Saisissez ou choisissez une proposition ci-dessous"
            />

            <VoiceField
              id="book-subtitle"
              label="Sous-titre (optionnel)"
              multiline
              rows={2}
              value={project.subtitle}
              onChange={(subtitle) => onUpdate({ subtitle })}
              placeholder="Ex. Chroniques du phare sans horloge"
            />
          </div>

          <label className="block text-sm font-semibold">
            Langue du livre
            <select
              value={project.language || 'fr'}
              onChange={(e) => onUpdate({ language: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1a110a] px-3 py-2"
            >
              {[['fr', 'Français'], ['en', 'Anglais'], ['es', 'Espagnol'], ['it', 'Italien'], ['de', 'Allemand'], ['pt', 'Portugais']].map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>

          {project.titleSuggestions.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Pistes de titres proposées (cliquez pour adopter)
              </h3>
              <div className="space-y-2.5">
                {project.titleSuggestions.map((sug) => {
                  const selected =
                    project.title.trim() === sug.title.trim() &&
                    project.subtitle.trim() === sug.subtitle.trim();
                  return (
                    <button
                      key={sug.id}
                      type="button"
                      onClick={() => onUpdate({ title: sug.title, subtitle: sug.subtitle })}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#7a5a2c] bg-indigo-50/70 dark:bg-indigo-950/40'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-serif-book font-semibold text-slate-950 dark:text-white">
                            {sug.title}
                          </p>
                          {sug.subtitle && (
                            <p className="text-sm italic text-slate-600 dark:text-slate-400">
                              {sug.subtitle}
                            </p>
                          )}
                        </div>
                        {selected && (
                          <Check size={16} className="text-[#7a5a2c] dark:text-indigo-400 shrink-0 mt-1" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-snug">
                        {sug.angle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Narrative Threads */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Fils rouges narratifs (personnages, objets, surprises)
            </h3>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {project.narrativeThreads.map((thread, idx) => (
                <li
                  key={`${idx}-${thread.slice(0, 12)}`}
                  className="flex items-start justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
                >
                  <span>{thread}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate({
                        narrativeThreads: project.narrativeThreads.filter((_, i) => i !== idx),
                      })
                    }
                    aria-label={`Supprimer le fil rouge ${idx + 1}`}
                    className="text-slate-400 hover:text-rose-600 p-1 shrink-0 cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                type="text"
                value={newThread}
                onChange={(e) => setNewThread(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddThread();
                  }
                }}
                placeholder="Ajouter un objet symbolique ou un personnage..."
                aria-label="Ajouter un fil rouge narratif"
                className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#2a1f14] px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={handleAddThread}
                className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-sm font-semibold cursor-pointer shrink-0"
              >
                Ajouter
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Chapter Outline Editor */}
      <section className="space-y-5 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif-book text-2xl font-semibold text-slate-950 dark:text-white">
              Plan détaillé en chapitres ({project.chapters.length})
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Modifiez librement chaque titre, résumé ou fil rouge, ajoutez ou réordonnez vos chapitres.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddChapter}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Plus size={16} aria-hidden="true" />
            <span>Ajouter un chapitre</span>
          </button>
        </div>

        <div className="space-y-4">
          {project.chapters.map((chapter, index) => (
            <div
              key={chapter.id}
              className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono-num text-xs font-semibold text-[#7a5a2c] dark:text-indigo-400">
                  Chapitre {index + 1} sur {project.chapters.length}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMoveChapter(index, index - 1)}
                    aria-label={`Monter le chapitre ${index + 1}`}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={index === project.chapters.length - 1}
                    onClick={() => handleMoveChapter(index, index + 1)}
                    aria-label={`Descendre le chapitre ${index + 1}`}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteChapter(index)}
                    aria-label={`Supprimer le chapitre ${index + 1}`}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor={`ch-title-${chapter.id}`}
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                  >
                    Titre du chapitre
                  </label>
                  <input
                    id={`ch-title-${chapter.id}`}
                    type="text"
                    value={chapter.title}
                    onChange={(e) => handleUpdateChapter(index, { title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 font-serif-book font-semibold text-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`ch-thread-${chapter.id}`}
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                  >
                    Écho du fil rouge / surprise
                  </label>
                  <input
                    id={`ch-thread-${chapter.id}`}
                    type="text"
                    value={chapter.threadEcho}
                    onChange={(e) => handleUpdateChapter(index, { threadEcho: e.target.value })}
                    placeholder="Objet, personnage ou résonance dans ce chapitre..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`ch-summary-${chapter.id}`}
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                >
                  Scène & intention du chapitre
                </label>
                <textarea
                  id={`ch-summary-${chapter.id}`}
                  rows={2}
                  value={chapter.summary}
                  onChange={(e) => handleUpdateChapter(index, { summary: e.target.value })}
                  placeholder="Ce qui se joue et se ressent dans ce chapitre..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Step Navigation */}
      <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#7a5a2c] hover:bg-[#5f4521] text-white font-semibold cursor-pointer"
        >
          <span>Passer à l’étape 2 : Le Premier Jet</span>
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
