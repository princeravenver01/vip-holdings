import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Copy, KeyRound, RefreshCw, Search } from 'lucide-react';

export default function AdminRegistrationOtps() {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [busyEmail, setBusyEmail] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadOtps = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/admin/pending-otps');
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } catch (err) {
      console.error('Failed to load pending OTPs:', err);
    }
  }, []);

  useEffect(() => {
    loadOtps();
    const timer = setInterval(loadOtps, 10000);
    return () => clearInterval(timer);
  }, [loadOtps]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        String(i.email || '').toLowerCase().includes(q) ||
        String(i.username || '').toLowerCase().includes(q) ||
        `${i.firstName || ''} ${i.lastName || ''}`.toLowerCase().includes(q) ||
        String(i.mobileNumber || '').toLowerCase().includes(q)
    );
  }, [items, query]);

  const handleCopyOtp = async (otpCode, email) => {
    try {
      await navigator.clipboard.writeText(String(otpCode || ''));
      showToast(`Copied OTP ${otpCode} for ${email}`);
    } catch {
      showToast(`OTP for ${email}: ${otpCode}`);
    }
  };

  const handleRegenerate = async (email) => {
    setBusyEmail(email);
    try {
      const res = await fetch(
        `/api/auth/admin/pending-otps/${encodeURIComponent(email)}/regenerate`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || `New OTP generated for ${email}.`);
        await loadOtps();
      } else {
        showToast(data.message || 'Unable to regenerate OTP.');
      }
    } catch {
      showToast('Network error while regenerating OTP.');
    } finally {
      setBusyEmail('');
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
            <KeyRound size={13} /> Registration Verification Assist
          </div>
          <h1>
            Registration <span>OTPs</span>
          </h1>
          <p>
            View active 6-digit registration OTP codes for users who did not receive their email
            verification code, or regenerate a fresh OTP if expired.
          </p>
        </div>

        <button
          type="button"
          className="vx-btn-ghost"
          style={{ height: 38, padding: '0 14px', fontSize: '0.8rem' }}
          onClick={loadOtps}
        >
          <RefreshCw size={14} /> Refresh List
        </button>
      </section>

      <section className="vx-vault-ledger" aria-label="Pending Registration OTPs">
        <div className="vx-ledger-head" style={{ gap: 12, flexWrap: 'wrap' }}>
          <h2>Pending Registrations ({filtered.length})</h2>
          <div className="vx-input-wrap" style={{ minWidth: 240, maxWidth: 320 }}>
            <span className="vx-input-icon">
              <Search size={15} />
            </span>
            <input
              type="text"
              className="vx-input"
              style={{ height: 36, fontSize: '0.8rem' }}
              placeholder="Search email, username, mobile..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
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
            No pending registration OTPs right now.
          </div>
        ) : (
          <div className="vx-ledger-table">
            <div className="vx-ledger-row is-header">
              <span>Applicant</span>
              <span>Email &amp; Mobile</span>
              <span>6-Digit OTP</span>
              <span>Expires</span>
              <span>Actions</span>
            </div>

            {filtered.map((item) => (
              <div key={item.email} className="vx-ledger-row">
                <div>
                  <strong>@{item.username}</strong>
                  <div style={{ fontSize: '0.73rem', color: 'var(--vx-text-muted)' }}>
                    {item.firstName} {item.lastName}
                  </div>
                </div>

                <div style={{ fontSize: '0.74rem' }}>
                  <div>{item.email}</div>
                  <div style={{ color: 'var(--vx-text-muted)' }}>{item.mobileNumber || '—'}</div>
                </div>

                <div>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 10px',
                      borderRadius: 8,
                      background: 'rgba(226, 193, 133, 0.14)',
                      border: '1px solid rgba(226, 193, 133, 0.35)',
                      color: 'var(--vx-gold)',
                      fontFamily: 'ui-monospace, monospace',
                      fontWeight: 800,
                      fontSize: '0.95rem',
                      letterSpacing: '0.14em',
                    }}
                  >
                    {item.otpCode}
                  </span>
                </div>

                <div style={{ fontSize: '0.74rem' }}>
                  {item.isExpired ? (
                    <span
                      className="vx-status-pending"
                      style={{
                        background: 'rgba(248, 113, 113, 0.14)',
                        color: '#f87171',
                        borderColor: 'rgba(248, 113, 113, 0.3)',
                      }}
                    >
                      Expired
                    </span>
                  ) : (
                    <span style={{ color: 'var(--vx-success)' }}>
                      {item.otpExpiresAt
                        ? new Date(item.otpExpiresAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Active'}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="vx-btn-primary"
                    style={{ width: 'auto', height: 30, padding: '0 10px', fontSize: '0.73rem' }}
                    onClick={() => handleCopyOtp(item.otpCode, item.email)}
                  >
                    <Copy size={13} /> Copy OTP
                  </button>
                  <button
                    type="button"
                    className="vx-btn-ghost"
                    style={{ height: 30, padding: '0 10px', fontSize: '0.73rem' }}
                    disabled={busyEmail === item.email}
                    onClick={() => handleRegenerate(item.email)}
                  >
                    <RefreshCw size={13} /> {busyEmail === item.email ? 'Sending...' : 'New OTP'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
