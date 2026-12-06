import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { createSeedBookProject } from '../data/seedBook';
import {
  computeBookStats,
  countWords,
  escapeHtml,
  escapeXml,
  formatInlineLiteraryMarkup,
  isSafeImageSrc,
  reorderChapters,
  sanitizeFilename,
  validateImportedProjects,
} from './bookLogic';
import { buildEpubZip, resolveImageAsset } from './epubGenerator';
import { buildPrintableBookHtml, buildPublisherDossierHtml } from './dossierGenerator';

test('countWords handles French punctuation, accents, and empty strings', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   \n\t  '), 0);
  assert.equal(countWords("L'aube se lève sur Kervan."), 5);
});

test('computeBookStats calculates word counts and page estimate accurately', () => {
  const seed = createSeedBookProject();
  const stats = computeBookStats(seed);
  assert.equal(stats.chapterCount, 4);
  assert.equal(stats.shortDraftCount, 4);
  assert.equal(stats.literaryChapterCount, 2);
  assert.ok(stats.totalBookWords > 500);
  assert.ok(stats.estimatedPages >= 10);
  assert.ok(stats.backCoverWords > 60);
});

test('reorderChapters swaps chapter order without mutating input', () => {
  const seed = createSeedBookProject();
  const originalFirst = seed.chapters[0].id;
  const originalSecond = seed.chapters[1].id;
  const reordered = reorderChapters(seed.chapters, 0, 1);
  assert.equal(reordered[0].id, originalSecond);
  assert.equal(reordered[1].id, originalFirst);
  assert.equal(seed.chapters[0].id, originalFirst);
});

test('escapeXml and escapeHtml sanitize dangerous markup characters', () => {
  assert.equal(escapeXml('<script>&"test\'</script>'), '&lt;script&gt;&amp;&quot;test&apos;&lt;/script&gt;');
  assert.equal(escapeHtml('<img onerror="x">'), '&lt;img onerror=&quot;x&quot;&gt;');
});

test('sanitizeFilename normalizes accented French titles', () => {
  assert.equal(sanitizeFilename("Les Veilleurs de l'Aube — Édition Finale!"), 'les-veilleurs-de-l-aube-edition-finale');
  assert.equal(sanitizeFilename('   '), 'mon-livre');
});

test('validateImportedProjects accepts valid backup and rejects invalid payloads', () => {
  const seed = createSeedBookProject();
  const validated = validateImportedProjects({ projects: [seed] });
  assert.ok(validated);
  assert.equal(validated.length, 1);
  assert.equal(validated[0].title, seed.title);
  assert.equal(validateImportedProjects({ bogus: true }), null);
  assert.equal(validateImportedProjects([]), null);
});

test('buildEpubZip generates spec-compliant EPUB 3 structure with uncompressed mimetype first', async () => {
  const seed = createSeedBookProject();
  const fakePng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const zip = buildEpubZip(seed, {
    frontCover: { bytes: fakePng, mediaType: 'image/png', extension: 'png' },
    backCover: { bytes: fakePng, mediaType: 'image/png', extension: 'png' },
  });

  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  // Verify uncompressed mimetype appears near start of ZIP archive (EPUB spec requirement)
  const headerAscii = buffer.subarray(0, 100).toString('ascii');
  assert.ok(headerAscii.includes('mimetypeapplication/epub+zip'));

  const reloaded = await JSZip.loadAsync(buffer);
  const paths = Object.keys(reloaded.files);
  assert.ok(paths.includes('mimetype'));
  assert.ok(paths.includes('META-INF/container.xml'));
  assert.ok(paths.includes('OEBPS/content.opf'));
  assert.ok(paths.includes('OEBPS/nav.xhtml'));
  assert.ok(paths.includes('OEBPS/toc.ncx'));
  assert.ok(paths.includes('OEBPS/styles/book.css'));
  assert.ok(paths.includes('OEBPS/cover.xhtml'));
  assert.ok(paths.includes('OEBPS/titlepage.xhtml'));
  assert.ok(paths.includes('OEBPS/dedication.xhtml'));
  assert.ok(paths.includes('OEBPS/copyright.xhtml'));
  assert.ok(paths.includes('OEBPS/chapter-01.xhtml'));
  assert.ok(paths.includes('OEBPS/epilogue.xhtml'));
  assert.ok(paths.includes('OEBPS/appendix.xhtml'));
  assert.ok(paths.includes('OEBPS/backcover.xhtml'));

  const opf = await reloaded.file('OEBPS/content.opf')!.async('string');
  assert.ok(opf.includes('version="3.0"'));
  assert.ok(opf.includes('<dc:language>fr</dc:language>'));
  assert.ok(opf.includes('properties="cover-image"'));
});

test('dossier and printable book HTML escape injected HTML safely', async () => {
  const seed = createSeedBookProject();
  seed.title = 'Livre <script>alert(1)</script>';
  const dossierHtml = await buildPublisherDossierHtml(seed);
  const bookHtml = await buildPrintableBookHtml(seed);
  assert.ok(!dossierHtml.includes('<script>alert(1)</script>'));
  assert.ok(!bookHtml.includes('<script>alert(1)</script>'));
  assert.ok(dossierHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('isSafeImageSrc permits sanitized SVG data URLs and blocks unsafe schemes', () => {
  const svgB64 = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>').toString('base64');
  assert.equal(isSafeImageSrc(`data:image/svg+xml;base64,${svgB64}`), true);
  assert.equal(isSafeImageSrc('/src/assets/images/cover_aube_aquarelle_1796551256327.jpg'), true);
  assert.equal(isSafeImageSrc('javascript:alert(1)'), false);
  assert.equal(isSafeImageSrc('data:text/html;base64,PHNjcmlwdD4='), false);
});

test('formatInlineLiteraryMarkup converts **bold** and *italic* safely after escaping', () => {
  const escaped = escapeXml('Il regarde **la Lune** et *respire* <script>alert(1)</script>.');
  const formatted = formatInlineLiteraryMarkup(escaped);
  assert.equal(
    formatted,
    'Il regarde <strong>la Lune</strong> et <em>respire</em> &lt;script&gt;alert(1)&lt;/script&gt;.'
  );
  assert.ok(!formatted.includes('<script>'));
});

test('imports real French Atelier Livre IA v1.0 JSON file with chapters, Base64 covers, and builds valid EPUB 3', async () => {
  const jsonPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/Le_Miracle_du_Caillou_Bleu_Valentin_Richaud_b76f57b6.json'
  );
  const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
  const imported = validateImportedProjects(raw);
  assert.ok(imported, 'French Atelier Livre JSON must be recognized and imported');
  assert.equal(imported.length, 1);

  const book = imported[0];
  assert.equal(book.title, 'Le Miracle du Caillou Bleu');
  assert.equal(book.authorName, 'Valentin Richaud');
  assert.equal(book.artisticPactMode, true);
  assert.equal(book.currentStep, 7);
  assert.equal(book.chapters.length, 6);
  assert.equal(book.matter.includeShortDraftAppendix, true);
  assert.ok(book.matter.finalWord.length > 20);
  assert.ok(book.matter.legalNotice.length > 20);
  assert.ok(!book.matter.epigraph.startsWith('«'), 'Epigraph should not have double guillemets');

  const stats = computeBookStats(book);
  assert.ok(stats.literaryWords > 11500, `Expected >11500 literary words, got ${stats.literaryWords}`);
  assert.ok(stats.shortDraftWords > 4000, `Expected >4000 short words, got ${stats.shortDraftWords}`);

  assert.equal(book.covers.length, 3);
  assert.equal(book.covers.filter((c) => c.role === 'primary').length, 1);
  assert.equal(book.covers.filter((c) => c.role === 'secondary').length, 2);
  assert.ok(book.backCover.imageUrl.startsWith('data:image/jpeg;base64,'));
  assert.ok(book.backCover.blurbText.length > 100);

  const primaryCover = book.covers.find((c) => c.role === 'primary')!;
  const frontAsset = await resolveImageAsset(primaryCover.imageUrl);
  const backAsset = await resolveImageAsset(book.backCover.imageUrl);
  assert.ok(frontAsset && frontAsset.bytes.length > 10000);
  assert.equal(frontAsset.mediaType, 'image/jpeg');
  assert.ok(backAsset && backAsset.bytes.length > 10000);
  assert.equal(backAsset.mediaType, 'image/jpeg');

  const zip = buildEpubZip(book, { frontCover: frontAsset, backCover: backAsset });
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  const reloaded = await JSZip.loadAsync(buffer);
  const paths = Object.keys(reloaded.files);
  assert.ok(paths.includes('OEBPS/images/cover.jpg'));
  assert.ok(paths.includes('OEBPS/images/backcover.jpg'));
  assert.ok(paths.includes('OEBPS/chapter-06.xhtml'));
  assert.ok(paths.includes('OEBPS/epilogue.xhtml'));
  assert.ok(paths.includes('OEBPS/appendix.xhtml'));

  const ch1Xml = await reloaded.file('OEBPS/chapter-01.xhtml')!.async('string');
  assert.ok(ch1Xml.includes('<p class="scene-break">* * *</p>'), 'Expected scene break in chapter 1 EPUB');
  assert.ok(ch1Xml.includes('<strong>') || ch1Xml.includes('<em>'), 'Expected inline literary emphasis in chapter 1 EPUB');

  const printableHtml = await buildPrintableBookHtml(book);
  assert.ok(printableHtml.includes('<p class="scene-break">* * *</p>'));
  assert.ok(printableHtml.includes('data:image/jpeg;base64,'));
});
