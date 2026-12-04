import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TradingViewWidget from './TradingViewWidget';

let intersectionCallback;

describe('TradingViewWidget', () => {
  beforeEach(() => {
    intersectionCallback = undefined;
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback) { intersectionCallback = callback; }
      observe() {}
      disconnect() {}
    });
  });

  afterEach(() => vi.useRealTimers());

  it('loads the official provider script only near the viewport and retains fallback until an iframe exists', async () => {
    const { container } = render(
      <TradingViewWidget
        type="ticker"
        config={{ symbols: ['FX:EURUSD', 'FX:GBPUSD'] }}
        title="Forex ticker"
        fallback="Market data is loading"
      />
    );

    expect(container.querySelector('script')).toBeNull();
    expect(screen.getByText('Market data is loading')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Forex ticker' })).toHaveAttribute('data-state', 'idle');

    act(() => intersectionCallback([{ isIntersecting: true }]));
    const script = container.querySelector('script');
    expect(script).toHaveAttribute('src', 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js');
    expect(script.textContent).toContain('FX:EURUSD');
    expect(screen.getByText('Market data is loading')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Forex ticker' })).toHaveAttribute('data-state', 'loading');

    const iframe = document.createElement('iframe');
    await act(async () => {
      container.querySelector('.vx-tv-widget-host').appendChild(iframe);
      await Promise.resolve();
    });
    expect(screen.getByText('Market data is loading')).toBeInTheDocument();
    act(() => iframe.dispatchEvent(new Event('load')));
    await waitFor(() => expect(screen.queryByText('Market data is loading')).not.toBeInTheDocument());
    expect(screen.getByRole('group', { name: 'Forex ticker' })).toHaveAttribute('data-state', 'ready');
    expect(screen.getByText(/provider data may be delayed or unavailable/i)).toBeInTheDocument();
  });

  it('shows the supplied fallback after a provider error', () => {
    const { container } = render(
      <TradingViewWidget type="chart" config={{ symbol: 'FX:EURUSD' }} title="EUR USD chart" fallback="Chart unavailable" />
    );
    act(() => intersectionCallback([{ isIntersecting: true }]));
    act(() => container.querySelector('script').dispatchEvent(new Event('error')));

    expect(screen.getByText('Chart unavailable')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'EUR USD chart' })).toHaveAttribute('data-state', 'failed');
  });

  it('removes only its owned provider script and observer work on unmount', () => {
    const unrelated = document.createElement('script');
    unrelated.dataset.keep = 'true';
    document.body.appendChild(unrelated);
    const { container, unmount } = render(
      <TradingViewWidget type="watchlist" config={{ market: 'forex' }} title="Forex watchlist" fallback="Quotes unavailable" />
    );
    act(() => intersectionCallback([{ isIntersecting: true }]));
    const ownedScript = container.querySelector('script');
    expect(ownedScript).toHaveAttribute('src', 'https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js');

    unmount();
    expect(ownedScript.isConnected).toBe(false);
    expect(document.body.querySelector('script[data-keep="true"]')).toBe(unrelated);
    unrelated.remove();
  });

  it('fails safely when the provider stalls or IntersectionObserver is unavailable', () => {
    vi.useFakeTimers();
    const { container, unmount } = render(
      <TradingViewWidget type="chart" config={{ symbol: 'FX:EURUSD' }} title="EUR USD chart" loadingFallback="Loading chart" fallback="Chart unavailable" />
    );
    act(() => intersectionCallback([{ isIntersecting: true }]));
    expect(screen.getByText('Loading chart')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByText('Chart unavailable')).toBeInTheDocument();
    unmount();

    vi.stubGlobal('IntersectionObserver', undefined);
    expect(() => render(
      <TradingViewWidget type="chart" config={{ symbol: 'FX:EURUSD' }} title="Safe chart" fallback="Safe fallback" />
    )).not.toThrow();
    expect(screen.getByText('Safe fallback')).toBeInTheDocument();
  });
});
