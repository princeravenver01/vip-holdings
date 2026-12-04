import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Award, Search } from 'lucide-react';

export default function AdminReferralAudit() {
  const [audit, setAudit] = useState({
    summary: {
      totalDistributedUsd: 0,
      totalReferralWithdrawnUsd: 0,
      totalEvents: 0,
      levelTotals: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    topReferrers: [],
    bonuses: [],
  });
  const [levelFilter, setLevelFilter] = useState('all'); // 'all' | '1' | '2' | '3' | '4'
  const [query, setQuery] = useState('');

  const loadAudit = useCallback(async () => {
    try {
      const res = await fetch('/api/referrals/admin/audit');
      if (res.ok) {
        const data = await res.json();
        setAudit(data);
      }
    } catch (err) {
      console.error('Failed to load referral audit:', err);
    }
  }, []);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  const filteredBonuses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (audit.bonuses || []).filter((b) => {
      if (levelFilter !== 'all' && String(b.level) !== levelFilter) return false;
      if (!q) return true;
      return (
        String(b.beneficiaryUsername || '').toLowerCase().includes(q) ||
        String(b.sourceUsername || '').toLowerCase().includes(q) ||
        String(b.packageName || '').toLowerCase().includes(q) ||
        String(b.userPackageUid || '').toLowerCase().includes(q)
      );
    });
  }, [audit.bonuses, levelFilter, query]);

  const s = audit.summary || {};
  const lt = s.levelTotals || { 1: 0, 2: 0, 3: 0, 4: 0 };

  return (
    <div className="vx-ov-page">
      <section className="vx-ov-hero">
        <div>
          <div className="vx-active-eyebrow">
            <ArrowLeftRight size={13} /> Commission Ledger
          </div>
          <h1>
            Referral <span>Audit</span>
          </h1>
          <p>
            Audit all one-time 4-level referral bonuses (10% / 5% / 3% / 1%) distributed across
            activated packages and top referrer earnings.
          </p>
        </div>

        <div className="vx-cat-pills" role="tablist" aria-label="Filter Referral Level">
          {[
            { id: 'all', label: `All (${s.totalEvents || 0})` },
            { id: '1', label: 'L1 (10%)' },
            { id: '2', label: 'L2 (5%)' },
            { id: '3', label: 'L3 (3%)' },
            { id: '4', label: 'L4 (1%)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`vx-cat-pill ${levelFilter === t.id ? 'is-active' : ''}`}
              onClick={() => setLevelFilter(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="vx-ov-kpis" aria-label="Referral Totals">
        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Total Bonuses Distributed</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-gold)' }}>
            ${Number(s.totalDistributedUsd || 0).toFixed(2)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)', marginTop: 4 }}>
            Across {s.totalEvents || 0} commission events
          </div>
        </article>
        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Level 1 Direct (10%)</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-success)' }}>
            ${Number(lt[1] || 0).toFixed(2)}
          </div>
        </article>
        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Level 2–4 Indirect (5/3/1%)</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-blue)' }}>
            ${Number((lt[2] || 0) + (lt[3] || 0) + (lt[4] || 0)).toFixed(2)}
          </div>
        </article>
        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Referral Withdrawals</div>
          <div className="vx-ov-kpi-val">${Number(s.totalReferralWithdrawnUsd || 0).toFixed(2)}</div>
        </article>
      </section>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {/* Commission Ledger */}
        <section className="vx-vault-ledger" aria-label="Referral Commission Events">
          <div className="vx-ledger-head" style={{ gap: 10, flexWrap: 'wrap' }}>
            <h2>Commission Events ({filteredBonuses.length})</h2>
            <div className="vx-input-wrap" style={{ minWidth: 220, maxWidth: 280 }}>
              <span className="vx-input-icon">
                <Search size={14} />
              </span>
              <input
                type="text"
                className="vx-input"
                style={{ height: 34, fontSize: '0.78rem' }}
                placeholder="Search beneficiary, source, pkg..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>

          {filteredBonuses.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--vx-text-muted)' }}>
              No referral commission events recorded yet.
            </div>
          ) : (
            <div className="vx-ledger-table">
              <div className="vx-ledger-row is-header">
                <span>Beneficiary</span>
                <span>Source &amp; Package</span>
                <span>Level</span>
                <span>Bonus</span>
                <span>Date</span>
              </div>

              {filteredBonuses.map((b) => (
                <div key={b.id} className="vx-ledger-row">
                  <strong>@{b.beneficiaryUsername}</strong>
                  <div>
                    <span>@{b.sourceUsername}</span>
                    <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
                      {b.packageName} ({b.userPackageUid})
                    </div>
                  </div>
                  <span>
                    <span className="vx-feed-badge">
                      L{b.level} • {b.bonusPct}%
                    </span>
                  </span>
                  <strong style={{ color: 'var(--vx-gold)' }}>+${Number(b.bonusUsd).toFixed(2)}</strong>
                  <span style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)' }}>
                    {new Date(b.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Top Referrers */}
        <section className="vx-vault-ledger" aria-label="Top Referrers">
          <div className="vx-ledger-head">
            <h2>
              <Award size={15} style={{ color: 'var(--vx-gold)', verticalAlign: 'middle' }} /> Top
              Referrers
            </h2>
          </div>
          {(audit.topReferrers || []).length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--vx-text-muted)' }}>
              No referrers yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {audit.topReferrers.map((r, idx) => (
                <div key={r.username} className="vx-ov-rank-row">
                  <div>
                    #{idx + 1} <strong>@{r.username}</strong>
                    <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
                      {r.bonusCount} bonus {r.bonusCount === 1 ? 'event' : 'events'}
                    </div>
                  </div>
                  <strong style={{ color: 'var(--vx-gold)' }}>
                    ${Number(r.totalEarnedUsd).toFixed(2)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

