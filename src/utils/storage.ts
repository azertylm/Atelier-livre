import type { BookProject } from '../types/book';
import { createSeedBookProject } from '../data/seedBook';
import { validateImportedProjects } from './bookLogic';

const DB_NAME = 'atelier-livre-alphabette-db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';
const ACTIVE_PROJECT_KEY = 'atelier_livre_active_project_id';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB open error'));
  });
}

export async function loadAllProjects(): Promise<{ projects: BookProject[]; activeId: string }> {
  try {
    const db = await openDatabase();
    const projects = await new Promise<BookProject[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as BookProject[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (projects.length === 0) {
      const seed = createSeedBookProject();
      await saveProject(seed);
      localStorage.setItem(ACTIVE_PROJECT_KEY, seed.id);
      return { projects: [seed], activeId: seed.id };
    }

    projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const storedActive = localStorage.getItem(ACTIVE_PROJECT_KEY);
    const activeId =
      storedActive && projects.some((p) => p.id === storedActive) ? storedActive : projects[0].id;
    return { projects, activeId };
  } catch {
    // Graceful fallback to localStorage if IndexedDB is blocked
    try {
      const raw = localStorage.getItem('atelier_livre_fallback_projects');
      if (raw) {
        const parsed = validateImportedProjects(JSON.parse(raw));
        if (parsed && parsed.length > 0) {
          const storedActive = localStorage.getItem(ACTIVE_PROJECT_KEY);
          const activeId =
            storedActive && parsed.some((p) => p.id === storedActive) ? storedActive : parsed[0].id;
          return { projects: parsed, activeId };
        }
      }
    } catch {
      // ignore
    }
    const seed = createSeedBookProject();
    return { projects: [seed], activeId: seed.id };
  }
}

export async function saveProject(project: BookProject): Promise<void> {
  const updated: BookProject = { ...project, updatedAt: new Date().toISOString() };
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(updated);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      const existing = localStorage.getItem('atelier_livre_fallback_projects');
      const parsed = existing ? (JSON.parse(existing) as BookProject[]) : [];
      const next = [updated, ...parsed.filter((p) => p.id !== updated.id)];
      localStorage.setItem('atelier_livre_fallback_projects', JSON.stringify(next));
    } catch {
      // quota exceeded fallback ignored safely
    }
  }
}

export async function deleteProjectById(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export function setActiveProjectId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, id);
  } catch {
    // ignore
  }
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export function exportProjectsBackupJson(projects: BookProject[]): void {
  const payload = {
    app: 'Atelier Livre — Alphabette',
    version: 1,
    exportedAt: new Date().toISOString(),
    projects,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerFileDownload(blob, `atelier-livre-sauvegarde-${dateTag}.json`);
}
