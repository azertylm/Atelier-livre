export type WorkflowStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface TitleSuggestion {
  id: string;
  title: string;
  subtitle: string;
  angle: string;
}

export interface Chapter {
  id: string;
  title: string;
  summary: string;
  threadEcho: string;
  shortDraft: string;
  shortDraftValidated: boolean;
  literaryText: string;
  literaryValidated: boolean;
  sealedInPact: boolean;
}

export interface CoverVariant {
  id: string;
  styleLabel: string;
  promptNote: string;
  imageUrl: string;
  createdAt: string;
  role: 'none' | 'primary' | 'secondary';
  showSubtitle: boolean;
  typographyTheme: 'light' | 'dark' | 'classic' | 'none';
}

export interface BackCoverConfig {
  blurbText: string;
  authorBio: string;
  publisherName: string;
  isbnPlaceholder: string;
  priceTtc: string;
  imageUrl: string;
  overlayStyle: 'light' | 'dark' | 'none';
}

export interface FrontBackMatter {
  showSubtitleOnTitlePage: boolean;
  epigraph: string;
  epigraphAuthor: string;
  publicationDate: string;
  dedication: string;
  legalNotice: string;
  finalWord: string;
  includeShortDraftAppendix: boolean;
}

export interface PublisherDossierData {
  coverLetter: string;
  intentionNote: string;
  authorEmail: string;
  authorPhone: string;
  authorCity: string;
  authorWebsite: string;
}

export interface BookProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  currentStep: WorkflowStep;

  // Step 1: Spark & Identity
  title: string;
  subtitle: string;
  authorName: string;
  genre: string;
  rawIdea: string;
  coreMessage: string;
  values: string;
  audience: string;
  mood: string;
  narrativeThreads: string[];
  titleSuggestions: TitleSuggestion[];

  // Chapters (Steps 1, 2, 3)
  chapters: Chapter[];
  activeChapterIndex: number;
  artisticPactMode: boolean;

  // Step 4: Front Cover Workshop
  covers: CoverVariant[];

  // Step 5: Back Cover
  backCover: BackCoverConfig;

  // Step 6: Book Dressing & Appendices
  matter: FrontBackMatter;

  // Step 7: Publisher Dossier
  dossier: PublisherDossierData;
}

export interface BookStats {
  chapterCount: number;
  shortDraftCount: number;
  shortDraftValidatedCount: number;
  literaryChapterCount: number;
  literaryValidatedCount: number;
  shortDraftWords: number;
  literaryWords: number;
  totalBookWords: number;
  estimatedPages: number;
  backCoverWords: number;
}
