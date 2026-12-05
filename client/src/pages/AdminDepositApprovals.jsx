import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Image as ImageIcon,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';

export default function AdminDepositApprovals() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('pending_approval'); // 'pending_approval' | 'active' | 'rejected' | 'all'
  const [datePreset, setDatePreset] = useState('all'); // 'all' | 'today' | '7d' | 'custom'
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiptModal, setReceiptModal] = useState(null);
  const [receiptLoading, setReceiptLoading] = useState(false);

  const openReceiptModal = async (item) => {
    setReceiptModal(item);
    if (item.receiptImage) return;
    setReceiptLoading(true);
    try {
      const res = await fetch(
        `/api/packages/admin/deposits/${encodeURIComponent(item.uid)}/receipt?_t=${Date.now()}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = await res.json();
        setReceiptModal((prev) => (prev && prev.uid === item.uid ? { ...prev, receiptImage: data.receiptImage } : prev));
      }
    } finally {
      setReceiptLoading(false);
    }
  };
  const [detailModal, setDetailModal] = useState(null);
  const [toast, setToast] = useState('');
  const [busyUid, setBusyUid] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadDeposits = useCallback(async () => {
    try {
      const res = await fetch('/api/packages/admin/deposits?status=all');
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } catch (err) {
      console.error('Failed to load deposits:', err);
    }
  }, []);

  useEffect(() => {
    loadDeposits();
  }, [loadDeposits]);

  const dateFilteredItems = useMemo(() => {
    if (datePreset === 'all') return items;
    const now = new Date();
    const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
    const endOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
    let sMs = 0;
    let eMs = endOfDay(now);
    if (datePreset === 'today') {
      sMs = startOfDay(now);
    } else if (datePreset === '7d') {
      const d7 = new Date(now);
      d7.setDate(d7.getDate() - 6);
      sMs = startOfDay(d7);
    } else if (datePreset === 'custom') {
      if (startDate) {
        const parsed = new Date(`${startDate}T00:00:00`).getTime();
        if (Number.isFinite(parsed)) sMs = parsed;
      }
      if (endDate || startDate) {
        const parsed = new Date(`${endDate || startDate}T23:59:59.999`).getTime();
        if (Number.isFinite(parsed)) eMs = parsed;
      }
    }
    return items.filter((i) => {
      const t = new Date(i.activatedAt || i.createdAt || 0).getTime();
      return Number.isFinite(t) && t >= sMs && t <= eMs;
    });
  }, [items, datePreset, startDate, endDate]);

  const counts = useMemo(() => {
    return {
      pending_approval: dateFilteredItems.filter((i) => i.status === 'pending_approval').length,
      active: dateFilteredItems.filter((i) => i.status === 'active' || i.status === 'completed').length,
      rejected: dateFilteredItems.filter((i) => i.status === 'rejected').length,
      all: dateFilteredItems.length,
    };
  }, [dateFilteredItems]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return dateFilteredItems;
    if (filter === 'active') return dateFilteredItems.filter((i) => i.status === 'active' || i.status === 'completed');
    return dateFilteredItems.filter((i) => i.status === filter);
  }, [dateFilteredItems, filter]);

  const handleApprove = async (uid) => {
    setBusyUid(uid);
    try {
      const res = await fetch(`/api/packages/${uid}/approve`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Package approved.');
        await loadDeposits();
      }
    } finally {
      setBusyUid('');
    }
  };

  const handleReject = async (uid) => {
    const reason = window.prompt('Enter rejection reason (optional):', 'TXID not found on TRON');
    if (reason === null) return;
    setBusyUid(uid);
    try {
      const res = await fetch(`/api/packages/${uid}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Deposit rejected.');
        await loadDeposits();
      }
    } finally {
      setBusyUid('');
    }
  };

  const handleSimulateDay = async (uid) => {
    setBusyUid(uid);
    try {
      const res = await fetch(`/api/packages/${uid}/simulate-day`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || '+1 Day accrued.');
        await loadDeposits();
      }
    } finally {
      setBusyUid('');
    }
  };

  return (
    <div className="vx-ov-page">
      {toast && (
        <div className="vx-alert is-info" role="status">
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <section className="vx-ov-hero">
        <div>
          <div className="vx-active-eyebrow">
            <ShieldCheck size={13} /> Crypto &amp; Payment Verification
          </div>
          <h1>
            Deposit <span>Approvals</span>
          </h1>
          <p>
            Verify USDT TRC20 transaction hashes and uploaded receipt photos. Approving starts Day
            1 and distributes one-time 4-level referral bonuses.
          </p>
        </div>

        <div className="vx-cat-pills" role="tablist" aria-label="Filter Deposits">
          <button
            type="button"
            className={`vx-cat-pill ${filter === 'pending_approval' ? 'is-active' : ''}`}
            onClick={() => setFilter('pending_approval')}
          >
            Pending ({counts.pending_approval})
          </button>
          <button
            type="button"
            className={`vx-cat-pill ${filter === 'active' ? 'is-active' : ''}`}
            onClick={() => setFilter('active')}
          >
            Approved ({counts.active})
          </button>
          <button
            type="button"
            className={`vx-cat-pill ${filter === 'rejected' ? 'is-active' : ''}`}
            onClick={() => setFilter('rejected')}
          >
            Rejected ({counts.rejected})
          </button>
          <button
            type="button"
            className={`vx-cat-pill ${filter === 'all' ? 'is-active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({counts.all})
          </button>
        </div>
      </section>

      {/* Real-Time Date Filter Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div className="vx-cat-pills" role="group" aria-label="Filter Deposits by Date">
          {[
            { id: 'all', label: 'All Dates' },
            { id: 'today', label: 'Today' },
            { id: '7d', label: 'Last 7 Days' },
            { id: 'custom', label: 'Custom Date' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              className={`vx-cat-pill ${datePreset === p.id ? 'is-active' : ''}`}
              onClick={() => setDatePreset(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {datePreset === 'custom' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="date"
              className="vx-input no-icon"
              style={{ height: 34, fontSize: '0.78rem', width: 'auto' }}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Start Date"
            />
            <span style={{ fontSize: '0.76rem', color: 'var(--vx-text-muted)' }}>to</span>
            <input
              type="date"
              className="vx-input no-icon"
              style={{ height: 34, fontSize: '0.78rem', width: 'auto' }}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End Date"
            />
          </div>
        )}
      </div>

      {/* Queue List */}
      <section className="vx-vault-ledger" aria-label="Deposit Queue">
        {filteredItems.length === 0 ? (
          <div
            style={{
              padding: '22px 16px',
              borderRadius: 12,
              textAlign: 'center',
              border: '1px dashed var(--vx-border-strong)',
              color: 'var(--vx-text-muted)',
              fontSize: '0.84rem',
            }}
          >
            No deposits in this queue.
          </div>
        ) : (
          <div className="vx-ledger-table">
            <div className="vx-ledger-row is-header">
              <span>Member &amp; ID</span>
              <span>Package</span>
              <span>Channel &amp; TXID</span>
              <span>Receipt</span>
              <span>Status</span>
              <span>Actions</span>
            </div>

            {filteredItems.map((item) => (
              <div key={item.uid} className="vx-ledger-row">
                <div>
                  <strong style={{ color: 'var(--vx-text-primary)' }}>@{item.username}</strong>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
                    {item.uid}
                  </div>
                </div>

                <div>
                  <strong style={{ color: 'var(--vx-gold)' }}>
                    {item.packageName} (${Number(item.amountUsd).toLocaleString()})
                  </strong>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
                    {Number(item.startingRate).toFixed(2)}% → {Number(item.maxRate).toFixed(2)}%
                  </div>
                </div>

                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 600 }}>
                    {item.paymentMethod === 'gcash_instant'
                      ? 'GCash Instant'
                      : item.paymentMethod === 'gcash' || item.paymentMethod === 'gcash_api'
                        ? 'GCash'
                        : item.paymentMethod === 'gotyme'
                          ? 'GoTyme'
                          : item.paymentMethod === 'maya'
                            ? 'Maya'
                            : 'Crypto'}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.71rem',
                      color: 'var(--vx-text-muted)',
                      fontFamily: 'ui-monospace, monospace',
                    }}
                  >
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        maxWidth: 140,
                      }}
                      title={item.paymentReference}
                    >
                      {item.paymentReference || 'N/A'}
                    </span>
                    {item.paymentReference && (
                      <button
                        type="button"
                        className="vx-icon-action"
                        style={{ width: 22, height: 22 }}
                        onClick={() => {
                          navigator.clipboard?.writeText(item.paymentReference);
                          showToast('TXID copied to clipboard.');
                        }}
                        title="Copy TXID"
                      >
                        <Copy size={11} />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    className="vx-btn-ghost"
                    style={{ height: 30, padding: '0 10px', fontSize: '0.73rem' }}
                    onClick={() => openReceiptModal(item)}
                  >
                    <ImageIcon size={13} /> Show Receipt
                  </button>
                </div>

                <div>
                  {item.status === 'pending_approval' && (
                    <span className="vx-status-pending">
                      <Clock size={11} /> Pending
                    </span>
                  )}
                  {(item.status === 'active' || item.status === 'completed') && (
                    <span className="vx-live-pill">
                      <CheckCircle2 size={11} /> Approved
                    </span>
                  )}
                  {item.status === 'rejected' && (
                    <span
                      className="vx-status-pending"
                      style={{
                        background: 'rgba(248, 113, 113, 0.14)',
                        color: 'var(--vx-error)',
                        borderColor: 'rgba(248, 113, 113, 0.3)',
                      }}
                    >
                      <XCircle size={11} /> Rejected
                    </span>
                  )}
                  <div style={{ fontSize: '0.67rem', color: 'var(--vx-text-muted)', marginTop: 4, lineHeight: 1.35 }}>
                    <div>Dep: {item.createdAt ? new Date(item.createdAt).toLocaleString() : '—'}</div>
                    {item.activatedAt && (
                      <div style={{ color: 'var(--vx-success)' }}>
                        App: {new Date(item.activatedAt).toLocaleString()}
                      </div>
                    )}
                    {item.rejectedAt && (
                      <div style={{ color: '#f87171' }}>
                        Rej: {new Date(item.rejectedAt).toLocaleString()}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="vx-btn-ghost"
                    style={{ height: 30, padding: '0 10px', fontSize: '0.73rem' }}
                    onClick={() => setDetailModal(item)}
                  >
                    <Eye size={13} /> View Detail
                  </button>
                  {item.status === 'pending_approval' ? (
                    <>
                      <button
                        type="button"
                        className="vx-btn-primary"
                        style={{ height: 30, width: 'auto', padding: '0 10px', fontSize: '0.74rem' }}
                        disabled={busyUid === item.uid}
                        onClick={() => handleApprove(item.uid)}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="vx-btn-ghost"
                        style={{
                          height: 30,
                          padding: '0 10px',
                          fontSize: '0.74rem',
                          color: 'var(--vx-error)',
                        }}
                        disabled={busyUid === item.uid}
                        onClick={() => handleReject(item.uid)}
                      >
                        Reject
                      </button>
                    </>
                  ) : item.status === 'active' ? (
                    <button
                      type="button"
                      className="vx-btn-ghost"
                      style={{
                        height: 30,
                        padding: '0 10px',
                        fontSize: '0.74rem',
                        color: 'var(--vx-gold)',
                      }}
                      disabled={busyUid === item.uid}
                      onClick={() => handleSimulateDay(item.uid)}
                      title="Advance 24h cycle (Dev/Admin)"
                    >
                      +1 Day (Day {item.daysElapsed})
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Package Detail & Interest Monitor Modal */}
      {detailModal && (
        <div
          className="vx-modal-backdrop"
          onClick={() => setDetailModal(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Package Detailed Status"
        >
          <div
            className="vx-modal-card"
            style={{ maxWidth: 620, gridTemplateColumns: '1fr', padding: 24, maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vx-modal-head" style={{ marginBottom: 14 }}>
              <div>
                <div className="vx-active-eyebrow" style={{ marginBottom: 3 }}>
                  Package Telemetry • @{detailModal.username}
                </div>
                <h3>
                  {detailModal.packageName}{' '}
                  <span style={{ color: 'var(--vx-gold)' }}>({detailModal.uid})</span>
                </h3>
              </div>
              <button
                type="button"
                className="vx-icon-action"
                onClick={() => setDetailModal(null)}
                aria-label="Close detail modal"
              >
                <X size={16} />
              </button>
            </div>

            {(() => {
              const earned = Number(detailModal.totalEarnedUsd || 0);
              const maxCap = Number(detailModal.maxEarningUsd || detailModal.amountUsd * 3 || 1);
              const capPct = Math.min(100, Math.round((earned / maxCap) * 100));
              const dailyUsd = Number(
                ((Number(detailModal.amountUsd || 0) * Number(detailModal.currentRate || 0)) / 100).toFixed(2)
              );
              const pkgWds = detailModal.withdrawals || [];
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                      gap: 10,
                    }}
                  >
                    <div className="vx-ov-kpi" style={{ padding: 12 }}>
                      <div className="vx-ov-kpi-sub">Principal</div>
                      <div className="vx-ov-kpi-val" style={{ fontSize: '1.15rem' }}>
                        ${Number(detailModal.amountUsd || 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="vx-ov-kpi" style={{ padding: 12 }}>
                      <div className="vx-ov-kpi-sub">Current Daily Interest</div>
                      <div className="vx-ov-kpi-val" style={{ fontSize: '1.15rem', color: 'var(--vx-gold)' }}>
                        {Number(detailModal.currentRate || 0).toFixed(2)}%
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
                        ${dailyUsd.toFixed(2)} / day
                      </div>
                    </div>
                    <div className="vx-ov-kpi" style={{ padding: 12 }}>
                      <div className="vx-ov-kpi-sub">Total Profit Earned</div>
                      <div className="vx-ov-kpi-val" style={{ fontSize: '1.15rem', color: 'var(--vx-success)' }}>
                        ${earned.toFixed(2)}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
                        Cap: ${maxCap.toFixed(2)} ({capPct}%)
                      </div>
                    </div>
                    <div className="vx-ov-kpi" style={{ padding: 12 }}>
                      <div className="vx-ov-kpi-sub">Withdrawable Now</div>
                      <div className="vx-ov-kpi-val" style={{ fontSize: '1.15rem', color: 'var(--vx-blue)' }}>
                        ${Number(detailModal.availableProfitUsd || 0).toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Cap Progress */}
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      background: 'rgba(14, 22, 36, 0.78)',
                      border: '1px solid rgba(255,255,255,0.07)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      fontSize: '0.78rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>
                        Status: <strong style={{ textTransform: 'capitalize' }}>{detailModal.status.replace('_', ' ')}</strong>
                      </span>
                      <span>
                        Day <strong>{detailModal.daysElapsed || 0}</strong> • Streak{' '}
                        <strong>
                          {detailModal.streakDays || 0}/{detailModal.incrementDays || 5}d
                        </strong>{' '}
                        ({Number(detailModal.startingRate).toFixed(2)}% → {Number(detailModal.maxRate).toFixed(2)}%)
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${capPct}%`,
                          height: '100%',
                          background: 'linear-gradient(90deg, var(--vx-gold-deep), var(--vx-gold))',
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.71rem', color: 'var(--vx-text-muted)' }}>
                      <span>
                        Activated: {detailModal.activatedAt ? new Date(detailModal.activatedAt).toLocaleString() : 'Pending'}
                      </span>
                      <span>
                        Next Accrual: {detailModal.nextAccrualAt ? new Date(detailModal.nextAccrualAt).toLocaleString() : '—'}
                      </span>
                    </div>
                  </div>

                  {/* Daily Profit Logs */}
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--vx-gold)', marginBottom: 8 }}>
                      Daily Profit Logs ({(detailModal.profitLogs || []).length})
                    </div>
                    {(detailModal.profitLogs || []).length === 0 ? (
                      <div style={{ fontSize: '0.78rem', color: 'var(--vx-text-muted)' }}>
                        No daily profit accruals logged yet for new cycles.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
                        {(detailModal.profitLogs || []).map((log, i) => (
                          <div key={`plog-${log.day}-${i}`} className="vx-ov-rank-row">
                            <div>
                              <strong>Day {log.day}</strong> • Rate{' '}
                              <span style={{ color: 'var(--vx-gold)', fontWeight: 700 }}>
                                {Number(log.ratePct).toFixed(2)}%
                              </span>
                              <div style={{ fontSize: '0.69rem', color: 'var(--vx-text-muted)' }}>
                                {new Date(log.createdAt).toLocaleString()} • Streak {log.streakDays}d
                              </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <strong style={{ color: 'var(--vx-success)' }}>
                                +${Number(log.profitUsd).toFixed(2)}
                              </strong>
                              <div style={{ fontSize: '0.69rem', color: 'var(--vx-text-muted)' }}>
                                Total: ${Number(log.totalEarnedUsd).toFixed(2)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recent Withdrawals of This Package */}
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--vx-gold)', marginBottom: 8 }}>
                      Recent Withdrawals of This Package ({pkgWds.length})
                    </div>
                    {pkgWds.length === 0 ? (
                      <div style={{ fontSize: '0.78rem', color: 'var(--vx-text-muted)' }}>
                        No withdrawals recorded for this package yet.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {pkgWds.map((w) => (
                          <div key={w.id} className="vx-ov-rank-row">
                            <div>
                              <strong>{w.id}</strong> • {w.payoutMethod} ({w.payoutAccount})
                              <div style={{ fontSize: '0.69rem', color: 'var(--vx-text-muted)' }}>
                                {new Date(w.createdAt).toLocaleString()} • Rate reset{' '}
                                {Number(w.previousRate).toFixed(2)}% → {Number(w.resetRate).toFixed(2)}%
                              </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <strong style={{ color: 'var(--vx-gold)' }}>${Number(w.amountUsd).toFixed(2)}</strong>
                              <div
                                style={{
                                  fontSize: '0.69rem',
                                  color:
                                    w.status === 'rejected'
                                      ? '#f87171'
                                      : w.status === 'pending_approval'
                                        ? 'var(--vx-gold)'
                                        : 'var(--vx-success)',
                                  fontWeight: 700,
                                  textTransform: 'capitalize',
                                }}
                              >
                                {(w.status || 'completed').replace('_', ' ')}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Receipt Lightbox Modal */}
      {receiptModal && (
        <div className="vx-modal-backdrop" onClick={() => setReceiptModal(null)}>
          <div
            className="vx-modal-card"
            style={{ maxWidth: 520, gridTemplateColumns: '1fr', padding: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vx-modal-head">
              <div>
                <div className="vx-active-eyebrow">Payment Receipt</div>
                <h3>
                  @{receiptModal.username} •{' '}
                  <span style={{ color: 'var(--vx-gold)' }}>
                    {receiptModal.packageName} (${receiptModal.amountUsd})
                  </span>
                </h3>
              </div>
              <button
                type="button"
                className="vx-icon-action"
                onClick={() => setReceiptModal(null)}
                aria-label="Close receipt"
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid var(--vx-border-subtle)',
                background: '#070b12',
                display: 'grid',
                placeItems: 'center',
                maxHeight: 380,
              }}
            >
              {receiptLoading ? (
                <div style={{ padding: 32, textAlign: 'center', color: 'var(--vx-text-muted)', fontSize: '0.84rem' }}>
                  Loading receipt image...
                </div>
              ) : receiptModal.receiptImage ? (
                <img
                  src={receiptModal.receiptImage}
                  alt="Deposit Payment Receipt"
                  style={{ maxWidth: '100%', maxHeight: 380, objectFit: 'contain' }}
                />
              ) : (
                <div
                  style={{
                    width: '100%',
                    padding: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    fontSize: '0.78rem',
                    boxSizing: 'border-box',
                    overflow: 'hidden',
                  }}
                >
                  <div style={{ fontWeight: 800, color: 'var(--vx-gold)', fontSize: '0.84rem' }}>
                    Digital Deposit Receipt (No Uploaded Screenshot)
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ color: 'var(--vx-text-muted)', flexShrink: 0 }}>Deposit ID</span>
                    <strong style={{ textAlign: 'right', wordBreak: 'break-all' }}>{receiptModal.uid}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ color: 'var(--vx-text-muted)', flexShrink: 0 }}>Channel</span>
                    <strong style={{ textAlign: 'right' }}>
                      {receiptModal.paymentMethod === 'gcash_instant'
                        ? 'GCash Instant (TTpay)'
                        : String(receiptModal.paymentMethod || '').toUpperCase()}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ color: 'var(--vx-text-muted)', flexShrink: 0 }}>Reference / TXID</span>
                    <span style={{ fontFamily: 'ui-monospace, monospace', textAlign: 'right', wordBreak: 'break-all', minWidth: 0 }}>
                      {receiptModal.paymentReference || '—'}
                    </span>
                  </div>
                  {receiptModal.ttpayTradeNo && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <span style={{ color: 'var(--vx-text-muted)', flexShrink: 0 }}>TTpay Trade No</span>
                      <span style={{ fontFamily: 'ui-monospace, monospace', color: 'var(--vx-success)', textAlign: 'right', wordBreak: 'break-all', minWidth: 0 }}>
                        {receiptModal.ttpayTradeNo}
                      </span>
                    </div>
                  )}
                  {receiptModal.totalDuePhp != null && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <span style={{ color: 'var(--vx-text-muted)', flexShrink: 0 }}>PHP Amount</span>
                      <strong style={{ textAlign: 'right' }}>
                        ₱{Number(receiptModal.ttpayChargePhp || receiptModal.totalDuePhp).toLocaleString()}
                      </strong>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ color: 'var(--vx-text-muted)', flexShrink: 0 }}>Deposited</span>
                    <span style={{ textAlign: 'right' }}>
                      {receiptModal.createdAt ? new Date(receiptModal.createdAt).toLocaleString() : '—'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ color: 'var(--vx-text-muted)', flexShrink: 0 }}>Status</span>
                    <strong style={{ color: 'var(--vx-success)', textAlign: 'right' }}>{String(receiptModal.status || '').toUpperCase()}</strong>
                  </div>
                </div>
              )}
            </div>

            {receiptModal.status === 'pending_approval' && (
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="vx-btn-primary"
                  onClick={() => {
                    handleApprove(receiptModal.uid);
                    setReceiptModal(null);
                  }}
                >
                  Approve &amp; Start Day 1
                </button>
                <button
                  type="button"
                  className="vx-btn-ghost"
                  style={{ color: 'var(--vx-error)' }}
                  onClick={() => {
                    handleReject(receiptModal.uid);
                    setReceiptModal(null);
                  }}
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

