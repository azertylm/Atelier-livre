/** Pas de fichiers en version sans serveur : les images de démonstration ne sont pas relues. */
export const existsSync = (_p: unknown): boolean => false;
export const readFileSync = (p: unknown): never => { throw new Error(`Fichier introuvable : ${String(p)}`); };
export default { existsSync, readFileSync };
