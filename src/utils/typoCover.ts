/** Couverture typographique dessinée sur l'appareil, sans IA ni image externe. */
import { OCTET_ICONE } from '../data/octet';
import type { BookProject, CoverVariant, TypoCover } from '../types/book';
import { escapeXml } from './bookLogic';

export const TYPO_COLORS = [
  { value: '#7a2e22', label: 'Sanguine' },
  { value: '#2c1a0e', label: 'Encre brune' },
  { value: '#7a5a2c', label: 'Ocre' },
  { value: '#35533a', label: 'Vert forêt' },
  { value: '#26435f', label: 'Bleu nuit' },
];
export const TYPO_MOTIFS: Array<{ value: TypoCover['motif']; label: string }> = [
  { value: 'filet', label: 'Cadre' },
  { value: 'vagues', label: 'Vagues' },
  { value: 'cailloux', label: 'Cailloux' },
  { value: 'aucun', label: 'Sans motif' },
];
export const DEFAULT_TYPO: TypoCover = { color: '#7a2e22', motif: 'filet', octet: false };

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of text.trim().split(/\s+/).filter(Boolean)) {
    while (word.length > max) {
      if (line) lines.push(line);
      lines.push(word.slice(0, max - 1) + '-');
      word = word.slice(max - 1);
      line = '';
    }
    if (line && `${line} ${word}`.length > max) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

function block(lines: string[], y: number, size: number, extra: string): string {
  return lines
    .map((l, i) => `<text x="450" y="${y + i * size * 1.2}" font-size="${size}" text-anchor="middle" ${extra}>${escapeXml(l)}</text>`)
    .join('');
}

export function typoCoverSvg(
  book: Pick<BookProject, 'title' | 'subtitle' | 'authorName'>,
  opts: TypoCover,
  showSubtitle = true
): string {
  const color = /^#[0-9a-f]{6}$/i.test(opts.color) ? opts.color : DEFAULT_TYPO.color;
  const title = book.title.trim() || 'Titre du livre';
  const size = title.length > 60 ? 56 : title.length > 30 ? 70 : 88;
  const titleLines = wrap(title, Math.floor(700 / (size * 0.55))).slice(0, 6);
  const titleY = 400;
  const subY = titleY + titleLines.length * size * 1.2 + 20;
  const sub = showSubtitle ? wrap(book.subtitle, 42).slice(0, 4) : [];
  let motif = '';
  if (opts.motif === 'filet') {
    motif = `<rect x="46" y="46" width="808" height="1108" fill="none" stroke="${color}" stroke-width="5"/><rect x="64" y="64" width="772" height="1072" fill="none" stroke="${color}" stroke-width="1.5"/>`;
  } else if (opts.motif === 'vagues') {
    motif = [0, 1, 2, 3]
      .map((i) => `<path d="M0 ${970 + i * 34} q75 -30 150 0 t150 0 t150 0 t150 0 t150 0 t150 0" fill="none" stroke="${color}" stroke-width="4" opacity="${0.6 - i * 0.12}"/>`)
      .join('');
  } else if (opts.motif === 'cailloux') {
    motif = [[330, 1000, 52, 30], [430, 1018, 34, 22], [520, 995, 62, 36], [610, 1022, 26, 17]]
      .map(([x, y, rx, ry], i) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" opacity="${0.45 + (i % 2) * 0.25}"/>`)
      .join('');
  }
  const font = `font-family="Georgia, 'Times New Roman', serif"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200"><rect width="900" height="1200" fill="#f4e8cf"/>${motif}${block(
    wrap((book.authorName.trim() || '').toUpperCase(), 34).slice(0, 2),
    190,
    34,
    `${font} fill="#2c1a0e" letter-spacing="4"`
  )}${block(titleLines, titleY, size, `${font} fill="${color}" font-weight="bold"`)}${block(
    sub,
    subY,
    34,
    `${font} fill="#2c1a0e" font-style="italic"`
  )}${opts.octet ? `<clipPath id="o"><circle cx="450" cy="1055" r="52"/></clipPath><circle cx="450" cy="1055" r="56" fill="#fff" stroke="${opts.color}" stroke-width="3"/><image href="${OCTET_ICONE}" x="402" y="1007" width="96" height="96" clip-path="url(#o)"/>` : ''}</svg>`;
}

export function svgDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/svg+xml;base64,${btoa(bin)}`;
}

export function makeTypoCover(book: BookProject, typo: TypoCover, id = `cov-typo-${Date.now()}`): CoverVariant {
  return {
    id,
    styleLabel: 'Couverture typographique',
    promptNote: 'Dessinée sur cet appareil, sans IA',
    imageUrl: svgDataUrl(typoCoverSvg(book, typo)),
    createdAt: new Date().toISOString(),
    role: 'primary',
    showSubtitle: true,
    typographyTheme: 'none',
    typo,
  };
}

/** Redessine les couvertures typographiques quand le titre, le sous-titre ou l'auteur changent. */
export function refreshTypoCovers(book: BookProject): BookProject {
  if (!book.covers.some((c) => c.typo)) return book;
  return {
    ...book,
    covers: book.covers.map((c) => (c.typo ? { ...c, imageUrl: svgDataUrl(typoCoverSvg(book, c.typo)) } : c)),
  };
}

/** La couverture exportée : celle choisie, sinon une couverture typographique par défaut. */
export function exportCover(book: BookProject): CoverVariant {
  return book.covers.find((c) => c.role === 'primary') || book.covers[0] || makeTypoCover(book, DEFAULT_TYPO, 'cov-auto');
}
