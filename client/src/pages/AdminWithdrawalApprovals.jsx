import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Copy, Image as ImageIcon, Upload, Wallet, X, XCircle } from 'lucide-react';

export default function AdminWithdrawalApprovals() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('pending_approval'); // 'pending_approval' | 'completed' | 'rejected' | 'all'
  const [toast, setToast] = useState('');
  const [busyId, setBusyId] = useState('');

  // Optional receipt upload modal when approving
  const [approveModal, setApproveModal] = useState(null);
  const [receiptImage, setReceiptImage] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [referenceNote, setReferenceNote] = useState('');

  // Receipt preview modal
  const [viewReceipt, setViewReceipt] = useState(null);
  const [disbursementMode, setDisbursementMode] = useState('ttpay');

  // Direct TTpay Merchant Wallet Withdrawal
  const [ttpayWallet, setTtpayWallet] = useState({ balancePhp: null, frozenPhp: null, error: '' });
  const [directPayouts, setDirectPayouts] = useState([]);
  const [directForm, setDirectForm] = useState({
    channel: 'GCash',
    accountName: '',
    accountNumber: '',
    amountPhp: '',
    note: '',
  });
  const [directBusy, setDirectBusy] = useState(false);
  const [directFeedback, setDirectFeedback] = useState({ type: '', text: '' });

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(String(text || ''));
      showToast(`Copied "${text}" to clipboard.`);
    } catch {
      showToast('Unable to copy automatically.');
    }
  };

  const loadWithdrawals = useCallback(async () => {
    try {
      const res = await fetch('/api/packages/admin/withdrawals?status=all');
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } catch (err) {
      console.error('Failed to load withdrawals:', err);
    }
  }, []);

  const loadDirectPayouts = useCallback(async () => {
    try {
      const res = await fetch(`/api/packages/admin/ttpay-direct-payouts?_t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        if (data.wallet) setTtpayWallet(data.wallet);
        if (Array.isArray(data.items)) setDirectPayouts(data.items);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadWithdrawals();
    loadDirectPayouts();
  }, [loadWithdrawals, loadDirectPayouts]);

  const handleDirectPayout = async (e) => {
    e.preventDefault();
    setDirectFeedback({ type: '', text: '' });
    setDirectBusy(true);
    try {
      const res = await fetch('/api/packages/admin/ttpay-direct-payout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(directForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setDirectFeedback({ type: 'error', text: data.message || 'Direct withdrawal failed.' });
        return;
      }
      setDirectFeedback({ type: 'ok', text: data.message || 'Direct withdrawal dispatched via TTpay.' });
      setDirectForm((prev) => ({ ...prev, amountPhp: '', note: '' }));
      await loadDirectPayouts();
    } catch {
      setDirectFeedback({ type: 'error', text: 'Network error dispatching direct withdrawal.' });
    } finally {
      setDirectBusy(false);
    }
  };

  const counts = useMemo(() => {
    return {
      pending_approval: items.filter((i) => (i.status || 'completed') === 'pending_approval').length,
      completed: items.filter((i) => (i.status || 'completed') === 'completed').length,
      rejected: items.filter((i) => i.status === 'rejected').length,
      all: items.length,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((i) => (i.status || 'completed') === filter);
  }, [items, filter]);

  const openApproveModal = (w) => {
    setApproveModal(w);
    setReceiptImage('');
    setReceiptFileName('');
    setReferenceNote('');
    const methodUpper = String(w?.payoutMethod || '').toUpperCase();
    const isCrypto = methodUpper.includes('CRYPTO') || methodUpper.includes('USDT') || methodUpper.includes('TRC20');
    const belowTtpayMin = Number(w?.netPhp || 0) > 0 && Number(w?.netPhp || 0) < 100;
    setDisbursementMode(isCrypto || belowTtpayMin ? 'manual' : 'ttpay');
  };

  const handleReceiptUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file (PNG/JPG).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Receipt image must be under 5MB.');
      return;
    }
    setReceiptFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setReceiptImage(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleConfirmApprove = async (e) => {
    e.preventDefault();
    if (!approveModal) return;
    const id = approveModal.id;
    setBusyId(id);
    try {
      const res = await fetch(`/api/packages/admin/withdrawals/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiptImage: receiptImage || null,
          referenceNote: referenceNote.trim(),
          disbursementMode,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setApproveModal(null);
        showToast(data.message || 'Withdrawal approved.');
        await loadWithdrawals();
      } else {
        setApproveModal(null);
        showToast(data.message || 'Unable to approve withdrawal.');
        await loadWithdrawals();
      }
    } finally {
      setBusyId('');
    }
  };

  const handleReject = async (id) => {
    const reason = window.prompt(
      'Enter rejection reason (optional):',
      'Invalid destination or verification required'
    );
    if (reason === null) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/packages/admin/withdrawals/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Withdrawal rejected and funds restored.');
        await loadWithdrawals();
      }
    } finally {
      setBusyId('');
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

      <section className="vx-ov-hero">
        <div>
          <div className="vx-active-eyebrow">
            <Wallet size={13} /> Payout Governance
          </div>
          <h1>
            Withdrawal <span>Approvals</span>
          </h1>
          <p>
            Review and approve member USDT (TRC20) and GCash withdrawal requests. Attach an
            optional payout receipt so the investor can view proof of payment.
          </p>
        </div>

        <div className="vx-cat-pills" role="tablist" aria-label="Filter Withdrawals">
          {[
            { id: 'pending_approval', label: `Pending (${counts.pending_approval})` },
            { id: 'completed', label: `Approved (${counts.completed})` },
            { id: 'rejected', label: `Rejected (${counts.rejected})` },
            { id: 'all', label: `All (${counts.all})` },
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
      </section>

      <section className="vx-vault-ledger" aria-label="Withdrawal Requests">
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
            No withdrawal requests in this category.
          </div>
        ) : (
          <div className="vx-ledger-table">
            <div className="vx-ledger-row is-header">
              <span>Withdrawal ID</span>
              <span>Member</span>
              <span>Source</span>
              <span>Amount</span>
              <span>Channel &amp; Account</span>
              <span>Status / Action</span>
            </div>

            {filteredItems.map((w) => {
              const st = w.status || 'completed';
              return (
                <div key={w.id} className="vx-ledger-row">
                  <div>
                    <strong>{w.id}</strong>
                    <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
                      {new Date(w.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <strong>@{w.username}</strong>
                  <span>
                    {w.packageName} ({w.packageUid})
                  </span>
                  <div>
                    <strong style={{ color: 'var(--vx-gold)' }}>${Number(w.amountUsd).toFixed(2)}</strong>
                    {w.netPhp !== undefined && w.netPhp !== null && (
                      <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
                        Net ₱{Number(w.netPhp).toLocaleString()}
                        {w.netUsd != null ? ` ($${Number(w.netUsd).toFixed(2)})` : ''} • −{w.feePct || 5}% − ₱{w.feePhp || 50} fee
                      </div>
                    )}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--vx-text-secondary)' }}>
                    <strong>{w.payoutMethod}</strong>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <span
                        style={{
                          fontFamily: 'ui-monospace, monospace',
                          color: 'var(--vx-text-muted)',
                          wordBreak: 'break-all',
                        }}
                      >
                        {w.payoutAccount}
                      </span>
                      {w.payoutAccount && (
                        <button
                          type="button"
                          className="vx-icon-action"
                          style={{ width: 24, height: 24, flexShrink: 0 }}
                          onClick={() => handleCopy(w.payoutAccount)}
                          title="Copy receiving account"
                          aria-label="Copy receiving account"
                        >
                          <Copy size={12} />
                        </button>
                      )}
                    </div>
                    {st === 'pending_approval' && w.lastDisbursementError && (
                      <div style={{ fontSize: '0.7rem', color: '#f87171', marginTop: 4 }}>
                        ⚠ {w.lastDisbursementError}
                      </div>
                    )}
                    {w.ttpayDisbursement?.tradeNo && (
                      <div style={{ fontSize: '0.68rem', color: 'var(--vx-success)', marginTop: 3 }}>
                        TTpay Trade: {w.ttpayDisbursement.tradeNo}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    {st === 'pending_approval' ? (
                      <>
                        <button
                          type="button"
                          className="vx-btn-primary"
                          style={{ height: 32, width: 'auto', padding: '0 12px', fontSize: '0.75rem' }}
                          disabled={busyId === w.id}
                          onClick={() => openApproveModal(w)}
                        >
                          <CheckCircle2 size={13} /> Approve
                        </button>
                        <button
                          type="button"
                          className="vx-btn-ghost"
                          style={{
                            height: 32,
                            padding: '0 10px',
                            fontSize: '0.75rem',
                            borderColor: 'rgba(248,113,113,0.4)',
                            color: '#f87171',
                          }}
                          disabled={busyId === w.id}
                          onClick={() => handleReject(w.id)}
                        >
                          <XCircle size={13} /> Reject
                        </button>
                      </>
                    ) : st === 'completed' ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span
                          style={{
                            color: 'var(--vx-success)',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <CheckCircle2 size={13} /> Approved (1000/1000)
                        </span>
                        {w.receiptImage && (
                          <button
                            type="button"
                            className="vx-btn-ghost"
                            style={{ height: 28, padding: '0 8px', fontSize: '0.72rem' }}
                            onClick={() => setViewReceipt(w)}
                          >
                            <ImageIcon size={12} /> Receipt
                          </button>
                        )}
                      </div>
                    ) : (
                      <span
                        style={{
                          color: '#f87171',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Clock size={13} /> Rejected
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Direct Withdrawal from TTpay Merchant Wallet */}
      <section className="vx-glass-card" style={{ padding: 20, marginTop: 18 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>
              Direct Withdrawal from TTpay Merchant Wallet
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: 'var(--vx-text-muted)' }}>
              Enter the receiving GCash account name and mobile number first to disburse funds directly from TTpay (GCash only • min ₱100.00 + ₱6.00 TTpay fee).
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                padding: '7px 12px',
                borderRadius: 10,
                border: '1px solid rgba(226, 193, 133, 0.3)',
                background: 'rgba(226, 193, 133, 0.08)',
                fontSize: '0.78rem',
              }}
            >
              TTpay Balance:{' '}
              <strong style={{ color: 'var(--vx-gold)' }}>
                {ttpayWallet.balancePhp != null
                  ? `₱${Number(ttpayWallet.balancePhp).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                  : ttpayWallet.error || 'Loading...'}
              </strong>
            </div>
            <button
              type="button"
              className="vx-btn-ghost"
              style={{ height: 34, fontSize: '0.74rem' }}
              onClick={loadDirectPayouts}
            >
              Refresh Balance
            </button>
          </div>
        </div>

        <form
          onSubmit={handleDirectPayout}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            alignItems: 'end',
          }}
        >
          <div className="vx-field">
            <label className="vx-label" htmlFor="dirAcctName">GCash Receiving Account Name</label>
            <input
              id="dirAcctName"
              type="text"
              className="vx-input no-icon"
              placeholder="Juan Dela Cruz"
              value={directForm.accountName}
              onChange={(e) => setDirectForm((p) => ({ ...p, channel: 'GCash', accountName: e.target.value }))}
              required
            />
          </div>

          <div className="vx-field">
            <label className="vx-label" htmlFor="dirAcctNum">GCash Mobile Number</label>
            <input
              id="dirAcctNum"
              type="text"
              className="vx-input no-icon"
              placeholder="09171234567"
              value={directForm.accountNumber}
              onChange={(e) => setDirectForm((p) => ({ ...p, channel: 'GCash', accountNumber: e.target.value }))}
              required
            />
          </div>

          <div className="vx-field">
            <label className="vx-label" htmlFor="dirAmount">Amount (PHP, min ₱100)</label>
            <input
              id="dirAmount"
              type="number"
              min="100"
              step="0.01"
              className="vx-input no-icon"
              placeholder="100.00"
              value={directForm.amountPhp}
              onChange={(e) => setDirectForm((p) => ({ ...p, amountPhp: e.target.value }))}
              required
            />
          </div>

          <div className="vx-field">
            <label className="vx-label" htmlFor="dirNote">Note (Optional)</label>
            <input
              id="dirNote"
              type="text"
              className="vx-input no-icon"
              placeholder="Treasury / Expense"
              value={directForm.note}
              onChange={(e) => setDirectForm((p) => ({ ...p, note: e.target.value }))}
            />
          </div>

          <button type="submit" className="vx-btn-primary" disabled={directBusy} style={{ height: 42 }}>
            {directBusy ? 'Disbursing...' : 'Disburse via GCash (TTpay)'}
          </button>
        </form>

        {directFeedback.text && (
          <div
            className={`vx-alert ${directFeedback.type === 'error' ? 'is-error' : 'is-info'}`}
            style={{ marginTop: 12 }}
            role="status"
          >
            <span>{directFeedback.text}</span>
          </div>
        )}

        {directPayouts.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 8, color: 'var(--vx-gold)' }}>
              Recent Direct TTpay Withdrawals
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {directPayouts.slice(0, 10).map((d) => (
                <div
                  key={d.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--vx-border)',
                    background: 'rgba(255,255,255,0.02)',
                    fontSize: '0.75rem',
                  }}
                >
                  <div>
                    <strong>{d.id}</strong> • {d.channel} — {d.accountName} ({d.accountNumber}) •{' '}
                    <strong style={{ color: 'var(--vx-gold)' }}>₱{Number(d.amountPhp).toLocaleString()}</strong>
                    {d.note ? ` • ${d.note}` : ''}
                    <div style={{ fontSize: '0.69rem', color: 'var(--vx-text-muted)', fontFamily: 'ui-monospace, monospace' }}>
                      Ref: {d.outTradeNo}
                      {d.tradeNo ? ` • Trade: ${d.tradeNo}` : ''} • {new Date(d.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span
                    className="vx-badge"
                    style={{
                      background:
                        d.status === 'completed'
                          ? 'rgba(16,185,129,0.16)'
                          : d.status === 'failed'
                            ? 'rgba(248,113,113,0.16)'
                            : 'rgba(56,189,248,0.16)',
                      color:
                        d.status === 'completed'
                          ? '#34d399'
                          : d.status === 'failed'
                            ? '#f87171'
                            : '#38bdf8',
                    }}
                  >
                    {String(d.status || 'dispatched').toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Approve + Optional Receipt Modal */}
      {approveModal && (
        <div
          className="vx-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Approve Withdrawal"
        >
          <div className="vx-modal-card" style={{ maxWidth: 460, gridTemplateColumns: '1fr', padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div className="vx-active-eyebrow" style={{ marginBottom: 0 }}>
                <CheckCircle2 size={14} /> Approve Withdrawal
              </div>
              <button
                type="button"
                className="vx-icon-action"
                onClick={() => setApproveModal(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'rgba(14, 22, 36, 0.85)',
                border: '1px solid rgba(226, 193, 133, 0.22)',
                marginBottom: 14,
                fontSize: '0.78rem',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--vx-text-muted)' }}>Member</span>
                <strong>@{approveModal.username}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--vx-text-muted)' }}>Amount</span>
                <strong style={{ color: 'var(--vx-gold)' }}>${Number(approveModal.amountUsd).toFixed(2)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ color: 'var(--vx-text-muted)' }}>{approveModal.payoutMethod}</span>
                <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.73rem', wordBreak: 'break-all' }}>
                  {approveModal.payoutAccount}
                </span>
              </div>
            </div>

            <form onSubmit={handleConfirmApprove} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(() => {
                const methodUpper = String(approveModal.payoutMethod || '').toUpperCase();
                const isCrypto = methodUpper.includes('CRYPTO') || methodUpper.includes('USDT') || methodUpper.includes('TRC20');
                return (
                  <div className="vx-field">
                    <span className="vx-label">Disbursement Method</span>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <button
                        type="button"
                        disabled={isCrypto}
                        className={`vx-channel-tab ${disbursementMode === 'ttpay' ? 'is-active' : ''}`}
                        onClick={() => setDisbursementMode('ttpay')}
                        style={{
                          padding: '10px 8px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          opacity: isCrypto ? 0.45 : 1,
                        }}
                      >
                        Instant Withdraw (TTpay)
                      </button>
                      <button
                        type="button"
                        className={`vx-channel-tab ${disbursementMode === 'manual' ? 'is-active' : ''}`}
                        onClick={() => setDisbursementMode('manual')}
                        style={{ padding: '10px 8px', fontSize: '0.76rem', fontWeight: 700 }}
                      >
                        Manual Payout
                      </button>
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)', marginTop: 4 }}>
                      {disbursementMode === 'ttpay'
                        ? `Auto-disburses ₱${Number(approveModal.netPhp || 0).toLocaleString()} via TTpay (verifies balance + ₱6 fee first).`
                        : Number(approveModal.netPhp || 0) > 0 && Number(approveModal.netPhp || 0) < 100
                          ? `Net payout (₱${Number(approveModal.netPhp).toFixed(2)}) is below TTpay's ₱100.00 minimum — Manual Payout is recommended.`
                          : 'Marks withdrawal as completed manually without calling TTpay.'}
                    </div>
                  </div>
                );
              })()}

              <div className="vx-field">
                <label className="vx-label" htmlFor="wdRefNote">
                  Reference / TXID <span className="vx-label-optional">Optional</span>
                </label>
                <input
                  id="wdRefNote"
                  type="text"
                  className="vx-input no-icon"
                  placeholder="Optional payout reference or TXID"
                  value={referenceNote}
                  onChange={(e) => setReferenceNote(e.target.value)}
                />
              </div>

              <div className="vx-field">
                <span className="vx-label">
                  Payout Receipt Photo <span className="vx-label-optional">Optional</span>
                </span>
                <label className="vx-upload-box" style={{ cursor: 'pointer' }}>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleReceiptUpload}
                  />
                  <div className="vx-upload-left">
                    <Upload size={16} color="var(--vx-gold)" />
                    <span className="vx-upload-text">
                      {receiptFileName || 'Upload receipt screenshot (Optional)'}
                    </span>
                  </div>
                </label>
                {receiptImage && (
                  <div style={{ marginTop: 8, textAlign: 'center' }}>
                    <img
                      src={receiptImage}
                      alt="Receipt preview"
                      style={{ maxHeight: 140, borderRadius: 10, objectFit: 'contain' }}
                    />
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="vx-btn-ghost"
                  style={{ height: 38 }}
                  onClick={() => setApproveModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="vx-btn-primary"
                  style={{ width: 'auto', padding: '0 18px', height: 38 }}
                  disabled={busyId === approveModal.id}
                >
                  {busyId === approveModal.id ? 'Approving...' : 'Confirm & Approve'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Preview Modal */}
      {viewReceipt && (
        <div
          className="vx-modal-backdrop"
          onClick={() => setViewReceipt(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="vx-modal-card"
            style={{ maxWidth: 460, gridTemplateColumns: '1fr', padding: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vx-modal-head">
              <h3>
                Payout Receipt <span style={{ color: 'var(--vx-gold)' }}>{viewReceipt.id}</span>
              </h3>
              <button type="button" className="vx-icon-action" onClick={() => setViewReceipt(null)}>
                <X size={16} />
              </button>
            </div>
            {viewReceipt.referenceNote && (
              <div style={{ fontSize: '0.78rem', color: 'var(--vx-text-muted)', marginBottom: 10 }}>
                Ref: <strong style={{ color: 'var(--vx-gold)' }}>{viewReceipt.referenceNote}</strong>
              </div>
            )}
            <img
              src={viewReceipt.receiptImage}
              alt={`Receipt ${viewReceipt.id}`}
              style={{ width: '100%', maxHeight: 420, objectFit: 'contain', borderRadius: 12 }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
