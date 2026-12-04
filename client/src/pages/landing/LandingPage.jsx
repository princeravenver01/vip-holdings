import React, { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import GamingCatalog from './GamingCatalog';
import LandingHeader from './LandingHeader';
import OrbitScene from './OrbitScene';
import TradingViewWidget from './TradingViewWidget';
import { getLandingCopy } from './landingContent';
import { getRegisterHref } from './landingLinks';
import './LandingPage.css';

const FOREX_WIDGET_CONFIG = {
  ticker: {
    symbols: [
      'OANDA:XAUUSD',
      'FX:EURUSD',
      'FX:GBPUSD',
      'FX:USDJPY',
      'FX:AUDUSD',
      'FX:USDCHF',
    ],
    colorTheme: 'dark',
    isTransparent: true,
    displayMode: 'adaptive',
    locale: 'en',
  },
  chart: {
    symbol: 'OANDA:XAUUSD',
    interval: '60',
    theme: 'dark',
    style: '1',
    locale: 'en',
    allow_symbol_change: true,
    hide_side_toolbar: false,
    autosize: true,
  },
  watchlist: {
    market: 'forex',
    colorTheme: 'dark',
    isTransparent: true,
    showSymbolLogo: true,
    locale: 'en',
  },
};

function VentureIcon({ id }) {
  if (id === 'gaming') {
    return (
      <svg className="vx-venture-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <rect x="3" y="6" width="18" height="12" rx="4" />
        <path d="M8 10v4M6 12h4M15.5 11h.01M17.5 13h.01" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="vx-venture-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M3 16l5-5 4 3 9-8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 6h5v5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function VentureIllustration({ id }) {
  if (id === 'gaming') {
    return (
      <div className="vx-venture-art vx-venture-art--gaming" aria-hidden="true">
        <span className="vx-glass-layer vx-glass-layer--back" />
        <span className="vx-glass-layer vx-glass-layer--front" />
        <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.25">
          <rect x="14" y="20" width="36" height="24" rx="8" />
          <path d="M24 28v8M20 32h8M38 30h.01M42 34h.01" strokeLinecap="round" />
        </svg>
      </div>
    );
  }
  return (
    <div className="vx-venture-art vx-venture-art--forex" aria-hidden="true">
      <svg viewBox="0 0 120 72" fill="none">
        <path d="M6 54C22 50 28 32 44 36C60 40 68 18 84 22C98 26 106 12 116 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M6 62C26 58 34 44 50 46C66 48 76 30 92 34C102 36 110 28 116 24" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="84" cy="22" r="3" fill="currentColor" />
      </svg>
    </div>
  );
}

export default function LandingPage() {
  const { lang } = useI18n();
  const copy = getLandingCopy(lang);
  const registerHref = getRegisterHref(window.location.search);
  const [catalogAvailable, setCatalogAvailable] = useState(false);
  const [activityOffset, setActivityOffset] = useState(0);

  useEffect(() => {
    const itemsLen = copy.recentActivity.items.length;
    if (!itemsLen) return undefined;
    const timer = window.setInterval(() => {
      setActivityOffset((prev) => (prev + 1) % itemsLen);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [copy.recentActivity.items.length]);

  const rotatingActivity = copy.recentActivity.items.map((_, index, arr) => (
    arr[(index + activityOffset) % arr.length]
  ));

  useEffect(() => {
    const previousLang = document.documentElement.lang;
    document.documentElement.lang = lang;
    return () => { document.documentElement.lang = previousLang; };
  }, [lang]);

  return (
    <div className="vx-landing" lang={lang}>
      <a className="vx-skip-link" href="#homepage-content">{copy.nav.skip}</a>
      <LandingHeader copy={copy} registerHref={registerHref} />

      <main id="homepage-content">
        <div className="vx-top-ticker">
          <TradingViewWidget
            type="ticker"
            config={FOREX_WIDGET_CONFIG.ticker}
            title={copy.forexSection.tickerTitle}
            loadingFallback={copy.forexSection.loading}
            fallback={copy.forexSection.unavailable}
          />
        </div>
        <section className="vx-hero" aria-labelledby="vx-hero-title">
          <div className="vx-hero-copy">
            <h1 id="vx-hero-title">
              <span>{copy.hero.titleLine1}</span>
              <span className="vx-hero-accent">{copy.hero.titleLine2}</span>
            </h1>
            <p className="vx-hero-body">{copy.hero.body}</p>
            <div className="vx-hero-actions">
              <a className="vx-lime-button" href="#ventures">{copy.hero.primary}</a>
              <a className="vx-outline-button" href="#about">{copy.hero.secondary}</a>
            </div>
          </div>
          <div className="vx-hero-orbit" aria-hidden="true">
            <OrbitScene />
          </div>
        </section>

        <section id="recent-activity" className="vx-activity-section" aria-labelledby="vx-activity-title">
          <div className="vx-activity-head">
            <h2 id="vx-activity-title">{copy.recentActivity.title}</h2>
            <span className="vx-activity-pill">{copy.recentActivity.timeframe}</span>
          </div>
          <div className="vx-activity-feed">
            {rotatingActivity.map((item) => (
              <div className="vx-activity-chip" key={`${item.id}-${activityOffset}`}>
                <span className={`vx-activity-badge vx-activity-badge--${item.type}`} aria-hidden="true">
                  {item.type === 'in' ? '↙' : '↗'}
                </span>
                <div className="vx-activity-meta">
                  <strong>{item.title}</strong>
                  <span>{item.account} • {item.country}</span>
                </div>
                <strong className={`vx-activity-amount vx-activity-amount--${item.type}`}>{item.amount}</strong>
              </div>
            ))}
          </div>
        </section>

        <section id="ventures" className="vx-ventures" aria-label={copy.ventures.eyebrow}>
          <div className="vx-ventures-grid">
            {copy.ventures.cards.map((card) => {
              const href = card.id === 'gaming' && catalogAvailable
                ? '#ai-gaming'
                : card.id === 'forex'
                  ? '#ai-forex'
                  : null;
              const inner = (
                <>
                  <div className="vx-venture-content">
                    <VentureIcon id={card.id} />
                    <h2>{card.title}</h2>
                    <p>{card.body}</p>
                  </div>
                  <VentureIllustration id={card.id} />
                </>
              );
              return href ? (
                <a className="vx-venture-card vx-venture-card--link" href={href} key={card.id}>
                  {inner}
                </a>
              ) : (
                <article className="vx-venture-card" key={card.id}>
                  {inner}
                </article>
              );
            })}
          </div>
        </section>

        <GamingCatalog copy={copy.gamingCatalog} onAvailabilityChange={setCatalogAvailable} />

        <section id="ai-forex" className="vx-forex-section" aria-labelledby="vx-forex-title">
          <div className="vx-forex-head">
            <h2 id="vx-forex-title">{copy.forexSection.title}</h2>
            <p>{copy.forexSection.description}</p>
          </div>
          <div className="vx-forex-ticker">
            <TradingViewWidget
              type="ticker"
              config={FOREX_WIDGET_CONFIG.ticker}
              title={copy.forexSection.tickerTitle}
              loadingFallback={copy.forexSection.loading}
              fallback={copy.forexSection.unavailable}
            />
          </div>
          <div className="vx-forex-grid">
            <article className="vx-forex-panel">
              <h3>{copy.forexSection.chartTitle}</h3>
              <div className="vx-forex-chart-box">
                <TradingViewWidget
                  type="chart"
                  config={FOREX_WIDGET_CONFIG.chart}
                  title={copy.forexSection.chartTitle}
                  loadingFallback={copy.forexSection.loading}
                  fallback={copy.forexSection.unavailable}
                />
              </div>
            </article>
            <article className="vx-forex-panel">
              <h3>{copy.forexSection.watchlistTitle}</h3>
              <div className="vx-forex-watchlist-box">
                <TradingViewWidget
                  type="watchlist"
                  config={FOREX_WIDGET_CONFIG.watchlist}
                  title={copy.forexSection.watchlistTitle}
                  loadingFallback={copy.forexSection.loading}
                  fallback={copy.forexSection.unavailable}
                />
              </div>
            </article>
          </div>
        </section>

        <section id="about" className="vx-about" aria-labelledby="vx-about-title">
          <h2 id="vx-about-title" className="vx-about-title">{copy.about.title}</h2>
          <div className="vx-about-grid">
            {copy.about.columns.map((col) => (
              <div className="vx-about-col" key={col.id}>
                <h3>{col.title}</h3>
                <p>{col.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="risk-disclosure" className="vx-risk" aria-labelledby="vx-risk-title">
          <h2 id="vx-risk-title">{copy.risk.title}</h2>
          <p>{copy.risk.body}</p>
        </section>
      </main>

      <footer className="vx-landing-footer">
        <div className="vx-footer-top">
          <div className="vx-footer-brand">
            <img src="/logo_W.png" alt="VIP Holdings" />
            <p className="vx-footer-company">{copy.fullCompanyName}</p>
            <p className="vx-footer-statement">{copy.footer.statement}</p>
          </div>
          <nav aria-label={copy.nav.footerNavigation}>
            <a href="#homepage-content">{copy.nav.overview}</a>
            <a href="#ventures">{copy.nav.ventures}</a>
            <a href="#about">{copy.nav.about}</a>
            <a href="#risk-disclosure">{copy.risk.title}</a>
            <a href="/login">{copy.nav.signIn}</a>
            <a href={registerHref}>{copy.nav.register}</a>
          </nav>
        </div>
        <small>© {new Date().getFullYear()} {copy.fullCompanyName}. {copy.footer.rights}</small>
      </footer>
    </div>
  );
}
