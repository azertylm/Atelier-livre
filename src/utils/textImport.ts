/** Lit un fichier .txt, .md, .docx ou .odt entièrement dans le navigateur (aucun envoi). */
import JSZip from 'jszip';

function xmlParagraphs(xml: string, kind: 'docx' | 'odt'): string {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const all = Array.from(doc.getElementsByTagName('*'));
  const paragraphs = all.filter((e) =>
    kind === 'docx' ? e.nodeName === 'w:p' : e.nodeName === 'text:p' || e.nodeName === 'text:h'
  );
  const walk = (el: Node): string =>
    Array.from(el.childNodes)
      .map((n) => {
        if (n.nodeType === 3) return kind === 'odt' ? n.textContent || '' : '';
        const name = n.nodeName;
        if (name === 'w:t') return n.textContent || '';
        if (name === 'w:tab' || name === 'text:tab' || name === 'text:s') return ' ';
        if (name === 'w:br' || name === 'text:line-break') return '\n';
        if (name === 'office:annotation' || name === 'text:note') return '';
        return walk(n);
      })
      .join('');
  return paragraphs
    .map((p) => {
      const text = walk(p).trim();
      const style = p.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') || '';
      const heading = p.nodeName === 'text:h' || /^(heading|titre)\s?[12]$/i.test(style);
      return heading && text ? `# ${text}` : text;
    })
    .filter(Boolean)
    .join('\n\n');
}

export async function readTextFile(file: File): Promise<string> {
  if (file.size > 20 * 1024 * 1024) throw new Error('Ce fichier dépasse 20 Mo.');
  const name = file.name.toLowerCase();
  if (/\.(txt|md|markdown)$/.test(name)) {
    const bytes = await file.arrayBuffer();
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder('windows-1252').decode(bytes);
    }
  }
  const kind = name.endsWith('.docx') ? 'docx' : name.endsWith('.odt') ? 'odt' : null;
  if (!kind) throw new Error('Formats acceptés : .txt, .md, .docx ou .odt.');
  try {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const xml = await zip.file(kind === 'docx' ? 'word/document.xml' : 'content.xml')!.async('string');
    return xmlParagraphs(xml, kind);
  } catch {
    throw new Error('Impossible de lire ce document. Essayez de l’enregistrer en .txt.');
  }
}
