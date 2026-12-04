import React, { useEffect, useRef, useState } from 'react';

const SCRIPT_URLS = {
  ticker: 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js',
  chart: 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js',
  watchlist: 'https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js',
};
const LOAD_TIMEOUT_MS = 8_000;

const FOREX_GROUPS = [
  {
    name: 'Major',
    symbols: [
      ['FX_IDC:EURUSD', 'EUR to USD'], ['FX_IDC:USDJPY', 'USD to JPY'],
      ['FX_IDC:GBPUSD', 'GBP to USD'], ['FX_IDC:AUDUSD', 'AUD to USD'],
      ['FX_IDC:USDCAD', 'USD to CAD'], ['FX_IDC:USDCHF', 'USD to CHF'],
    ].map(([name, displayName]) => ({ name, displayName })),
  },
  {
    name: 'Minor',
    symbols: [
      ['FX_IDC:EURGBP', 'EUR to GBP'], ['FX_IDC:EURJPY', 'EUR to JPY'],
      ['FX_IDC:GBPJPY', 'GBP to JPY'], ['FX_IDC:CADJPY', 'CAD to JPY'],
    ].map(([name, displayName]) => ({ name, displayName })),
  },
];

function getProviderConfig(type, config) {
  if (type === 'ticker') {
    return {
      symbols: config.symbols.map((proName) => ({ proName, title: proName.replace(/^.*:/, '') })),
      showSymbolLogo: false,
      colorTheme: 'dark',
      isTransparent: true,
      displayMode: 'adaptive',
      locale: 'en',
    };
  }
  if (type === 'chart') {
    return {
      autosize: true,
      symbol: config.symbol,
      interval: 'D',
      timezone: 'Etc/UTC',
      theme: 'dark',
      backgroundColor: 'rgba(7, 8, 11, 1)',
      gridColor: 'rgba(255, 255, 255, 0.05)',
      style: '1',
      locale: 'en',
      hide_top_toolbar: false,
      hide_side_toolbar: true,
      allow_symbol_change: false,
      save_image: false,
      calendar: false,
      support_host: 'https://www.tradingview.com',
    };
  }
  return {
    title: config.market === 'forex' ? 'Currencies' : 'Market summary',
    title_link: '/markets/currencies/rates-major/',
    width: '100%',
    height: '100%',
    locale: 'en',
    colorTheme: 'dark',
    showSymbolLogo: true,
    symbolsGroups: FOREX_GROUPS,
  };
}

export default function TradingViewWidget({ type, config, title, fallback, loadingFallback = fallback }) {
  const containerRef = useRef(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [status, setStatus] = useState('idle');
  const serializedConfig = JSON.stringify(getProviderConfig(type, config));

  useEffect(() => {
    const node = containerRef.current;
    if (!node || shouldLoad) return undefined;
    if (typeof IntersectionObserver !== 'function') return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setShouldLoad(true);
    }, { rootMargin: '320px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldLoad]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || !shouldLoad) return undefined;

    setStatus('loading');
    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.async = true;
    script.src = SCRIPT_URLS[type];
    script.textContent = serializedConfig;
    script.dataset.vaultxTradingview = type;
    let timeoutId = window.setTimeout(() => setStatus('failed'), LOAD_TIMEOUT_MS);
    const iframeListeners = new Map();
    const markFailed = () => {
      window.clearTimeout(timeoutId);
      setStatus('failed');
    };
    script.onerror = markFailed;

    const watchIframe = (iframe) => {
      if (iframeListeners.has(iframe)) return;
      const onLoad = () => {
        window.clearTimeout(timeoutId);
        setStatus('ready');
      };
      iframeListeners.set(iframe, onLoad);
      iframe.addEventListener('load', onLoad, { once: true });
    };

    const mutationObserver = new MutationObserver(() => {
      node.querySelectorAll('iframe').forEach(watchIframe);
    });
    mutationObserver.observe(node, { childList: true, subtree: true });
    node.appendChild(script);

    return () => {
      mutationObserver.disconnect();
      window.clearTimeout(timeoutId);
      iframeListeners.forEach((listener, iframe) => iframe.removeEventListener('load', listener));
      script.onerror = null;
      script.remove();
    };
  }, [serializedConfig, shouldLoad, type]);

  return (
    <div className={`vx-tv-widget vx-tv-widget--${type}`} role="group" aria-label={title} data-state={status}>
      <div ref={containerRef} className="vx-tv-widget-host tradingview-widget-container">
        <div className="tradingview-widget-container__widget" />
      </div>
      {status !== 'ready' && <div className="vx-tv-fallback" role="status">{status === 'failed' ? fallback : loadingFallback}</div>}
      <p className="vx-tv-provider-note">TradingView provider data may be delayed or unavailable.</p>
    </div>
  );
}
