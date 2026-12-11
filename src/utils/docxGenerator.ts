/** Document Word (.docx) simple, fabriqué dans le navigateur : titre, chapitres, mot de la fin. */
import JSZip from 'jszip';
import type { BookProject } from '../types/book';
import { escapeXml, sanitizeFilename, splitParagraphs } from './bookLogic';
import { chapterBody } from './manuscript';

const run = (text: string, props = '') => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
const para = (text: string, style = '', extra = '') => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${extra}</w:pPr>${run(text.replace(/\*+/g, ''))}</w:p>`;

export function buildDocxZip(project: BookProject): JSZip {
  const body: string[] = [para(project.title || 'Livre sans titre', 'Title')];
  if (project.subtitle.trim()) body.push(para(project.subtitle, 'Subtitle'));
  body.push(para(project.authorName || 'Auteur'));
  if (project.matter.dedication.trim()) body.push(para(project.matter.dedication));
  project.chapters.forEach((ch, i) => {
    body.push(para(ch.title || `Chapitre ${i + 1}`, 'Heading1', '<w:pageBreakBefore/>'));
    splitParagraphs(chapterBody(ch)).forEach((p) => body.push(para(p)));
  });
  if (project.matter.finalWord.trim()) {
    body.push(para('Mot de la fin', 'Heading1', '<w:pageBreakBefore/>'));
    splitParagraphs(project.matter.finalWord).forEach((p) => body.push(para(p)));
  }
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const style = (id: string, name: string, size: number) =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:pPr><w:spacing w:before="240" w:after="240"/>${id === 'Heading1' ? '<w:outlineLvl w:val="0"/>' : ''}</w:pPr><w:rPr><w:sz w:val="${size}"/></w:rPr></w:style>`;
  const zip = new JSZip();
  zip.file('[Content_Types].xml', `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`);
  zip.file('_rels/.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file('word/_rels/document.xml.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file('word/styles.xml', `${head}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:sz w:val="22"/><w:lang w:val="${project.language || 'fr'}"/></w:rPr></w:rPrDefault></w:docDefaults>${style('Title', 'Title', 52)}${style('Subtitle', 'Subtitle', 30)}${style('Heading1', 'heading 1', 34)}</w:styles>`);
  zip.file('word/document.xml', `${head}<w:document ${W}><w:body>${body.join('')}<w:sectPr/></w:body></w:document>`);
  return zip;
}

export async function generateDocxBlob(project: BookProject): Promise<{ blob: Blob; filename: string }> {
  const blob = await buildDocxZip(project).generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    compression: 'DEFLATE',
  });
  return { blob, filename: `${sanitizeFilename(project.title, 'mon-livre')}.docx` };
}
