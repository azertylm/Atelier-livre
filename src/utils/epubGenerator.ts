import JSZip from 'jszip';
import type { BookProject } from '../types/book';
import {
  escapeXml,
  formatInlineLiteraryMarkup,
  isSafeImageSrc,
  sanitizeFilename,
  splitParagraphs,
} from './bookLogic';
import { chapterBody, isValidIsbn } from './manuscript';
import { exportCover } from './typoCover';

export interface ResolvedBinaryAsset {
  bytes: Uint8Array;
  mediaType: string;
  extension: string;
}

export interface EpubAssets {
  frontCover?: ResolvedBinaryAsset;
  backCover?: ResolvedBinaryAsset;
}

function base64ToUint8Array(base64: string): Uint8Array {
  if (typeof atob === 'function') {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(base64, 'base64'));
}

async function rasterizeSvgDataUrlToPng(svgDataUrl: string): Promise<ResolvedBinaryAsset | undefined> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return undefined;
  return await new Promise<ResolvedBinaryAsset | undefined>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 900;
        canvas.height = 1200;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(undefined);
          return;
        }
        ctx.fillStyle = '#f6ecd6';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngDataUrl = canvas.toDataURL('image/png');
        const base64 = pngDataUrl.split(',')[1];
        if (!base64) {
          resolve(undefined);
          return;
        }
        resolve({
          bytes: base64ToUint8Array(base64),
          mediaType: 'image/png',
          extension: 'png',
        });
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = svgDataUrl;
  });
}

export async function resolveImageAsset(src: string): Promise<ResolvedBinaryAsset | undefined> {
  if (!isSafeImageSrc(src)) return undefined;

  const svgPrefix = src.match(/^data:image\/svg\+xml;base64,/i);
  if (svgPrefix) {
    const rasterized = await rasterizeSvgDataUrlToPng(src);
    if (rasterized) return rasterized;
    const base64Payload = src.slice(svgPrefix[0].length).replace(/\s+/g, '');
    return {
      bytes: base64ToUint8Array(base64Payload),
      mediaType: 'image/svg+xml',
      extension: 'svg',
    };
  }

  const dataPrefix = src.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,/i);
  if (dataPrefix) {
    const rawMime = dataPrefix[1].toLowerCase();
    const mediaType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const extension = mediaType === 'image/png' ? 'png' : mediaType === 'image/webp' ? 'webp' : 'jpg';
    const base64Payload = src.slice(dataPrefix[0].length).replace(/\s+/g, '');
    const bytes = base64ToUint8Array(base64Payload);
    return { bytes, mediaType, extension };
  }

  if (typeof fetch === 'function') {
    try {
      const response = await fetch(src);
      if (!response.ok) return undefined;
      const contentType = response.headers.get('content-type') || 'image/jpeg';
      const mediaType = contentType.includes('png')
        ? 'image/png'
        : contentType.includes('webp')
          ? 'image/webp'
          : 'image/jpeg';
      const extension = mediaType === 'image/png' ? 'png' : mediaType === 'image/webp' ? 'webp' : 'jpg';
      const arrayBuffer = await response.arrayBuffer();
      return { bytes: new Uint8Array(arrayBuffer), mediaType, extension };
    } catch {
      return undefined;
    }
  }

  return undefined;
}

function xhtmlDocument(title: string, bodyContent: string, extraBodyClass = '', lang = 'fr'): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="styles/book.css" />
</head>
<body${extraBodyClass ? ` class="${escapeXml(extraBodyClass)}"` : ''}>
${bodyContent}
</body>
</html>`;
}

const LITERARY_EPUB_CSS = `
@charset "UTF-8";

body {
  font-family: Georgia, "Times New Roman", serif;
  line-height: 1.68;
  color: #1a1c20;
  margin: 5% 7%;
  text-align: justify;
  hyphens: auto;
}

h1, h2, h3 {
  font-family: Georgia, "Times New Roman", serif;
  font-weight: normal;
  text-align: center;
  line-height: 1.25;
  page-break-after: avoid;
}

.book-cover-page {
  margin: 0;
  padding: 0;
  text-align: center;
}

.book-cover-page img {
  max-width: 100%;
  max-height: 98vh;
  height: auto;
  display: block;
  margin: 0 auto;
}

.title-page {
  text-align: center;
  margin-top: 14%;
}

.title-page .author {
  font-size: 1.15em;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin-bottom: 2.2em;
  color: #444b55;
}

.title-page h1 {
  font-size: 2.2em;
  margin: 0 0 0.45em 0;
  color: #111318;
}

.title-page .subtitle {
  font-size: 1.15em;
  font-style: italic;
  color: #4b5563;
  margin: 0 0 2.5em 0;
}

.title-page .epigraph {
  margin: 3em auto 0 auto;
  max-width: 78%;
  font-style: italic;
  color: #374151;
  font-size: 0.96em;
  text-align: center;
}

.title-page .epigraph-author {
  margin-top: 0.5em;
  font-style: normal;
  font-size: 0.85em;
  letter-spacing: 0.06em;
  color: #6b7280;
}

.title-page .date-line {
  margin-top: 4em;
  font-size: 0.9em;
  color: #6b7280;
  letter-spacing: 0.08em;
}

.dedication-page {
  margin-top: 28%;
  text-align: right;
  font-style: italic;
  font-size: 1.08em;
  color: #2d3440;
}

.copyright-page {
  margin-top: 55%;
  font-size: 0.84em;
  line-height: 1.55;
  color: #4b5563;
  text-align: left;
}

.chapter-header {
  margin-top: 10%;
  margin-bottom: 2.4em;
  text-align: center;
}

.chapter-number {
  font-size: 0.82em;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #7d6c52;
  margin-bottom: 0.6em;
}

.chapter-title {
  font-size: 1.65em;
  color: #111318;
  margin: 0;
}

.chapter-ornament {
  margin: 1.1em auto 0 auto;
  width: 3em;
  border-top: 1px solid #d6c5a3;
}

p.prose {
  margin: 0 0 0.7em 0;
  text-indent: 1.4em;
}

p.prose.first {
  text-indent: 0;
}

p.scene-break {
  text-align: center;
  text-indent: 0;
  margin: 1.4em 0;
  letter-spacing: 0.3em;
  color: #7d6c52;
}

.final-word-page {
  margin-top: 22%;
  text-align: center;
}

.final-word-page p {
  font-style: italic;
  font-size: 1.12em;
  max-width: 82%;
  margin: 1.5em auto;
  text-align: center;
  text-indent: 0;
}

.appendix-section {
  margin-top: 2em;
  margin-bottom: 2.4em;
}

.appendix-section h2 {
  text-align: left;
  font-size: 1.2em;
  margin-bottom: 0.8em;
}

.toc-list {
  list-style: none;
  padding: 0;
  margin: 2em 0;
}

.toc-list li {
  margin: 0.75em 0;
  text-align: left;
}

.toc-list a {
  color: #1e293b;
  text-decoration: none;
  border-bottom: 1px dotted #94a3b8;
}

.back-cover-page {
  text-align: left;
}

.back-cover-art {
  text-align: center;
  margin-bottom: 1.5em;
}

.back-cover-art img {
  max-width: 65%;
  height: auto;
}

.back-cover-bio {
  margin-top: 2em;
  padding-top: 1em;
  border-top: 1px solid #d6c5a3;
  font-size: 0.9em;
  color: #5f4f38;
}

.back-cover-meta {
  margin-top: 1.8em;
  font-size: 0.82em;
  color: #7d6c52;
  display: flex;
  justify-content: space-between;
}
`;

function renderLiteraryParagraphsXml(text: string): string {
  const paragraphs = splitParagraphs(text);
  if (paragraphs.length === 0) return '';
  let nextIsFirst = true;
  return paragraphs
    .map((p) => {
      const trimmed = p.trim();
      if (/^(\*\s*){3,}$/.test(trimmed) || /^[-—–]{3,}$/.test(trimmed)) {
        nextIsFirst = true;
        return `<p class="scene-break">* * *</p>`;
      }
      const cls = nextIsFirst ? 'prose first' : 'prose';
      nextIsFirst = false;
      return `<p class="${cls}">${formatInlineLiteraryMarkup(escapeXml(trimmed))}</p>`;
    })
    .join('\n  ');
}

export function buildEpubZip(project: BookProject, assets: EpubAssets = {}): JSZip {
  const zip = new JSZip();
  const lang = /^[a-z]{2}$/.test(project.language || '') ? project.language! : 'fr';

  // 1. Mandatory uncompressed mimetype as very first entry
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  // 2. META-INF/container.xml
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  // 3. CSS
  zip.file('OEBPS/styles/book.css', LITERARY_EPUB_CSS.trim());

  const bookTitle = project.title.trim() || 'Livre sans titre';
  const authorName = project.authorName.trim() || 'Auteur indépendant';
  const bookUid = `urn:uuid:atelier-livre-${sanitizeFilename(project.id, 'oeuvre')}`;
  const modifiedIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  interface SpineItem {
    id: string;
    href: string;
    label: string;
    inToc: boolean;
  }

  const manifestEntries: string[] = [
    `<item id="css" href="styles/book.css" media-type="text/css"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
  ];
  const spineItems: SpineItem[] = [];

  // Optional Front Cover
  if (assets.frontCover) {
    const coverHref = `images/cover.${assets.frontCover.extension}`;
    zip.file(`OEBPS/${coverHref}`, assets.frontCover.bytes);
    manifestEntries.push(
      `<item id="cover-image" href="${coverHref}" media-type="${assets.frontCover.mediaType}" properties="cover-image"/>`
    );
    zip.file(
      'OEBPS/cover.xhtml',
      xhtmlDocument(
        `Couverture — ${bookTitle}`,
        `<section class="book-cover-page" epub:type="cover">
  <img src="${coverHref}" alt="Couverture de ${escapeXml(bookTitle)}" />
</section>`,
        'book-cover-page'
      )
    );
    manifestEntries.push(`<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`);
    spineItems.push({ id: 'cover', href: 'cover.xhtml', label: 'Couverture', inToc: false });
  }

  // Title Page (Page de garde)
  const titlePageHtml = `<section class="title-page" epub:type="titlepage">
  <p class="author">${escapeXml(authorName)}</p>
  <h1>${escapeXml(bookTitle)}</h1>
  ${
    project.matter.showSubtitleOnTitlePage && project.subtitle.trim()
      ? `<p class="subtitle">${escapeXml(project.subtitle.trim())}</p>`
      : ''
  }
  ${
    project.matter.epigraph.trim()
      ? `<blockquote class="epigraph">« ${escapeXml(project.matter.epigraph.trim())} »${
          project.matter.epigraphAuthor.trim()
            ? `<div class="epigraph-author">— ${escapeXml(project.matter.epigraphAuthor.trim())}</div>`
            : ''
        }</blockquote>`
      : ''
  }
  ${
    project.matter.publicationDate.trim()
      ? `<p class="date-line">${escapeXml(project.matter.publicationDate.trim())}</p>`
      : ''
  }
</section>`;
  zip.file('OEBPS/titlepage.xhtml', xhtmlDocument(bookTitle, titlePageHtml));
  manifestEntries.push(`<item id="titlepage" href="titlepage.xhtml" media-type="application/xhtml+xml"/>`);
  spineItems.push({ id: 'titlepage', href: 'titlepage.xhtml', label: 'Page de titre', inToc: true });

  // Dedication (optional)
  if (project.matter.dedication.trim()) {
    zip.file(
      'OEBPS/dedication.xhtml',
      xhtmlDocument(
        'Dédicace',
        `<section class="dedication-page" epub:type="dedication">
  <p>${escapeXml(project.matter.dedication.trim())}</p>
</section>`
      )
    );
    manifestEntries.push(`<item id="dedication" href="dedication.xhtml" media-type="application/xhtml+xml"/>`);
    spineItems.push({ id: 'dedication', href: 'dedication.xhtml', label: 'Dédicace', inToc: true });
  }

  // Copyright / Legal Notice
  const legalText =
    project.matter.legalNotice.trim() ||
    `© ${new Date().getFullYear()} ${authorName}. Tous droits réservés.`;
  zip.file(
    'OEBPS/copyright.xhtml',
    xhtmlDocument(
      'Mentions légales',
      `<section class="copyright-page" epub:type="copyright-page">
  <p><strong>${escapeXml(bookTitle)}</strong></p>
  <p>${escapeXml(authorName)}</p>
  <p>${escapeXml(legalText)}</p>
  ${
    isValidIsbn(project.backCover.isbnPlaceholder)
      ? `<p>ISBN : ${escapeXml(project.backCover.isbnPlaceholder.trim())}</p>`
      : ''
  }
</section>`
    )
  );
  manifestEntries.push(`<item id="copyright" href="copyright.xhtml" media-type="application/xhtml+xml"/>`);
  spineItems.push({ id: 'copyright', href: 'copyright.xhtml', label: 'Mentions légales', inToc: false });

  // Table of Contents in spine so readers can click directly
  spineItems.push({ id: 'nav', href: 'nav.xhtml', label: 'Sommaire', inToc: false });

  // Chapters
  project.chapters.forEach((chapter, index) => {
    const num = String(index + 1).padStart(2, '0');
    const id = `chapter-${num}`;
    const href = `${id}.xhtml`;
    const bodyText = chapterBody(chapter);
    const rendered = renderLiteraryParagraphsXml(bodyText);
    const paragraphsHtml = rendered || `<p class="prose first"><em>Chapitre en cours d'écriture.</em></p>`;

    const chHtml = `<section epub:type="chapter">
  <header class="chapter-header">
    <p class="chapter-number">Chapitre ${index + 1}</p>
    <h1 class="chapter-title">${escapeXml(chapter.title || `Chapitre ${index + 1}`)}</h1>
    <div class="chapter-ornament"></div>
  </header>
  ${paragraphsHtml}
</section>`;

    zip.file(`OEBPS/${href}`, xhtmlDocument(chapter.title || `Chapitre ${index + 1}`, chHtml, '', lang));
    manifestEntries.push(`<item id="${id}" href="${href}" media-type="application/xhtml+xml"/>`);
    spineItems.push({
      id,
      href,
      label: `Chapitre ${index + 1} — ${chapter.title || 'Sans titre'}`,
      inToc: true,
    });
  });

  // Mot de la fin (optional dedicated page)
  if (project.matter.finalWord.trim()) {
    const finalParagraphs = splitParagraphs(project.matter.finalWord)
      .map((p) => `<p>${formatInlineLiteraryMarkup(escapeXml(p))}</p>`)
      .join('\n  ');
    zip.file(
      'OEBPS/epilogue.xhtml',
      xhtmlDocument(
        'Mot de la fin',
        `<section class="final-word-page" epub:type="afterword">
  <p class="chapter-number">Mot de la fin</p>
  <div class="chapter-ornament"></div>
  ${finalParagraphs}
</section>`
      )
    );
    manifestEntries.push(`<item id="epilogue" href="epilogue.xhtml" media-type="application/xhtml+xml"/>`);
    spineItems.push({ id: 'epilogue', href: 'epilogue.xhtml', label: 'Mot de la fin', inToc: true });
  }

  // Optional Appendix: Original Short Draft from Step 2
  const chaptersWithShortDraft = project.chapters.filter((ch) => ch.shortDraft.trim().length > 0);
  if (project.matter.includeShortDraftAppendix && chaptersWithShortDraft.length > 0) {
    const sectionsHtml = project.chapters
      .map((ch, idx) => {
        if (!ch.shortDraft.trim()) return '';
        const paras = renderLiteraryParagraphsXml(ch.shortDraft);
        return `<div class="appendix-section">
    <h2>${idx + 1}. ${escapeXml(ch.title)}</h2>
    ${paras}
  </div>`;
      })
      .filter(Boolean)
      .join('\n');

    zip.file(
      'OEBPS/appendix.xhtml',
      xhtmlDocument(
        'Annexe — Version courte originale',
        `<section epub:type="appendix">
  <header class="chapter-header">
    <p class="chapter-number">Annexe</p>
    <h1 class="chapter-title">Version courte originale</h1>
    <div class="chapter-ornament"></div>
  </header>
  ${sectionsHtml}
</section>`
      )
    );
    manifestEntries.push(`<item id="appendix" href="appendix.xhtml" media-type="application/xhtml+xml"/>`);
    spineItems.push({
      id: 'appendix',
      href: 'appendix.xhtml',
      label: 'Annexe — Version courte originale',
      inToc: true,
    });
  }

  // Back Cover (Quatrième de couverture)
  let backImgTag = '';
  if (assets.backCover) {
    const backHref = `images/backcover.${assets.backCover.extension}`;
    zip.file(`OEBPS/${backHref}`, assets.backCover.bytes);
    manifestEntries.push(
      `<item id="backcover-image" href="${backHref}" media-type="${assets.backCover.mediaType}"/>`
    );
    backImgTag = `<div class="back-cover-art"><img src="${backHref}" alt="Visuel de quatrième de couverture" /></div>`;
  }

  const blurbParas = splitParagraphs(project.backCover.blurbText)
    .map((p) => `<p class="prose first">${formatInlineLiteraryMarkup(escapeXml(p))}</p>`)
    .join('\n  ');
  zip.file(
    'OEBPS/backcover.xhtml',
    xhtmlDocument(
      'Quatrième de couverture',
      `<section class="back-cover-page" epub:type="backmatter">
  <header class="chapter-header">
    <p class="chapter-number">Quatrième de couverture</p>
    <h1 class="chapter-title">${escapeXml(bookTitle)}</h1>
    <div class="chapter-ornament"></div>
  </header>
  ${backImgTag}
  ${blurbParas || '<p class="prose first"><em>Quatrième de couverture à compléter.</em></p>'}
  ${
    project.backCover.authorBio.trim()
      ? `<div class="back-cover-bio"><p>${escapeXml(project.backCover.authorBio.trim())}</p></div>`
      : ''
  }
  <div class="back-cover-meta">
    <span>${escapeXml(project.backCover.publisherName || 'Éditions Indépendantes')}</span>
    <span>${escapeXml(
      [
        isValidIsbn(project.backCover.isbnPlaceholder) ? `ISBN ${project.backCover.isbnPlaceholder.trim()}` : '',
        project.backCover.priceTtc.trim(),
      ]
        .filter(Boolean)
        .join(' · ')
    )}</span>
  </div>
</section>`
    )
  );
  manifestEntries.push(`<item id="backcover" href="backcover.xhtml" media-type="application/xhtml+xml"/>`);
  spineItems.push({
    id: 'backcover',
    href: 'backcover.xhtml',
    label: 'Quatrième de couverture',
    inToc: true,
  });

  // EPUB 3 Navigation Document (nav.xhtml)
  const tocItems = spineItems.filter((item) => item.inToc);
  const navListItems = tocItems
    .map((item) => `      <li><a href="${item.href}">${escapeXml(item.label)}</a></li>`)
    .join('\n');

  zip.file(
    'OEBPS/nav.xhtml',
    xhtmlDocument(
      'Sommaire',
      `<nav epub:type="toc" id="toc">
  <header class="chapter-header">
    <p class="chapter-number">Table des matières</p>
    <h1 class="chapter-title">Sommaire</h1>
    <div class="chapter-ornament"></div>
  </header>
  <ol class="toc-list">
${navListItems}
  </ol>
</nav>`
    )
  );

  // EPUB 2 NCX compatibility (toc.ncx)
  const navPoints = tocItems
    .map(
      (item, idx) => `    <navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}">
      <navLabel><text>${escapeXml(item.label)}</text></navLabel>
      <content src="${item.href}"/>
    </navPoint>`
    )
    .join('\n');

  zip.file(
    'OEBPS/toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeXml(bookUid)}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(bookTitle)}</text></docTitle>
  <navMap>
${navPoints}
  </navMap>
</ncx>`
  );

  // content.opf
  const spineRefs = spineItems
    .map((item) => `    <itemref idref="${item.id}"/>`)
    .join('\n');

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId" xml:lang="${lang}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${escapeXml(bookUid)}</dc:identifier>
    <dc:title>${escapeXml(bookTitle)}</dc:title>
    <dc:creator>${escapeXml(authorName)}</dc:creator>
    <dc:language>${lang}</dc:language>
    <dc:subject>${escapeXml(project.genre || 'Littérature')}</dc:subject>
    <dc:description>${escapeXml(project.backCover.blurbText || project.rawIdea || bookTitle)}</dc:description>
    <meta property="dcterms:modified">${modifiedIso}</meta>
    ${assets.frontCover ? '<meta name="cover" content="cover-image"/>' : ''}
  </metadata>
  <manifest>
    ${manifestEntries.join('\n    ')}
  </manifest>
  <spine toc="ncx">
${spineRefs}
  </spine>
</package>`
  );

  return zip;
}

export async function generateEpubBlob(project: BookProject): Promise<{ blob: Blob; filename: string }> {
  const [frontCover, backCover] = await Promise.all([
    resolveImageAsset(exportCover(project).imageUrl),
    project.backCover.imageUrl ? resolveImageAsset(project.backCover.imageUrl) : Promise.resolve(undefined),
  ]);

  const zip = buildEpubZip(project, { frontCover, backCover });
  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/epub+zip',
    compression: 'DEFLATE',
  });

  const filename = `${sanitizeFilename(project.title, 'mon-livre')}.epub`;
  return { blob, filename };
}
