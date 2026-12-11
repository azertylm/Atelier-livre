import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Image as ImageIcon,
  Loader2,
  Palette,
  Star,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { COVER_STYLE_PRESETS } from '../../data/seedBook';
import type { BookProject, CoverVariant } from '../../types/book';
import { requestCoverImage, requestEditCover } from '../../utils/api';
import { useCleGemini } from '../../hooks/useCleGemini';
import { AiNote } from '../AiNote';
import { CropDialog } from '../CropDialog';
import { TypoCoverPanel } from '../TypoCoverPanel';

const QUICK_RETOUCHES = [
  'Garde une version plus épurée avec davantage de ciel calme',
  'Ajoute une lumière dorée du matin plus chaleureuse',
  'Ajoute une petite souris curieuse et des petits robots discrets au premier plan',
  'Rends les couleurs plus douces, façon papier ancien',
];

interface Step4FrontCoverProps {
  project: BookProject;
  onUpdate: (patch: Partial<BookProject>) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onNotify: (msg: string) => void;
}

export const Step4FrontCover: React.FC<Step4FrontCoverProps> = ({
  project,
  onUpdate,
  onPrevStep,
  onNextStep,
  onNotify,
}) => {
  const [selectedStyleId, setSelectedStyleId] = useState<string>(COVER_STYLE_PRESETS[0].id);
  const [customNotes, setCustomNotes] = useState('');
  const [selectedCoverId, setSelectedCoverId] = useState<string>(
    project.covers.find((c) => c.role === 'primary')?.id || project.covers[0]?.id || ''
  );
  const [retouchInstruction, setRetouchInstruction] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cropping, setCropping] = useState<{ src: string; name: string } | null>(null);
  const { aiOk } = useCleGemini();
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadCoverImage = (event: React.ChangeEvent<HTMLInputElement>) => {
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
      if (typeof reader.result === 'string') setCropping({ src: reader.result, name: file.name });
    };
    reader.readAsDataURL(file);
  };

  const addImported = (imageUrl: string) => {
    const uploaded: CoverVariant = {
      id: `cov-upload-${Date.now()}`,
      styleLabel: 'Image importée',
      promptNote: cropping?.name || '',
      imageUrl,
      createdAt: new Date().toISOString(),
      role: 'primary',
      showSubtitle: Boolean(project.subtitle.trim()),
      typographyTheme: 'none',
    };
    onUpdate({ covers: [uploaded, ...project.covers.map((c) => (c.role === 'primary' ? { ...c, role: 'none' as const } : c))] });
    setSelectedCoverId(uploaded.id);
    setCropping(null);
    onNotify('Votre image est la couverture principale.');
  };

  const useTypoCover = (cover: CoverVariant) => {
    onUpdate({
      covers: [
        cover,
        ...project.covers.filter((c) => c.id !== cover.id).map((c) => (c.role === 'primary' ? { ...c, role: 'none' as const } : c)),
      ],
    });
    setSelectedCoverId(cover.id);
    onNotify('Couverture typographique choisie.');
  };

  const selectedCover =
    project.covers.find((c) => c.id === selectedCoverId) ||
    project.covers.find((c) => c.role === 'primary') ||
    project.covers[0] ||
    null;

  const secondaryCount = project.covers.filter((c) => c.role === 'secondary').length;

  const handleGenerateCover = async () => {
    setErrorMessage(null);
    const preset =
      COVER_STYLE_PRESETS.find((p) => p.id === selectedStyleId) || COVER_STYLE_PRESETS[0];
    setIsGenerating(true);
    try {
      const { imageUrl } = await requestCoverImage({
        title: project.title || 'Livre sans titre',
        authorName: project.authorName || 'Auteur indépendant',
        genre: project.genre,
        mood: project.mood,
        rawIdea: project.rawIdea,
        styleLabel: preset.label,
        stylePrompt: preset.prompt,
        customNotes: customNotes.trim() || undefined,
      });

      const newCover: CoverVariant = {
        id: `cov-${Date.now()}`,
        styleLabel: `IA · ${preset.label}`,
        promptNote: customNotes.trim() || preset.description,
        imageUrl,
        createdAt: new Date().toISOString(),
        role: project.covers.length === 0 ? 'primary' : 'none',
        showSubtitle: Boolean(project.subtitle.trim()),
        typographyTheme: 'dark',
      };

      onUpdate({ covers: [newCover, ...project.covers] });
      setSelectedCoverId(newCover.id);
      setCustomNotes('');
      onNotify(`Nouvelle piste visuelle générée (${preset.label}).`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erreur lors de la génération.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRetouchCover = async (instructionOverride?: string) => {
    if (!selectedCover) return;
    const instruction = (instructionOverride ?? retouchInstruction).trim();
    if (!instruction) {
      setErrorMessage('Indiquez une consigne de retouche (ex. « enlève le sous-titre » ou « ajoute un chat roux »).');
      return;
    }

    // If user simply asks to hide/remove subtitle, apply instant typographic toggle cleanly too
    if (/enl[èe]ve.*sous[- ]?titre|sans sous[- ]?titre|supprime.*sous[- ]?titre/i.test(instruction)) {
      const updated = project.covers.map((c) =>
        c.id === selectedCover.id ? { ...c, showSubtitle: false } : c
      );
      onUpdate({ covers: updated });
      setRetouchInstruction('');
      onNotify('Sous-titre retiré de la maquette de couverture.');
      return;
    }

    setErrorMessage(null);
    setIsEditing(true);
    try {
      const { imageUrl } = await requestEditCover({
        imageSource: selectedCover.imageUrl,
        instruction,
        title: project.title || 'Livre',
      });

      const edited: CoverVariant = {
        id: `cov-edit-${Date.now()}`,
        styleLabel: `IA · ${selectedCover.styleLabel.replace(/^IA · /, '')} (retouchée)`,
        promptNote: instruction,
        imageUrl,
        createdAt: new Date().toISOString(),
        role: selectedCover.role === 'primary' ? 'primary' : 'none',
        showSubtitle: selectedCover.showSubtitle,
        typographyTheme: selectedCover.typographyTheme,
      };

      const updatedCovers = project.covers.map((c) =>
        selectedCover.role === 'primary' && c.id === selectedCover.id
          ? { ...c, role: secondaryCount < 2 ? ('secondary' as const) : ('none' as const) }
          : c
      );

      onUpdate({ covers: [edited, ...updatedCovers] });
      setSelectedCoverId(edited.id);
      setRetouchInstruction('');
      onNotify('Retouche appliquée ! La version précédente reste conservée dans la galerie.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erreur lors de la retouche.');
    } finally {
      setIsEditing(false);
    }
  };

  const handleSetRole = (coverId: string, targetRole: 'primary' | 'secondary' | 'none') => {
    if (targetRole === 'secondary') {
      const current = project.covers.find((c) => c.id === coverId);
      if (current?.role !== 'secondary' && secondaryCount >= 2) {
        onNotify('Vous pouvez retenir au maximum 2 pistes secondaires pour le dossier éditeur.');
        return;
      }
    }

    const updated = project.covers.map((c) => {
      if (c.id === coverId) return { ...c, role: targetRole };
      if (targetRole === 'primary' && c.role === 'primary') return { ...c, role: 'none' as const };
      return c;
    });
    onUpdate({ covers: updated });
    onNotify(
      targetRole === 'primary'
        ? 'Définie comme couverture principale.'
        : targetRole === 'secondary'
          ? 'Ajoutée aux pistes secondaires du dossier éditeur.'
          : 'Retirée de la sélection éditeur.'
    );
  };

  const handleUpdateSelectedMeta = (patch: Partial<CoverVariant>) => {
    if (!selectedCover) return;
    onUpdate({
      covers: project.covers.map((c) => (c.id === selectedCover.id ? { ...c, ...patch } : c)),
    });
  };

  const handleDeleteCover = (coverId: string) => {
    const remaining = project.covers.filter((c) => c.id !== coverId);
    onUpdate({ covers: remaining });
    if (selectedCoverId === coverId) {
      setSelectedCoverId(remaining[0]?.id || '');
    }
  };

  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Étape 4 sur 7 · Direction artistique
        </p>
        <h1 className="font-serif-book text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white tracking-tight text-balance">
          L’Atelier Couverture (1re de Couverture)
        </h1>
        <p className="text-slate-700 dark:text-slate-300 max-w-3xl leading-relaxed">
          Explorez plusieurs pistes visuelles contrastées à partir de l’ADN de votre livre, retouchez
          votre piste préférée par simple consigne texte, puis retenez 1 couverture principale et
          jusqu’à 2 pistes secondaires pour le dossier éditeur.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Style Generator + Iterative Retouch */}
        <div className="lg:col-span-7 space-y-6">
          <TypoCoverPanel project={project} onUse={useTypoCover} />
          {cropping && <CropDialog src={cropping.src} onCancel={() => setCropping(null)} onDone={addImported} />}
          <AiNote />

          {/* Style Generator */}
          <section className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Palette size={18} className="text-[#7a5a2c] dark:text-indigo-400" aria-hidden="true" />
              <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
                Image générée par IA, ou votre image
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Style graphique de la couverture">
              {COVER_STYLE_PRESETS.map((preset) => {
                const active = selectedStyleId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedStyleId(preset.id)}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#7a5a2c] bg-indigo-50/70 dark:bg-indigo-950/40'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <p className="font-semibold text-sm text-slate-950 dark:text-white">
                      {preset.label}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="cover-custom-notes"
                className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Éléments visuels souhaités (optionnel)
              </label>
              <input
                id="cover-custom-notes"
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Ex. Un banc sous la neige, une lanterne dorée, des oiseaux au loin..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-4 py-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleGenerateCover}
                disabled={isGenerating || !aiOk}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#4a2f1b] hover:bg-[#4a3b28] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold disabled:opacity-60 cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                ) : (
                  <ImageIcon size={18} aria-hidden="true" />
                )}
                <span>
                  {isGenerating ? 'Création de l’illustration…' : 'Générer cette piste de couverture'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Upload size={16} aria-hidden="true" />
                <span>Importer mon image</span>
              </button>
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadCoverImage}
                className="hidden"
                aria-label="Importer une image de couverture depuis cet appareil"
              />
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Les images « IA » sont générées par Gemini. Votre image importée reste sur votre appareil : vérifiez que vous en avez les droits.
            </p>
          </section>

          {errorMessage && (
            <p
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm"
            >
              {errorMessage}
            </p>
          )}

          {/* Iterative Retouch Panel */}
          {selectedCover && (
            <section className="bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Wand2 size={18} className="text-[#7a5a2c] dark:text-indigo-400" aria-hidden="true" />
                <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
                  Retouche itérative sur la piste sélectionnée
                </h2>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-2">
                <input
                  type="text"
                  value={retouchInstruction}
                  onChange={(e) => setRetouchInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleRetouchCover();
                    }
                  }}
                  placeholder="Ex. Enlève le sous-titre, ajoute une souris et des petits robots, garde une version épurée..."
                  aria-label="Consigne de retouche de couverture"
                  className="flex-1 min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-4 py-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => handleRetouchCover()}
                  disabled={isEditing || !aiOk || !retouchInstruction.trim()}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#7a5a2c] hover:bg-[#5f4521] text-white font-semibold text-sm disabled:opacity-45 cursor-pointer shrink-0"
                >
                  {isEditing ? (
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Wand2 size={16} aria-hidden="true" />
                  )}
                  <span>{isEditing ? 'Retouche…' : 'Retoucher'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {QUICK_RETOUCHES.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={isEditing || !aiOk}
                    onClick={() => handleRetouchCover(suggestion)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right: Active Book Cover Live Composition */}
        <aside className="lg:col-span-5 bg-white dark:bg-[#2a1a0f] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              Maquette 1re de couverture
            </h2>
            <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
              Format 3:4
            </span>
          </div>

          {selectedCover ? (
            <>
              {/* Realistic French Literary Cover Composition */}
              <div className="relative aspect-[3/4] w-full max-w-[340px] mx-auto rounded-lg overflow-hidden shadow-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900">
                <img
                  src={selectedCover.imageUrl}
                  alt={`Piste de couverture : ${selectedCover.styleLabel}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />

                {selectedCover.typographyTheme !== 'none' && (
                  <>
                    {/* Top Editorial Typography Band */}
                    <div
                      className={`absolute inset-x-0 top-0 p-6 text-center ${
                        selectedCover.typographyTheme === 'light'
                          ? 'bg-gradient-to-b from-black/75 via-black/40 to-transparent text-white'
                          : selectedCover.typographyTheme === 'classic'
                            ? 'bg-[#f6ecd6]/92 text-[#16181f] border-b border-slate-300/60'
                            : 'bg-gradient-to-b from-[#f6ecd6]/92 via-[#f6ecd6]/70 to-transparent text-[#16181f]'
                      }`}
                    >
                      <p className="text-[11px] uppercase tracking-[0.22em] font-semibold opacity-85">
                        {project.authorName || 'Nom de l’auteur'}
                      </p>
                      <h3 className="font-serif-book text-2xl font-bold leading-tight mt-2 text-balance">
                        {project.title || 'Titre de votre livre'}
                      </h3>
                      {selectedCover.showSubtitle && project.subtitle.trim() && (
                        <p className="font-serif-book italic text-xs mt-1.5 opacity-90">
                          {project.subtitle}
                        </p>
                      )}
                    </div>

                    {/* Bottom Publisher Imprint */}
                    <div className="absolute inset-x-0 bottom-0 p-4 text-center bg-gradient-to-t from-black/65 to-transparent">
                      <span className="text-[10px] uppercase tracking-[0.2em] text-white/95 font-semibold">
                        {project.backCover.publisherName || 'Éditions Indépendantes'}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Typography & Selection Controls */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  {selectedCover.typographyTheme !== 'none' ? (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedCover.showSubtitle}
                        onChange={(e) => handleUpdateSelectedMeta({ showSubtitle: e.target.checked })}
                        className="rounded border-slate-400"
                      />
                      <span>Afficher le sous-titre</span>
                    </label>
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Visuel complet (sans surimpression texte)
                    </span>
                  )}

                  <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Contraste du bandeau titre">
                    {(
                      [
                        { id: 'none', label: 'Image seule' },
                        { id: 'dark', label: 'Papier' },
                        { id: 'light', label: 'Sombre' },
                        { id: 'classic', label: 'Bandeau' },
                      ] as const
                    ).map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => handleUpdateSelectedMeta({ typographyTheme: theme.id })}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          selectedCover.typographyTheme === theme.id
                            ? 'bg-[#4a2f1b] text-white dark:bg-indigo-600'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {theme.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSetRole(selectedCover.id, 'primary')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      selectedCover.role === 'primary'
                        ? 'bg-amber-600 text-white'
                        : 'border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Star size={14} className={selectedCover.role === 'primary' ? 'fill-white' : ''} />
                    <span>
                      {selectedCover.role === 'primary'
                        ? 'Couverture principale'
                        : 'Choisir comme principale'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleSetRole(
                        selectedCover.id,
                        selectedCover.role === 'secondary' ? 'none' : 'secondary'
                      )
                    }
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      selectedCover.role === 'secondary'
                        ? 'bg-[#7a5a2c] text-white'
                        : 'border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Bookmark size={14} />
                    <span>
                      {selectedCover.role === 'secondary'
                        ? 'Piste secondaire retenue'
                        : `Piste secondaire (${secondaryCount}/2)`}
                    </span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="aspect-[3/4] max-w-[320px] mx-auto rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-center p-6 text-slate-500 dark:text-slate-400">
              <ImageIcon size={32} className="mb-3 opacity-60" aria-hidden="true" />
              <p className="text-sm">
                Choisissez « Utiliser cette couverture » ou importez votre image. Sans choix, l’export crée une couverture avec votre titre.
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* Gallery of Generated Cover Variants */}
      {project.covers.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif-book text-xl font-semibold text-slate-950 dark:text-white">
              Galerie de vos pistes ({project.covers.length})
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Sélection éditeur : 1 principale · {secondaryCount}/2 pistes secondaires
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {project.covers.map((cov) => {
              const isSelected = selectedCover?.id === cov.id;
              return (
                <div
                  key={cov.id}
                  className={`rounded-xl border overflow-hidden bg-white dark:bg-[#2a1a0f] transition-colors ${
                    isSelected
                      ? 'border-[#7a5a2c] ring-2 ring-[#7a5a2c]/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCoverId(cov.id)}
                    className="block w-full aspect-[3/4] overflow-hidden cursor-pointer"
                    aria-label={`Sélectionner la piste ${cov.styleLabel}`}
                  >
                    <img
                      src={cov.imageUrl}
                      alt={cov.styleLabel}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform"
                    />
                  </button>
                  <div className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {cov.styleLabel}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {cov.role === 'primary'
                            ? 'Couverture principale'
                            : cov.role === 'secondary'
                              ? 'Piste secondaire'
                              : 'Exploration'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCover(cov.id)}
                        aria-label={`Supprimer la piste ${cov.styleLabel}`}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Bottom Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Retour à la Grande Édition</span>
        </button>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#7a5a2c] hover:bg-[#5f4521] text-white font-semibold cursor-pointer"
        >
          <span>Passer à l’étape 5 : La 4e de Couverture</span>
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
