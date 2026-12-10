/**
 * Continuité avec l'atelier du lecteur du Cycle du Caillou Bleu (même site : alphabette.eu).
 * L'atelier du lecteur dépose le brouillon dans localStorage, Atelier Livre en fait un livre.
 * Le texte du lecteur n'est jamais perdu : un chapitre retravaillé ici n'est pas écrasé au retour.
 */
import { createBlankBookProject } from '../data/seedBook';
import type { BookProject, Chapter } from '../types/book';

export const CLE_PASSAGE = 'ab_vers_atelier_livre';
const PREFIXE = 'saga-';

interface Passage {
  brouillon: string;
  tome: string;
  porte: string;
  titre: string;
  idee: string;
  ambiance: string;
  chapitres: Array<{ titre: string; texte: string }>;
}

const texte = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Lit le brouillon déposé par l'atelier du lecteur (sans l'effacer). */
export function lirePassage(): Passage | null {
  try {
    const d = JSON.parse(localStorage.getItem(CLE_PASSAGE) || 'null');
    if (!d || !Array.isArray(d.chapitres)) return null;
    const brouillon = texte(d.brouillon, 40).replace(/[^a-z0-9]/gi, '');
    if (!brouillon) return null;
    return {
      brouillon,
      tome: /^\d{1,2}$/.test(String(d.tome)) ? String(d.tome) : '4',
      porte: texte(d.porte, 200),
      titre: texte(d.titre, 200),
      idee: texte(d.idee, 20000),
      ambiance: texte(d.ambiance, 200),
      chapitres: d.chapitres.slice(0, 200).map((c: { titre?: unknown; texte?: unknown }) => ({
        titre: texte(c?.titre, 200),
        texte: texte(c?.texte, 300000),
      })),
    };
  } catch {
    return null;
  }
}

export function oublierPassage(): void {
  try {
    localStorage.removeItem(CLE_PASSAGE);
  } catch {
    // stockage bloqué : rien à effacer
  }
}

/** Numéro du tome si ce livre vient de l'atelier du lecteur. */
export function tomeDeSaga(projet: BookProject): string | null {
  const m = /^saga-t(\d+)-/.exec(projet.id);
  return m ? m[1] : null;
}

/** Crée le livre, ou met à jour celui déjà créé depuis ce brouillon. */
export function livreDepuisPassage(p: Passage, existants: BookProject[]): BookProject {
  const id = `${PREFIXE}t${p.tome}-${p.brouillon}`;
  const ancien = existants.find((x) => x.id === id);
  const base: BookProject = ancien ?? {
    ...createBlankBookProject(),
    id,
    genre: 'Roman sensible',
    chapters: [],
  };

  const chapitres: Chapter[] = p.chapitres.map((c, i) => {
    const avant = base.chapters[i];
    // shortDraft garde la dernière version reçue ; si le texte final a été retravaillé ici, on le garde.
    const retravaille = !!avant && avant.literaryText !== avant.shortDraft;
    return {
      id: avant?.id ?? `${id}-ch-${i + 1}`,
      title: c.titre || avant?.title || `Chapitre ${i + 1}`,
      summary: avant?.summary ?? '',
      threadEcho: avant?.threadEcho ?? '',
      shortDraft: c.texte,
      shortDraftValidated: c.texte.trim().length > 0,
      literaryText: retravaille ? avant.literaryText : c.texte,
      literaryValidated: avant?.literaryValidated ?? false,
      sealedInPact: avant?.sealedInPact ?? false,
    };
  });

  return {
    ...base,
    title: p.titre || base.title || `Ma suite du Tome ${p.tome}`,
    subtitle: base.subtitle || (p.porte ? `La porte « ${p.porte} »` : ''),
    rawIdea: p.idee || base.rawIdea,
    mood: p.ambiance || base.mood,
    chapters: [...chapitres, ...base.chapters.slice(chapitres.length)],
    activeChapterIndex: 0,
    currentStep: ancien ? base.currentStep : 3,
    matter: ancien
      ? base.matter
      : {
          ...base.matter,
          includeShortDraftAppendix: false,
          legalNotice: `Texte écrit par un lecteur, inspiré du Cycle du Caillou Bleu de Valentin Richaud. © ${new Date().getFullYear()} pour ce texte, son auteur.`,
        },
    updatedAt: new Date().toISOString(),
  };
}
