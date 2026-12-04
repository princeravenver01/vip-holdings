const express = require('express');
const { getPool } = require('../config/db');
const pkgRepo = require('../repositories/packageRepository');

const router = express.Router();

router.get('/network', async (req, res) => {
  try {
    const username = String(req.query.username || '').trim();
    if (!username) {
      return res.status(400).json({ message: 'Username is required.' });
    }
    const data = await pkgRepo.getReferralNetwork(username);
    return res.json(data);
  } catch (err) {
    console.error('Referral network error:', err);
    return res.status(500).json({ message: 'Unable to load referral network.' });
  }
});

router.get('/tree', async (req, res) => {
  try {
    const username = String(req.query.username || '').trim();
    if (!username) {
      return res.status(400).json({ message: 'Username is required.' });
    }
    const tree = await pkgRepo.getNetworkTree(username);
    return res.json({ tree });
  } catch (err) {
    console.error('Network tree error:', err);
    return res.status(500).json({ message: 'Unable to load network tree.' });
  }
});

router.get('/leadership', async (req, res) => {
  try {
    const username = String(req.query.username || '').trim();
    if (!username) {
      return res.status(400).json({ message: 'Username is required.' });
    }
    const data = await pkgRepo.getLeadershipJourney(username);
    const pool = getPool();
    if (pool) {
      const [rows] = await pool.execute(
        'SELECT id, rank_key, name, gsv_quota, bonus_pct, sort_order FROM leadership_ranks ORDER BY gsv_quota ASC, sort_order ASC, id ASC'
      );
      if (rows.length === 0) {
        return res.json({ ...data, comingSoon: true, ranks: [] });
      }
      const gsv = Number(data.gsvUsd || 0);
      const ranks = rows.map((r) => {
        const gsvTarget = Number(r.gsv_quota || 0);
        const bonusPct = Number(r.bonus_pct || 0);
        return {
          id: r.id,
          key: r.rank_key,
          name: r.name,
          gsvTarget,
          bonusPct,
          bonusUsd: Number(((gsvTarget * bonusPct) / 100).toFixed(2)),
          achieved: gsv >= gsvTarget,
        };
      });
      return res.json({ ...data, comingSoon: false, ranks });
    }
    return res.json(data);
  } catch (err) {
    console.error('Leadership error:', err);
    return res.status(500).json({ message: 'Unable to load leadership journey.' });
  }
});

router.get('/admin/leadership-ranks', async (_req, res) => {
  try {
    const pool = getPool();
    if (!pool) return res.json({ ranks: [] });
    const [rows] = await pool.execute(
      'SELECT id, rank_key, name, gsv_quota, bonus_pct, sort_order FROM leadership_ranks ORDER BY gsv_quota ASC, sort_order ASC, id ASC'
    );
    return res.json({
      ranks: rows.map((r) => ({
        id: r.id,
        rankKey: r.rank_key,
        name: r.name,
        gsvQuota: Number(r.gsv_quota || 0),
        bonusPct: Number(r.bonus_pct || 0),
        sortOrder: Number(r.sort_order || 0),
      })),
    });
  } catch (err) {
    console.error('Get leadership ranks error:', err);
    return res.status(500).json({ message: 'Unable to load leadership ranks.' });
  }
});

router.post('/admin/leadership-ranks', async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) return res.status(400).json({ message: 'MySQL database is not connected.' });
    const name = String(req.body?.name || '').trim();
    const gsvQuota = Number(req.body?.gsvQuota || 0);
    const bonusPct = Number(req.body?.bonusPct || 0);
    if (!name || gsvQuota <= 0 || bonusPct <= 0) {
      return res.status(400).json({ message: 'Valid rank name, GSV quota, and bonus % are required.' });
    }
    const rankKey = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 50) || `rank_${Date.now()}`;
    await pool.execute(
      `INSERT INTO leadership_ranks (rank_key, name, gsv_quota, bonus_pct, sort_order)
       VALUES (?, ?, ?, ?, 0)
       ON DUPLICATE KEY UPDATE name = VALUES(name), gsv_quota = VALUES(gsv_quota), bonus_pct = VALUES(bonus_pct)`,
      [rankKey, name, gsvQuota, bonusPct]
    );
    return res.json({ message: `Saved leadership rank "${name}".` });
  } catch (err) {
    console.error('Save leadership rank error:', err);
    return res.status(500).json({ message: 'Unable to save leadership rank.' });
  }
});

router.delete('/admin/leadership-ranks/:id', async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) return res.status(400).json({ message: 'MySQL database is not connected.' });
    const id = Number(req.params.id);
    await pool.execute('DELETE FROM leadership_ranks WHERE id = ?', [id]);
    return res.json({ message: 'Leadership rank deleted.' });
  } catch (err) {
    console.error('Delete leadership rank error:', err);
    return res.status(500).json({ message: 'Unable to delete leadership rank.' });
  }
});

router.get('/achievements', async (req, res) => {
  try {
    const username = String(req.query.username || '').trim();
    if (!username) {
      return res.status(400).json({ message: 'Username is required.' });
    }
    const data = await pkgRepo.getAchievements(username);
    const pool = getPool();
    if (pool && Array.isArray(data?.series)) {
      const [rankRows] = await pool.execute(
        'SELECT id, rank_key, name, gsv_quota FROM leadership_ranks ORDER BY gsv_quota ASC, sort_order ASC, id ASC'
      );
      const leadershipData = await pkgRepo.getLeadershipJourney(username);
      const gsv = Number(leadershipData?.gsvUsd || 0);
      data.series = data.series.map((s) => {
        const items = (s.items || []).map((it) => ({
          ...it,
          description: String(it.description || '').replace(/VIP Holdings|VIP HOLDINGS|VIP Holdings/g, 'VIP Holdings'),
        }));
        if (String(s.label || s.title || '').toLowerCase().includes('leadership')) {
          if (rankRows.length === 0) {
            return {
              ...s,
              items: [
                {
                  id: 'leadership-coming-soon',
                  title: 'Coming Soon',
                  description: 'Leadership ranks have not been configured yet.',
                  unlocked: false,
                },
              ],
            };
          }
          return {
            ...s,
            items: rankRows.map((r) => ({
              id: `rank-${r.rank_key}`,
              title: r.name,
              description: `Reach $${Number(r.gsv_quota).toLocaleString()} GSV`,
              unlocked: gsv >= Number(r.gsv_quota),
            })),
          };
        }
        return { ...s, items };
      });
      const allItems = data.series.flatMap((s) => s.items || []);
      const unlockedCount = allItems.filter((i) => i.unlocked).length;
      data.totalCount = allItems.length;
      data.unlockedCount = unlockedCount;
      data.completionPct = allItems.length > 0 ? Math.round((unlockedCount / allItems.length) * 100) : 0;
    }
    return res.json(data);
  } catch (err) {
    console.error('Achievements error:', err);
    return res.status(500).json({ message: 'Unable to load achievements.' });
  }
});

router.get('/ecosystem', async (_req, res) => {
  try {
    const data = await pkgRepo.getEcosystemOverview();
    return res.json(data);
  } catch (err) {
    console.error('Ecosystem overview error:', err);
    return res.status(500).json({ message: 'Unable to load ecosystem metrics.' });
  }
});

router.get('/admin/audit', async (_req, res) => {
  try {
    const data = await pkgRepo.getAdminReferralAudit();
    return res.json(data);
  } catch (err) {
    console.error('Referral audit error:', err);
    return res.status(500).json({ message: 'Unable to load referral audit.' });
  }
});

router.post('/click', async (req, res) => {
  try {
    const { code } = req.body || {};
    if (!code) {
      return res.status(400).json({ message: 'Referral code is required.' });
    }
    const clicks = await pkgRepo.recordReferralClick(code);
    return res.json({ clicks });
  } catch (err) {
    return res.status(500).json({ message: 'Unable to record click.' });
  }
});

router.post('/withdraw', async (req, res) => {
  try {
    const { username, payoutMethod, payoutAccount, otp, rateLockId } = req.body || {};
    if (!username) {
      return res.status(400).json({ message: 'Username is required.' });
    }
    const result = await pkgRepo.withdrawReferralEarnings(username, {
      payoutMethod,
      payoutAccount,
      otp,
      rateLockId,
    });
    if (!result.ok) {
      return res.status(400).json({ message: result.message });
    }
    return res.json({
      message: `Withdrew $${result.withdrawn.toFixed(2)} from Referral Network earnings.`,
      item: result.item,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Unable to withdraw referral earnings.' });
  }
});

module.exports = router;

