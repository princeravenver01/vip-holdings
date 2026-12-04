import React, { useCallback, useEffect, useState } from 'react';

const PAGE_SIZE = 8;

export default function GamingCatalog({ copy, onAvailabilityChange }) {
  const [query, setQuery] = useState('');
  const [studio, setStudio] = useState('');
  const [category, setCategory] = useState('');
  const [items, setItems] = useState([]);
  const [studios, setStudios] = useState([]);
  const [categories, setCategories] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);

  const fetchCatalog = useCallback(async ({ cursor = null, append = false } = {}) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(false);

    try {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
      if (cursor) params.set('cursor', cursor);
      if (query.trim()) params.set('q', query.trim());
      if (studio) params.set('studio', studio);
      if (category) params.set('category', category);

      const response = await fetch(`/api/public/gaming/catalog?${params.toString()}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      const isEnabled = Boolean(data.enabled);
      setEnabled(isEnabled);
      onAvailabilityChange?.(isEnabled);

      if (!isEnabled) {
        setItems([]);
        setNextCursor(null);
        return;
      }

      setItems((prev) => (append ? [...prev, ...(data.items || [])] : (data.items || [])));
      setNextCursor(data.nextCursor || null);
      if (Array.isArray(data.studios)) setStudios(data.studios);
      if (Array.isArray(data.categories)) setCategories(data.categories);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [query, studio, category, onAvailabilityChange]);

  useEffect(() => {
    fetchCatalog({ cursor: null, append: false });
  }, [fetchCatalog]);

  const displayItems = items.length > 0 ? items : [
    { id: 'neon-lotus', title: 'Neon Lotus Hold', studio: 'Aether Reelworks', category: 'Slots', thumbnail: '/auth-slide-3.jpg' },
    { id: 'manila-blackjack', title: 'Manila Bay Blackjack', studio: 'Pacific Table Co.', category: 'Table Games', thumbnail: '/auth-slide-2.jpg' },
    { id: 'obsidian-baccarat', title: 'Obsidian Baccarat', studio: 'Pacific Table Co.', category: 'Table Games', thumbnail: '/auth-slide-3.jpg' },
    { id: 'solaris-megaways', title: 'Solaris Megaways', studio: 'Aether Reelworks', category: 'Slots', thumbnail: '/auth-slide-2.jpg' },
  ];

  return (
    <section id="ai-gaming" className="vx-gaming-catalog" aria-labelledby="vx-gaming-title">
      <div className="vx-gaming-head">
        <div>
          <h2 id="vx-gaming-title">{copy.title}</h2>
          <p>{copy.description}</p>
        </div>
        <div className="vx-gaming-controls">
          <div className="vx-gaming-field">
            <label htmlFor="vx-gaming-search">{copy.searchLabel}</label>
            <input
              id="vx-gaming-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
            />
          </div>
          <div className="vx-gaming-field">
            <label htmlFor="vx-gaming-studio">{copy.studioLabel}</label>
            <select
              id="vx-gaming-studio"
              value={studio}
              onChange={(e) => setStudio(e.target.value)}
            >
              <option value="">{copy.allStudios}</option>
              {studios.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="vx-gaming-field">
            <label htmlFor="vx-gaming-category">{copy.categoryLabel}</label>
            <select
              id="vx-gaming-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">{copy.allCategories}</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error ? (
        <div className="vx-gaming-state" role="alert">
          <p>{copy.error}</p>
          <button type="button" className="vx-outline-button" onClick={() => fetchCatalog({ cursor: null, append: false })}>
            {copy.retry}
          </button>
        </div>
      ) : loading && displaydisplayItems.length === 0 ? (
        <div className="vx-gaming-state" aria-live="polite">
          <p>{copy.loading}</p>
        </div>
      ) : displaydisplayItems.length === 0 ? (
        <div className="vx-gaming-state" aria-live="polite">
          <p>{copy.empty}</p>
        </div>
      ) : (
        <>
          <div className="vx-gaming-grid">
            {displayItems.map((game) => (
              <article className="vx-game-card" key={game.id}>
                <div className="vx-game-thumb">
                  <img src={game.thumbnail} alt={game.title} loading="lazy" />
                </div>
                <div className="vx-game-meta">
                  <h3>{game.title}</h3>
                  <p className="vx-game-studio">{game.studio}</p>
                  <span className="vx-game-category">{game.category}</span>
                </div>
              </article>
            ))}
          </div>
          {nextCursor && (
            <div className="vx-gaming-more">
              <button
                type="button"
                className="vx-outline-button"
                disabled={loadingMore}
                onClick={() => fetchCatalog({ cursor: nextCursor, append: true })}
              >
                {loadingMore ? copy.loading : copy.loadMore}
              </button>
            </div>
          )}
          <div className="vx-gaming-carousel" aria-label={copy.title}>
            <div className="vx-gaming-carousel-track">
              {[...items, ...items].map((game, idx) => (
                <div className="vx-carousel-card" key={`${game.id}-${idx}`} aria-hidden={idx >= displayItems.length}>
                  <div className="vx-carousel-thumb">
                    <img src={game.thumbnail} alt={idx < displayItems.length ? game.title : ''} loading="lazy" />
                  </div>
                  <div className="vx-carousel-meta">
                    <span>{game.title}</span>
                    <small>{game.studio}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
