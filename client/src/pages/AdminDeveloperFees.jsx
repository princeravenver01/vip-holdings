import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgePercent,
  CheckCircle2,
  Clock,
  Crown,
  Image as ImageIcon,
  Upload,
  X,
  XCircle,
} from 'lucide-react';

function fmtUsd(val) {
  return `$${Number(val || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AdminDeveloperFees({ role = 'admin', adminUsername = 'admin' }) {
  const isMasterAdmin = role === 'super_admin';
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    totalActivatedVolumeUsd: 0,
    totalFeeUsd: 0,
    totalPaidUsd: 0,
    totalPendingUsd: 0,
    totalUnpaidUsd: 0,
    counts: { all: 0, unpaid: 0, pending: 0, paid: 0 },
  });
  const [filter, setFilter] = useState('all'); // 'all' | 'unpaid' | 'pending' | 'paid'
  const [toast, setToast] = useState('');
  const [busyUid, setBusyUid] = useState('');

  // Upload proof modal
  const [submitModal, setSubmitModal] = useState(null);
  const [receiptImage, setReceiptImage] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [referenceNote, setReferenceNote] = useState('');
  const [submitError, setSubmitError] = useState('');

  // Receipt preview modal
  const [viewReceipt, setViewReceipt] = useState(null);

  // Master Admin confirmation / reject modal
  const [masterAction, setMasterAction] = useState(null); // { type: 'approve' | 'reject', item }
  const [rejectReason, setRejectReason] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadFees = useCallback(async () => {
    try {
      const res = await fetch('/api/packages/admin/developer-fees?status=all');
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        if (data.summary) setSummary(data.summary);
      }
    } catch (err) {
      console.error('Failed to load developer fees:', err);
    }
  }, []);

  useEffect(() => {
    loadFees();
  }, [loadFees]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((i) => i.feeStatus === filter);
  }, [items, filter]);

  const openSubmitModal = (item) => {
    setSubmitModal(item);
    setReceiptImage('');
    setReceiptFileName('');
    setReferenceNote('');
    setSubmitError('');
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSubmitError('Please select an image file (PNG/JPG).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSubmitError('Receipt photo must be under 5MB.');
      return;
    }
    setSubmitError('');
    setReceiptFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setReceiptImage(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (!submitModal) return;
    if (!receiptImage) {
      setSubmitError('Please upload a payment proof photo first.');
      return;
    }
    setBusyUid(submitModal.packageUid);
    setSubmitError('');
    try {
      const res = await fetch(
        `/api/packages/admin/developer-fees/${encodeURIComponent(submitModal.packageUid)}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            receiptImage,
            referenceNote: referenceNote.trim(),
            submittedBy: adminUsername,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.message || 'Unable to submit proof.');
        return;
      }
      setSubmitModal(null);
      await loadFees();
      showToast(data.message || 'Proof submitted. Pending Master Admin approval.');
    } catch {
      setSubmitError('Network error while submitting proof.');
    } finally {
      setBusyUid('');
    }
  };

  const handleMasterConfirm = async (e) => {
    e.preventDefault();
    if (!masterAction) return;
    const { type, item } = masterAction;
    setBusyUid(item.packageUid);
    try {
      const endpoint =
        type === 'approve'
          ? `/api/packages/admin/developer-fees/${encodeURIComponent(item.packageUid)}/approve`
          : `/api/packages/admin/developer-fees/${encodeURIComponent(item.packageUid)}/reject`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorRole: role,
          approvedBy: adminUsername,
          rejectedBy: adminUsername,
          reason: rejectReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || 'Action failed.');
        return;
      }
      setMasterAction(null);
      setRejectReason('');
      await loadFees();
      showToast(data.message || 'Developer fee status updated.');
    } catch {
      showToast('Network error while updating developer fee.');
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

      <section className="vx-ov-hero">
        <div>
          <div className="vx-active-eyebrow">
            <BadgePercent size={13} /> Developer Fee Monitoring (5%)
          </div>
          <h1>
            Developer <span>5% Fee</span>
          </h1>
          <p>
            Track the 5% developer fee for every activated package. Admins upload proof of payment
            to mark a fee as pending; only the Master Admin can approve it as Paid.
          </p>
        </div>

        <div className="vx-cat-pills" role="tablist" aria-label="Filter Developer Fees">
          {[
            { id: 'all', label: `All (${summary.counts.all})` },
            { id: 'unpaid', label: `Unpaid (${summary.counts.unpaid})` },
            { id: 'pending', label: `Pending (${summary.counts.pending})` },
            { id: 'paid', label: `Paid (${summary.counts.paid})` },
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

      <section className="vx-ov-kpis" aria-label="Developer Fee Summary">
        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Total 5% Fee (All Activated)</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-gold)' }}>
            {fmtUsd(summary.totalFeeUsd)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)', marginTop: 4 }}>
            From {fmtUsd(summary.totalActivatedVolumeUsd)} activated volume ({summary.counts.all} pkgs)
          </div>
        </article>

        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Paid (Master Approved)</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-success)' }}>
            {fmtUsd(summary.totalPaidUsd)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)', marginTop: 4 }}>
            {summary.counts.paid} packages settled
          </div>
        </article>

        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Pending Master Approval</div>
          <div className="vx-ov-kpi-val" style={{ color: 'var(--vx-gold)' }}>
            {fmtUsd(summary.totalPendingUsd)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)', marginTop: 4 }}>
            {summary.counts.pending} awaiting Master Admin
          </div>
        </article>

        <article className="vx-ov-kpi">
          <div className="vx-ov-kpi-sub">Unpaid Balance</div>
          <div className="vx-ov-kpi-val" style={{ color: '#f87171' }}>
            {fmtUsd(summary.totalUnpaidUsd)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)', marginTop: 4 }}>
            {summary.counts.unpaid} packages unpaid
          </div>
        </article>
      </section>

      <section className="vx-vault-ledger" aria-label="Activated Packages Developer Fee Ledger">
        <div className="vx-ledger-head">
          <h2>Activated Packages ({filteredItems.length})</h2>
          {isMasterAdmin ? (
            <span className="vx-live-pill">
              <Crown size={12} /> Master Admin Approval Mode
            </span>
          ) : (
            <span style={{ fontSize: '0.76rem', color: 'var(--vx-text-muted)' }}>
              Upload proof to submit • Master Admin approves
            </span>
          )}
        </div>

        {filteredItems.length === 0 ? (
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
            No {filter === 'all' ? '' : filter} developer fee records found.
          </div>
        ) : (
          <div className="vx-ledger-table">
            <div className="vx-ledger-row is-header">
              <span>Package &amp; Member</span>
              <span>Activated</span>
              <span>5% Fee</span>
              <span>Proof</span>
              <span>Status</span>
              <span>Actions</span>
            </div>

            {filteredItems.map((item) => (
              <div key={item.packageUid} className="vx-ledger-row">
                <div>
                  <strong>
                    {item.packageName} ({fmtUsd(item.packagePriceUsd)})
                  </strong>
                  <div style={{ fontSize: '0.73rem', color: 'var(--vx-text-muted)' }}>
                    @{item.username} •{' '}
                    <span style={{ fontFamily: 'ui-monospace, monospace' }}>{item.packageUid}</span>
                  </div>
                </div>

                <div style={{ fontSize: '0.75rem', color: 'var(--vx-text-muted)' }}>
                  {item.activatedAt ? new Date(item.activatedAt).toLocaleString() : '—'}
                </div>

                <div>
                  <strong style={{ color: 'var(--vx-gold)' }}>{fmtUsd(item.feeUsd)}</strong>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>5% of {fmtUsd(item.packagePriceUsd)}</div>
                </div>

                <div>
                  {item.receiptImage ? (
                    <button
                      type="button"
                      className="vx-btn-ghost"
                      style={{ height: 30, padding: '0 10px', fontSize: '0.73rem' }}
                      onClick={() => setViewReceipt(item)}
                    >
                      <ImageIcon size={13} /> View Proof
                    </button>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: 'var(--vx-text-muted)' }}>—</span>
                  )}
                </div>

                <div>
                  {item.feeStatus === 'paid' ? (
                    <div>
                      <span className="vx-live-pill">Paid</span>
                      {item.approvedAt && (
                        <div style={{ fontSize: '0.68rem', color: 'var(--vx-text-muted)', marginTop: 3 }}>
                          By @{item.approvedBy || 'super_admin'}
                        </div>
                      )}
                    </div>
                  ) : item.feeStatus === 'pending' ? (
                    <div>
                      <span className="vx-status-pending">
                        <Clock size={11} /> Pending Master
                      </span>
                      {item.submittedBy && (
                        <div style={{ fontSize: '0.68rem', color: 'var(--vx-text-muted)', marginTop: 3 }}>
                          Sent by @{item.submittedBy}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <span
                        className="vx-status-pending"
                        style={{
                          background: 'rgba(248, 113, 113, 0.14)',
                          color: '#f87171',
                          borderColor: 'rgba(248, 113, 113, 0.3)',
                        }}
                      >
                        Unpaid
                      </span>
                      {item.rejectionReason && (
                        <div style={{ fontSize: '0.68rem', color: '#f87171', marginTop: 3 }}>
                          Rejected: {item.rejectionReason}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {item.feeStatus === 'unpaid' && (
                    <button
                      type="button"
                      className="vx-btn-primary"
                      style={{ width: 'auto', height: 30, padding: '0 12px', fontSize: '0.73rem' }}
                      disabled={busyUid === item.packageUid}
                      onClick={() => openSubmitModal(item)}
                    >
                      <Upload size={13} /> Upload &amp; Submit
                    </button>
                  )}

                  {item.feeStatus === 'pending' && isMasterAdmin && (
                    <>
                      <button
                        type="button"
                        className="vx-btn-primary"
                        style={{ width: 'auto', height: 30, padding: '0 10px', fontSize: '0.73rem' }}
                        disabled={busyUid === item.packageUid}
                        onClick={() => {
                          setRejectReason('');
                          setMasterAction({ type: 'approve', item });
                        }}
                      >
                        <CheckCircle2 size={13} /> Approve
                      </button>
                      <button
                        type="button"
                        className="vx-btn-ghost"
                        style={{ height: 30, padding: '0 10px', fontSize: '0.73rem', color: '#f87171' }}
                        disabled={busyUid === item.packageUid}
                        onClick={() => {
                          setRejectReason('');
                          setMasterAction({ type: 'reject', item });
                        }}
                      >
                        <XCircle size={13} /> Reject
                      </button>
                    </>
                  )}

                  {item.feeStatus === 'pending' && !isMasterAdmin && (
                    <span style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)' }}>
                      Awaiting Master Admin
                    </span>
                  )}

                  {item.feeStatus === 'paid' && (
                    <span style={{ fontSize: '0.72rem', color: 'var(--vx-success)' }}>Settled</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Upload & Submit Proof Modal */}
      {submitModal && (
        <div
          className="vx-modal-backdrop"
          onClick={() => setSubmitModal(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Submit 5% Developer Fee Proof"
        >
          <div
            className="vx-modal-card"
            style={{ maxWidth: 460, gridTemplateColumns: '1fr', padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vx-modal-head" style={{ marginBottom: 14 }}>
              <div>
                <div className="vx-active-eyebrow" style={{ marginBottom: 3 }}>
                  Developer 5% Fee • {submitModal.packageUid}
                </div>
                <h3>
                  Submit Payment Proof{' '}
                  <span style={{ color: 'var(--vx-gold)' }}>{fmtUsd(submitModal.feeUsd)}</span>
                </h3>
              </div>
              <button
                type="button"
                className="vx-icon-action"
                onClick={() => setSubmitModal(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitProof} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--vx-text-muted)' }}>
                Package: <strong style={{ color: '#f8fafc' }}>{submitModal.packageName}</strong> (
                {fmtUsd(submitModal.packagePriceUsd)}) for <strong>@{submitModal.username}</strong>
              </div>

              <div className="vx-field">
                <label className="vx-label" htmlFor="devFeePhoto">
                  Payment Receipt Photo (Required)
                </label>
                <label
                  htmlFor="devFeePhoto"
                  className="vx-upload-box"
                  style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}
                >
                  <Upload size={16} />
                  <span>{receiptFileName || 'Click to upload transfer screenshot (PNG/JPG)'}</span>
                </label>
                <input
                  id="devFeePhoto"
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handlePhotoUpload}
                />
                {receiptImage && (
                  <img
                    src={receiptImage}
                    alt="Developer fee proof preview"
                    style={{
                      marginTop: 8,
                      maxHeight: 180,
                      width: '100%',
                      objectFit: 'contain',
                      borderRadius: 10,
                      border: '1px solid var(--vx-border)',
                    }}
                  />
                )}
              </div>

              <div className="vx-field">
                <label className="vx-label" htmlFor="devFeeRef">
                  Reference / TXID Note <span className="vx-label-optional">Optional</span>
                </label>
                <input
                  id="devFeeRef"
                  type="text"
                  className="vx-input no-icon"
                  placeholder="e.g. GCash Ref or TRC20 TxID"
                  value={referenceNote}
                  onChange={(e) => setReferenceNote(e.target.value)}
                />
              </div>

              {submitError && (
                <div className="vx-alert is-error" role="alert">
                  <span>{submitError}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
                <button
                  type="button"
                  className="vx-btn-ghost"
                  style={{ height: 38 }}
                  onClick={() => setSubmitModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="vx-btn-primary"
                  style={{ width: 'auto', padding: '0 18px', height: 38 }}
                  disabled={busyUid === submitModal.packageUid}
                >
                  {busyUid === submitModal.packageUid ? 'Submitting...' : 'Submit for Master Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Proof Modal */}
      {viewReceipt && (
        <div
          className="vx-modal-backdrop"
          onClick={() => setViewReceipt(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Developer Fee Proof"
        >
          <div
            className="vx-modal-card"
            style={{ maxWidth: 520, gridTemplateColumns: '1fr', padding: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vx-modal-head" style={{ marginBottom: 12 }}>
              <div>
                <div className="vx-active-eyebrow" style={{ marginBottom: 3 }}>
                  Proof • {viewReceipt.packageUid}
                </div>
                <h3>
                  {viewReceipt.packageName} — {fmtUsd(viewReceipt.feeUsd)}
                </h3>
              </div>
              <button
                type="button"
                className="vx-icon-action"
                onClick={() => setViewReceipt(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <img
              src={viewReceipt.receiptImage}
              alt="Developer fee transfer proof"
              style={{
                width: '100%',
                maxHeight: 420,
                objectFit: 'contain',
                borderRadius: 12,
                border: '1px solid var(--vx-border)',
              }}
            />

            {viewReceipt.referenceNote && (
              <div style={{ marginTop: 10, fontSize: '0.8rem', color: 'var(--vx-text-muted)' }}>
                Reference: <strong style={{ color: '#f8fafc' }}>{viewReceipt.referenceNote}</strong>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Master Admin Approve / Reject Modal */}
      {masterAction && (
        <div
          className="vx-modal-backdrop"
          style={{ zIndex: 1200 }}
          onClick={() => setMasterAction(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Master Admin Approval"
        >
          <div
            className="vx-modal-card"
            style={{ maxWidth: 440, gridTemplateColumns: '1fr', padding: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px' }}>
              {masterAction.type === 'approve'
                ? `Approve ${fmtUsd(masterAction.item.feeUsd)} as Paid?`
                : `Reject ${fmtUsd(masterAction.item.feeUsd)} Submission?`}
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '0.82rem', color: 'var(--vx-text-muted)' }}>
              {masterAction.type === 'approve'
                ? `Confirm that you received the 5% developer fee for ${masterAction.item.packageName} (@${masterAction.item.username}).`
                : `This will return ${masterAction.item.packageName} (@${masterAction.item.username}) to Unpaid so the admin can re-upload valid proof.`}
            </p>

            <form onSubmit={handleMasterConfirm} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {masterAction.type === 'reject' && (
                <div className="vx-field">
                  <label className="vx-label" htmlFor="devRejectReason">
                    Rejection Reason <span className="vx-label-optional">Optional</span>
                  </label>
                  <input
                    id="devRejectReason"
                    type="text"
                    className="vx-input no-icon"
                    placeholder="e.g. Wrong amount or unreadable screenshot"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                  />
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="vx-btn-ghost"
                  style={{ height: 36 }}
                  onClick={() => setMasterAction(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="vx-btn-primary"
                  style={{
                    width: 'auto',
                    padding: '0 16px',
                    height: 36,
                    background: masterAction.type === 'reject' ? '#ef4444' : undefined,
                    color: masterAction.type === 'reject' ? '#fff' : undefined,
                  }}
                  disabled={busyUid === masterAction.item.packageUid}
                >
                  {masterAction.type === 'approve' ? 'Yes, Approve Paid' : 'Yes, Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

