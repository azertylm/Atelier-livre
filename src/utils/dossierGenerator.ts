import type { BookProject } from '../types/book';
import {
  computeBookStats,
  escapeHtml,
  formatInlineLiteraryMarkup,
  isSafeImageSrc,
  splitParagraphs,
} from './bookLogic';
import { chapterBody, isValidIsbn, layoutOf } from './manuscript';
import { exportCover } from './typoCover';

function renderLiteraryParagraphsHtml(text: string): string {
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
      const cls = nextIsFirst ? ' class="first"' : '';
      nextIsFirst = false;
      return `<p${cls}>${formatInlineLiteraryMarkup(escapeHtml(trimmed))}</p>`;
    })
    .join('\n');
}

async function toEmbeddedDataUrl(src: string): Promise<string> {
  if (!isSafeImageSrc(src)) return '';
  if (src.startsWith('data:image/')) return src;
  if (typeof fetch !== 'function') return src;
  try {
    const res = await fetch(src);
    if (!res.ok) return src;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : src);
      reader.onerror = () => resolve(src);
      reader.readAsDataURL(blob);
    });
  } catch {
    return src;
  }
}

export async function buildPublisherDossierHtml(project: BookProject): Promise<string> {
  const stats = computeBookStats(project);
  const title = project.title.trim() || 'Manuscrit sans titre';
  const author = project.authorName.trim() || 'Auteur indépendant';

  const primaryCover = exportCover(project);
  const secondaryCovers = project.covers.filter((c) => c.role === 'secondary').slice(0, 2);
  const selectedCovers = [primaryCover, ...secondaryCovers].filter(
    (c): c is NonNullable<typeof c> => Boolean(c)
  );

  const embeddedCovers = await Promise.all(
    selectedCovers.map(async (c) => ({
      ...c,
      embeddedUrl: await toEmbeddedDataUrl(c.imageUrl),
    }))
  );
  const embeddedBack = project.backCover.imageUrl
    ? await toEmbeddedDataUrl(project.backCover.imageUrl)
    : '';

  const coverLetterParas = splitParagraphs(
    project.dossier.coverLetter ||
      `Madame, Monsieur,\n\nJe vous soumets le manuscrit de « ${title} », un ${project.genre.toLowerCase()} de ${stats.totalBookWords.toLocaleString('fr-FR')} mots (environ ${stats.estimatedPages} pages).\n\nCordialement,\n${author}`
  )
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n');

  const intentionParas = splitParagraphs(
    project.dossier.intentionNote || project.coreMessage || project.rawIdea
  )
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n');

  const blurbParas = splitParagraphs(project.backCover.blurbText || 'À compléter.')
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n');

  const chaptersHtml = project.chapters
    .map(
      (ch, idx) => `
      <div class="chapter-row">
        <div class="chapter-index">Chapitre ${idx + 1}</div>
        <div class="chapter-info">
          <h4>${escapeHtml(ch.title)}</h4>
          ${ch.summary ? `<p>${escapeHtml(ch.summary)}</p>` : ''}
          ${ch.threadEcho ? `<p class="thread">Fil rouge : ${escapeHtml(ch.threadEcho)}</p>` : ''}
        </div>
      </div>`
    )
    .join('\n');

  const coversBoardHtml = embeddedCovers
    .map(
      (cov, idx) => `
      <figure class="cover-card">
        ${cov.embeddedUrl ? `<img src="${cov.embeddedUrl}" alt="${escapeHtml(cov.styleLabel)}" />` : ''}
        <figcaption>
          <strong>${idx === 0 ? 'Couverture principale' : `Piste secondaire ${idx}`}</strong><br/>
          <span>${escapeHtml(cov.styleLabel)}</span>
        </figcaption>
      </figure>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>Dossier Éditeur — ${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 18mm 20mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Georgia, "Times New Roman", serif;
      color: #181a20;
      background: #ffffff;
      line-height: 1.65;
      margin: 0;
      padding: 32px;
    }
    .sheet { max-width: 820px; margin: 0 auto; }
    .print-toolbar {
      display: flex; justify-content: flex-end; gap: 10px;
      margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #e8dcc0;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .print-btn {
      background: #1e293b; color: #fff; border: none; border-radius: 8px;
      padding: 10px 18px; font-size: 14px; font-weight: 600; cursor: pointer;
    }
    header.dossier-header {
      border-bottom: 2px solid #4a2f1b;
      padding-bottom: 18px;
      margin-bottom: 28px;
    }
    .kicker {
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #5f4f38;
    }
    h1 { font-size: 30px; margin: 8px 0 4px 0; line-height: 1.2; }
    .subtitle { font-size: 17px; font-style: italic; color: #5f4f38; margin: 0 0 12px 0; }
    .meta-grid {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px;
      background: #f8fafc; border: 1px solid #e8dcc0; padding: 16px; border-radius: 8px;
      margin-bottom: 28px; font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .meta-item label { display: block; font-size: 11px; color: #7d6c52; text-transform: uppercase; letter-spacing: 0.06em; }
    .meta-item strong { font-size: 15px; color: #2a1f14; }
    section { margin-bottom: 30px; }
    section h2 {
      font-size: 19px; border-bottom: 1px solid #d6c5a3; padding-bottom: 6px;
      margin: 0 0 14px 0; color: #4a2f1b;
    }
    .chapter-row {
      display: flex; gap: 16px; padding: 10px 0; border-bottom: 1px solid #f1f5f9;
      page-break-inside: avoid;
    }
    .chapter-index {
      width: 96px; flex-shrink: 0; font-family: -apple-system, sans-serif;
      font-size: 12px; font-weight: 700; color: #7a5a2c; padding-top: 3px;
    }
    .chapter-info h4 { margin: 0 0 4px 0; font-size: 15px; }
    .chapter-info p { margin: 0 0 4px 0; font-size: 14px; color: #334155; }
    .chapter-info .thread { font-style: italic; color: #7d6c52; font-size: 13px; }
    .covers-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 18px; margin-top: 12px;
    }
    .cover-card { margin: 0; text-align: center; page-break-inside: avoid; }
    .cover-card img {
      width: 100%; aspect-ratio: 3/4; object-fit: cover;
      border-radius: 6px; border: 1px solid #d6c5a3;
    }
    .cover-card figcaption {
      font-family: -apple-system, sans-serif; font-size: 12px; color: #5f4f38; margin-top: 8px;
    }
    .blurb-box {
      background: #f6ecd6; border: 1px solid #e8dcc0; padding: 20px 24px; border-radius: 8px;
    }
    .contact-box {
      font-family: -apple-system, sans-serif; font-size: 14px;
      background: #f8fafc; border: 1px solid #e8dcc0; padding: 16px 20px; border-radius: 8px;
    }
    .page-break { page-break-before: always; break-before: page; }
    @media print {
      body { padding: 0; }
      .print-toolbar { display: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="print-toolbar">
      <button class="print-btn" onclick="window.print()">Imprimer / Enregistrer en PDF</button>
    </div>

    <header class="dossier-header">
      <div class="kicker">Dossier de soumission éditoriale</div>
      <h1>${escapeHtml(title)}</h1>
      ${project.subtitle ? `<p class="subtitle">${escapeHtml(project.subtitle)}</p>` : ''}
      <div>Par <strong>${escapeHtml(author)}</strong> · ${escapeHtml(project.genre)}</div>
    </header>

    <div class="meta-grid">
      <div class="meta-item"><label>Volume estimé</label><strong>${stats.totalBookWords.toLocaleString('fr-FR')} mots (~${stats.estimatedPages} pages)</strong></div>
      <div class="meta-item"><label>Structure</label><strong>${stats.chapterCount} chapitres</strong></div>
      <div class="meta-item"><label>Public cible</label><strong>${escapeHtml(project.audience || 'Tout public littéraire')}</strong></div>
      <div class="meta-item"><label>Ambiance</label><strong>${escapeHtml(project.mood || 'Sensible et immersif')}</strong></div>
      <div class="meta-item"><label>Méthode</label><strong>${project.artisticPactMode ? 'Pacte Artistique (écriture à l’aveugle)' : 'Atelier littéraire artisanal'}</strong></div>
      <div class="meta-item"><label>Date</label><strong>${escapeHtml(project.matter.publicationDate || String(new Date().getFullYear()))}</strong></div>
    </div>

    <section>
      <h2>1. Lettre d'accompagnement</h2>
      ${coverLetterParas}
    </section>

    <section>
      <h2>2. Note d'intention</h2>
      ${intentionParas}
      ${
        project.narrativeThreads.length > 0
          ? `<p><strong>Fils rouges narratifs :</strong> ${project.narrativeThreads.map((t) => escapeHtml(t)).join(' · ')}</p>`
          : ''
      }
    </section>

    <section class="page-break">
      <h2>3. Architecture du livre</h2>
      ${chaptersHtml}
    </section>

    <section>
      <h2>4. Quatrième de couverture</h2>
      <div class="blurb-box">
        ${blurbParas}
      </div>
    </section>

    ${
      embeddedCovers.length > 0 || embeddedBack
        ? `<section class="page-break">
      <h2>5. Planche des couvertures retenues</h2>
      <div class="covers-grid">
        ${coversBoardHtml}
        ${
          embeddedBack
            ? `<figure class="cover-card">
                <img src="${embeddedBack}" alt="Visuel 4e de couverture" />
                <figcaption><strong>Quatrième de couverture</strong><br/><span>Dos assorti</span></figcaption>
              </figure>`
            : ''
        }
      </div>
    </section>`
        : ''
    }

    <section>
      <h2>6. Biographie & Coordonnées de l'auteur</h2>
      ${project.backCover.authorBio ? `<p>${escapeHtml(project.backCover.authorBio)}</p>` : ''}
      <div class="contact-box">
        <strong>${escapeHtml(author)}</strong><br/>
        ${project.dossier.authorEmail ? `Courriel : ${escapeHtml(project.dossier.authorEmail)}<br/>` : ''}
        ${project.dossier.authorPhone ? `Téléphone : ${escapeHtml(project.dossier.authorPhone)}<br/>` : ''}
        ${project.dossier.authorCity ? `Localisation : ${escapeHtml(project.dossier.authorCity)}<br/>` : ''}
        ${project.dossier.authorWebsite ? `Site : ${escapeHtml(project.dossier.authorWebsite)}` : ''}
      </div>
    </section>
  </div>
</body>
</html>`;
}

export async function buildPrintableBookHtml(project: BookProject): Promise<string> {
  const title = project.title.trim() || 'Livre sans titre';
  const author = project.authorName.trim() || 'Auteur indépendant';
  const embeddedCover = await toEmbeddedDataUrl(exportCover(project).imageUrl);
  const layout = layoutOf(project.matter);
  const toc = project.chapters
    .map((ch, idx) => `<li>${idx + 1}. ${escapeHtml(ch.title)}</li>`)
    .join('');
  const legal = project.matter.legalNotice.trim() || `© ${new Date().getFullYear()} ${author}. Tous droits réservés.`;
  const isbn = isValidIsbn(project.backCover.isbnPlaceholder) ? project.backCover.isbnPlaceholder.trim() : '';
  const price = project.backCover.priceTtc.trim();
  const back = splitParagraphs(project.backCover.blurbText)
    .map((p) => `<p>${formatInlineLiteraryMarkup(escapeHtml(p))}</p>`)
    .join('');

  const chaptersHtml = project.chapters
    .map((ch, idx) => {
      const content = chapterBody(ch);
      const paras = renderLiteraryParagraphsHtml(content);
      return `<article class="chapter page-break">
        <div class="chapter-num">Chapitre ${idx + 1}</div>
        <h2>${escapeHtml(ch.title)}</h2>
        <div class="ornament"></div>
        ${paras || '<p class="first"><em>Chapitre en cours d’écriture.</em></p>'}
      </article>`;
    })
    .join('\n');

  const appendixHtml =
    project.matter.includeShortDraftAppendix &&
    project.chapters.some((c) => c.shortDraft.trim().length > 0)
      ? `<section class="page-break">
          <div class="chapter-num">Annexe</div>
          <h2>Version courte originale</h2>
          <div class="ornament"></div>
          ${project.chapters
            .map((ch, idx) => {
              if (!ch.shortDraft.trim()) return '';
              const paras = renderLiteraryParagraphsHtml(ch.shortDraft);
              return `<div class="appendix-block"><h3>${idx + 1}. ${escapeHtml(ch.title)}</h3>${paras}</div>`;
            })
            .join('\n')}
        </section>`
      : '';

  return `<!doctype html>
<html lang="${escapeHtml(project.language || 'fr')}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — Édition imprimable</title>
  <style>
    @page { size: ${layout.width}mm ${layout.height}mm; margin: ${layout.marginY}mm ${layout.marginX}mm; }
    body {
      font-family: Georgia, "Times New Roman", serif;
      color: #16181d;
      background: #ffffff;
      line-height: ${layout.lineHeight};
      font-size: ${layout.fontSize}pt;
      overflow-wrap: break-word;
      margin: 0;
      padding: 32px;
    }
    .book-wrapper { max-width: 640px; margin: 0 auto; }
    .toolbar {
      display: flex; justify-content: flex-end; margin-bottom: 24px;
      font-family: -apple-system, sans-serif;
    }
    .toolbar button {
      background: #4a2f1b; color: #fff; border: none; border-radius: 8px;
      padding: 10px 18px; font-weight: 600; cursor: pointer;
    }
    .page-break { page-break-before: always; break-before: page; }
    .cover { text-align: center; }
    .cover img { max-width: 100%; max-height: 85vh; border-radius: 4px; }
    .title-page { text-align: center; padding: 18% 0; }
    .author { text-transform: uppercase; letter-spacing: 0.14em; font-size: 11pt; color: #5f4f38; margin-bottom: 28px; }
    h1 { font-size: 26pt; font-weight: normal; margin: 0 0 10px 0; }
    .subtitle { font-style: italic; font-size: 13pt; color: #5f4f38; margin-bottom: 42px; }
    .epigraph { font-style: italic; max-width: 420px; margin: 40px auto; color: #334155; }
    .dedication { text-align: right; font-style: italic; padding: 30% 0; }
    .chapter-num { text-align: center; font-size: 9pt; letter-spacing: 0.2em; text-transform: uppercase; color: #7d6c52; }
    h2 { text-align: center; font-size: 18pt; font-weight: normal; margin: 8px 0 0 0; }
    .ornament { width: 48px; height: 1px; background: #d6c5a3; margin: 18px auto 32px auto; }
    p { text-align: justify; text-indent: 1.5em; margin: 0 0 0.65em 0; }
    p.first { text-indent: 0; }
    p.scene-break { text-align: center; text-indent: 0; margin: 1.4em 0; letter-spacing: 0.3em; color: #7d6c52; }
    .final-word { text-align: center; padding: 24% 8%; font-style: italic; }
    .final-word p { text-align: center; text-indent: 0; }
    .appendix-block { margin-bottom: 28px; }
    .appendix-block h3 { font-size: 13pt; font-weight: normal; margin-bottom: 10px; }
    .toc ol { list-style: none; padding: 0; }
    .legal { font-size: 9pt; padding-top: 45%; }
    @media print {
      .cover img { max-height: ${layout.height - 2 * layout.marginY - 4}mm; }
      body { padding: 0; }
      .book-wrapper { max-width: none; }
      .toolbar { display: none; }
    }
  </style>
</head>
<body>
  <div class="book-wrapper">
    <div class="toolbar"><button onclick="window.print()">Imprimer / Enregistrer en PDF</button></div>

    ${embeddedCover ? `<section class="cover"><img src="${embeddedCover}" alt="Couverture de ${escapeHtml(title)}" /></section>` : ''}

    <section class="title-page ${embeddedCover ? 'page-break' : ''}">
      <div class="author">${escapeHtml(author)}</div>
      <h1>${escapeHtml(title)}</h1>
      ${project.matter.showSubtitleOnTitlePage && project.subtitle ? `<div class="subtitle">${escapeHtml(project.subtitle)}</div>` : ''}
      ${project.matter.epigraph ? `<div class="epigraph">« ${escapeHtml(project.matter.epigraph)} »${project.matter.epigraphAuthor ? `<br/><small>— ${escapeHtml(project.matter.epigraphAuthor)}</small>` : ''}</div>` : ''}
      <div style="margin-top:64px;color:#7d6c52;font-size:10pt;">${escapeHtml(project.matter.publicationDate)}</div>
    </section>

    <section class="legal page-break"><p class="first"><strong>${escapeHtml(title)}</strong></p><p class="first">${escapeHtml(author)}</p><p class="first">${escapeHtml(legal)}</p>${isbn ? `<p class="first">ISBN : ${escapeHtml(isbn)}</p>` : ''}</section>

    ${project.matter.dedication.trim() ? `<section class="dedication page-break">${escapeHtml(project.matter.dedication.trim())}</section>` : ''}

    <section class="toc page-break"><h2>Sommaire</h2><div class="ornament"></div><ol>${toc}</ol></section>

    ${chaptersHtml}

    ${project.matter.finalWord.trim() ? `<section class="final-word page-break"><div class="chapter-num">Mot de la fin</div><div class="ornament"></div>${splitParagraphs(project.matter.finalWord).map((p) => `<p>${formatInlineLiteraryMarkup(escapeHtml(p))}</p>`).join('')}</section>` : ''}

    ${appendixHtml}

    ${back ? `<section class="page-break"><div class="chapter-num">Quatrième de couverture</div><div class="ornament"></div>${back}${price || isbn ? `<p class="first">${escapeHtml([isbn ? `ISBN ${isbn}` : '', price].filter(Boolean).join(' · '))}</p>` : ''}</section>` : ''}
  </div>
</body>
</html>`;
}
