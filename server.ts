import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Free-tier compatible Gemini model used across all book creation & cover illustration routes
const FREE_GEMINI_MODEL = 'gemini-4-hydrogen';

const ASSETS_IMAGES_DIR = path.resolve(__dirname, 'src', 'assets', 'images');

function getAiClient(req?: Request): GoogleGenAI {
  const headerKey = req ? String(req.headers?.['x-gemini-api-key'] ?? '').trim() : '';
  const apiKey = headerKey || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      "Aucune clé Gemini : saisissez votre clé gratuite (Google AI Studio) dans le cadre « Clé Gemini » en haut de l'atelier."
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/** PCM 16 bits mono → WAV (base64), pour les réponses sans en-tête. */
function pcmToWav(base64: string, rate: number): string {
  const pcm = atob(base64);
  const le = (n: number, size: number) => Array.from({ length: size }, (_, i) => String.fromCharCode((n >>> (8 * i)) & 255)).join('');
  const header = `RIFF${le(36 + pcm.length, 4)}WAVEfmt ${le(16, 4)}${le(1, 2)}${le(1, 2)}${le(rate, 4)}${le(rate * 2, 4)}${le(2, 2)}${le(16, 2)}data${le(pcm.length, 4)}`;
  return btoa(header + pcm);
}

function asTrimmedString(value: unknown, maxLen = 8000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      const isTransient = /429|503|UNAVAILABLE|RESOURCE_EXHAUSTED|timeout/i.test(msg);
      if (!isTransient || attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 1200));
    }
  }
  throw lastError;
}

function handleGeminiError(res: Response, error: unknown): void {
  const errObj = error as { status?: number; message?: string };
  const rawMessage = errObj?.message || 'Erreur inattendue lors de la génération.';

  if (errObj?.status === 503) {
    res.status(503).json({ error: rawMessage });
    return;
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(rawMessage)) {
    res.status(403).json({
      error:
        "Clé API Gemini invalide ou refusée. Vérifiez votre clé gratuite dans Settings > Secrets.",
    });
    return;
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(rawMessage)) {
    res.status(429).json({
      error:
        "La limite temporaire de requêtes de la clé gratuite est atteinte. Patientez quelques secondes avant de relancer.",
    });
    return;
  }
  if (/NOT_FOUND|404/i.test(rawMessage)) {
    res.status(502).json({
      error: 'Le modèle Gemini demandé est indisponible pour le moment.',
    });
    return;
  }

  console.error('[Atelier Livre API]', rawMessage);
  res.status(500).json({
    error: 'La génération a échoué momentanément. Veuillez réessayer dans quelques secondes.',
  });
}

function sanitizeEditorialSvg(rawText: string): string | null {
  const match = rawText.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;

  let svg = match[0];

  // Strip dangerous elements, event handlers, script schemes, and external URL references
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(?:iframe|object|embed|link|meta|base)[^>]*>[\s\S]*?<\/(?:iframe|object|embed)>|<(?:iframe|object|embed|link|meta|base)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript:|https?:|data:)[^"]*"|'\s*(?:javascript:|https?:|data:)[^']*')/gi, '')
    .replace(/url\(\s*['"]?(?:https?:|javascript:|data:)[^)]*\)/gi, 'none');

  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg viewBox="0 0 600 800"');
  }

  return svg;
}

// Sans « Buffer » : ce fichier tourne aussi dans le navigateur (version hébergée sans serveur).
function utf8ToBase64(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToUtf8(base64: string): string {
  return new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${utf8ToBase64(svg)}`;
}

function parseImageSource(
  imageSource: string
): { kind: 'svg'; svgText: string } | { kind: 'raster'; mimeType: string; data: string } | null {
  const svgMatch = imageSource.match(/^data:image\/svg\+xml;base64,([A-Za-z0-9+/=\s]+)$/i);
  if (svgMatch) {
    const svgText = base64ToUtf8(svgMatch[1].replace(/\s+/g, ''));
    return { kind: 'svg', svgText: svgText.slice(0, 30000) };
  }

  const dataUrlMatch = imageSource.match(
    /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i
  );
  if (dataUrlMatch) {
    const mime =
      dataUrlMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : dataUrlMatch[1].toLowerCase();
    const base64 = dataUrlMatch[2].replace(/\s+/g, '');
    return { kind: 'raster', mimeType: mime, data: base64 };
  }

  // Allow referencing local bundled assets strictly inside src/assets/images
  if (imageSource.startsWith('/src/assets/images/')) {
    const fileName = imageSource.slice('/src/assets/images/'.length);
    if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) return null;
    const resolved = path.resolve(ASSETS_IMAGES_DIR, fileName);
    if (!resolved.startsWith(ASSETS_IMAGES_DIR + path.sep)) return null;
    if (!fs.existsSync(resolved)) return null;
    const ext = path.extname(resolved).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const data = fs.readFileSync(resolved).toString('base64');
    return { kind: 'raster', mimeType, data };
  }

  return null;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY?.trim() || _req.headers['x-gemini-api-key']),
      model: FREE_GEMINI_MODEL,
      freeTierCompatible: true,
    });
  });

  // Step 1: Propose 3 titles/subtitles + detailed chapter plan
  // Voix unique Alphabette « Kore ». Sans clé ou en cas d'échec : { fallback: true }.
  app.post('/api/alphabette/tts', async (req: Request, res: Response) => {
    const text = asTrimmedString(req.body?.text, 3500);
    const key = String(req.headers?.['x-gemini-api-key'] ?? '').trim() || process.env.GEMINI_API_KEY?.trim();
    if (text && key) {
      for (const model of ['gemini-3.8-flash-lite-tts', 'gemini-2.5-flash-preview-tts']) {
        try {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text }] }],
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
              },
            }),
            signal: AbortSignal.timeout(14000),
          });
          if (!r.ok) continue;
          const data: any = await r.json();
          const audio = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
          if (!audio?.data) continue;
          const rate = /rate=(\d+)/.exec(audio.mimeType || '')?.[1];
          return res.json({ fallback: false, audioBase64: rate ? pcmToWav(audio.data, Number(rate)) : audio.data, mimeType: 'audio/wav' });
        } catch {
          // modèle suivant
        }
      }
    }
    res.json({ fallback: true, audioBase64: null });
  });

  app.post('/api/gemini/spark', async (req: Request, res: Response) => {
    try {
      const rawIdea = asTrimmedString(req.body?.rawIdea, 4000);
      const coreMessage = asTrimmedString(req.body?.coreMessage, 2000);
      const values = asTrimmedString(req.body?.values, 1500);
      const audience = asTrimmedString(req.body?.audience, 800);
      const authorName = asTrimmedString(req.body?.authorName, 200);
      const mood = asTrimmedString(req.body?.mood, 500);
      const genre = asTrimmedString(req.body?.genre, 200) || 'Roman sensible';
      const chapterCount = Math.min(12, Math.max(3, Number(req.body?.chapterCount) || 6));

      if (!rawIdea && !coreMessage) {
        res.status(400).json({
          error:
            'Décrivez au moins votre idée brute ou votre message central avant de lancer la proposition.',
        });
        return;
      }

      const ai = getAiClient(req);
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: FREE_GEMINI_MODEL,
          contents: `Voici l'étincelle d'un futur livre en français :
- Genre : ${genre}
- Auteur : ${authorName || 'Auteur indépendant'}
- Idée brute : ${rawIdea}
- Message central : ${coreMessage}
- Valeurs portées : ${values}
- Public cible : ${audience}
- Ambiance recherchée : ${mood}
- Nombre de chapitres souhaités : ${chapterCount}

Propose exactement 3 pistes contrastées de titres et sous-titres en français élégant (sans clichés), ainsi qu'un plan détaillé en ${chapterCount} chapitres qui tisse de vrais fils rouges narratifs (personnages qui se croisent, objets symboliques qui reviennent, surprises qui se répondent) sans jamais donner de leçons au lecteur.`,
          config: {
            systemInstruction:
              "Tu es un directeur littéraire français exigeant et bienveillant (style Actes Sud, Gallimard, L'Iconoclaste). Tu conçois des architectures de livres sensibles, vivantes, incarnées, qui font ressentir plutôt que démontrer. Réponds uniquement en français parfait.",
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                titleSuggestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      subtitle: { type: Type.STRING },
                      angle: { type: Type.STRING },
                    },
                    required: ['title', 'subtitle', 'angle'],
                  },
                },
                narrativeThreads: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                chapters: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      threadEcho: { type: Type.STRING },
                    },
                    required: ['title', 'summary', 'threadEcho'],
                  },
                },
              },
              required: ['titleSuggestions', 'narrativeThreads', 'chapters'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // Step 2: Generate or adjust Short Version / Manifesto chapter
  app.post('/api/gemini/draft-chapter', async (req: Request, res: Response) => {
    try {
      const title = asTrimmedString(req.body?.title, 300);
      const genre = asTrimmedString(req.body?.genre, 200);
      const mood = asTrimmedString(req.body?.mood, 500);
      const rawIdea = asTrimmedString(req.body?.rawIdea, 3000);
      const coreMessage = asTrimmedString(req.body?.coreMessage, 2000);
      const values = asTrimmedString(req.body?.values, 1500);
      const chapterTitle = asTrimmedString(req.body?.chapterTitle, 300);
      const chapterSummary = asTrimmedString(req.body?.chapterSummary, 2000);
      const threadEcho = asTrimmedString(req.body?.threadEcho, 1000);
      const chapterNumber = Number(req.body?.chapterNumber) || 1;
      const totalChapters = Number(req.body?.totalChapters) || 6;
      const existingDraft = asTrimmedString(req.body?.existingDraft, 6000);
      const adjustment = asTrimmedString(req.body?.adjustment, 1000);

      if (!chapterTitle) {
        res.status(400).json({ error: 'Le titre du chapitre est requis.' });
        return;
      }

      const ai = getAiClient(req);
      const prompt =
        existingDraft && adjustment
          ? `Voici le premier jet actuel du chapitre ${chapterNumber}/${totalChapters} ("${chapterTitle}") du livre "${title}" :

${existingDraft}

L'auteur demande cet ajustement précis : "${adjustment}".
Réécris ce premier jet court (280 à 380 mots) en français sensible, fluide et incarné. Ne donne jamais de leçons ni de conseils directs en "il faut" : fais vivre les images, les sensations et les émotions. Ne mets pas de titre en en-tête, donne directement les paragraphes.`
          : `Écris le premier jet court / manifeste (280 à 380 mots) du chapitre ${chapterNumber}/${totalChapters} intitulé "${chapterTitle}" pour le livre "${title}" (${genre}).

ADN du livre :
- Idée : ${rawIdea}
- Message central : ${coreMessage}
- Valeurs : ${values}
- Ambiance : ${mood}
- Intention de ce chapitre : ${chapterSummary}
- Fil rouge à effleurer : ${threadEcho}

Règles absolues :
- Fais ressentir les paysages, les gestes et les émotions sans jamais faire la morale ni donner de conseils directs.
- Style clair, chaleureux, littéraire, rythmé en 4 à 6 paragraphes respirants.
- Ne répète pas le titre du chapitre au début, commence directement par le texte.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: FREE_GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction:
              "Tu es un écrivain français artisanal et sensible. Tu écris des textes courts, lumineux et incarnés qui posent le ton, le rythme et le cœur émotionnel d'un livre sans jamais prêcher.",
          },
        })
      );

      const text = (response.text ?? '').trim();
      if (!text) {
        res.status(502).json({ error: 'Réponse vide reçue du modèle.' });
        return;
      }
      res.json({ text });
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // Step 3: Full Literary Edition chapter (100% Free-tier compatible)
  app.post('/api/gemini/literary-chapter', async (req: Request, res: Response) => {
    try {
      const title = asTrimmedString(req.body?.title, 300);
      const genre = asTrimmedString(req.body?.genre, 200);
      const mood = asTrimmedString(req.body?.mood, 500);
      const rawIdea = asTrimmedString(req.body?.rawIdea, 3000);
      const coreMessage = asTrimmedString(req.body?.coreMessage, 2000);
      const values = asTrimmedString(req.body?.values, 1500);
      const chapterTitle = asTrimmedString(req.body?.chapterTitle, 300);
      const chapterSummary = asTrimmedString(req.body?.chapterSummary, 2000);
      const threadEcho = asTrimmedString(req.body?.threadEcho, 1000);
      const shortDraft = asTrimmedString(req.body?.shortDraft, 4000);
      const previousContext = asTrimmedString(req.body?.previousContext, 4000);
      const narrativeThreads = Array.isArray(req.body?.narrativeThreads)
        ? req.body.narrativeThreads.map((t: unknown) => asTrimmedString(t, 300)).filter(Boolean)
        : [];
      const chapterNumber = Number(req.body?.chapterNumber) || 1;
      const totalChapters = Number(req.body?.totalChapters) || 6;
      const customGuidance = asTrimmedString(req.body?.customGuidance, 1000);

      if (!chapterTitle) {
        res.status(400).json({ error: 'Le titre du chapitre est requis.' });
        return;
      }

      const ai = getAiClient(req);
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: FREE_GEMINI_MODEL,
          contents: `Rédige la Grande Édition Littéraire complète du chapitre ${chapterNumber} sur ${totalChapters} intitulé "${chapterTitle}" pour le livre "${title}" (${genre}).

ADN de l'œuvre :
- Idée fondatrice : ${rawIdea}
- Message central : ${coreMessage}
- Valeurs : ${values}
- Ambiance : ${mood}
- Fils rouges de l'ouvrage : ${narrativeThreads.join(' ; ') || 'Personnages récurrents et objets symboliques'}

Repères de ce chapitre :
- Résumé / cap narratif : ${chapterSummary}
- Écho du fil rouge : ${threadEcho}
${shortDraft ? `- Premier jet sensible à amplifier et incarner :\n${shortDraft}` : ''}
${previousContext ? `- Continuité des chapitres précédents :\n${previousContext}` : ''}
${customGuidance ? `- Consigne particulière de l'auteur : ${customGuidance}` : ''}

Exigences littéraires impératives :
- Longueur : entre 950 et 1300 mots en français littéraire irréprochable.
- Scènes pleinement vécues : sensations (lumières, odeurs, matières, silences), dialogues naturels avec tirets cadratins (—), personnages récurrents dotés d'une vraie présence humaine.
- Intègre subtilement les fils rouges et prépare une résonance ou une petite surprise pour la suite.
- NE JAMAIS donner de leçon, ni conclure par une morale explicite. Laisse le lecteur ressentir par lui-même.
- Ne mets ni numéro ni titre de chapitre en tête, ne mets pas de balises Markdown (# ou **), écris uniquement de beaux paragraphes littéraires séparés par des lignes vides.`,
          config: {
            systemInstruction:
              "Tu es un grand romancier et essayiste francophone. Ton écriture est sensible, cinématographique, précise, rythmée, digne d'une maison d'édition littéraire française. Tu incarnes les idées par des scènes vivantes et des silences justes.",
          },
        })
      );

      const text = (response.text ?? '').trim();
      if (!text) {
        res.status(502).json({ error: 'Réponse vide reçue du modèle.' });
        return;
      }
      res.json({ text });
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // Step 4: Generate bespoke French editorial book cover SVG via free-tier Gemini
  app.post('/api/gemini/cover-image', async (req: Request, res: Response) => {
    try {
      const title = asTrimmedString(req.body?.title, 200);
      const authorName = asTrimmedString(req.body?.authorName, 120);
      const genre = asTrimmedString(req.body?.genre, 150);
      const mood = asTrimmedString(req.body?.mood, 400);
      const rawIdea = asTrimmedString(req.body?.rawIdea, 1200);
      const styleLabel = asTrimmedString(req.body?.styleLabel, 150) || 'Aquarelle poétique';
      const stylePrompt = asTrimmedString(req.body?.stylePrompt, 600);
      const customNotes = asTrimmedString(req.body?.customNotes, 600);

      if (!title && !rawIdea) {
        res
          .status(400)
          .json({ error: 'Indiquez un titre ou une idée de livre pour illustrer la couverture.' });
        return;
      }

      const ai = getAiClient(req);
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: FREE_GEMINI_MODEL,
          contents: `Crée une illustration de couverture de livre artistique, riche, nuancée et digne d'une grande maison d'édition française (format SVG pur viewBox="0 0 600 800").

Contexte du livre :
- Titre d'inspiration : "${title}" (${genre}, auteur : ${authorName || 'Auteur'})
- Ambiance : ${mood}
- Univers et symboles : ${rawIdea}
- Direction graphique choisie (${styleLabel}) : ${stylePrompt || styleLabel}
${customNotes ? `- Consigne précise de l'auteur : ${customNotes}` : ''}

Exigences artistiques et techniques STRICTES :
1. Retourne UNIQUEMENT un document SVG complet commençant par <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800"> et se terminant par </svg>. Aucun texte hors du SVG, aucun bloc markdown.
2. Utilise de riches dégradés (<linearGradient>, <radialGradient>), des filtres doux de grain papier ou de lavis (<filter>, <feTurbulence>, <feGaussianBlur>), des plans superposés (ciel/horizon, architecture ou nature, silhouettes détaillées, objets symboliques lumineux au premier plan) pour un rendu illustré digne d'un album d'art.
3. Laisse le tiers supérieur (y=0 à y=230) calme, lumineux et respirant pour que la typographie de la couverture reste parfaitement lisible.
4. N'écris AUCUN texte ni lettre (<text>) dans le SVG : l'illustration doit être purement visuelle.
5. Aucun script, aucune image externe.`,
          config: {
            systemInstruction:
              "Tu es un illustrateur éditorial français de premier plan (ligne claire, gravure contemporaine, aquarelle stylisée et art d'affiche littéraire). Tu composes des illustrations SVG riches, poétiques et harmonieuses.",
          },
        })
      );

      const sanitized = sanitizeEditorialSvg(response.text ?? '');
      if (!sanitized) {
        res.status(502).json({
          error: "L'illustration n'a pas pu être assemblée. Essayez de relancer la création.",
        });
        return;
      }
      res.json({ imageUrl: svgToDataUrl(sanitized) });
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // Step 4: Iterative cover edit via free-tier Gemini
  app.post('/api/gemini/edit-cover', async (req: Request, res: Response) => {
    try {
      const imageSource = typeof req.body?.imageSource === 'string' ? req.body.imageSource : '';
      const instruction = asTrimmedString(req.body?.instruction, 1000);
      const title = asTrimmedString(req.body?.title, 200);

      if (!imageSource || !instruction) {
        res.status(400).json({
          error: 'Sélectionnez une piste visuelle et saisissez une consigne de retouche.',
        });
        return;
      }

      const parsed = parseImageSource(imageSource);
      if (!parsed) {
        res.status(400).json({ error: "Format d'image source non pris en charge pour la retouche." });
        return;
      }

      const ai = getAiClient(req);
      const contents =
        parsed.kind === 'svg'
          ? `Voici l'illustration SVG actuelle de la couverture du livre "${title}" :

${parsed.svgText}

Applique fidèlement cette retouche demandée par l'auteur : "${instruction}".
Conserve l'harmonie colorée et la qualité éditoriale (viewBox="0 0 600 800"), laisse le tiers supérieur respirant pour la typographie, sans aucun élément <text> ni script. Retourne uniquement le SVG complet.`
          : {
              parts: [
                {
                  inlineData: {
                    data: parsed.data,
                    mimeType: parsed.mimeType,
                  },
                },
                {
                  text: `En t'inspirant fidèlement de la composition, de la palette et de l'atmosphère de cette couverture du livre "${title}", crée une nouvelle version illustrée en SVG éditorial riche (viewBox="0 0 600 800", width="600", height="800") qui applique cette retouche précise de l'auteur : "${instruction}". Utilise de riches dégradés, des plans détaillés et des textures douces, laisse le tiers supérieur respirant, n'inclus aucun <text> ni script, et retourne uniquement le SVG complet.`,
                },
              ],
            };

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: FREE_GEMINI_MODEL,
          contents,
          config: {
            systemInstruction:
              "Tu es un directeur artistique et illustrateur éditorial français. Tu retouches des couvertures de livres en SVG de très haute qualité esthétique.",
          },
        })
      );

      const sanitized = sanitizeEditorialSvg(response.text ?? '');
      if (!sanitized) {
        res.status(502).json({
          error: "La retouche n'a pas renvoyé d'illustration valide. Réessayez avec une consigne plus simple.",
        });
        return;
      }
      res.json({ imageUrl: svgToDataUrl(sanitized) });
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // Step 5: Back cover calibrated blurb (~130 words, zero spoilers)
  app.post('/api/gemini/back-cover-text', async (req: Request, res: Response) => {
    try {
      const title = asTrimmedString(req.body?.title, 250);
      const subtitle = asTrimmedString(req.body?.subtitle, 250);
      const authorName = asTrimmedString(req.body?.authorName, 150);
      const genre = asTrimmedString(req.body?.genre, 150);
      const mood = asTrimmedString(req.body?.mood, 400);
      const rawIdea = asTrimmedString(req.body?.rawIdea, 2500);
      const coreMessage = asTrimmedString(req.body?.coreMessage, 1500);
      const chapterTitles = Array.isArray(req.body?.chapterTitles)
        ? req.body.chapterTitles.map((t: unknown) => asTrimmedString(t, 200)).filter(Boolean)
        : [];
      const blindMode = Boolean(req.body?.blindMode);

      if (!title && !rawIdea) {
        res.status(400).json({
          error: 'Complétez les informations du livre avant de générer la 4e de couverture.',
        });
        return;
      }

      const ai = getAiClient(req);
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: FREE_GEMINI_MODEL,
          contents: `Rédige le texte de quatrième de couverture en français pour le livre suivant :
- Titre : ${title}
${subtitle ? `- Sous-titre : ${subtitle}` : ''}
- Auteur : ${authorName}
- Genre : ${genre}
- Ambiance : ${mood}
- Idée / univers : ${rawIdea}
- Message central : ${coreMessage}
- Titres de chapitres (pour l'atmosphère uniquement) : ${chapterTitles.join(' · ')}
${blindMode ? "- IMPORTANT : L'auteur utilise le Mode Pacte Artistique (il ne veut pas découvrir les rebondissements ni la fin de son propre livre)." : ''}

Contraintes strictes :
- Calibre précisément le texte autour de 125 à 140 mots (en 2 à 3 paragraphes fluides).
- Donne immédiatement envie d'ouvrir le livre grâce à une promesse sensible et une atmosphère forte.
- NE JAMAIS raconter l'intrigue complète, NE JAMAIS révéler de surprise ou de dénouement.
- Pas de superlatifs publicitaires creux (« chef-d'œuvre incontournable »), reste sobre, élégant et vrai.`,
          config: {
            systemInstruction:
              "Tu es éditeur littéraire français, spécialiste des quatrièmes de couverture sobres, magnétiques et rigoureusement sans divulgâchage.",
          },
        })
      );

      const text = (response.text ?? '').trim();
      res.json({ text });
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // Step 5: Generate matching back cover SVG artwork via free-tier Gemini
  app.post('/api/gemini/back-cover-image', async (req: Request, res: Response) => {
    try {
      const frontCoverSource =
        typeof req.body?.frontCoverSource === 'string' ? req.body.frontCoverSource : '';
      const mood = asTrimmedString(req.body?.mood, 400);
      const title = asTrimmedString(req.body?.title, 200);
      const customNotes = asTrimmedString(req.body?.customNotes, 500);

      const ai = getAiClient(req);
      const parsed = frontCoverSource ? parseImageSource(frontCoverSource) : null;

      const basePrompt = `Crée un fond graphique de QUATRIÈME DE COUVERTURE (dos du livre) sobre, lumineux et assorti au livre "${title}" (ambiance : ${mood}) en SVG pur viewBox="0 0 600 800" width="600" height="800".
${customNotes ? `Préférence de l'auteur : ${customNotes}.` : ''}
Exigences :
- Garde le centre (75% de la surface) très clair, aéré, doux et uniforme (teinte papier coton, brume pâle ou lavis léger) pour assurer un contraste parfait du texte de 4e de couverture, de la bio et du code-barres.
- Place uniquement un délicat écho graphique en haut (lavis léger) et/ou sur le bord inférieur (herbes, vague discrète, motif fin).
- N'inclus AUCUN élément <text>, aucun code-barres, aucun script. Retourne uniquement le SVG complet.`;

      const contents =
        parsed?.kind === 'raster'
          ? {
              parts: [
                { inlineData: { data: parsed.data, mimeType: parsed.mimeType } },
                { text: `${basePrompt}\nReprends exactement la palette chromatique de la 1re de couverture jointe.` },
              ],
            }
          : parsed?.kind === 'svg'
            ? `${basePrompt}\nReprends la palette chromatique de ce SVG de 1re de couverture :\n${parsed.svgText.slice(0, 6000)}`
            : basePrompt;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: FREE_GEMINI_MODEL,
          contents,
          config: {
            systemInstruction:
              "Tu es maquettiste et illustrateur d'édition française. Tu crées des fonds de 4e de couverture minimalistes, raffinés et parfaitement lisibles en SVG.",
          },
        })
      );

      const sanitized = sanitizeEditorialSvg(response.text ?? '');
      if (!sanitized) {
        res.status(502).json({ error: 'Impossible de générer le visuel de 4e de couverture.' });
        return;
      }
      res.json({ imageUrl: svgToDataUrl(sanitized) });
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // Step 7: Publisher cover letter & editorial note
  app.post('/api/gemini/publisher-letter', async (req: Request, res: Response) => {
    try {
      const title = asTrimmedString(req.body?.title, 250);
      const subtitle = asTrimmedString(req.body?.subtitle, 250);
      const authorName = asTrimmedString(req.body?.authorName, 150);
      const genre = asTrimmedString(req.body?.genre, 150);
      const audience = asTrimmedString(req.body?.audience, 400);
      const mood = asTrimmedString(req.body?.mood, 400);
      const rawIdea = asTrimmedString(req.body?.rawIdea, 2500);
      const coreMessage = asTrimmedString(req.body?.coreMessage, 1500);
      const backCoverText = asTrimmedString(req.body?.backCoverText, 2000);
      const authorBio = asTrimmedString(req.body?.authorBio, 1200);
      const totalWords = Number(req.body?.totalWords) || 0;
      const estimatedPages = Number(req.body?.estimatedPages) || 0;
      const chapterCount = Number(req.body?.chapterCount) || 0;
      const blindModeUsed = Boolean(req.body?.blindModeUsed);

      const ai = getAiClient(req);
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: FREE_GEMINI_MODEL,
          contents: `Rédige deux textes distincts pour le dossier d'envoi à une maison d'édition française :
1) "coverLetter" : une lettre d'accompagnement professionnelle, chaleureuse et concise (220 à 280 mots) adressée au comité de lecture.
2) "intentionNote" : une note d'intention éditoriale claire et incarnée (180 à 230 mots) expliquant la genèse, le positionnement et la singularité de l'ouvrage.

Données du manuscrit :
- Titre : ${title}${subtitle ? ` — ${subtitle}` : ''}
- Auteur : ${authorName || 'Auteur'}
- Genre : ${genre}
- Public visé : ${audience}
- Ambiance : ${mood}
- Volume : ${totalWords} mots (environ ${estimatedPages} pages), ${chapterCount} chapitres
- Idée / message : ${rawIdea} / ${coreMessage}
- 4e de couverture : ${backCoverText}
- Biographie auteur : ${authorBio}
${blindModeUsed ? "- Démarche singulière : livre conçu selon un Pacte Artistique (création sensible et organique en écriture à l'aveugle)." : ''}`,
          config: {
            systemInstruction:
              "Tu es agent littéraire français. Tu rédiges des dossiers éditoriaux irréprochables, sobres, convaincants et respectueux des usages des comités de lecture francophones.",
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                coverLetter: { type: Type.STRING },
                intentionNote: { type: Type.STRING },
              },
              required: ['coverLetter', 'intentionNote'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Atelier Livre server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
