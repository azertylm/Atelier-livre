import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart2,
  Crown,
  Heart,
  LayoutGrid,
  Moon,
  MoreHorizontal,
  Star,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ALPHABETTE_APPS } from '../data/seedBook';

interface AlphabetteDoubleBarProps {
  bigMode: boolean;
  onToggleBigMode: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  simpleMode: boolean;
  onToggleSimpleMode: () => void;
  onResetHome: () => void;
  onNotify: (message: string) => void;
}

type ActiveModal =
  | null
  | 'all-apps'
  | 'news'
  | 'subscription'
  | 'donate'
  | 'install'
  | 'feedback'
  | 'language';

const FAVORITES_KEY = 'alphabette_favorite_apps_v1';
const PINNED_KEY = 'alphabette_pinned_atelier_livre_v1';
const LANG_KEY = 'alphabette_lang_v1';

export const AlphabetteDoubleBar: React.FC<AlphabetteDoubleBarProps> = ({
  bigMode,
  onToggleBigMode,
  darkMode,
  onToggleDarkMode,
  simpleMode,
  onToggleSimpleMode,
  onResetHome,
  onNotify,
}) => {
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pinned, setPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PINNED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      return saved ? (JSON.parse(saved) as string[]) : ['atelier-livre'];
    } catch {
      return ['atelier-livre'];
    }
  });
  const [selectedLang, setSelectedLang] = useState<string>(() => {
    try {
      return localStorage.getItem(LANG_KEY) || 'FR';
    } catch {
      return 'FR';
    }
  });
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setActiveModal(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleFavoriteApp = (appId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(appId) ? prev.filter((id) => id !== appId) : [...prev, appId];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleTogglePin = () => {
    const next = !pinned;
    setPinned(next);
    try {
      localStorage.setItem(PINNED_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
    setMenuOpen(false);
    onNotify(next ? 'Atelier Livre épinglée dans vos favoris.' : 'Épingle retirée.');
  };

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onNotify("La lecture à haute voix n'est pas disponible sur ce navigateur.");
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    const mainEl = document.querySelector('main');
    const textToRead = (mainEl?.textContent || '').replace(/\s+/g, ' ').trim();
    if (!textToRead) {
      onNotify('Aucun contenu à lire sur cette page.');
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToRead.slice(0, 4500));
    utterance.lang = 'fr-FR';
    utterance.rate = 0.96;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleSimpleModeClick = () => {
    onToggleSimpleMode();
    setMenuOpen(false);
    onNotify(
      !simpleMode
        ? 'Mode simple activé : interface apaisée et texte agrandi.'
        : 'Mode simple désactivé.'
    );
  };

  const handlePrint = () => {
    setMenuOpen(false);
    setTimeout(() => window.print(), 100);
  };

  const handleSaveLang = (code: string) => {
    setSelectedLang(code);
    try {
      localStorage.setItem(LANG_KEY, code);
    } catch {
      // ignore
    }
    setActiveModal(null);
    onNotify(`Langue définie sur ${code === 'FR' ? 'Français (FR)' : code}.`);
  };

  const newApps = ALPHABETTE_APPS.filter((a) => a.isNew);

  return (
    <>
      <header
        className="no-print sticky top-0 z-40 w-full select-none"
        style={{ fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif' }}
      >
        {/* 1. BARRE SUPÉRIEURE (Top Bar Écosystème) — dimensions strictement en px */}
        <div className="w-full bg-[#182334] dark:bg-[#0b1220] text-white h-[46px] sm:h-[50px] px-[10px] sm:px-[16px] flex items-center justify-between gap-[6px] flex-nowrap">
          <div className="flex items-center gap-[6px] sm:gap-[10px] min-w-0 flex-nowrap">
            {/* Logo + Nom */}
            <a
              href="https://alphabette.fr"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-[7px] shrink-0 text-white hover:opacity-90 transition-opacity rounded-[8px] py-[2px]"
              aria-label="Accueil Alphabette (alphabette.fr)"
            >
              <span className="w-[26px] h-[26px] sm:w-[28px] sm:h-[28px] rounded-full bg-[#3355d1] flex items-center justify-center font-bold text-[15px] sm:text-[16px] leading-none text-white shrink-0">
                a
              </span>
              <span className="font-bold text-[15px] sm:text-[17px] tracking-tight leading-none lowercase whitespace-nowrap">
                alphabette
              </span>
            </a>

            {/* Bouton .eu */}
            <a
              href="https://alphabette.eu"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Laboratoire Alphabette (alphabette.eu)"
              className="w-[34px] h-[34px] sm:w-[36px] sm:h-[36px] rounded-full bg-white/10 hover:bg-white/20 transition-colors flex items-center justify-center text-[12px] sm:text-[13px] font-semibold text-white shrink-0"
            >
              .eu
            </a>

            {/* Bouton Toutes les applis */}
            <button
              type="button"
              onClick={() => setActiveModal('all-apps')}
              aria-label="Toutes les applis de la suite Alphabette"
              className="h-[34px] w-[34px] sm:w-auto sm:h-[36px] sm:px-[10px] rounded-full bg-white/10 hover:bg-white/20 transition-colors flex items-center justify-center gap-[6px] text-white shrink-0 cursor-pointer"
            >
              <LayoutGrid size={17} aria-hidden="true" />
              <span className="hidden sm:inline text-[12.5px] font-medium whitespace-nowrap">
                Toutes les applis
              </span>
            </button>

            {/* Bouton NEW */}
            <button
              type="button"
              onClick={() => setActiveModal('news')}
              aria-label="Nouveautés de la suite Alphabette"
              className="w-[34px] h-[34px] sm:w-[36px] sm:h-[36px] rounded-full bg-white/10 hover:bg-white/20 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            >
              <span className="px-[4px] py-[2px] rounded-[4px] bg-gradient-to-b from-sky-200 to-sky-400 text-[#0f172a] text-[9px] font-extrabold tracking-tight leading-none uppercase">
                NEW
              </span>
            </button>
          </div>

          {/* Bloc de droite : Bouton Abonnement */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveModal('subscription')}
              aria-label="Informations sur l'abonnement Alphabette"
              className="h-[34px] sm:h-[36px] px-[10px] sm:px-[14px] rounded-full bg-white/10 hover:bg-white/15 transition-colors flex items-center gap-[5px] shrink-0 cursor-pointer"
              style={{ border: '1.5px solid #f59e0b' }}
            >
              <Crown size={14} className="text-[#f59e0b] shrink-0" aria-hidden="true" />
              <span className="text-[12.5px] sm:text-[13.5px] font-bold text-[#fbbf24] whitespace-nowrap leading-none">
                Abonnement
              </span>
            </button>
          </div>
        </div>

        {/* 2. BARRE INFÉRIEURE (Barre d'Application & Accessibilité) — dimensions strictement en px */}
        <div className="w-full bg-white dark:bg-[#0f172a] border-b border-[#e2e8f0] dark:border-[#334155] h-[54px] sm:h-[58px] px-[10px] sm:px-[16px] flex items-center justify-between gap-[6px] flex-nowrap">
          {/* Bloc de gauche : Titre & Sous-titre */}
          <div className="min-w-0 flex-1 flex flex-col justify-center">
            <button
              type="button"
              onClick={onResetHome}
              className="flex items-center gap-[5px] text-left min-w-0 cursor-pointer group"
              aria-label="Revenir à l'accueil de Atelier Livre"
            >
              <span className="font-bold text-[14.5px] sm:text-[20px] tracking-tight text-[#3f51b5] dark:text-white leading-[1.15] truncate group-hover:opacity-85">
                Atelier Livre
              </span>
              {pinned && (
                <Star
                  size={13}
                  className="text-[#f59e0b] fill-[#f59e0b] shrink-0"
                  aria-label="Application épinglée"
                />
              )}
            </button>
            <span className="text-[9px] sm:text-[10.5px] uppercase tracking-[0.04em] text-[#64748b] dark:text-[#94a3b8] leading-[1.2] truncate">
              ÉCRIRE ET PUBLIER
            </span>
          </div>

          {/* Bloc de droite : EXACTEMENT 5 boutons d'accessibilité & menu */}
          <div className="flex items-center gap-[4px] sm:gap-[7px] shrink-0 flex-nowrap">
            {/* 1. Bouton Don */}
            <button
              type="button"
              onClick={() => setActiveModal('donate')}
              aria-label="Soutenir Alphabette par un don"
              className="w-[34px] h-[34px] sm:w-[38px] sm:h-[38px] rounded-[10px] sm:rounded-[11px] bg-[#db2777] hover:bg-[#be185d] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Heart size={17} className="text-white fill-white" aria-hidden="true" />
            </button>

            {/* 2. Bouton BIG */}
            <button
              type="button"
              onClick={onToggleBigMode}
              aria-pressed={bigMode}
              aria-label={bigMode ? 'Désactiver le mode grand texte BIG' : 'Activer le mode grand texte BIG'}
              className={`h-[34px] sm:h-[38px] px-[8px] sm:px-[11px] rounded-[10px] sm:rounded-[11px] transition-colors flex items-center gap-[4px] shrink-0 cursor-pointer ${
                bigMode
                  ? 'bg-[#312e81] ring-2 ring-[#818cf8]'
                  : 'bg-[#4338ca] hover:bg-[#3730a3]'
              }`}
            >
              <span className="text-white font-bold text-[12px] sm:text-[14px] leading-none whitespace-nowrap">
                BIG
              </span>
              <BarChart2 size={14} className="text-white shrink-0" aria-hidden="true" />
            </button>

            {/* 3. Bouton Mode Nuit / Jour */}
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Passer en mode jour (papier clair)' : 'Passer en mode nuit (Onyx sombre)'}
              aria-pressed={darkMode}
              className="w-[34px] h-[34px] sm:w-[38px] sm:h-[38px] rounded-full bg-[#f1f5f9] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] hover:bg-[#e2e8f0] dark:hover:bg-[#334155] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            >
              {darkMode ? (
                <Sun size={17} className="text-[#fbbf24]" aria-hidden="true" />
              ) : (
                <Moon size={17} className="text-[#334155]" aria-hidden="true" />
              )}
            </button>

            {/* 4. Bouton Lecture à haute voix */}
            <button
              type="button"
              onClick={handleToggleSpeech}
              aria-label={isSpeaking ? 'Arrêter la lecture à haute voix' : 'Lire la page à haute voix'}
              aria-pressed={isSpeaking}
              className={`w-[34px] h-[34px] sm:w-[38px] sm:h-[38px] rounded-full border transition-colors flex items-center justify-center shrink-0 cursor-pointer ${
                isSpeaking
                  ? 'bg-[#047857] border-[#047857] text-white'
                  : 'bg-[#f1f5f9] dark:bg-[#1e293b] border-[#e2e8f0] dark:border-[#334155] text-[#334155] dark:text-[#e2e8f0] hover:bg-[#e2e8f0] dark:hover:bg-[#334155]'
              }`}
            >
              {isSpeaking ? (
                <VolumeX size={17} aria-hidden="true" />
              ) : (
                <Volume2 size={17} aria-hidden="true" />
              )}
            </button>

            {/* 5. Bouton Plus d'options (...) */}
            <div className="relative" ref={menuContainerRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Plus d'options"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="w-[34px] h-[34px] sm:w-[38px] sm:h-[38px] rounded-full bg-[#f1f5f9] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] text-[#334155] dark:text-[#e2e8f0] hover:bg-[#e2e8f0] dark:hover:bg-[#334155] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
              >
                <MoreHorizontal size={18} aria-hidden="true" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Menu d'options de l'application"
                  className="absolute right-0 mt-[8px] w-[260px] rounded-[12px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] shadow-xl py-[6px] z-50 text-[14px] text-[#0f172a] dark:text-[#f8fafc]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleTogglePin}
                    className="w-full px-[14px] py-[10px] text-left hover:bg-[#f1f5f9] dark:hover:bg-[#334155] flex items-center justify-between gap-[8px] cursor-pointer"
                  >
                    <span>⭐ Épingler cette appli</span>
                    {pinned && <span className="text-[11px] font-semibold text-[#d97706]">Actif</span>}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setActiveModal('subscription');
                    }}
                    className="w-full px-[14px] py-[10px] text-left hover:bg-[#f1f5f9] dark:hover:bg-[#334155] flex items-center gap-[8px] cursor-pointer"
                  >
                    <span>👤 Mon inscription</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSimpleModeClick}
                    className="w-full px-[14px] py-[10px] text-left hover:bg-[#f1f5f9] dark:hover:bg-[#334155] flex items-center justify-between gap-[8px] cursor-pointer"
                  >
                    <span>🧘 Mode simple</span>
                    {simpleMode && <span className="text-[11px] font-semibold text-[#4338ca] dark:text-[#a5b4fc]">Actif</span>}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setActiveModal('install');
                    }}
                    className="w-full px-[14px] py-[10px] text-left hover:bg-[#f1f5f9] dark:hover:bg-[#334155] flex items-center gap-[8px] cursor-pointer"
                  >
                    <span>📱 Installer sur mon téléphone</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setFeedbackSent(false);
                      setActiveModal('feedback');
                    }}
                    className="w-full px-[14px] py-[10px] text-left hover:bg-[#f1f5f9] dark:hover:bg-[#334155] flex items-center gap-[8px] cursor-pointer"
                  >
                    <span>💬 Donner mon avis</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handlePrint}
                    className="w-full px-[14px] py-[10px] text-left hover:bg-[#f1f5f9] dark:hover:bg-[#334155] flex items-center gap-[8px] cursor-pointer"
                  >
                    <span>🖨️ Imprimer</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setActiveModal('language');
                    }}
                    className="w-full px-[14px] py-[10px] text-left hover:bg-[#f1f5f9] dark:hover:bg-[#334155] flex items-center justify-between gap-[8px] cursor-pointer"
                  >
                    <span>🌐 Langue</span>
                    <span className="text-[12px] font-semibold text-[#64748b] dark:text-[#94a3b8]">
                      {selectedLang}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* MODALES AUTONOMES DE LA DOUBLE BARRE */}
      {activeModal && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-[16px]"
          onClick={() => setActiveModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="alphabette-modal-title"
            className="w-full max-w-[480px] rounded-[16px] bg-white dark:bg-[#161e2e] border border-[#e2e8f0] dark:border-[#334155] shadow-2xl p-[22px] text-[#0f172a] dark:text-[#f8fafc] max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-[12px] mb-[16px]">
              <h2 id="alphabette-modal-title" className="text-[18px] font-bold">
                {activeModal === 'all-apps' && 'Toutes les applis Alphabette'}
                {activeModal === 'news' && 'Nouveautés Alphabette'}
                {activeModal === 'subscription' && 'Abonnement Alphabette'}
                {activeModal === 'donate' && 'Soutenir Alphabette'}
                {activeModal === 'install' && 'Installer sur mon téléphone'}
                {activeModal === 'feedback' && 'Donner mon avis'}
                {activeModal === 'language' && 'Choisir la langue'}
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Fermer la fenêtre"
                className="w-[34px] h-[34px] rounded-full bg-[#f1f5f9] dark:bg-[#1e293b] flex items-center justify-center hover:bg-[#e2e8f0] dark:hover:bg-[#334155] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {activeModal === 'all-apps' && (
              <div className="space-y-[8px]">
                {ALPHABETTE_APPS.map((app) => {
                  const isFav = favorites.includes(app.id);
                  return (
                    <div
                      key={app.id}
                      className="flex items-center justify-between gap-[12px] p-[12px] rounded-[10px] border border-[#e2e8f0] dark:border-[#334155]"
                    >
                      <div className="min-w-0">
                        <a
                          href={app.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[15px] text-[#1e293b] dark:text-white hover:text-[#3f51b5] block truncate"
                        >
                          {app.name}
                        </a>
                        <p className="text-[13px] text-[#64748b] dark:text-[#94a3b8] leading-snug">
                          {app.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFavoriteApp(app.id)}
                        aria-label={isFav ? `Retirer ${app.name} des favoris` : `Mettre ${app.name} en favori`}
                        className="w-[36px] h-[36px] rounded-full hover:bg-[#f1f5f9] dark:hover:bg-[#334155] flex items-center justify-center shrink-0 text-[18px] cursor-pointer"
                      >
                        {isFav ? '⭐' : '☆'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {activeModal === 'news' && (
              <div className="space-y-[10px]">
                {newApps.map((app) => {
                  const isFav = favorites.includes(app.id);
                  return (
                    <div
                      key={app.id}
                      className="flex items-center justify-between gap-[12px] p-[12px] rounded-[10px] border border-[#e2e8f0] dark:border-[#334155]"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[15px] text-[#1e293b] dark:text-white">
                          {app.name}
                        </p>
                        <p className="text-[13px] text-[#64748b] dark:text-[#94a3b8]">
                          {app.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFavoriteApp(app.id)}
                        aria-label={isFav ? `Retirer ${app.name} des favoris` : `Mettre ${app.name} en favori`}
                        className="w-[36px] h-[36px] rounded-full hover:bg-[#f1f5f9] dark:hover:bg-[#334155] flex items-center justify-center shrink-0 text-[18px] cursor-pointer"
                      >
                        {isFav ? '⭐' : '☆'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {activeModal === 'subscription' && (
              <div className="space-y-[14px] text-[15px] leading-relaxed">
                <p>
                  L’écosystème <strong>Alphabette</strong> reste 100 % sans publicité, indépendant et
                  respectueux de vos données locales.
                </p>
                <div className="p-[14px] rounded-[12px] bg-[#fffbeb] dark:bg-[#451a03]/30 border border-[#f59e0b]/40 space-y-[8px]">
                  <p className="font-bold text-[#92400e] dark:text-[#fbbf24]">
                    Lancement de l’abonnement payant le 7 mai
                  </p>
                  <p className="text-[14px] text-[#78350f] dark:text-[#fde68a]">
                    • <strong>15 € / an</strong> pour une appli au choix<br />
                    • <strong>40 € / an</strong> pour toutes les applis de la suite Alphabette
                  </p>
                </div>
                <p className="text-[13px] text-[#64748b] dark:text-[#94a3b8]">
                  D’ici là, vous pouvez concevoir, écrire, illustrer et exporter librement vos livres
                  sur Atelier Livre.
                </p>
              </div>
            )}

            {activeModal === 'donate' && (
              <div className="space-y-[14px] text-[15px] leading-relaxed">
                <p>
                  Votre soutien aide à financer des outils d’écriture et de lecture sobres, accessibles
                  et sans aucune publicité.
                </p>
                <a
                  href="https://alphabette.fr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-[8px] w-full py-[11px] px-[16px] rounded-[10px] bg-[#db2777] hover:bg-[#be185d] text-white font-semibold text-[15px]"
                >
                  <Heart size={16} className="fill-white" />
                  Soutenir sur alphabette.fr
                </a>
              </div>
            )}

            {activeModal === 'install' && (
              <div className="space-y-[12px] text-[14px] leading-relaxed">
                <p>
                  Ajoutez <strong>Atelier Livre</strong> à votre écran d’accueil pour écrire même en
                  mobilité :
                </p>
                <div className="p-[12px] rounded-[10px] bg-[#f8fafc] dark:bg-[#0f172a] border border-[#e2e8f0] dark:border-[#334155] space-y-[8px]">
                  <p>
                    <strong>Sur iPhone / iPad (Safari) :</strong> touchez le bouton Partager en bas
                    de l’écran puis choisissez <em>« Sur l’écran d’accueil »</em>.
                  </p>
                  <p>
                    <strong>Sur Android (Chrome) :</strong> ouvrez le menu ⋮ en haut à droite puis
                    touchez <em>« Installer l’application »</em> ou <em>« Ajouter à l’écran d’accueil »</em>.
                  </p>
                </div>
              </div>
            )}

            {activeModal === 'feedback' && (
              <div className="space-y-[12px]">
                {feedbackSent ? (
                  <p className="text-[15px] text-[#047857] dark:text-[#34d399] font-medium">
                    Merci chaleureusement pour votre retour ! Il a bien été enregistré localement.
                  </p>
                ) : (
                  <>
                    <label htmlFor="alphabette-feedback" className="block text-[14px] font-medium">
                      Une idée, une amélioration ou un mot doux pour Atelier Livre ?
                    </label>
                    <textarea
                      id="alphabette-feedback"
                      rows={4}
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      placeholder="Partagez votre ressenti..."
                      className="w-full rounded-[10px] border border-[#cbd5e1] dark:border-[#475569] bg-white dark:bg-[#0f172a] p-[12px] text-[14px]"
                    />
                    <button
                      type="button"
                      disabled={!feedbackText.trim()}
                      onClick={() => {
                        setFeedbackSent(true);
                        setFeedbackText('');
                      }}
                      className="w-full py-[10px] rounded-[10px] bg-[#3f51b5] disabled:opacity-40 text-white font-semibold text-[14px] cursor-pointer"
                    >
                      Envoyer mon avis
                    </button>
                  </>
                )}
              </div>
            )}

            {activeModal === 'language' && (
              <div className="space-y-[8px]">
                {[
                  { code: 'FR', label: 'Français (FR) — Langue principale' },
                  { code: 'FR-BE', label: 'Français (Belgique)' },
                  { code: 'FR-CH', label: 'Français (Suisse)' },
                  { code: 'FR-CA', label: 'Français (Québec)' },
                ].map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => handleSaveLang(opt.code)}
                    className={`w-full px-[14px] py-[11px] rounded-[10px] border text-left text-[14px] flex items-center justify-between cursor-pointer ${
                      selectedLang === opt.code
                        ? 'border-[#3f51b5] bg-[#eef2ff] dark:bg-[#312e81]/30 font-semibold'
                        : 'border-[#e2e8f0] dark:border-[#334155]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selectedLang === opt.code && <span>✓</span>}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-[18px] flex justify-end">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-[16px] py-[9px] rounded-[10px] bg-[#f1f5f9] dark:bg-[#1e293b] hover:bg-[#e2e8f0] dark:hover:bg-[#334155] text-[14px] font-semibold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
