const express = require('express');
const { getPublicCatalog } = require('../services/gamingCatalogService');

const router = express.Router();

router.get('/catalog', async (req, res) => {
  try {
    const result = await getPublicCatalog({
      limit: req.query.limit,
      cursor: req.query.cursor,
      q: req.query.q,
      studio: req.query.studio,
      category: req.query.category,
      territory: req.query.territory || 'PH',
    });
    return res.json(result);
  } catch (_err) {
    return res.status(503).json({
      enabled: true,
      error: 'Catalog temporarily unavailable',
      items: [],
      nextCursor: null,
      total: 0,
      studios: [],
      categories: [],
    });
  }
});

module.exports = router;
