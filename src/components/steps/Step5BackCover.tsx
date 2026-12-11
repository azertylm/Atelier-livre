import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { BookProject } from '../../types/book';
import { requestBackCoverImage, requestBackCoverText } from '../../utils/api';
import { countWords } from '../../utils/bookLogic';
import { VoiceField } from '../VoiceField';
import { useCleGemini } from '../../hooks/useCleGemini';
import { ean13, isValidIsbn } from '../../utils/manuscript';
import { AiNote } from '../AiNote';

interface Step5BackCoverProps {
  project: BookProject;
  onUpdate: (patch: Partial<BookProject>) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onNotify: (msg: string) => void;
}

export const Step5BackCover: React.FC<Step5BackCoverProps> = ({
  project,
  onUpdate,
  onPrevStep,
  onNextStep,
  onNotify,
}) => {
  const [isGeneratingText, setIsGeneratingText] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [visualNotes, setVisualNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const backUploadRef = useRef<HTMLInputElement | null>(null);

  const handleUploadBackImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      setErrorMessage('Choisissez une image au format JPG, PNG ou WebP.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorMessage("L'image dépasse 8 Mo. Choisissez un fichier plus léger.");
      return;
    }
    setErrorMessage(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      updateBackCover({ imageUrl: dataUrl });
      onNotify('Image de fond importée pour la 4e de couverture.');
    };
    reader.readAsDataURL(file);
  };

  const { aiOk } = useCleGemini();
  const barcode = ean13(project.backCover.isbnPlaceholder);
  const blurbWords = countWords(project.backCover.blurbText);
  const primaryFrontCover =
    project.covers.find((c) => c.role === 'primary') || project.covers[0];

  const updateBackCover = (patch: Partial<BookProject['backCover']>) => {
    onUpdate({ backCover: { ...project.backCover, ...patch } });
  };

  const handleGenerateBlurb = async () => {
    setErrorMessage(null);
    setIsGeneratingText(true);
    try {
      const { text } = await requestBackCoverText({
        title: project.title || 'Livre sans titre',
        subtitle: project.subtitle,
        authorName: project.authorName || 'Auteur indépendant',
        genre: project.genre,
        mood: project.mood,
        rawIdea: project.rawIdea,
        coreMessage: project.coreMessage,
        chapterTitles: project.chapters.map((c) => c.title),
        blindMode: project.artisticPactMode,
      });
      updateBackCover({ blurbText: text });
      onNotify(`Texte de 4e de couverture généré (${countWords(text)} mots, sans divulgâchage).`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erreur lors de la rédaction.');
    } finally {
      setIsGeneratingText(false);
    }
  };

  const handleGenerateBackImage = async () => {
    setErrorMessage(null);
    setIsGeneratingImage(true);
    try {
      const { imageUrl } = await requestBackCoverImage({
        frontCoverSource: primaryFrontCover?.imageUrl,
        mood: project.mood,
        title: project.title || 'Livre',
        customNotes: visualNotes.trim() || undefined,
      });
      updateBackCover({ imageUrl });
      setVisualNotes('');
      onNotify('Visuel de 4e de couverture assorti généré.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erreur lors de la génération visuelle.');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Étape 5 sur 7 · Le dos du livre
        </p>
        <h1 className="font-serif-book text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white tracking-tight text-balance">
          La Quatrième de Couverture
        </h1>
        <p className="text-slate-700 dark:text-slate-300 max-w-3xl leading-relaxed">
          Un texte calibré autour de 130 mots qui éveille le désir de lire sans jamais révéler
          l’intrigue (100 % compatible avec le Mode Pacte Artistique), accompagné d’un visuel assorti
          respectant les codes de l’édition.
        </p>
      </header>

      {errorMessage && (
        <p
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm"
        >
          {errorMessage}
        </p>
      )}

      <AiNote />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Blurb, Bio & Publishing Codes Form */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
                  Texte de présentation (~130 mots)
                </h2>
                <p className="text-xs font-mono-num text-slate-600 dark:text-slate-400 mt-0.5">
                  {blurbWords} mots ·{' '}
                  {blurbWords >= 105 && blurbWords <= 155
                    ? 'Calibrage éditorial idéal'
                    : 'Objectif conseillé : 115 à 145 mots'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleGenerateBlurb}
                disabled={isGeneratingText || !aiOk}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4a2f1b] hover:bg-[#4a3b28] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold text-sm disabled:opacity-60 cursor-pointer"
              >
                {isGeneratingText ? (
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles size={15} aria-hidden="true" />
                )}
                <span>{isGeneratingText ? 'Rédaction…' : 'IA : proposer un texte'}</span>
              </button>
            </div>

            <VoiceField
              id="back-cover-blurb"
              label="Texte de 4e de couverture"
              value={project.backCover.blurbText}
              onChange={(blurbText) => updateBackCover({ blurbText })}
              placeholder="Présentez l'atmosphère et la promesse de lecture sans dévoiler la fin..."
              multiline
              rows={7}
            />

            <VoiceField
              id="back-cover-bio"
              label="Biographie courte de l'auteur"
              value={project.backCover.authorBio}
              onChange={(authorBio) => updateBackCover({ authorBio })}
              placeholder="Quelques lignes sensibles pour présenter l'auteur au lecteur..."
              multiline
              rows={3}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label htmlFor="pub-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nom / Logo éditeur
                </label>
                <input
                  id="pub-name"
                  type="text"
                  value={project.backCover.publisherName}
                  onChange={(e) => updateBackCover({ publisherName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="pub-isbn" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  ISBN (facultatif)
                </label>
                <input
                  id="pub-isbn"
                  type="text"
                  value={project.backCover.isbnPlaceholder}
                  placeholder="Laissez vide sans ISBN"
                  inputMode="numeric"
                  onChange={(e) => updateBackCover({ isbnPlaceholder: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono-num"
                />
                {project.backCover.isbnPlaceholder.trim() && !isValidIsbn(project.backCover.isbnPlaceholder) && (
                  <p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-400">
                    Cet ISBN n’est pas valide : il ne sera pas imprimé. L’export reste possible.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="pub-price" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Prix (facultatif)
                </label>
                <input
                  id="pub-price"
                  type="text"
                  value={project.backCover.priceTtc}
                  placeholder="Ex. votre prix TTC"
                  onChange={(e) => updateBackCover({ priceTtc: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono-num"
                />
              </div>
            </div>
          </section>

          {/* Visual Generation for Back Cover */}
          <section className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              Visuel assorti à la 1re de couverture
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              L’image reprend la palette et la texture papier de votre couverture principale en
              laissant une zone respirante parfaitement lisible pour vos textes.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={visualNotes}
                onChange={(e) => setVisualNotes(e.target.value)}
                placeholder="Consigne facultative (ex. brume très pâle, brin d'herbe en bas)..."
                aria-label="Consigne facultative pour le visuel de 4e de couverture"
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-4 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={handleGenerateBackImage}
                disabled={isGeneratingImage || !aiOk}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7a5a2c] hover:bg-[#5f4521] text-white font-semibold text-sm disabled:opacity-60 cursor-pointer shrink-0"
              >
                {isGeneratingImage ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <ImageIcon size={16} aria-hidden="true" />
                )}
                <span>{isGeneratingImage ? 'Création…' : 'IA : créer le visuel'}</span>
              </button>

              <button
                type="button"
                onClick={() => backUploadRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <Upload size={15} aria-hidden="true" />
                <span>Importer</span>
              </button>
              <input
                ref={backUploadRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadBackImage}
                className="hidden"
                aria-label="Importer un fond graphique pour la 4e de couverture"
              />
            </div>
          </section>
        </div>

        {/* Right: Authentic French Back Cover Mockup */}
        <aside className="lg:col-span-5 bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              Maquette 4e de couverture
            </h2>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Contraste du texte de 4e de couverture">
              <button
                type="button"
                onClick={() => updateBackCover({ overlayStyle: 'none' })}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  project.backCover.overlayStyle === 'none'
                    ? 'bg-[#4a2f1b] text-white dark:bg-indigo-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Image seule
              </button>
              <button
                type="button"
                onClick={() => updateBackCover({ overlayStyle: 'dark' })}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  project.backCover.overlayStyle === 'dark'
                    ? 'bg-[#4a2f1b] text-white dark:bg-indigo-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Encre sombre
              </button>
              <button
                type="button"
                onClick={() => updateBackCover({ overlayStyle: 'light' })}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  project.backCover.overlayStyle === 'light'
                    ? 'bg-[#4a2f1b] text-white dark:bg-indigo-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Encre claire
              </button>
            </div>
          </div>

          <div
            data-testid="back-cover-mockup"
            className="relative aspect-[3/4] w-full max-w-[360px] mx-auto rounded-lg overflow-hidden shadow-xl border border-slate-200 dark:border-slate-700 bg-[#f8f5ee]"
          >
            {project.backCover.imageUrl && (
              <img
                src={project.backCover.imageUrl}
                alt="Fond graphique de la quatrième de couverture"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}

            {project.backCover.overlayStyle !== 'none' && (
            <div
              className={`relative z-10 h-full flex flex-col justify-between p-6 ${
                project.backCover.overlayStyle === 'light'
                  ? 'bg-slate-950/65 text-white'
                  : 'bg-[#f6ecd6]/72 text-[#16181f]'
              }`}
            >
              {/* Blurb */}
              <div className="space-y-2.5 overflow-y-auto pr-1">
                <p className="font-serif-book font-semibold text-sm tracking-tight">
                  {project.title || 'Titre du livre'}
                </p>
                <div className="font-serif-book text-[11.5px] leading-[1.58] whitespace-pre-line">
                  {project.backCover.blurbText ||
                    'Écrivez ici le texte du dos de votre livre.'}
                </div>
              </div>

              {/* Author Bio + Publisher Logo + ISBN Barcode Block */}
              <div className="space-y-3 pt-3 border-t border-current/20">
                {project.backCover.authorBio && (
                  <p className="text-[10px] leading-snug opacity-90 line-clamp-4">
                    {project.backCover.authorBio}
                  </p>
                )}

                <div className="flex items-end justify-between gap-3">
                  {/* Publisher Mark */}
                  <div className="space-y-1">
                    <div className="w-7 h-7 rounded-md border border-current/40 flex items-center justify-center font-serif-book font-bold text-xs">
                      {(project.backCover.publisherName || 'E').charAt(0).toUpperCase()}
                    </div>
                    <p className="text-[9.5px] uppercase tracking-[0.12em] font-semibold">
                      {project.backCover.publisherName || 'Éditions'}
                    </p>
                  </div>

                  {/* Code-barres calculé depuis l'ISBN saisi ; rien n'est inventé. */}
                  {(barcode || project.backCover.priceTtc.trim()) && (
                    <div className="bg-white text-[#111111] px-2.5 py-2 rounded-[4px] border border-slate-300 text-right">
                      {barcode && (
                        <>
                          <svg viewBox="0 0 95 28" className="w-[104px] h-[26px] block ml-auto" aria-label={`Code-barres ${barcode.digits}`} shapeRendering="crispEdges">
                            {[...barcode.modules].map((m, x) => (m === '1' ? <rect key={x} x={x} y={0} width={1} height={28} fill="#111111" /> : null))}
                          </svg>
                          <div className="text-[8.5px] font-mono-num font-semibold">{barcode.digits}</div>
                        </>
                      )}
                      {project.backCover.priceTtc.trim() && (
                        <div className="text-[9px] font-mono-num font-semibold">{project.backCover.priceTtc}</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
            )}
          </div>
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
          <span>Retour à la Couverture</span>
        </button>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#7a5a2c] hover:bg-[#5f4521] text-white font-semibold cursor-pointer"
        >
          <span>Passer à l’étape 6 : Habillage & Annexes</span>
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
