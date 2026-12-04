const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 24;
const ALLOWED_ARTWORK_HOSTS = new Set(['cdn.viph-fixtures.local']);

const FICTIONAL_FIXTURES = [
  {
    provider: 'fixture-studio',
    gameId: 'fg-001',
    title: 'Neon Lotus Hold',
    studio: 'Aether Reelworks',
    category: 'Slots',
    thumbnail: '/gaming-placeholders/neon-lotus.jpg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-002',
    title: 'Manila Bay Blackjack',
    studio: 'Pacific Table Co.',
    category: 'Table Games',
    thumbnail: '/gaming-placeholders/manila-blackjack.jpg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-003',
    title: 'Obsidian Baccarat',
    studio: 'Pacific Table Co.',
    category: 'Table Games',
    thumbnail: '/gaming-placeholders/obsidian-baccarat.jpg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-004',
    title: 'Solaris Megaways',
    studio: 'Aether Reelworks',
    category: 'Slots',
    thumbnail: '/gaming-placeholders/solaris-megaways.jpg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-005',
    title: 'Emerald Roulette Live',
    studio: 'Crownline Studios',
    category: 'Live Casino',
    thumbnail: '/gaming-placeholders/emerald-roulette.jpg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-006',
    title: 'Keno Horizon',
    studio: 'Vertex Instant',
    category: 'Instant Win',
    thumbnail: '/gaming-placeholders/keno-horizon.jpg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-007',
    title: 'Dragon Pearl Sic Bo',
    studio: 'Crownline Studios',
    category: 'Live Casino',
    thumbnail: '/gaming-placeholders/dragon-sicbo.jpg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-008',
    title: 'Velvet Poker Classic',
    studio: 'Pacific Table Co.',
    category: 'Table Games',
    thumbnail: '/gaming-placeholders/velvet-poker.jpg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-009',
    title: 'cyber-arcade-crash',
    studio: 'Vertex Instant',
    category: 'Instant Win',
    thumbnail: '/gaming-placeholders/cyber-crash.jpg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-010',
    title: 'Golden Bamboo Spin',
    studio: 'Aether Reelworks',
    category: 'Slots',
    thumbnail: '/gaming-placeholders/golden-bamboo.jpg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-011',
    title: 'Midnight Wheel',
    studio: 'Crownline Studios',
    category: 'Live Casino',
    thumbnail: '/gaming-placeholders/midnight-wheel.svg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
  {
    provider: 'fixture-studio',
    gameId: 'fg-012',
    title: 'Apex Dice',
    studio: 'Vertex Instant',
    category: 'Instant Win',
    thumbnail: '/gaming-placeholders/apex-dice.svg',
    territories: ['PH', 'GLOBAL'],
    active: true,
    revoked: false,
  },
];

function isArtworkValid(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  if (url.startsWith('/gaming-placeholders/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && ALLOWED_ARTWORK_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

function isRecordEntitled(record, territory, nowMs) {
  if (!record || record.active !== true || record.revoked === true) return false;
  if (record.expiresAt && new Date(record.expiresAt).getTime() <= nowMs) return false;
  const territories = Array.isArray(record.territories) ? record.territories : [];
  return territories.includes(territory) || territories.includes('GLOBAL');
}

function normalizeRecord(record) {
  return {
    id: `${record.provider}:${record.gameId}`,
    title: String(record.title || '').trim(),
    studio: String(record.studio || '').trim(),
    category: String(record.category || '').trim(),
    thumbnail: record.thumbnail,
  };
}

function isCatalogAuthorized(env = process.env) {
  if (env.NODE_ENV === 'production') {
    return env.GAMING_CATALOG_ENABLED === 'true' && Boolean(env.GAMING_CATALOG_AUTH_RECORD);
  }
  return env.GAMING_CATALOG_ENABLED !== 'false';
}

function createGamingCatalogService({ fetchPages, env = process.env } = {}) {
  const cacheByKey = new Map();

  const defaultFetchPages = async () => [
    { items: FICTIONAL_FIXTURES.slice(0, 6), nextCursor: 'page-2' },
    { items: FICTIONAL_FIXTURES.slice(6), nextCursor: null },
  ];

  const loadPages = fetchPages || defaultFetchPages;

  async function syncAndGetEntitled({ territory = 'PH', entitlementKey = 'default', nowMs = Date.now() } = {}) {
    const cacheKey = `${entitlementKey}:${territory}`;
    const existing = cacheByKey.get(cacheKey);

    try {
      const pages = await loadPages();
      const deduped = new Map();
      for (const page of pages) {
        const items = Array.isArray(page?.items) ? page.items : [];
        for (const raw of items) {
          if (!raw?.provider || !raw?.gameId) continue;
          if (!isArtworkValid(raw.thumbnail)) continue;
          deduped.set(`${raw.provider}:${raw.gameId}`, raw);
        }
      }

      const entitled = [];
      for (const record of deduped.values()) {
        if (isRecordEntitled(record, territory, nowMs)) {
          entitled.push(normalizeRecord(record));
        }
      }

      cacheByKey.set(cacheKey, { rawRecords: Array.from(deduped.values()), syncedAt: nowMs });
      return entitled;
    } catch (err) {
      if (existing) {
        // During upstream outages, retain last completed sync but still disable expired/revoked records.
        return existing.rawRecords
          .filter((record) => isRecordEntitled(record, territory, nowMs))
          .map(normalizeRecord);
      }
      throw err;
    }
  }

  async function getPublicCatalog({
    limit = DEFAULT_LIMIT,
    cursor = null,
    q = '',
    studio = '',
    category = '',
    territory = 'PH',
    entitlementKey = 'default',
    nowMs = Date.now(),
  } = {}) {
    if (!isCatalogAuthorized(env)) {
      return {
        enabled: false,
        items: [],
        nextCursor: null,
        total: 0,
        studios: [],
        categories: [],
      };
    }

    const boundedLimit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(limit, 10) || DEFAULT_LIMIT));
    const offset = Math.max(0, Number.parseInt(cursor, 10) || 0);
    const entitled = await syncAndGetEntitled({ territory, entitlementKey, nowMs });

    const studios = Array.from(new Set(entitled.map((item) => item.studio))).sort();
    const categories = Array.from(new Set(entitled.map((item) => item.category))).sort();

    const query = String(q || '').trim().toLowerCase();
    const studioFilter = String(studio || '').trim();
    const categoryFilter = String(category || '').trim();

    const filtered = entitled.filter((item) => {
      if (studioFilter && item.studio !== studioFilter) return false;
      if (categoryFilter && item.category !== categoryFilter) return false;
      if (query) {
        const haystack = `${item.title} ${item.studio} ${item.category}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    const items = filtered.slice(offset, offset + boundedLimit);
    const nextOffset = offset + items.length;
    const nextCursor = nextOffset < filtered.length ? String(nextOffset) : null;

    return {
      enabled: true,
      items,
      nextCursor,
      total: filtered.length,
      studios,
      categories,
    };
  }

  return {
    getPublicCatalog,
    isCatalogAuthorized: () => isCatalogAuthorized(env),
  };
}

const defaultService = createGamingCatalogService();

module.exports = {
  createGamingCatalogService,
  getPublicCatalog: defaultService.getPublicCatalog,
  isCatalogAuthorized: defaultService.isCatalogAuthorized,
  FICTIONAL_FIXTURES,
};
