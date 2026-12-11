/** Fonctions pures sur le manuscrit : reprise du premier jet, chapitres, ISBN, pagination, découpage. */
import type { BookProject, Chapter, FrontBackMatter } from '../types/book';

/** Compte les mots réels : un signe de ponctuation isolé (« : », « — », « ») n'est pas un mot. */
export function countWords(text: string): number {
  return (text.match(/\S+/g) || []).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
}

/** Texte d'un chapitre tel qu'il est exporté (le résumé de travail n'est jamais exporté). */
export function chapterBody(ch: Chapter): string {
  return ch.literaryText.trim() || ch.shortDraft.trim();
}

const norm = (t: string) => t.replace(/\r\n/g, '\n').trim();

export function newChapter(num: number, patch: Partial<Chapter> = {}): Chapter {
  return {
    id: `ch-${Date.now()}-${num}-${Math.random().toString(36).slice(2, 7)}`,
    title: `Chapitre ${num}`,
    summary: '',
    threadEcho: '',
    shortDraft: '',
    shortDraftValidated: false,
    literaryText: '',
    literaryValidated: false,
    sealedInPact: false,
    ...patch,
  };
}

/** À l'entrée en grande édition : copie les premiers jets validés dans les chapitres encore vides, une seule fois. */
export function adoptValidatedDrafts(chapters: Chapter[]): { chapters: Chapter[]; count: number } {
  let count = 0;
  const next = chapters.map((ch) => {
    if (ch.draftAdopted || !ch.shortDraftValidated || !ch.shortDraft.trim() || ch.literaryText.trim()) return ch;
    count++;
    return { ...ch, literaryText: ch.shortDraft, draftAdopted: true };
  });
  return { chapters: next, count };
}

/** Un texte d'édition différent du premier jet serait perdu par une reprise : il faut confirmer. */
export function wouldOverwrite(ch: Chapter): boolean {
  return Boolean(ch.literaryText.trim() && ch.shortDraft.trim() && norm(ch.literaryText) !== norm(ch.shortDraft));
}

export function resumeDraft(ch: Chapter): Chapter {
  if (!ch.shortDraft.trim()) return ch;
  return { ...ch, literaryText: ch.shortDraft, literaryValidated: false, draftAdopted: true };
}

/** Nombre de chapitres dont le texte serait imprimé deux fois (corps du livre + annexe). */
export function duplicatedChapters(chapters: Chapter[]): number {
  return chapters.filter(
    (ch) => ch.shortDraft.trim() && (!ch.literaryText.trim() || norm(ch.literaryText) === norm(ch.shortDraft))
  ).length;
}

/** Ajoute les chapitres manquants jusqu'au nombre demandé. Ne supprime jamais rien. */
export function ensureChapterCount(chapters: Chapter[], target: number): Chapter[] {
  const next = [...chapters];
  while (next.length < target) next.push(newChapter(next.length + 1));
  return next;
}

export function chapterHasText(ch: Chapter): boolean {
  return Boolean(ch.shortDraft.trim() || ch.literaryText.trim());
}

// ---------------------------------------------------------------- ISBN, prix

export function normalizeIsbn(raw: string): string {
  return raw.replace(/^\s*isbn(-1[03])?\s*:?/i, '').replace(/[\s-]/g, '').toUpperCase();
}

export function isValidIsbn(raw: string): boolean {
  const v = normalizeIsbn(raw);
  if (/^97[89]\d{10}$/.test(v)) {
    return [...v].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0) % 10 === 0;
  }
  if (/^\d{9}[\dX]$/.test(v)) {
    return [...v].reduce((s, d, i) => s + (d === 'X' ? 10 : Number(d)) * (10 - i), 0) % 11 === 0;
  }
  return false;
}

const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/** Modules (95 barres) et chiffres du code-barres EAN-13 d'un ISBN valide, sinon null. */
export function ean13(raw: string): { digits: string; modules: string } | null {
  if (!isValidIsbn(raw)) return null;
  let digits = normalizeIsbn(raw);
  if (digits.length === 10) {
    const base = `978${digits.slice(0, 9)}`;
    const sum = [...base].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
    digits = base + String((10 - (sum % 10)) % 10);
  }
  const R = EAN_L.map((p) => [...p].map((b) => (b === '1' ? '0' : '1')).join(''));
  const parity = EAN_PARITY[Number(digits[0])];
  let modules = '101';
  for (let i = 1; i <= 6; i++) {
    const d = Number(digits[i]);
    modules += parity[i - 1] === 'L' ? EAN_L[d] : [...R[d]].reverse().join('');
  }
  modules += '01010';
  for (let i = 7; i <= 12; i++) modules += R[Number(digits[i])];
  return { digits, modules: `${modules}101` };
}

const FAKE_ISBNS = ['9782000000000', '9782958412074'];
const FAKE_PRICES = ['18,00 € TTC', '18,50 € TTC'];

/** Retire les ISBN et prix inventés que les anciennes versions pré-remplissaient. */
export function stripFakePublishing<T extends { isbnPlaceholder: string; priceTtc: string }>(back: T): T {
  if (!FAKE_ISBNS.includes(normalizeIsbn(back.isbnPlaceholder || ''))) return back;
  return { ...back, isbnPlaceholder: '', priceTtc: FAKE_PRICES.includes(back.priceTtc) ? '' : back.priceTtc };
}

// ---------------------------------------------------------------- Pagination

export const PAGE_FORMATS = {
  poche: { label: 'Poche (11 × 18 cm)', width: 110, height: 180, marginX: 13, marginY: 15 },
  a5: { label: 'A5 (14,8 × 21 cm)', width: 148, height: 210, marginX: 18, marginY: 20 },
  a4: { label: 'A4 (21 × 29,7 cm)', width: 210, height: 297, marginX: 25, marginY: 25 },
} as const;
export type PageFormat = keyof typeof PAGE_FORMATS;

export function layoutOf(matter: FrontBackMatter) {
  const format: PageFormat = matter.pageFormat && matter.pageFormat in PAGE_FORMATS ? matter.pageFormat : 'a5';
  const fontSize = matter.fontSize || 11;
  const lineHeight = matter.lineHeight || 1.5;
  return { format, fontSize, lineHeight, ...PAGE_FORMATS[format] };
}

/** Lignes par page et signes par ligne, pour une police à empattements (Georgia). */
function pageCapacity(matter: FrontBackMatter) {
  const l = layoutOf(matter);
  const mm = l.fontSize * 0.3528;
  const charsPerLine = (l.width - 2 * l.marginX) / (mm * 0.47);
  const linesPerPage = Math.floor((l.height - 2 * l.marginY) / (mm * l.lineHeight));
  return { charsPerLine, linesPerPage, wordsPerPage: Math.round((charsPerLine * linesPerPage) / 6) };
}

function textLines(text: string, charsPerLine: number): number {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .reduce((n, p) => n + Math.ceil((p.length + 3) / charsPerLine) + 0.5, 0);
}

export interface PageEstimate {
  wordsPerPage: number;
  chapters: number;
  front: number;
  finalWord: number;
  appendix: number;
  total: number;
}

export function estimatePages(project: BookProject): PageEstimate {
  const { charsPerLine, linesPerPage, wordsPerPage } = pageCapacity(project.matter);
  const bodies = project.chapters.map(chapterBody);
  if (!bodies.some((b) => countWords(b) > 0)) {
    return { wordsPerPage, chapters: 0, front: 0, finalWord: 0, appendix: 0, total: 0 };
  }
  // Chaque chapitre commence sur une nouvelle page ; son titre occupe environ 7 lignes.
  const chapters = bodies.reduce((n, b) => n + Math.max(1, Math.ceil((textLines(b, charsPerLine) + 7) / linesPerPage)), 0);
  // Page de titre, mentions, sommaire, dédicace éventuelle.
  const front = 2 + Math.max(1, Math.ceil(project.chapters.length / 20)) + (project.matter.dedication.trim() ? 1 : 0);
  const finalWord = project.matter.finalWord.trim() ? 1 : 0;
  const drafts = project.chapters.filter((c) => c.shortDraft.trim());
  const appendix =
    project.matter.includeShortDraftAppendix && drafts.length
      ? Math.ceil(drafts.reduce((n, c) => n + textLines(c.shortDraft, charsPerLine) + 3, 7) / linesPerPage)
      : 0;
  return { wordsPerPage, chapters, front, finalWord, appendix, total: chapters + front + finalWord + appendix };
}

// ---------------------------------------------------------------- Import d'un manuscrit entier

export interface SplitChapter {
  title: string;
  text: string;
}

const NUMBERED_HEADING =
  /^(chapitre|chapter|partie)\s+(\d+|[ivxlc]+|premier|première|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze)\b.{0,90}$/i;
const NAMED_HEADING = /^(prologue|épilogue|epilogue|avant-propos|préface|postface)(\s*[—–:.-].{0,80})?$/i;

/** Découpe un manuscrit selon ses titres (« # Titre » ou « Chapitre 1 … »). Aucun texte n'est jeté. */
export function splitManuscript(raw: string): SplitChapter[] {
  const lines = raw.replace(/\r\n?/g, '\n').replace(/^﻿/, '').split('\n');
  const clean = (l: string) => l.trim().replace(/^\*\*(.+)\*\*$/, '$1');
  const isMarked = (l: string) => /^#{1,3}\s+\S/.test(l.trim());
  const isPlain = (l: string) => NUMBERED_HEADING.test(clean(l)) || NAMED_HEADING.test(clean(l));
  const plainCount = lines.filter(isPlain).length;
  // Des titres « Chapitre N » priment sur un unique « # Titre du livre ».
  const markedCount = lines.filter(isMarked).length;
  const isHeading = markedCount >= 2 || (markedCount === 1 && !plainCount) ? isMarked : isPlain;

  const out: SplitChapter[] = [];
  let title = '';
  let buffer: string[] = [];
  const flush = () => {
    const text = buffer.join('\n').trim();
    if (title) out.push({ title, text });
    else if (countWords(text) > 12) out.push({ title: 'Ouverture', text });
    buffer = [];
  };
  for (const line of lines) {
    if (isHeading(line)) {
      flush();
      title = clean(line.trim().replace(/^#{1,3}\s+/, '')).slice(0, 200);
    } else buffer.push(line);
  }
  flush();
  // Un « # Titre du livre » sans texte, avant le premier chapitre, n'est pas un chapitre.
  if (out.length > 1 && !out[0].text) out.shift();
  if (!out.length && raw.trim()) return [{ title: 'Chapitre 1', text: raw.trim() }];
  return out;
}

/** Fait entrer les chapitres importés : remplace les chapitres vides, ajoute après les chapitres écrits. */
export function mergeImported(existing: Chapter[], parts: SplitChapter[]): Chapter[] {
  const kept = existing.filter(chapterHasText);
  const added = parts.map((p, i) =>
    newChapter(kept.length + i + 1, {
      title: p.title,
      shortDraft: p.text,
      shortDraftValidated: Boolean(p.text),
      literaryText: p.text,
      draftAdopted: true,
    })
  );
  return [...kept, ...added];
}
