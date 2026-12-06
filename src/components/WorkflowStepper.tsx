import React, { useRef } from 'react';
import {
  BookOpen,
  Download,
  FolderPlus,
  Upload,
} from 'lucide-react';
import type { BookProject, BookStats, WorkflowStep } from '../types/book';

export const WORKFLOW_STEPS: Array<{ step: WorkflowStep; shortLabel: string; fullLabel: string }> = [
  { step: 1, shortLabel: '1. Étincelle', fullLabel: "L'Étincelle & l'Identité" },
  { step: 2, shortLabel: '2. Premier jet', fullLabel: 'Le Premier Jet' },
  { step: 3, shortLabel: '3. Grande édition', fullLabel: 'La Grande Édition' },
  { step: 4, shortLabel: '4. Couverture', fullLabel: "L'Atelier Couverture" },
  { step: 5, shortLabel: '5. 4e de couv.', fullLabel: 'La Quatrième de Couverture' },
  { step: 6, shortLabel: '6. Habillage', fullLabel: 'Habillage & Annexes' },
  { step: 7, shortLabel: '7. Export', fullLabel: 'Export & Dossier Éditeur' },
];

interface WorkflowStepperProps {
  projects: BookProject[];
  activeProject: BookProject;
  stats: BookStats;
  simpleMode: boolean;
  onSelectStep: (step: WorkflowStep) => void;
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

export const WorkflowStepper: React.FC<WorkflowStepperProps> = ({
  projects,
  activeProject,
  stats,
  simpleMode,
  onSelectStep,
  onSelectProject,
  onCreateProject,
  onExportBackup,
  onImportBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
      e.target.value = '';
    }
  };

  return (
    <section
      aria-label="Progression de l'atelier et gestion des livres"
      className="no-print border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#111827]/90"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 space-y-3">
        {/* Top row: Book project selector + clean unboxed stats + backup actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen size={18} className="text-[#3f51b5] dark:text-indigo-400 shrink-0" aria-hidden="true" />
              <label htmlFor="active-book-select" className="sr-only">
                Choisir un livre enregistré
              </label>
              <select
                id="active-book-select"
                value={activeProject.id}
                onChange={(e) => onSelectProject(e.target.value)}
                className="font-serif-book font-semibold text-base text-slate-900 dark:text-white bg-transparent border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 max-w-[230px] sm:max-w-[300px] truncate cursor-pointer"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white dark:bg-slate-900">
                    {p.title.trim() || 'Nouveau livre sans titre'}
                  </option>
                ))}
              </select>
            </div>

            {!simpleMode && (
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono-num">
                <span>{stats.chapterCount} chap.</span>
                <span aria-hidden="true">·</span>
                <span>{stats.totalBookWords.toLocaleString('fr-FR')} mots</span>
                <span aria-hidden="true">·</span>
                <span>~{stats.estimatedPages} pages</span>
                {activeProject.artisticPactMode && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans font-semibold text-amber-800 dark:text-amber-300">
                      Pacte Artistique actif
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderPlus size={14} aria-hidden="true" />
              <span>Nouveau livre</span>
            </button>

            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              title="Exporter tous vos livres en fichier de sauvegarde .json"
            >
              <Download size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Sauvegarde .json</span>
              <span className="sm:hidden">Export .json</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              title="Importer une sauvegarde .json existante"
            >
              <Upload size={14} aria-hidden="true" />
              <span>Importer</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Importer un fichier de sauvegarde JSON"
            />
          </div>
        </div>

        {/* 7-step progress bar */}
        <nav aria-label="Étapes de création du livre" className="overflow-x-auto pb-1 -mx-1 px-1">
          <ol className="flex items-center gap-1.5 min-w-max">
            {WORKFLOW_STEPS.map(({ step, shortLabel, fullLabel }) => {
              const isActive = activeProject.currentStep === step;
              const isCompleted = activeProject.currentStep > step;
              return (
                <li key={step}>
                  <button
                    type="button"
                    onClick={() => onSelectStep(step)}
                    aria-current={isActive ? 'step' : undefined}
                    title={fullLabel}
                    className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#182334] dark:bg-indigo-600 text-white shadow-sm'
                        : isCompleted
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {shortLabel}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </section>
  );
};
