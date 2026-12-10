import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BandeauSaga } from './components/BandeauSaga';
import { CleGemini } from './components/CleGemini';
import { WorkflowStepper } from './components/WorkflowStepper';
import { Step1Spark } from './components/steps/Step1Spark';
import { Step2ShortDraft } from './components/steps/Step2ShortDraft';
import { Step3LiteraryEdition } from './components/steps/Step3LiteraryEdition';
import { Step4FrontCover } from './components/steps/Step4FrontCover';
import { Step5BackCover } from './components/steps/Step5BackCover';
import { Step6BookMatter } from './components/steps/Step6BookMatter';
import { Step7Export } from './components/steps/Step7Export';
import { createBlankBookProject, createSeedBookProject } from './data/seedBook';
import type { BookProject, WorkflowStep } from './types/book';
import { computeBookStats, validateImportedProjects } from './utils/bookLogic';
import {
  exportProjectsBackupJson,
  loadAllProjects,
  saveProject,
  setActiveProjectId,
} from './utils/storage';
import { lirePassage, livreDepuisPassage, oublierPassage, tomeDeSaga } from './utils/saga';

const DARK_MODE_KEY = 'alphabette_dark_mode_v1';
const BIG_MODE_KEY = 'alphabette_big_mode_v1';

export default function App() {
  const [projects, setProjects] = useState<BookProject[]>(() => [createSeedBookProject()]);
  const [activeId, setActiveId] = useState<string>('seed-veilleurs-aube');
  const [storageReady, setStorageReady] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DARK_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [bigMode, setBigMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BIG_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [simpleMode, setSimpleMode] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3800);
  }, []);

  // Load persisted projects from IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    loadAllProjects().then(({ projects: loaded, activeId: savedActiveId }) => {
      if (!mounted) return;
      const passage = lirePassage();
      const livre = passage ? livreDepuisPassage(passage, loaded) : null;
      if (livre) {
        // Le passage n'est effacé qu'une fois le livre enregistré.
        void saveProject(livre).then(oublierPassage);
        setActiveProjectId(livre.id);
      }
      setProjects(livre ? [livre, ...loaded.filter((p) => p.id !== livre.id)] : loaded);
      setActiveId(livre ? livre.id : savedActiveId);
      setStorageReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Le bouton jour/nuit de la double barre Alphabette (data-ab-theme sur <html>) pilote aussi l'appli.
  useEffect(() => {
    const root = document.documentElement;
    const suivre = () => {
      const nuit = root.dataset.abTheme === 'nuit';
      if (root.dataset.abTheme) setDarkMode(nuit);
    };
    suivre();
    const obs = new MutationObserver(suivre);
    obs.observe(root, { attributes: true, attributeFilter: ['data-ab-theme'] });
    return () => obs.disconnect();
  }, []);

  // Sync .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(DARK_MODE_KEY, darkMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(BIG_MODE_KEY, bigMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [bigMode]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeId) || projects[0],
    [projects, activeId]
  );

  const stats = useMemo(() => computeBookStats(activeProject), [activeProject]);

  const handleUpdateProject = useCallback(
    (patch: Partial<BookProject>) => {
      setProjects((prev) =>
        prev.map((proj) => {
          if (proj.id !== activeProject.id) return proj;
          const updated: BookProject = {
            ...proj,
            ...patch,
            updatedAt: new Date().toISOString(),
          };
          void saveProject(updated);
          return updated;
        })
      );
    },
    [activeProject.id]
  );

  const handleSelectStep = useCallback(
    (step: WorkflowStep) => {
      handleUpdateProject({ currentStep: step });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [handleUpdateProject]
  );

  const handleSelectProject = useCallback((id: string) => {
    setActiveId(id);
    setActiveProjectId(id);
  }, []);

  const handleCreateProject = useCallback(() => {
    const fresh = createBlankBookProject();
    setProjects((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setActiveProjectId(fresh.id);
    void saveProject(fresh);
    notify('Nouveau projet de livre créé et sauvegardé localement.');
  }, [notify]);

  const handleExportBackup = useCallback(() => {
    exportProjectsBackupJson(projects);
    notify('Sauvegarde complète (.json) téléchargée.');
  }, [projects, notify]);

  const handleImportBackup = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          const imported = validateImportedProjects(parsed);
          if (!imported) {
            notify('Fichier JSON non reconnu comme sauvegarde Atelier Livre.');
            return;
          }
          for (const proj of imported) {
            await saveProject(proj);
          }
          setProjects((prev) => {
            const byId = new Map<string, BookProject>();
            for (const p of prev) byId.set(p.id, p);
            for (const p of imported) byId.set(p.id, p);
            return Array.from(byId.values()).sort((a, b) =>
              b.updatedAt.localeCompare(a.updatedAt)
            );
          });
          setActiveId(imported[0].id);
          setActiveProjectId(imported[0].id);
          if (imported.length === 1) {
            const first = imported[0];
            const coverCount = first.covers.length + (first.backCover.imageUrl ? 1 : 0);
            notify(
              `« ${first.title || 'Sans titre'} » importé (${first.chapters.length} chapitres, ${coverCount} visuel${coverCount > 1 ? 's' : ''}).`
            );
          } else {
            notify(`${imported.length} projets importés avec succès.`);
          }
        } catch {
          notify('Impossible de lire ce fichier de sauvegarde JSON.');
        }
      };
      reader.readAsText(file);
    },
    [notify]
  );

  const handleToggleSimpleMode = useCallback(() => {
    setSimpleMode((prev) => {
      const next = !prev;
      if (next) setBigMode(true);
      return next;
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[#f6ecd6] dark:bg-[#1a110a] text-[#2a1a0f] dark:text-[#f1e6cf]">
      {storageReady && <BandeauSaga tome={tomeDeSaga(activeProject)} />}
      <CleGemini />

      {/* 7-Step Progress Bar & Local Book Manager */}
      <WorkflowStepper
        projects={projects}
        activeProject={activeProject}
        stats={stats}
        simpleMode={simpleMode}
        onSelectStep={handleSelectStep}
        onSelectProject={handleSelectProject}
        onCreateProject={handleCreateProject}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      {/* Main Workshop Canvas — Isolated BIG mode scaling */}
      <main
        className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 ${
          bigMode ? 'atelier-big-mode' : ''
        }`}
        data-ready={storageReady ? 'true' : 'false'}
      >
        {activeProject.currentStep === 1 && (
          <Step1Spark
            project={activeProject}
            onUpdate={handleUpdateProject}
            onNextStep={() => handleSelectStep(2)}
            onNotify={notify}
          />
        )}

        {activeProject.currentStep === 2 && (
          <Step2ShortDraft
            project={activeProject}
            onUpdate={handleUpdateProject}
            onPrevStep={() => handleSelectStep(1)}
            onNextStep={() => handleSelectStep(3)}
            onNotify={notify}
          />
        )}

        {activeProject.currentStep === 3 && (
          <Step3LiteraryEdition
            project={activeProject}
            onUpdate={handleUpdateProject}
            onPrevStep={() => handleSelectStep(2)}
            onNextStep={() => handleSelectStep(4)}
            onNotify={notify}
          />
        )}

        {activeProject.currentStep === 4 && (
          <Step4FrontCover
            project={activeProject}
            onUpdate={handleUpdateProject}
            onPrevStep={() => handleSelectStep(3)}
            onNextStep={() => handleSelectStep(5)}
            onNotify={notify}
          />
        )}

        {activeProject.currentStep === 5 && (
          <Step5BackCover
            project={activeProject}
            onUpdate={handleUpdateProject}
            onPrevStep={() => handleSelectStep(4)}
            onNextStep={() => handleSelectStep(6)}
            onNotify={notify}
          />
        )}

        {activeProject.currentStep === 6 && (
          <Step6BookMatter
            project={activeProject}
            onUpdate={handleUpdateProject}
            onPrevStep={() => handleSelectStep(5)}
            onNextStep={() => handleSelectStep(7)}
          />
        )}

        {activeProject.currentStep === 7 && (
          <Step7Export
            project={activeProject}
            stats={stats}
            onUpdate={handleUpdateProject}
            onPrevStep={() => handleSelectStep(6)}
            onNotify={notify}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="no-print border-t border-slate-200 dark:border-slate-800 py-6 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
        <p>
          Atelier Livre · Sauvegarde locale automatique sur cet appareil · Sans publicité · Suite{' '}
          <a
            href="https://alphabette.fr"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-slate-900 dark:hover:text-white"
          >
            Alphabette
          </a>
        </p>
      </footer>

      {/* Accessible Live Notification Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 max-w-sm rounded-xl bg-[#4a2f1b] dark:bg-indigo-600 text-white px-4 py-3 text-sm font-medium shadow-xl border border-white/10"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
