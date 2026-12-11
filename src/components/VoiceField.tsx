import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useVoiceDictation } from '../hooks/useVoiceDictation';

interface VoiceFieldProps {
  id: string;
  label: string;
  helperText?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  required?: boolean;
}

export const VoiceField: React.FC<VoiceFieldProps> = ({
  id,
  label,
  helperText,
  value,
  onChange,
  placeholder,
  multiline = false,
  rows = 4,
  required = false,
}) => {
  const { isSupported, isListening, errorMessage, toggle } = useVoiceDictation((transcript) => {
    const separator = value.trim().length > 0 ? (multiline ? '\n' : ' ') : '';
    onChange(`${value}${separator}${transcript}`);
  });

  const inputClasses =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1a110a] px-4 py-3 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7a5a2c] dark:focus:border-indigo-400 focus:outline-none transition-colors leading-relaxed';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={id}
          className="block font-semibold text-slate-900 dark:text-slate-100"
        >
          {label}
          {required && <span className="text-rose-700 dark:text-rose-400 ml-1" aria-hidden="true">*</span>}
        </label>

        <button
          type="button"
          onClick={toggle}
          aria-pressed={isListening}
          aria-label={
            isListening
              ? `Arrêter la dictée vocale pour ${label}`
              : `Dicter à la voix pour ${label}`
          }
          title={
            isSupported
              ? isListening
                ? 'Arrêter la dictée vocale'
                : 'Dicter au micro (français)'
              : "Dictée vocale non prise en charge par ce navigateur"
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 cursor-pointer ${
            isListening
              ? 'bg-rose-700 text-white'
              : isSupported
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                : 'bg-slate-100/70 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400'
          }`}
        >
          {isListening ? <MicOff size={14} aria-hidden="true" /> : <Mic size={14} aria-hidden="true" />}
          <span>{isListening ? 'Écoute en cours…' : 'Dicter'}</span>
        </button>
      </div>

      {helperText && (
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-snug">{helperText}</p>
      )}

      {multiline ? (
        <textarea
          id={id}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          lang="fr"
          spellCheck
          className={`${inputClasses} resize-y`}
        />
      ) : (
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          lang="fr"
          spellCheck
          className={inputClasses}
        />
      )}

      {errorMessage && (
        <p role="alert" className="text-xs text-rose-700 dark:text-rose-400 font-medium">
          {errorMessage}
        </p>
      )}
    </div>
  );
};
