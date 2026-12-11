import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlankBookProject } from '../data/seedBook';
import { computeBookStats, validateImportedProjects } from './bookLogic';
import { buildDocxZip } from './docxGenerator';
import { buildPrintableBookHtml, buildPublisherDossierHtml } from './dossierGenerator';
import { buildEpubZip } from './epubGenerator';
import {
  adoptValidatedDrafts, countWords, ean13, ensureChapterCount, isValidIsbn, mergeImported,
  newChapter, splitManuscript, stripFakePublishing, wouldOverwrite,
} from './manuscript';
import { speechChunks } from './speech';
import { exportCover, refreshTypoCovers, makeTypoCover, DEFAULT_TYPO } from './typoCover';

const words = (n: number, w = 'porte') => Array.from({ length: n }, () => w).join(' ');

test('les premiers jets validés sont repris une seule fois, sans rien écraser', () => {
  const drafts = [1, 2, 3, 4, 5, 6].map((i) => newChapter(i, { shortDraft: `Jet ${i}`, shortDraftValidated: true }));
  drafts[5] = { ...drafts[5], literaryText: 'Déjà retravaillé' };
  const first = adoptValidatedDrafts(drafts);
  assert.equal(first.count, 5);
  assert.equal(first.chapters[0].literaryText, 'Jet 1');
  assert.equal(first.chapters[5].literaryText, 'Déjà retravaillé');
  assert.ok(wouldOverwrite(first.chapters[5]));
  assert.equal(adoptValidatedDrafts(first.chapters.map((c) => ({ ...c, literaryText: '' }))).count, 1);
});

test('compteurs exacts : livre vide, 150 mots, sans annexe ni 4e', async () => {
  const book = createBlankBookProject();
  assert.equal(computeBookStats(book).totalBookWords, 0);
  assert.equal(computeBookStats(book).estimatedPages, 0);
  assert.equal(countWords('Il dit : « Viens ! » — puis rien…'), 5);
  book.chapters = [newChapter(1, { shortDraft: words(150), literaryText: words(150) })];
  book.matter.includeShortDraftAppendix = true;
  book.backCover.blurbText = words(50);
  const stats = computeBookStats(book);
  assert.equal(stats.totalBookWords, 150);
  assert.equal(stats.appendixWords, 150);
  assert.equal(stats.backCoverWords, 50);
  assert.ok(stats.estimatedPages <= 6, String(stats.estimatedPages));
  assert.ok((await buildPublisherDossierHtml(book)).includes('150 mots'));
});

test('le résumé de travail n’est jamais exporté', async () => {
  const book = createBlankBookProject();
  book.chapters = [newChapter(1, { summary: 'NOTE SECRETE' })];
  assert.ok(!(await buildPrintableBookHtml(book)).includes('NOTE SECRETE'));
});

test('ISBN et prix : vides par défaut, code-barres seulement si valide', async () => {
  const book = createBlankBookProject();
  assert.equal(book.backCover.isbnPlaceholder, '');
  assert.equal(book.backCover.priceTtc, '');
  assert.equal(isValidIsbn('978-2-000000-00-0'), false);
  assert.ok(isValidIsbn('978-2-070-36822-8'));
  assert.equal(ean13('978-2-070-36822-8')!.modules.length, 95);
  assert.equal(ean13('978-2-070-36822-8')!.digits, '9782070368228');
  assert.equal(ean13('123'), null);
  assert.deepEqual(stripFakePublishing({ isbnPlaceholder: '978-2-000000-00-0', priceTtc: '18,00 € TTC' }), { isbnPlaceholder: '', priceTtc: '' });
  const zip = buildEpubZip(book);
  const back = await zip.file('OEBPS/backcover.xhtml')!.async('string');
  assert.ok(!back.includes('ISBN') && !back.includes('€'));
});

test('découpage d’un manuscrit de 6 chapitres et 11 750 mots', () => {
  const text = 'Attendre à la porte\n\n' + [1, 2, 3, 4, 5, 6].map((i) => `Chapitre ${i} — Titre ${i}\n\n${words(i === 6 ? 1955 : 1959)}`).join('\n\n');
  const parts = splitManuscript(text);
  assert.equal(parts.length, 6);
  assert.equal(parts.reduce((n, p) => n + countWords(p.text), 0), 11750);
  const book = createBlankBookProject();
  book.chapters = mergeImported(book.chapters, parts);
  assert.equal(book.chapters.length, 6);
  const stats = computeBookStats(book);
  assert.equal(stats.totalBookWords, 11750);
  assert.equal(splitManuscript('# Mon livre\n\n## Un\nA\n\n## Deux\nB').length, 2);
  assert.equal(splitManuscript('Partie de chez lui, elle marcha.').length, 1);
});

test('créer les chapitres ne supprime rien', () => {
  const one = [newChapter(1, { shortDraft: 'texte' })];
  assert.equal(ensureChapterCount(one, 6).length, 6);
  assert.equal(ensureChapterCount(ensureChapterCount(one, 6), 3).length, 6);
});

test('couverture typographique : par défaut à l’export, mise à jour avec le titre, langue dans l’EPUB', async () => {
  const book = createBlankBookProject();
  book.title = 'Attendre à la porte';
  assert.ok(exportCover(book).imageUrl.startsWith('data:image/svg+xml;base64,'));
  book.covers = [makeTypoCover(book, DEFAULT_TYPO)];
  const renamed = refreshTypoCovers({ ...book, title: 'Autre titre' });
  assert.notEqual(renamed.covers[0].imageUrl, book.covers[0].imageUrl);
  book.language = 'es';
  assert.ok((await buildEpubZip(book).file('OEBPS/content.opf')!.async('string')).includes('<dc:language>es</dc:language>'));
});

test('sauvegarde : aller-retour complet', () => {
  const book = createBlankBookProject();
  book.title = 'T';
  book.covers = [makeTypoCover(book, DEFAULT_TYPO)];
  book.matter = { ...book.matter, pageFormat: 'poche', fontSize: 12, dedication: 'À toi' };
  const [back] = validateImportedProjects(JSON.parse(JSON.stringify({ projects: [book] })))!;
  assert.deepEqual(back.matter, { ...book.matter, lineHeight: 1.5 });
  assert.deepEqual(back.covers, book.covers);
});

test('docx et découpe de la voix', async () => {
  const book = createBlankBookProject();
  book.chapters = [newChapter(1, { literaryText: 'Bonjour <ami>.' })];
  assert.ok((await buildDocxZip(book).file('word/document.xml')!.async('string')).includes('Bonjour &lt;ami&gt;.'));
  const chunks = speechChunks(Array(40).fill('Une phrase assez simple.').join(' '));
  assert.ok(chunks.length > 2 && chunks.every((c) => c.length <= 300));
});
