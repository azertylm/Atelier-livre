import type { BookProject } from '../types/book';
import { createSeedBookProject } from '../data/seedBook';
import { validateImportedProjects } from './bookLogic';
import { stripFakePublishing } from './manuscript';

const DB_NAME = 'atelier-livre-alphabette-db';
const DB_VERSION = 2;
const HISTORY = 'history';
const HISTORY_MAX = 10;
const HISTORY_DELAY_MS = 5 * 60 * 1000;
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
      if (!db.objectStoreNames.contains(HISTORY)) {
        db.createObjectStore(HISTORY, { keyPath: 'key', autoIncrement: true }).createIndex('bookId', 'bookId');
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

    // Anciennes sauvegardes : on retire les ISBN et prix inventés.
    projects.forEach((p) => { if (p.backCover) p.backCover = stripFakePublishing(p.backCover); });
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

export interface Snapshot {
  key?: number;
  bookId: string;
  savedAt: string;
  project: BookProject;
}

const lastSnapshot = new Map<string, number>();

export async function listSnapshots(bookId: string): Promise<Snapshot[]> {
  try {
    const db = await openDatabase();
    const rows = await new Promise<Snapshot[]>((resolve, reject) => {
      const req = db.transaction(HISTORY, 'readonly').objectStore(HISTORY).index('bookId').getAll(bookId);
      req.onsuccess = () => resolve(req.result as Snapshot[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    return [];
  }
}

/** Garde une copie datée du livre (au plus une toutes les 5 minutes, sauf si « force »), 10 au maximum. */
export async function takeSnapshot(project: BookProject, force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - (lastSnapshot.get(project.id) || 0) < HISTORY_DELAY_MS) return;
  lastSnapshot.set(project.id, now);
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HISTORY, 'readwrite');
      tx.objectStore(HISTORY).add({ bookId: project.id, savedAt: new Date(now).toISOString(), project });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    const old = (await listSnapshots(project.id)).slice(HISTORY_MAX);
    if (old.length) {
      const tx = db.transaction(HISTORY, 'readwrite');
      old.forEach((s) => tx.objectStore(HISTORY).delete(s.key!));
    }
    db.close();
  } catch {
    // L'historique est un confort : la sauvegarde principale ne dépend pas de lui.
  }
}
