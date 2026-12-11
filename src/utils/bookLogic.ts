import type { BookProject, BookStats, Chapter } from '../types/book';
import { chapterBody, countWords, estimatePages, stripFakePublishing } from './manuscript';

export { countWords };

export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\n/g, ' ').trim())
    .filter(Boolean);
}

export function computeBookStats(project: BookProject): BookStats {
  const chapters = project.chapters;
  const sum = (f: (c: Chapter) => string) => chapters.reduce((n, c) => n + countWords(f(c)), 0);
  const shortDraftWords = sum((c) => c.shortDraft);
  return {
    chapterCount: chapters.length,
    shortDraftCount: chapters.filter((c) => countWords(c.shortDraft) > 0).length,
    shortDraftValidatedCount: chapters.filter((c) => c.shortDraftValidated).length,
    literaryChapterCount: chapters.filter((c) => countWords(c.literaryText) > 0).length,
    literaryValidatedCount: chapters.filter((c) => c.literaryValidated).length,
    shortDraftWords,
    literaryWords: sum((c) => c.literaryText),
    // Le manuscrit seul : ni annexe, ni dédicace, ni mot de la fin, ni 4e de couverture.
    totalBookWords: sum(chapterBody),
    estimatedPages: estimatePages(project).total,
    appendixWords: project.matter.includeShortDraftAppendix ? shortDraftWords : 0,
    extraWords: countWords(project.matter.dedication) + countWords(project.matter.finalWord) + countWords(project.matter.epigraph),
    backCoverWords: countWords(project.backCover.blurbText),
  };
}

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeFilename(input: string, fallback = 'mon-livre'): string {
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return normalized || fallback;
}

export function reorderChapters(chapters: Chapter[], fromIndex: number, toIndex: number): Chapter[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= chapters.length ||
    toIndex >= chapters.length ||
    fromIndex === toIndex
  ) {
    return chapters;
  }
  const copy = [...chapters];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function isSafeImageSrc(src: string): boolean {
  if (!src || typeof src !== 'string') return false;
  if (src.startsWith('/src/assets/images/')) {
    return /^\/src\/assets\/images\/[a-zA-Z0-9._-]+$/.test(src);
  }
  const prefixMatch = src.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/i);
  if (!prefixMatch) return false;
  const payload = src.slice(prefixMatch[0].length);
  return payload.length > 0 && !/[^A-Za-z0-9+/=\s]/.test(payload);
}

export function formatInlineLiteraryMarkup(escapedText: string): string {
  // Strictly operate on ALREADY XML/HTML-escaped strings (XSS-safe)
  return escapedText
    .replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(«—])\*([^*\n]+?)\*(?=$|[\s.,;:!?»)—])/g, '$1<em>$2</em>');
}

function cleanFrenchQuotes(text: string): string {
  return text.trim().replace(/^«\s*/, '').replace(/\s*»$/, '').trim();
}

function asStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function mapFrenchAtelierJson(raw: Record<string, unknown>): BookProject | null {
  const identite =
    raw.identite && typeof raw.identite === 'object'
      ? (raw.identite as Record<string, unknown>)
      : null;
  const editionLit =
    raw.edition_litteraire && typeof raw.edition_litteraire === 'object'
      ? (raw.edition_litteraire as Record<string, unknown>)
      : null;
  const versionCourte =
    raw.version_courte && typeof raw.version_courte === 'object'
      ? (raw.version_courte as Record<string, unknown>)
      : null;

  if (!identite && !editionLit && !versionCourte) return null;

  const now = asStr(raw.date_export, new Date().toISOString());
  const title = asStr(identite?.titre);
  const subtitle = asStr(identite?.sous_titre);
  const contact =
    identite?.contact_auteur && typeof identite.contact_auteur === 'object'
      ? (identite.contact_auteur as Record<string, unknown>)
      : null;
  const authorName = asStr(identite?.auteur) || asStr(contact?.nom);
  const pactMode = Boolean(raw.mode_pacte_artistique);

  const planArr = Array.isArray(raw.plan)
    ? (raw.plan as Array<Record<string, unknown>>)
    : [];
  const shortArr = Array.isArray(versionCourte?.chapitres)
    ? (versionCourte.chapitres as Array<Record<string, unknown>>)
    : [];
  const litArr = Array.isArray(editionLit?.chapitres)
    ? (editionLit.chapitres as Array<Record<string, unknown>>)
    : [];

  const maxLen = Math.max(planArr.length, shortArr.length, litArr.length);
  const chapters: Chapter[] = [];

  for (let i = 0; i < maxLen; i++) {
    const num = i + 1;
    const planItem =
      planArr.find((p) => Number(p?.numero) === num) || planArr[i];
    const shortItem =
      shortArr.find((s) => Number(s?.numero) === num) || shortArr[i];
    const litItem =
      litArr.find((l) => Number(l?.numero) === num) || litArr[i];

    const shortText = asStr(shortItem?.contenu);
    const litText = asStr(litItem?.contenu);

    chapters.push({
      id: asStr(litItem?.id) || asStr(shortItem?.id) || `import-ch-${num}`,
      title:
        asStr(litItem?.titre) ||
        asStr(shortItem?.titre) ||
        asStr(planItem?.titre) ||
        `Chapitre ${num}`,
      summary: asStr(planItem?.resume) || asStr(planItem?.description),
      threadEcho: asStr(planItem?.fil_rouge),
      shortDraft: shortText,
      shortDraftValidated: shortItem?.statut === 'valide' || shortText.trim().length > 0,
      literaryText: litText,
      literaryValidated: litItem?.statut === 'valide' || litText.trim().length > 0,
      sealedInPact: pactMode && litText.trim().length > 0,
    });
  }

  if (chapters.length === 0) {
    chapters.push({
      id: 'import-ch-1',
      title: 'Chapitre 1',
      summary: '',
      threadEcho: '',
      shortDraft: '',
      shortDraftValidated: false,
      literaryText: '',
      literaryValidated: false,
      sealedInPact: false,
    });
  }

  // Map covers (primary + up to 2 secondary)
  const covers: BookProject['covers'] = [];
  const rawCovers =
    raw.couvertures && typeof raw.couvertures === 'object'
      ? (raw.couvertures as Record<string, unknown>)
      : null;

  if (rawCovers?.principale && typeof rawCovers.principale === 'object') {
    const p = rawCovers.principale as Record<string, unknown>;
    const img = asStr(p.image_data_uri) || asStr(p.imageUrl);
    if (isSafeImageSrc(img)) {
      const desc = asStr(p.description);
      covers.push({
        id: `cov-import-primary-${Date.now()}`,
        styleLabel: asStr(p.style, 'Couverture principale'),
        promptNote: desc,
        imageUrl: img,
        createdAt: now,
        role: 'primary',
        showSubtitle: !/sans sous[- ]?titre/i.test(desc),
        typographyTheme: 'none',
      });
    }
  }

  const secondaryRaw = Array.isArray(rawCovers?.pistes_secondaires_editeur)
    ? (rawCovers.pistes_secondaires_editeur as Array<Record<string, unknown>>)
    : Array.isArray(rawCovers?.secondaires)
      ? (rawCovers.secondaires as Array<Record<string, unknown>>)
      : [];

  secondaryRaw.forEach((sec, idx) => {
    const img = asStr(sec?.image_data_uri) || asStr(sec?.imageUrl);
    if (isSafeImageSrc(img)) {
      covers.push({
        id: `cov-import-sec-${idx + 1}-${Date.now()}`,
        styleLabel: asStr(sec?.style, `Piste secondaire ${idx + 1}`),
        promptNote: asStr(sec?.description),
        imageUrl: img,
        createdAt: now,
        role: idx < 2 ? 'secondary' : 'none',
        showSubtitle: Boolean(subtitle),
        typographyTheme: 'none',
      });
    }
  });

  // Map 4e de couverture
  const rawBack =
    raw.quatrieme_de_couverture && typeof raw.quatrieme_de_couverture === 'object'
      ? (raw.quatrieme_de_couverture as Record<string, unknown>)
      : null;
  const accroche = asStr(rawBack?.accroche).trim();
  const backText = asStr(rawBack?.texte).trim();
  const combinedBlurb =
    accroche && backText && !backText.startsWith(accroche)
      ? `${accroche}\n\n${backText}`
      : backText || accroche;
  const backImg = asStr(rawBack?.image_data_uri) || asStr(rawBack?.imageUrl);

  // Map habillage
  const rawHabillage =
    raw.habillage && typeof raw.habillage === 'object'
      ? (raw.habillage as Record<string, unknown>)
      : null;

  const rawDossier =
    raw.dossier_editeur && typeof raw.dossier_editeur === 'object'
      ? (raw.dossier_editeur as Record<string, unknown>)
      : null;

  const stepNum = Number(raw.etape_actuelle);
  const currentStep =
    Number.isInteger(stepNum) && stepNum >= 1 && stepNum <= 7
      ? (stepNum as BookProject['currentStep'])
      : 7;

  const slug = sanitizeFilename(title, 'livre-importe');
  return {
    id: `import-${slug}`,
    createdAt: now,
    updatedAt: new Date().toISOString(),
    currentStep,
    title,
    subtitle,
    authorName,
    genre: asStr(identite?.genre, 'Roman sensible'),
    rawIdea: asStr(identite?.idee_brute),
    coreMessage: asStr(identite?.message_central) || cleanFrenchQuotes(asStr(identite?.citation_exergue)),
    values: asStr(identite?.valeurs),
    audience: asStr(identite?.public_cible),
    mood: asStr(identite?.ambiance),
    narrativeThreads: Array.isArray(identite?.fils_rouges)
      ? identite.fils_rouges.filter((t): t is string => typeof t === 'string')
      : [],
    titleSuggestions: [],
    chapters,
    activeChapterIndex: 0,
    artisticPactMode: pactMode,
    covers,
    backCover: {
      blurbText: combinedBlurb,
      authorBio: asStr(contact?.bio_courte) || asStr(identite?.bio_courte),
      publisherName: asStr(rawBack?.editeur, 'Éditions Alphabette'),
      isbnPlaceholder: asStr(rawBack?.isbn),
      priceTtc: asStr(rawBack?.prix),
      imageUrl: isSafeImageSrc(backImg) ? backImg : '',
      overlayStyle: isSafeImageSrc(backImg) ? 'none' : 'dark',
    },
    matter: {
      showSubtitleOnTitlePage: Boolean(subtitle),
      epigraph: cleanFrenchQuotes(asStr(identite?.citation_exergue)),
      epigraphAuthor: asStr(identite?.auteur_citation),
      publicationDate: asStr(identite?.date_edition, String(new Date().getFullYear())),
      dedication: asStr(rawHabillage?.dedicace),
      legalNotice: asStr(rawHabillage?.mentions_legales),
      finalWord: asStr(rawHabillage?.mot_de_fin),
      includeShortDraftAppendix: versionCourte?.inclure_en_annexe !== false,
    },
    dossier: {
      coverLetter: asStr(rawDossier?.lettre_accompagnement),
      intentionNote: asStr(rawDossier?.note_intention) || asStr(identite?.idee_brute),
      authorEmail: asStr(contact?.email),
      authorPhone: asStr(contact?.telephone),
      authorCity: asStr(contact?.ville),
      authorWebsite: asStr(contact?.site),
    },
  };
}

export function validateImportedProjects(raw: unknown): BookProject[] | null {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { projects?: unknown }).projects)
      ? (raw as { projects: unknown[] }).projects
      : raw && typeof raw === 'object'
        ? [raw]
        : null;

  if (!list || list.length === 0) return null;

  const valid: BookProject[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;

    // 1. Check French Atelier Livre IA v1.0 schema
    if (
      !Array.isArray(record.chapters) &&
      (record.identite || record.edition_litteraire || record.version_courte)
    ) {
      const mapped = mapFrenchAtelierJson(record);
      if (mapped) {
        valid.push(mapped);
        continue;
      }
    }

    // 2. Native Atelier Livre schema
    const obj = item as Partial<BookProject>;
    if (typeof obj.id !== 'string' || !Array.isArray(obj.chapters)) continue;

    valid.push({
      id: obj.id,
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      currentStep:
        typeof obj.currentStep === 'number' && obj.currentStep >= 1 && obj.currentStep <= 7
          ? obj.currentStep
          : 1,
      title: typeof obj.title === 'string' ? obj.title : '',
      subtitle: typeof obj.subtitle === 'string' ? obj.subtitle : '',
      authorName: typeof obj.authorName === 'string' ? obj.authorName : '',
      genre: typeof obj.genre === 'string' ? obj.genre : 'Roman sensible',
      language: /^[a-z]{2}$/.test(String(obj.language)) ? obj.language : 'fr',
      rawIdea: typeof obj.rawIdea === 'string' ? obj.rawIdea : '',
      coreMessage: typeof obj.coreMessage === 'string' ? obj.coreMessage : '',
      values: typeof obj.values === 'string' ? obj.values : '',
      audience: typeof obj.audience === 'string' ? obj.audience : '',
      mood: typeof obj.mood === 'string' ? obj.mood : '',
      narrativeThreads: Array.isArray(obj.narrativeThreads)
        ? obj.narrativeThreads.filter((t): t is string => typeof t === 'string')
        : [],
      titleSuggestions: Array.isArray(obj.titleSuggestions) ? obj.titleSuggestions : [],
      chapters: obj.chapters.map((ch, idx) => ({
        id: typeof ch?.id === 'string' ? ch.id : `ch-${idx + 1}`,
        title: typeof ch?.title === 'string' ? ch.title : `Chapitre ${idx + 1}`,
        summary: typeof ch?.summary === 'string' ? ch.summary : '',
        threadEcho: typeof ch?.threadEcho === 'string' ? ch.threadEcho : '',
        shortDraft: typeof ch?.shortDraft === 'string' ? ch.shortDraft : '',
        shortDraftValidated: Boolean(ch?.shortDraftValidated),
        literaryText: typeof ch?.literaryText === 'string' ? ch.literaryText : '',
        literaryValidated: Boolean(ch?.literaryValidated),
        sealedInPact: Boolean(ch?.sealedInPact),
        draftAdopted: Boolean(ch?.draftAdopted),
      })),
      activeChapterIndex:
        typeof obj.activeChapterIndex === 'number'
          ? Math.max(0, Math.min(obj.activeChapterIndex, Math.max(0, obj.chapters.length - 1)))
          : 0,
      artisticPactMode: Boolean(obj.artisticPactMode),
      covers: Array.isArray(obj.covers)
        ? obj.covers.filter((c) => c && typeof c.imageUrl === 'string' && isSafeImageSrc(c.imageUrl))
        : [],
      backCover: {
        blurbText: typeof obj.backCover?.blurbText === 'string' ? obj.backCover.blurbText : '',
        authorBio: typeof obj.backCover?.authorBio === 'string' ? obj.backCover.authorBio : '',
        publisherName:
          typeof obj.backCover?.publisherName === 'string'
            ? obj.backCover.publisherName
            : 'Éditions Indépendantes',
        isbnPlaceholder:
          typeof obj.backCover?.isbnPlaceholder === 'string'
            ? obj.backCover.isbnPlaceholder
            : '',
        priceTtc: typeof obj.backCover?.priceTtc === 'string' ? obj.backCover.priceTtc : '',
        imageUrl:
          typeof obj.backCover?.imageUrl === 'string' && isSafeImageSrc(obj.backCover.imageUrl)
            ? obj.backCover.imageUrl
            : '',
        overlayStyle:
          obj.backCover?.overlayStyle === 'light'
            ? 'light'
            : obj.backCover?.overlayStyle === 'none'
              ? 'none'
              : 'dark',
      },
      matter: {
        showSubtitleOnTitlePage: obj.matter?.showSubtitleOnTitlePage !== false,
        epigraph: typeof obj.matter?.epigraph === 'string' ? obj.matter.epigraph : '',
        epigraphAuthor:
          typeof obj.matter?.epigraphAuthor === 'string' ? obj.matter.epigraphAuthor : '',
        publicationDate:
          typeof obj.matter?.publicationDate === 'string'
            ? obj.matter.publicationDate
            : String(new Date().getFullYear()),
        dedication: typeof obj.matter?.dedication === 'string' ? obj.matter.dedication : '',
        legalNotice: typeof obj.matter?.legalNotice === 'string' ? obj.matter.legalNotice : '',
        finalWord: typeof obj.matter?.finalWord === 'string' ? obj.matter.finalWord : '',
        includeShortDraftAppendix: obj.matter?.includeShortDraftAppendix === true,
        pageFormat: ['poche', 'a5', 'a4'].includes(String(obj.matter?.pageFormat)) ? obj.matter?.pageFormat : 'a5',
        fontSize: [10, 11, 12, 14].includes(Number(obj.matter?.fontSize)) ? obj.matter?.fontSize : 11,
        lineHeight: [1.35, 1.5, 1.7].includes(Number(obj.matter?.lineHeight)) ? obj.matter?.lineHeight : 1.5,
      },
      dossier: {
        coverLetter: typeof obj.dossier?.coverLetter === 'string' ? obj.dossier.coverLetter : '',
        intentionNote:
          typeof obj.dossier?.intentionNote === 'string' ? obj.dossier.intentionNote : '',
        authorEmail: typeof obj.dossier?.authorEmail === 'string' ? obj.dossier.authorEmail : '',
        authorPhone: typeof obj.dossier?.authorPhone === 'string' ? obj.dossier.authorPhone : '',
        authorCity: typeof obj.dossier?.authorCity === 'string' ? obj.dossier.authorCity : '',
        authorWebsite:
          typeof obj.dossier?.authorWebsite === 'string' ? obj.dossier.authorWebsite : '',
      },
    });
  }

  return valid.length > 0 ? valid.map((p) => ({ ...p, backCover: stripFakePublishing(p.backCover) })) : null;
}
