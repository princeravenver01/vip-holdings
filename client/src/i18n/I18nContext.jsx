import React, { createContext, useContext, useMemo, useState } from 'react';
import { Globe } from 'lucide-react';
import { TRANSLATIONS } from './translations';

const I18nContext = createContext({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  t: (key) => key,
});

function getInitialLang() {
  try {
    const saved = localStorage.getItem('vaultx_lang');
    if (saved === 'ko' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

function lookup(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(getInitialLang);

  const setLang = (next) => {
    const valid = next === 'ko' ? 'ko' : 'en';
    setLangState(valid);
    try {
      localStorage.setItem('vaultx_lang', valid);
    } catch {
      // ignore storage errors
    }
  };

  const toggleLang = () => setLang(lang === 'en' ? 'ko' : 'en');

  const value = useMemo(() => {
    const t = (key, fallback) => {
      const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
      const found = lookup(dict, key);
      if (found !== undefined) return found;
      const enFound = lookup(TRANSLATIONS.en, key);
      if (enFound !== undefined) return enFound;
      return fallback !== undefined ? fallback : key;
    };
    return { lang, setLang, toggleLang, t };
  }, [lang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export function LanguageToggle({ style }) {
  const { lang, setLang } = useI18n();
  return (
    <div
      role="group"
      aria-label="Language switcher"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        padding: 3,
        borderRadius: 999,
        background: 'rgba(15, 23, 42, 0.85)',
        border: '1px solid rgba(226, 193, 133, 0.28)',
        ...style,
      }}
    >
      <Globe size={13} color="var(--vx-gold)" style={{ marginLeft: 6, marginRight: 2 }} />
      <button
        type="button"
        onClick={() => setLang('en')}
        style={{
          border: 'none',
          borderRadius: 999,
          padding: '4px 9px',
          fontSize: '0.72rem',
          fontWeight: 700,
          cursor: 'pointer',
          background: lang === 'en' ? 'var(--vx-gold)' : 'transparent',
          color: lang === 'en' ? '#0b1220' : 'var(--vx-text-muted)',
          transition: 'all 0.15s ease',
        }}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('ko')}
        style={{
          border: 'none',
          borderRadius: 999,
          padding: '4px 9px',
          fontSize: '0.72rem',
          fontWeight: 700,
          cursor: 'pointer',
          background: lang === 'ko' ? 'var(--vx-gold)' : 'transparent',
          color: lang === 'ko' ? '#0b1220' : 'var(--vx-text-muted)',
          transition: 'all 0.15s ease',
        }}
      >
        한국어
      </button>
    </div>
  );
}
