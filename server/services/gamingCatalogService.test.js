const test = require('node:test');
const assert = require('node:assert/strict');
const { createGamingCatalogService, FICTIONAL_FIXTURES } = require('./gamingCatalogService');

test('full-catalog search and pagination cover all pages', async () => {
  const service = createGamingCatalogService();
  const page1 = await service.getPublicCatalog({ limit: 4 });
  assert.equal(page1.enabled, true);
  assert.equal(page1.items.length, 4);
  assert.equal(page1.nextCursor, '4');
  assert.equal(page1.total, FICTIONAL_FIXTURES.length);

  // Search for a title on page 2+ ("Apex Dice" is item 12)
  const search = await service.getPublicCatalog({ limit: 4, q: 'Apex Dice' });
  assert.equal(search.items.length, 1);
  assert.equal(search.items[0].title, 'Apex Dice');
  assert.equal(search.nextCursor, null);
});

test('removes revoked titles and survives provider outage without serving revoked/expired records', async () => {
  let shouldFail = false;
  let records = [
    {
      provider: 'fixture-studio',
      gameId: 'g-1',
      title: 'Active Game',
      studio: 'Studio A',
      category: 'Slots',
      thumbnail: '/gaming-placeholders/neon-lotus.svg',
      territories: ['PH'],
      active: true,
      revoked: false,
      secretToken: 'do-not-leak',
      launchUrl: 'https://private.example/launch',
    },
    {
      provider: 'fixture-studio',
      gameId: 'g-2',
      title: 'To Be Revoked',
      studio: 'Studio A',
      category: 'Slots',
      thumbnail: '/gaming-placeholders/solaris-megaways.svg',
      territories: ['PH'],
      active: true,
      revoked: false,
    },
  ];

  const service = createGamingCatalogService({
    fetchPages: async () => {
      if (shouldFail) throw new Error('Upstream timeout');
      return [{ items: records, nextCursor: null }];
    },
  });

  const initial = await service.getPublicCatalog({ territory: 'PH' });
  assert.equal(initial.items.length, 2);
  assert.equal(initial.items[0].secretToken, undefined);
  assert.equal(initial.items[0].launchUrl, undefined);

  // Revoke g-2 and simulate upstream outage
  records[1].revoked = true;
  shouldFail = true;

  const duringOutage = await service.getPublicCatalog({ territory: 'PH' });
  assert.equal(duringOutage.items.length, 1);
  assert.equal(duringOutage.items[0].title, 'Active Game');
});

test('returns no titles when production authorization is disabled', async () => {
  const service = createGamingCatalogService({
    env: { NODE_ENV: 'production', GAMING_CATALOG_ENABLED: 'false' },
  });

  const res = await service.getPublicCatalog();
  assert.equal(res.enabled, false);
  assert.deepEqual(res.items, []);
  assert.equal(res.nextCursor, null);
});
