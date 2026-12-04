import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Crown, RefreshCw, RotateCcw, Search, ShieldAlert } from 'lucide-react';

export default function AdminAutoSweepHistory({ role = 'admin' }) {
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [busyUid, setBusyUid] = useState('');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadHistory = useCallback(async () => {
    if (role !== 'super_admin') return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(
        `/api/packages/admin/ttpay-sweep-history?actorRole=${encodeURIComponent(role)}&_t=${Date.now()}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to load Auto-Sweep history.');
        return;
      }
      setLogs(Array.isArray(data.logs) ? data.logs : []);
      setSummary(data.summary || {});
    } catch {
      setError('Network error loading Auto-Sweep history.');
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleRetry = async (uid) => {
    setBusyUid(uid);
    setError('');
    try {
      const res = await fetch(`/api/packages/admin/ttpay-sweep-retry/${encodeURIComponent(uid)}`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to retry auto-sweep.');
      } else {
        const st = data.autoSweep?.status || 'processed';
        if (st === 'failed') {
          setError(data.autoSweep?.error || `Auto-sweep retry failed for ${uid}.`);
        } else {
          showToast(`Auto-sweep ${st} for ${uid}.`);
        }
      }
      await loadHistory();
    } catch {
      setError('Network error retrying auto-sweep.');
    } finally {
      setBusyUid('');
    }
  };

  const handleSyncStatus = async (uid) => {
    setBusyUid(uid);
    setError('');
    try {
      const res = await fetch(`/api/packages/admin/ttpay-sweep-sync/${encodeURIComponent(uid)}`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to sync status from TTpay.');
      } else {
        showToast(data.message || `Synced status for ${uid}.`);
      }
      await loadHistory();
    } catch {
      setError('Network error syncing status.');
    } finally {
      setBusyUid('');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((item) => {
      const st = String(item.ttpayAutoSweep?.status || 'pending');
      if (statusFilter === 'completed' && st !== 'completed') return false;
      if (statusFilter === 'dispatched' && st !== 'dispatched') return false;
      if (statusFilter === 'failed' && st !== 'failed') return false;
      if (statusFilter === 'skipped' && !st.startsWith('skipped')) return false;
      if (!q) return true;
      const sw = item.ttpayAutoSweep || {};
      return (
        String(item.uid || '').toLowerCase().includes(q) ||
        String(item.username || '').toLowerCase().includes(q) ||
        String(sw.outTradeNo || '').toLowerCase().includes(q) ||
        String(sw.tradeNo || '').toLowerCase().includes(q) ||
        String(sw.accountNumber || '').toLowerCase().includes(q) ||
        String(sw.accountName || '').toLowerCase().includes(q)
      );
    });
  }, [logs, statusFilter, search]);

  if (role !== 'super_admin') {
    return (
      <div className="vx-ov-page">
        <div className="vx-alert is-error">
          <ShieldAlert size={16} />
          <span>Master Admin access required.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="vx-ov-page">
      <section className="vx-ov-hero">
        <div>
          <div className="vx-active-eyebrow">
            <Crown size={13} /> Master Admin Exclusive • TTpay Auto-Sweep Ledger
          </div>
          <h1>
            Auto-Sweep <span>Transaction History</span>
          </h1>
          <p>
            Track every GCash Instant deposit sweep to VIP Holdings&apos;s treasury account, referral reserves held in TTpay, and retry failed transfers.
          </p>
        </div>
        <button
          type="button"
          className="vx-btn-ghost"
          style={{ height: 38 }}
          onClick={loadHistory}
          disabled={loading}
        >
          <RefreshCw size={14} /> {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </section>

      {toast && (
        <div className="vx-alert is-info" role="status">
          <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="vx-alert is-error" role="alert">
          <ShieldAlert size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: 12,
        }}
      >
        <div className="vx-ov-kpi" style={{ padding: 14 }}>
          <div className="vx-ov-kpi-sub">Total Swept (PHP)</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-success)', fontSize: '1.25rem' }}>
            ₱{Number(summary.totalSweptPhp || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="vx-ov-kpi" style={{ padding: 14 }}>
          <div className="vx-ov-kpi-sub">Referral Reserve Kept</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-gold)', fontSize: '1.25rem' }}>
            ₱{Number(summary.totalReferralReservePhp || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="vx-ov-kpi" style={{ padding: 14 }}>
          <div className="vx-ov-kpi-sub">Completed / Dispatched</div>
          <div className="vx-ov-kpi-val" style={{ fontSize: '1.25rem' }}>
            {(summary.completedCount || 0) + (summary.dispatchedCount || 0)}
          </div>
          <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
            {summary.completedCount || 0} completed • {summary.dispatchedCount || 0} dispatched
          </div>
        </div>
        <div className="vx-ov-kpi" style={{ padding: 14 }}>
          <div className="vx-ov-kpi-sub">Failed / Skipped</div>
          <div className="vx-ov-kpi-val" style={{ color: (summary.failedCount || 0) > 0 ? '#f87171' : 'var(--vx-text)', fontSize: '1.25rem' }}>
            {(summary.failedCount || 0) + (summary.skippedCount || 0)}
          </div>
          <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
            {summary.failedCount || 0} failed • {summary.skippedCount || 0} skipped
          </div>
        </div>
      </div>

      <section className="vx-glass-card" style={{ padding: 16 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'all', label: `All (${logs.length})` },
              { id: 'completed', label: `Completed (${summary.completedCount || 0})` },
              { id: 'dispatched', label: `Dispatched (${summary.dispatchedCount || 0})` },
              { id: 'failed', label: `Failed (${summary.failedCount || 0})` },
              { id: 'skipped', label: `Skipped (${summary.skippedCount || 0})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                className={`vx-cat-pill ${statusFilter === pill.id ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(pill.id)}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', minWidth: 230 }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--vx-text-muted)',
              }}
            />
            <input
              type="text"
              className="vx-input"
              style={{ paddingLeft: 30, height: 34, fontSize: '0.78rem' }}
              placeholder="Search UID, @user, trade no..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--vx-text-muted)', fontSize: '0.84rem' }}>
            Loading auto-sweep transactions...
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--vx-text-muted)', fontSize: '0.84rem' }}>
            No auto-sweep transactions found.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtered.map((item) => {
              const sw = item.ttpayAutoSweep || {};
              const st = sw.status || 'pending';
              const isSuccess = st === 'completed';
              const isDispatched = st === 'dispatched';
              const isFailed = st === 'failed';
              const canRetry = !isSuccess && !isDispatched;
              return (
                <div
                  key={item.uid}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: isFailed
                      ? '1px solid rgba(248, 113, 113, 0.35)'
                      : '1px solid var(--vx-border)',
                    background: 'rgba(255,255,255,0.02)',
                    fontSize: '0.77rem',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ color: 'var(--vx-gold)' }}>{item.uid}</strong>
                      <span>@{item.username}</span>
                      <span style={{ color: 'var(--vx-text-muted)' }}>
                        • {item.packageName} (${Number(item.amountUsd || 0).toFixed(2)})
                      </span>
                      <span style={{ color: 'var(--vx-text-muted)' }}>
                        • {new Date(sw.completedAt || sw.dispatchedAt || sw.attemptedAt || item.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <div style={{ color: 'var(--vx-text-secondary)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      <span>
                        Received: <strong>₱{Number(sw.netReceivedPhp ?? item.totalDuePhp ?? 0).toLocaleString()}</strong>
                      </span>
                      <span style={{ color: 'var(--vx-gold)' }}>
                        Referral Reserve: <strong>₱{Number(sw.referralReservePhp || 0).toLocaleString()}</strong> ({sw.referralCount || 0} uplines)
                      </span>
                      <span style={{ color: 'var(--vx-success)' }}>
                        Swept: <strong>₱{Number(sw.sweepAmountPhp || 0).toLocaleString()}</strong>
                        {sw.channel ? ` → ${String(sw.channel).toUpperCase()} (${sw.accountNumber})` : ''}
                      </span>
                    </div>

                    {(sw.outTradeNo || sw.tradeNo) && (
                      <div style={{ fontSize: '0.71rem', color: 'var(--vx-text-muted)', fontFamily: 'ui-monospace, monospace' }}>
                        {sw.outTradeNo ? `Ref: ${sw.outTradeNo}` : ''}
                        {sw.tradeNo ? ` • Trade: ${sw.tradeNo}` : ''}
                      </div>
                    )}

                    {(sw.error || sw.reason) && (
                      <div style={{ fontSize: '0.72rem', color: isFailed ? '#f87171' : 'var(--vx-gold)' }}>
                        ⚠ {sw.error || sw.reason}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="vx-badge"
                      style={{
                        background: isSuccess
                          ? 'rgba(16,185,129,0.16)'
                          : isDispatched
                            ? 'rgba(56,189,248,0.16)'
                            : isFailed
                              ? 'rgba(248,113,113,0.16)'
                              : 'rgba(226,193,133,0.16)',
                        color: isSuccess
                          ? '#34d399'
                          : isDispatched
                            ? '#38bdf8'
                            : isFailed
                              ? '#f87171'
                              : '#e2c185',
                      }}
                    >
                      {String(st).toUpperCase()}
                    </span>

                    {isDispatched && sw.outTradeNo && (
                      <button
                        type="button"
                        className="vx-btn-ghost"
                        style={{ height: 30, padding: '0 10px', fontSize: '0.72rem' }}
                        disabled={busyUid === item.uid}
                        onClick={() => handleSyncStatus(item.uid)}
                      >
                        <RefreshCw size={12} /> {busyUid === item.uid ? 'Syncing...' : 'Sync Status'}
                      </button>
                    )}

                    {canRetry && (
                      <button
                        type="button"
                        className="vx-btn-primary"
                        style={{ height: 30, width: 'auto', padding: '0 12px', fontSize: '0.72rem' }}
                        disabled={busyUid === item.uid}
                        onClick={() => handleRetry(item.uid)}
                      >
                        <RotateCcw size={12} /> {busyUid === item.uid ? 'Retrying...' : 'Retry Sweep'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
