export interface SparkResponse {
  titleSuggestions: Array<{ title: string; subtitle: string; angle: string }>;
  narrativeThreads: string[];
  chapters: Array<{ title: string; summary: string; threadEcho: string }>;
}

import { CLE_GEMINI } from '../../static/staticApi';

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: (() => {
      const h: Record<string, string> = { 'Content-Type': 'application/json' };
      try {
        const k = localStorage.getItem(CLE_GEMINI);
        if (k) h['x-gemini-api-key'] = k;
      } catch {
        // stockage indisponible
      }
      return h;
    })(),
    body: JSON.stringify(body),
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // non-json error response
  }

  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Erreur serveur (${response.status}). Veuillez réessayer.`;
    throw new Error(message);
  }

  return data as T;
}

export function requestSparkProposal(payload: {
  rawIdea: string;
  coreMessage: string;
  values: string;
  audience: string;
  authorName: string;
  mood: string;
  genre: string;
  chapterCount: number;
}): Promise<SparkResponse> {
  return postJson<SparkResponse>('/api/gemini/spark', payload);
}

export function requestShortDraft(payload: {
  title: string;
  genre: string;
  mood: string;
  rawIdea: string;
  coreMessage: string;
  values: string;
  chapterTitle: string;
  chapterSummary: string;
  threadEcho: string;
  chapterNumber: number;
  totalChapters: number;
  existingDraft?: string;
  adjustment?: string;
}): Promise<{ text: string }> {
  return postJson<{ text: string }>('/api/gemini/draft-chapter', payload);
}

export function requestLiteraryChapter(payload: {
  title: string;
  genre: string;
  mood: string;
  rawIdea: string;
  coreMessage: string;
  values: string;
  chapterTitle: string;
  chapterSummary: string;
  threadEcho: string;
  shortDraft: string;
  previousContext: string;
  narrativeThreads: string[];
  chapterNumber: number;
  totalChapters: number;
  customGuidance?: string;
}): Promise<{ text: string }> {
  return postJson<{ text: string }>('/api/gemini/literary-chapter', payload);
}

export function requestCoverImage(payload: {
  title: string;
  authorName: string;
  genre: string;
  mood: string;
  rawIdea: string;
  styleLabel: string;
  stylePrompt: string;
  customNotes?: string;
}): Promise<{ imageUrl: string }> {
  return postJson<{ imageUrl: string }>('/api/gemini/cover-image', payload);
}

export function requestEditCover(payload: {
  imageSource: string;
  instruction: string;
  title: string;
}): Promise<{ imageUrl: string }> {
  return postJson<{ imageUrl: string }>('/api/gemini/edit-cover', payload);
}

export function requestBackCoverText(payload: {
  title: string;
  subtitle: string;
  authorName: string;
  genre: string;
  mood: string;
  rawIdea: string;
  coreMessage: string;
  chapterTitles: string[];
  blindMode: boolean;
}): Promise<{ text: string }> {
  return postJson<{ text: string }>('/api/gemini/back-cover-text', payload);
}

export function requestBackCoverImage(payload: {
  frontCoverSource?: string;
  mood: string;
  title: string;
  customNotes?: string;
}): Promise<{ imageUrl: string }> {
  return postJson<{ imageUrl: string }>('/api/gemini/back-cover-image', payload);
}

export function requestPublisherLetter(payload: {
  title: string;
  subtitle: string;
  authorName: string;
  genre: string;
  audience: string;
  mood: string;
  rawIdea: string;
  coreMessage: string;
  backCoverText: string;
  authorBio: string;
  totalWords: number;
  estimatedPages: number;
  chapterCount: number;
  blindModeUsed: boolean;
}): Promise<{ coverLetter: string; intentionNote: string }> {
  return postJson<{ coverLetter: string; intentionNote: string }>('/api/gemini/publisher-letter', payload);
}
