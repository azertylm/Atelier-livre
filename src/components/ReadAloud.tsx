/** Écoute d'un chapitre : voix Kore (POST /api/alphabette/tts), voix de l'appareil en dernier recours. */
import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Square, Volume2 } from 'lucide-react';
import { useCleGemini } from '../hooks/useCleGemini';
import { speechChunks } from '../utils/speech';

type State = 'idle' | 'loading' | 'playing' | 'paused';

export function ReadAloud({ text, what }: { text: string; what: string }) {
  const { cle } = useCleGemini();
  const [state, setState] = useState<State>('idle');
  const [part, setPart] = useState({ index: 0, total: 0 });
  const [voice, setVoice] = useState<'kore' | 'device' | null>(null);
  const [message, setMessage] = useState('');
  const run = useRef(0);
  const ctx = useRef<AudioContext | null>(null);
  const device = useRef<{ chunks: string[]; base: number; index: number } | null>(null);

  const halt = () => {
    run.current++;
    window.speechSynthesis?.cancel();
    void ctx.current?.close().catch(() => {});
    ctx.current = null;
    device.current = null;
  };
  const stop = () => {
    halt();
    setState('idle');
    setVoice(null);
  };
  useEffect(() => halt, []);

  const speakDevice = (session: number) => {
    const d = device.current;
    if (!d || session !== run.current) return;
    if (d.index >= d.chunks.length) return stop();
    if (!window.speechSynthesis) {
      stop();
      setMessage('Cet appareil ne propose aucune voix.');
      return;
    }
    setPart({ index: d.base + d.index + 1, total: d.base + d.chunks.length });
    const u = new SpeechSynthesisUtterance(d.chunks[d.index]) as SpeechSynthesisUtterance & { __ab?: boolean };
    u.__ab = true; // ne pas repasser par le lecteur de la barre
    u.lang = 'fr-FR';
    u.rate = 0.94;
    u.onend = () => {
      if (session !== run.current || device.current !== d) return;
      d.index++;
      speakDevice(session);
    };
    u.onerror = (e) => {
      if (session !== run.current || e.error === 'interrupted' || e.error === 'canceled') return;
      stop();
      setMessage('La voix de l’appareil n’a pas pu démarrer.');
    };
    window.speechSynthesis.speak(u);
  };

  const start = async () => {
    halt();
    (window as unknown as { alphabetteAudio?: { stop(): void } }).alphabetteAudio?.stop();
    const session = run.current;
    const chunks = speechChunks(text);
    if (!chunks.length) return;
    setMessage('');
    setState('loading');
    setPart({ index: 0, total: chunks.length });
    try {
      ctx.current = new AudioContext(); // créé dans le clic (obligatoire sur téléphone)
    } catch {
      ctx.current = null;
    }
    for (let i = 0; i < chunks.length; i++) {
      let audio: AudioBuffer | null = null;
      if (cle && ctx.current) {
        try {
          const r = await fetch('/api/alphabette/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-gemini-api-key': cle },
            body: JSON.stringify({ text: chunks[i] }),
          });
          const data = await r.json();
          if (!data.fallback && data.audioBase64 && ctx.current) {
            const bytes = Uint8Array.from(atob(data.audioBase64), (c) => c.charCodeAt(0));
            audio = await ctx.current.decodeAudioData(bytes.buffer);
          }
        } catch {
          audio = null;
        }
      }
      if (session !== run.current) return;
      if (!audio || !ctx.current) {
        device.current = { chunks: chunks.slice(i), base: i, index: 0 };
        setVoice('device');
        setState('playing');
        speakDevice(session);
        return;
      }
      setVoice('kore');
      setPart({ index: i + 1, total: chunks.length });
      setState((s) => (s === 'paused' ? s : 'playing'));
      await new Promise<void>((resolve) => {
        const source = ctx.current!.createBufferSource();
        source.buffer = audio;
        source.connect(ctx.current!.destination);
        source.onended = () => resolve();
        source.start();
      });
      if (session !== run.current) return;
    }
    stop();
  };

  const pause = () => {
    if (device.current) {
      const d = device.current;
      device.current = { ...d }; // les anciens rappels sont ignorés
      window.speechSynthesis.cancel();
    } else void ctx.current?.suspend();
    setState('paused');
  };
  const resume = () => {
    setState('playing');
    if (device.current) speakDevice(run.current);
    else void ctx.current?.resume();
  };

  const button = 'inline-flex items-center gap-1.5 min-h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer disabled:opacity-40';
  return (
    <div className="space-y-1.5" data-testid="read-aloud">
      <div className="flex flex-wrap items-center gap-2">
        {state === 'idle' && (
          <button type="button" onClick={start} disabled={!text.trim()} className={button}>
            <Volume2 size={16} aria-hidden="true" /> Écouter ce chapitre
          </button>
        )}
        {state === 'playing' && (
          <button type="button" onClick={pause} className={button}>
            <Pause size={16} aria-hidden="true" /> Pause
          </button>
        )}
        {state === 'paused' && (
          <button type="button" onClick={resume} className={button}>
            <Play size={16} aria-hidden="true" /> Reprendre
          </button>
        )}
        {state !== 'idle' && (
          <button type="button" onClick={stop} className={button}>
            <Square size={16} aria-hidden="true" /> Arrêter
          </button>
        )}
      </div>
      <p role="status" className="text-xs text-slate-600 dark:text-slate-400">
        {state === 'idle'
          ? message ||
            (cle ? 'Voix Kore : le texte du chapitre est envoyé à Google.' : 'Sans clé Gemini, c’est la voix de votre appareil (secours) qui lit.')
          : `${state === 'loading' ? 'Préparation' : state === 'paused' ? 'En pause' : 'Lecture'} : ${what} · passage ${part.index || 1} sur ${part.total}${
              voice === 'kore' ? ' · voix Kore' : voice === 'device' ? ' · voix de l’appareil (secours)' : ''
            }`}
      </p>
    </div>
  );
}
