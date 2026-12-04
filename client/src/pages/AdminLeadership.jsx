import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Clock, RefreshCw, Save, XCircle } from 'lucide-react';

function fmtUsd(val) {
  return `$${Number(val || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AdminLeadership({ adminUsername = 'admin' }) {
  const [data, setData] = useState({
    config: { uplineSplitPct: 50, downlineSplitPct: 50 },
    ranks: [],
    items: [],
    summary: { pendingCount: 0, approvedCount: 0, rejectedCount: 0, totalCount: 0, pendingUsd: 0, approvedUsd: 0 },
  });
  const [uplinePct, setUplinePct] = useState('50');
  const [downlinePct, setDownlinePct] = useState('50');
  const [customRanks, setCustomRanks] = useState([]);
  const [rankName, setRankName] = useState('');
  const [rankQuota, setRankQuota] = useState('');
  const [rankPct, setRankPct] = useState('');
  const [savingRank, setSavingRank] = useState(false);
  const [filter, setFilter] = useState('pending_approval'); // 'pending_approval' | 'approved' | 'rejected' | 'all'
  const [toast, setToast] = useState('');
  const [savingCfg, setSavingCfg] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [evaluating, setEvaluating] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3600);
  };

  const loadData = useCallback(async () => {
    try {
      const [res, ranksRes] = await Promise.all([
        fetch('/api/packages/admin/leadership?status=all'),
        fetch('/api/referrals/admin/leadership-ranks'),
      ]);
      if (ranksRes.ok) {
        const rj = await ranksRes.json();
        setCustomRanks(rj.ranks || []);
      }
      if (res.ok) {
        const d = await res.json();
        setData(d);
        if (d.config) {
          setUplinePct(String(d.config.uplineSplitPct ?? 50));
          setDownlinePct(String(d.config.downlineSplitPct ?? 50));
        }
      }
    } catch (err) {
      console.error('Failed to load leadership overview:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    if (filter === 'all') return data.items || [];
    return (data.items || []).filter((i) => i.status === filter);
  }, [data.items, filter]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    const up = Number(uplinePct);
    const dn = Number(downlinePct);
    if (!Number.isFinite(up) || !Number.isFinite(dn) || Math.round(up + dn) !== 100) {
      showToast('Upline % + Downline % must equal 100%.');
      return;
    }
    setSavingCfg(true);
    try {
      const res = await fetch('/api/packages/admin/leadership/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uplineSplitPct: up, downlineSplitPct: dn }),
      });
      const d = await res.json();
      if (res.ok) {
        showToast(d.message || 'Leadership split configuration saved.');
        await loadData();
      } else {
        showToast(d.message || 'Unable to save configuration.');
      }
    } finally {
      setSavingCfg(false);
    }
  };

  const handleEvaluate = async () => {
    setEvaluating(true);
    try {
      const res = await fetch('/api/packages/admin/leadership/evaluate', { method: 'POST' });
      const d = await res.json();
      showToast(d.message || 'Evaluated leadership ranks.');
      await loadData();
    } finally {
      setEvaluating(false);
    }
  };

  const handleApprove = async (item) => {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/packages/admin/leadership/${encodeURIComponent(item.id)}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approvedBy: adminUsername }),
      });
      const d = await res.json();
      if (res.ok) {
        showToast(d.message || 'Leadership bonus approved.');
        await loadData();
      } else {
        showToast(d.message || 'Unable to approve bonus.');
      }
    } finally {
      setBusyId('');
    }
  };

  const handleReject = async (item) => {
    const reason = window.prompt('Enter rejection reason (optional):', 'Group sales audit failed');
    if (reason === null) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/packages/admin/leadership/${encodeURIComponent(item.id)}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rejectedBy: adminUsername, reason }),
      });
      const d = await res.json();
      if (res.ok) {
        showToast(d.message || 'Leadership bonus rejected.');
        await loadData();
      } else {
        showToast(d.message || 'Unable to reject bonus.');
      }
    } finally {
      setBusyId('');
    }
  };

  const handleSaveRank = async (e) => {
    e.preventDefault();
    if (!rankName.trim() || Number(rankQuota) <= 0 || Number(rankPct) <= 0) {
      showToast('Enter a valid rank name, GSV quota ($), and bonus %.');
      return;
    }
    setSavingRank(true);
    try {
      const res = await fetch('/api/referrals/admin/leadership-ranks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: rankName.trim(),
          gsvQuota: Number(rankQuota),
          bonusPct: Number(rankPct),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.message || 'Could not save rank.');
      } else {
        setRankName('');
        setRankQuota('');
        setRankPct('');
        showToast(json.message || 'Leadership rank saved.');
        loadData();
      }
    } finally {
      setSavingRank(false);
    }
  };

  const handleDeleteRank = async (id) => {
    const res = await fetch(`/api/referrals/admin/leadership-ranks/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Leadership rank deleted.');
      loadData();
    }
  };

  return (
    <div className="vx-ov-page">
      {/* Admin Leadership Ranks Manager */}
      <section className="vx-ov-panel" aria-label="Leadership Ranks Configuration">
        <div className="vx-ov-panel-head">
          <div>
            <h2>Leadership Ranks &amp; Quotas</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--vx-text-muted)' }}>
              Define leadership ranks, GSV quotas, and bonus percentages. If no ranks are set, members see &ldquo;Coming Soon&rdquo;.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSaveRank}
          style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr auto', gap: 10, alignItems: 'end', marginBottom: 16 }}
        >
          <div className="vx-field">
            <label className="vx-label">Rank Name</label>
            <input
              type="text"
              className="vx-input no-icon"
              placeholder="e.g. VIP Bronze"
              value={rankName}
              onChange={(e) => setRankName(e.target.value)}
            />
          </div>
          <div className="vx-field">
            <label className="vx-label">GSV Quota ($)</label>
            <input
              type="number"
              min="1"
              step="1"
              className="vx-input no-icon"
              placeholder="e.g. 10000"
              value={rankQuota}
              onChange={(e) => setRankQuota(e.target.value)}
            />
          </div>
          <div className="vx-field">
            <label className="vx-label">Bonus (%)</label>
            <input
              type="number"
              min="0.1"
              step="0.1"
              className="vx-input no-icon"
              placeholder="e.g. 2"
              value={rankPct}
              onChange={(e) => setRankPct(e.target.value)}
            />
          </div>
          <button type="submit" className="vx-btn-primary" style={{ height: 40, padding: '0 18px' }} disabled={savingRank}>
            {savingRank ? 'Saving...' : 'Add / Save Rank'}
          </button>
        </form>

        {customRanks.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--vx-text-muted)' }}>
            No leadership ranks configured yet. Users currently see &ldquo;Leadership Ranks — Coming Soon&rdquo;.
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
            {customRanks.map((r) => (
              <div
                key={r.id}
                style={{
                  background: '#181818',
                  border: '1px solid rgba(255,255,255,0.07)',
                  borderRadius: 12,
                  padding: '12px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div>
                  <strong style={{ display: 'block', fontSize: 13.5 }}>{r.name}</strong>
                  <small style={{ color: '#affe04', fontSize: 12 }}>
                    ${Number(r.gsvQuota).toLocaleString()} GSV • {r.bonusPct}%
                  </small>
                </div>
                <button
                  type="button"
                  className="vx-btn-ghost"
                  style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}
                  onClick={() => handleDeleteRank(r.id)}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
      {toast && (
        <div className="vx-alert is-info" role="status">
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{toast}</span>
        </div>
      )}

      <section className="vx-ov-hero">
        <div>
          <div className="vx-active-eyebrow">
            <Award size={13} /> Incremental Group Sales Ranks
          </div>
          <h1>
            Leadership <span>Bonus</span>
          </h1>
          <p>
            Configure the Upline / Downline split ratio when two members on the same team hit the
            same VIP rank, and approve pending one-time incremental leadership payouts.
          </p>
        </div>

        <button
          type="button"
          className="vx-btn-ghost"
          style={{ height: 38, padding: '0 14px', fontSize: '0.8rem' }}
          disabled={evaluating}
          onClick={handleEvaluate}
        >
          <RefreshCw size={14} /> {evaluating ? 'Scanning...' : 'Scan & Evaluate Ranks'}
        </button>
      </section>

      {/* KPIs */}
      <section className="vx-ov-kpis" aria-label="Leadership Bonus Summary">
        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Pending Approval</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-gold)' }}>
            {fmtUsd(data.summary?.pendingUsd)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)', marginTop: 4 }}>
            {data.summary?.pendingCount || 0} pending claims
          </div>
        </article>
        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Approved &amp; Credited</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-success)' }}>
            {fmtUsd(data.summary?.approvedUsd)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)', marginTop: 4 }}>
            {data.summary?.approvedCount || 0} approved claims
          </div>
        </article>
        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Team Split Ratio</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-blue)' }}>
            {data.config?.uplineSplitPct ?? 50}% / {data.config?.downlineSplitPct ?? 50}%
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)', marginTop: 4 }}>
            Upline / Downline on same-rank overlap
          </div>
        </article>
      </section>

      {/* Split Config + VIP Rank Tiers */}
      <section className="vx-ov-panel" aria-label="Team Split Configuration">
        <div className="vx-ov-panel-head" style={{ marginBottom: 12 }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Award size={16} color="var(--vx-gold)" /> Same-Team Rank Split Configuration
          </h2>
        </div>

        <form onSubmit={handleSaveConfig} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', marginBottom: 16 }}>
          <div className="vx-field" style={{ minWidth: 160 }}>
            <label className="vx-label" htmlFor="upSplit">Upline Split (%)</label>
            <input
              id="upSplit"
              type="number"
              min="0"
              max="100"
              step="1"
              className="vx-input no-icon"
              value={uplinePct}
              onChange={(e) => {
                const v = e.target.value;
                setUplinePct(v);
                const n = Number(v);
                if (Number.isFinite(n) && n >= 0 && n <= 100) {
                  setDownlinePct(String(100 - n));
                }
              }}
            />
          </div>
          <div className="vx-field" style={{ minWidth: 160 }}>
            <label className="vx-label" htmlFor="dnSplit">Downline Split (%)</label>
            <input
              id="dnSplit"
              type="number"
              min="0"
              max="100"
              step="1"
              className="vx-input no-icon"
              value={downlinePct}
              onChange={(e) => {
                const v = e.target.value;
                setDownlinePct(v);
                const n = Number(v);
                if (Number.isFinite(n) && n >= 0 && n <= 100) {
                  setUplinePct(String(100 - n));
                }
              }}
            />
          </div>
          <button
            type="submit"
            className="vx-btn-primary"
            style={{ width: 'auto', padding: '0 18px', height: 39 }}
            disabled={savingCfg}
          >
            <Save size={15} /> {savingCfg ? 'Saving...' : 'Save Split Config'}
          </button>
        </form>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
          {(customRanks || []).map((r) => (
            <div
              key={r.id}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(14, 22, 36, 0.7)',
                border: '1px solid rgba(226, 193, 133, 0.2)',
                fontSize: '0.76rem',
              }}
            >
              <div style={{ fontWeight: 800, color: 'var(--vx-gold)' }}>{r.name}</div>
              <div style={{ color: 'var(--vx-text-muted)', marginTop: 2 }}>
                Target: ${Number(r.gsvTarget).toLocaleString()} GSV
              </div>
              <div style={{ marginTop: 3 }}>
                <strong>{r.bonusPct}%</strong> on +${Number(r.gsvTarget - r.prevTarget).toLocaleString()} ={' '}
                <strong style={{ color: 'var(--vx-success)' }}>{fmtUsd(r.fullBonusUsd)}</strong>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pending & Historical Claims */}
      <section className="vx-vault-ledger" aria-label="Leadership Bonus Claims">
        <div className="vx-ledger-head" style={{ gap: 12, flexWrap: 'wrap' }}>
          <h2>Leadership Bonus Claims ({filtered.length})</h2>
          <div className="vx-cat-pills">
            {[
              { id: 'pending_approval', label: `Pending (${data.summary?.pendingCount || 0})` },
              { id: 'approved', label: `Approved (${data.summary?.approvedCount || 0})` },
              { id: 'rejected', label: `Rejected (${data.summary?.rejectedCount || 0})` },
              { id: 'all', label: `All (${data.summary?.totalCount || 0})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={`vx-cat-pill ${filter === t.id ? 'is-active' : ''}`}
                onClick={() => setFilter(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div
            style={{
              padding: 24,
              borderRadius: 12,
              border: '1px dashed var(--vx-border-strong)',
              textAlign: 'center',
              color: 'var(--vx-text-muted)',
              fontSize: '0.84rem',
            }}
          >
            No {filter === 'all' ? '' : filter.replace('_', ' ')} leadership bonus claims found.
          </div>
        ) : (
          <div className="vx-ledger-table">
            <div className="vx-ledger-row is-header">
              <span>Member</span>
              <span>Rank &amp; GSV</span>
              <span>Incremental Basis</span>
              <span>Split Applied</span>
              <span>Bonus</span>
              <span>Status / Actions</span>
            </div>

            {filtered.map((item) => (
              <div key={item.id} className="vx-ledger-row">
                <div>
                  <strong>@{item.username}</strong>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)', fontFamily: 'ui-monospace, monospace' }}>
                    {item.id}
                  </div>
                </div>
                <div>
                  <strong style={{ color: 'var(--vx-gold)' }}>{item.rankName}</strong>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)' }}>
                    GSV: ${Number(item.gsvAtAchievement).toLocaleString()}
                  </div>
                </div>
                <div style={{ fontSize: '0.76rem' }}>
                  {item.bonusPct}% of ${Number(item.incrementalVolumeUsd).toLocaleString()}
                  <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
                    Pool: {fmtUsd(item.fullBonusUsd)}
                  </div>
                </div>
                <div style={{ fontSize: '0.75rem' }}>
                  {item.splitRole === 'upline_split'
                    ? `Upline Split (${item.splitPct}%)`
                    : item.splitRole === 'downline_split'
                      ? `Downline Split (${item.splitPct}%)`
                      : 'Full (100%)'}
                </div>
                <strong style={{ color: 'var(--vx-success)' }}>{fmtUsd(item.bonusUsd)}</strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  {item.status === 'pending_approval' ? (
                    <>
                      <button
                        type="button"
                        className="vx-btn-primary"
                        style={{ width: 'auto', height: 30, padding: '0 10px', fontSize: '0.73rem' }}
                        disabled={busyId === item.id}
                        onClick={() => handleApprove(item)}
                      >
                        <CheckCircle2 size={13} /> Approve
                      </button>
                      <button
                        type="button"
                        className="vx-btn-ghost"
                        style={{ height: 30, padding: '0 10px', fontSize: '0.73rem', color: '#f87171' }}
                        disabled={busyId === item.id}
                        onClick={() => handleReject(item)}
                      >
                        <XCircle size={13} /> Reject
                      </button>
                    </>
                  ) : item.status === 'approved' ? (
                    <span className="vx-live-pill">Approved</span>
                  ) : (
                    <span
                      className="vx-status-pending"
                      style={{
                        background: 'rgba(248, 113, 113, 0.14)',
                        color: '#f87171',
                        borderColor: 'rgba(248, 113, 113, 0.3)',
                      }}
                    >
                      <Clock size={11} /> Rejected
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
