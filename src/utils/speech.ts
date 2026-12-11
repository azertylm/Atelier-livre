/** Prépare le texte pour la voix : symboles retirés, coupure aux fins de phrases. */
export function speechChunks(raw: string): string[] {
  const text = raw
    .replace(/\p{Extended_Pictographic}/gu, ' ')
    .replace(/[#*_~`|<>^]+/g, ' ')
    .replace(/&/g, ' et ')
    .replace(/\n\s*\n/g, '. ')
    .replace(/\s+/g, ' ')
    .replace(/([.!?…])\s*\./g, '$1')
    .trim();
  const sentences = text.match(/[^.!?…]+[.!?…»”"]*/g) || [];
  const chunks: string[] = [];
  let current = '';
  for (let s of sentences) {
    s = s.trim();
    while (s.length > 300) {
      const cut = s.lastIndexOf(' ', 300) > 100 ? s.lastIndexOf(' ', 300) : 300;
      if (current) chunks.push(current);
      current = '';
      chunks.push(s.slice(0, cut));
      s = s.slice(cut).trim();
    }
    const max = chunks.length ? 300 : 220;
    if (current && `${current} ${s}`.length > max) {
      chunks.push(current);
      current = s;
    } else current = current ? `${current} ${s}` : s;
  }
  if (current) chunks.push(current);
  return chunks.filter((c) => /[\p{L}\p{N}]/u.test(c));
}
