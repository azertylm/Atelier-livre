/**
 * staticApi.ts — Atelier Livre sans serveur Node (hébergement statique alphabette).
 * En mode statique (VITE_ALPHABETTE_STATIC=1), server.ts est compilé pour le navigateur :
 * chaque appel /api/... est traité dans la page, avec la clé Gemini du visiteur
 * (en-tête x-gemini-api-key). Sans ce mode, rien ne change.
 */
const STATIQUE = (import.meta as any).env?.VITE_ALPHABETTE_STATIC === '1';
const fetchNatif = window.fetch.bind(window);

export const CLE_GEMINI = 'atelier_livre_gemini_key_v1';
export const modeStatique = STATIQUE;

if (STATIQUE) {
  let pret: Promise<typeof import('./shims/express')> | null = null;
  const charger = () => {
    const g = globalThis as any;
    g.process ??= { env: {}, cwd: () => '' };
    g.process.env ??= {};
    g.process.cwd ??= () => '';
    return (pret ??= import('../server').then(() => import('./shims/express')));
  };
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && input.startsWith('/api/')) {
      const { traiter } = await charger();
      const url = new URL(input, window.location.origin);
      const reponse = await traiter((init?.method || 'GET').toUpperCase(), url, init);
      if (reponse) return reponse;
      return new Response(JSON.stringify({ error: 'Fonction indisponible dans la version hébergée sans serveur.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return fetchNatif(input, init);
  };
}
