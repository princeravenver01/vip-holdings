import React, { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  QrCode,
  ScanLine,
  Send,
  Sparkles,
  Wallet,
} from 'lucide-react';

export default function VipWalletView() {
  const username = (() => {
    try {
      return JSON.parse(localStorage.getItem('vx_user') || 'null')?.username || '';
    } catch {
      return '';
    }
  })();

  const [wallet, setWallet] = useState({ walletId: '', balanceUsd: 0, transactions: [] });
  const [packages, setPackages] = useState([]);
  const [refAvailUsd, setRefAvailUsd] = useState(0);
  const [phpRate, setPhpRate] = useState(57);
  const [tab, setTab] = useState('transfer'); // 'transfer' | 'send' | 'receive' | 'withdraw'
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [toRecipient, setToRecipient] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('GCash');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadData = useCallback(async () => {
    if (!username) return;
    try {
      const [wRes, pRes, rRes, rateRes] = await Promise.all([
        fetch(`/api/packages/vip-wallet/${encodeURIComponent(username)}`).then((r) => r.json()),
        fetch(`/api/packages/user/${encodeURIComponent(username)}`).then((r) => r.json()),
        fetch(`/api/packages/referrals/${encodeURIComponent(username)}`).then((r) => r.json()),
        fetch('/api/packages/live-rate').then((r) => r.json()).catch(() => ({})),
      ]);
      if (wRes?.walletId) setWallet(wRes);
      if (Array.isArray(pRes?.packages)) {
        setPackages(pRes.packages.filter((p) => p.status === 'active' && Number(p.availableProfitUsd || 0) > 0));
      }
      if (rRes?.stats) {
        setRefAvailUsd(Number(rRes.stats.withdrawableReferralUsd || 0));
      }
      if (rateRes?.ratePhp) {
        setPhpRate(Math.max(1, Number(rateRes.ratePhp) - 1));
      }
    } catch {
      // ignore
    }
  }, [username]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTransferIn = async (source, packageId = null) => {
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/packages/vip-wallet/transfer-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, source, packageId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to transfer funds.');
        return;
      }
      if (data.wallet) setWallet(data.wallet);
      showToast(data.message || 'Transferred to VIP Wallet.');
      await loadData();
    } catch {
      setError('Network error transferring funds.');
    } finally {
      setBusy(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/packages/vip-wallet/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, toRecipient, amountUsd: Number(sendAmount) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to send funds.');
        return;
      }
      if (data.wallet) setWallet(data.wallet);
      setToRecipient('');
      setSendAmount('');
      showToast(data.message || 'Sent successfully.');
    } catch {
      setError('Network error sending funds.');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/packages/vip-wallet/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          amountUsd: Number(withdrawAmount),
          payoutMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to submit withdrawal.');
        return;
      }
      if (data.wallet) setWallet(data.wallet);
      setWithdrawAmount('');
      showToast(data.message || 'Withdrawal submitted for Admin approval.');
    } catch {
      setError('Network error submitting withdrawal.');
    } finally {
      setBusy(false);
    }
  };

  const handleScanQrPrompt = () => {
    const scanned = window.prompt('Paste or scan VIP Wallet QR code (e.g. VIP-USERNAME):');
    if (scanned && scanned.trim()) {
      setToRecipient(scanned.trim());
    }
  };

  const copyWalletId = () => {
    navigator.clipboard?.writeText(wallet.walletId || `VIP-${String(username || '').toUpperCase()}`);
    showToast(`Copied ${wallet.walletId || `VIP-${String(username || '').toUpperCase()}`}`);
  };

  const wdGrossPhp = Number(withdrawAmount || 0) * phpRate;
  const wdNetPhp = Math.max(0, wdGrossPhp - wdGrossPhp * 0.10 - 5);
  const displayWalletId = wallet.walletId || (username ? `VIP-${username.toUpperCase()}` : 'VIP-WALLET');

  return (
    <div className="vx-ov-page" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {toast && (
        <div className="vx-alert is-info" role="status">
          <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="vx-alert is-error" role="alert">
          <span>{error}</span>
        </div>
      )}

      {/* Sleek Hero Card + Action Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 16,
          alignItems: 'stretch',
        }}
      >
        {/* Virtual VIP Wallet Card */}
        <div
          style={{
            padding: 24,
            borderRadius: 20,
            background: 'radial-gradient(circle at top right, rgba(175, 254, 4, 0.16), rgba(17, 20, 17, 0.96) 65%)',
            border: '1px solid rgba(175, 254, 4, 0.28)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 18,
            boxShadow: '0 14px 36px rgba(0,0,0,0.35)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', fontWeight: 800, color: '#AFFE04', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              <Sparkles size={13} /> VIP Holdings Wallet
            </span>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#34d399', background: 'rgba(52, 211, 153, 0.12)', border: '1px solid rgba(52, 211, 153, 0.3)', padding: '3px 10px', borderRadius: 999 }}>
              Active
            </span>
          </div>

          <div>
            <div style={{ fontSize: '0.76rem', color: 'var(--vx-text-muted)' }}>Available Balance</div>
            <div style={{ fontSize: '2.4rem', fontWeight: 900, color: '#fff', letterSpacing: '-0.02em', lineHeight: 1.1, marginTop: 4 }}>
              ${Number(wallet.balanceUsd || 0).toFixed(2)}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--vx-text-muted)' }}>
              ID: <strong style={{ color: '#fff', letterSpacing: '0.04em' }}>{displayWalletId}</strong>
            </div>
            <button
              type="button"
              onClick={copyWalletId}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 10px',
                borderRadius: 999,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.12)',
                color: '#fff',
                fontSize: '0.72rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Copy size={12} /> Copy
            </button>
          </div>
        </div>

        {/* 2x2 Action Tiles */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
          }}
        >
          {[
            { id: 'transfer', label: 'Transfer Earnings', sub: 'Package & Referral', icon: ArrowDownLeft },
            { id: 'send', label: 'Send Funds', sub: 'P2P Instant Transfer', icon: Send },
            { id: 'receive', label: 'Receive QR', sub: 'Show Wallet QR', icon: QrCode },
            { id: 'withdraw', label: 'Withdraw', sub: 'Cashout to Bank/Wallet', icon: ArrowUpRight },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => { setTab(t.id); setError(''); }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  padding: '16px',
                  borderRadius: 16,
                  border: active ? '1px solid #AFFE04' : '1px solid rgba(255,255,255,0.08)',
                  background: active ? 'rgba(175, 254, 4, 0.12)' : 'rgba(255,255,255,0.025)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: active ? '#AFFE04' : 'rgba(255,255,255,0.06)',
                    color: active ? '#090d08' : '#AFFE04',
                  }}
                >
                  <Icon size={17} />
                </div>
                <div style={{ marginTop: 10 }}>
                  <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#fff' }}>{t.label}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)', marginTop: 2 }}>{t.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Panel */}
      <div className="vx-glass-card" style={{ padding: 22, borderRadius: 18 }}>
        {tab === 'transfer' && (
          <div>
            <h3 style={{ margin: '0 0 14px', fontSize: '0.98rem', fontWeight: 800 }}>
              Transfer Package &amp; Referral Earnings to VIP Wallet
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '14px 16px', borderRadius: 14, background: 'rgba(255,255,255,0.025)', border: '1px solid var(--vx-border)' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff' }}>Referral Network Bonus</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--vx-text-muted)', marginTop: 2 }}>
                    Available: <strong style={{ color: '#AFFE04' }}>${refAvailUsd.toFixed(2)}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  className="vx-btn-primary"
                  disabled={busy || refAvailUsd <= 0}
                  onClick={() => handleTransferIn('referral')}
                  style={{ width: 'auto', padding: '0 18px', height: 36, fontSize: '0.78rem', flexShrink: 0 }}
                >
                  Transfer
                </button>
              </div>

              {packages.map((p) => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '14px 16px', borderRadius: 14, background: 'rgba(255,255,255,0.025)', border: '1px solid var(--vx-border)' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff' }}>{p.packageName}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--vx-text-muted)', marginTop: 2 }}>
                      Available Profit: <strong style={{ color: '#AFFE04' }}>${Number(p.availableProfitUsd || 0).toFixed(2)}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="vx-btn-primary"
                    disabled={busy}
                    onClick={() => handleTransferIn('package', p.id)}
                    style={{ width: 'auto', padding: '0 18px', height: 36, fontSize: '0.78rem', flexShrink: 0 }}
                  >
                    Transfer
                  </button>
                </div>
              ))}

              {packages.length === 0 && refAvailUsd <= 0 && (
                <div style={{ fontSize: '0.82rem', color: 'var(--vx-text-muted)', padding: '6px 2px' }}>
                  No available package profits or referral bonuses to transfer right now.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'send' && (
          <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 460 }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>Send to Another VIP Wallet</h3>
            <div className="vx-field">
              <label className="vx-label" htmlFor="vwRecipient">Recipient Username or VIP Wallet ID</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="vwRecipient"
                  type="text"
                  className="vx-input no-icon"
                  placeholder="e.g. VIP-JUAN or juan"
                  value={toRecipient}
                  onChange={(e) => setToRecipient(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="vx-btn-ghost"
                  onClick={handleScanQrPrompt}
                  title="Scan QR"
                  style={{ width: 'auto', padding: '0 14px', flexShrink: 0 }}
                >
                  <ScanLine size={16} />
                </button>
              </div>
            </div>
            <div className="vx-field">
              <label className="vx-label" htmlFor="vwSendAmt">Amount (USD)</label>
              <input
                id="vwSendAmt"
                type="number"
                step="0.01"
                min="0.01"
                className="vx-input no-icon"
                placeholder="0.00"
                value={sendAmount}
                onChange={(e) => setSendAmount(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="vx-btn-primary" disabled={busy} style={{ width: 'auto', alignSelf: 'flex-start', padding: '0 24px' }}>
              {busy ? 'Sending...' : 'Send Funds'}
            </button>
          </form>
        )}

        {tab === 'receive' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '12px 0' }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>Receive via VIP Wallet QR</h3>
            <div style={{ padding: 16, background: '#fff', borderRadius: 18, boxShadow: '0 10px 30px rgba(0,0,0,0.4)' }}>
              <QRCodeSVG value={displayWalletId} size={172} />
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#fff', letterSpacing: '0.04em' }}>{displayWalletId}</div>
            <button type="button" className="vx-btn-ghost" onClick={copyWalletId} style={{ width: 'auto', padding: '0 18px', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Copy size={14} /> Copy Wallet ID
            </button>
          </div>
        )}

        {tab === 'withdraw' && (
          <form onSubmit={handleWithdraw} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 460 }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>Withdraw from VIP Wallet</h3>
            <div className="vx-field">
              <label className="vx-label" htmlFor="vwMethod">Payout Method</label>
              <select
                id="vwMethod"
                className="vx-input no-icon"
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value)}
              >
                <option value="USDT TRC20">USDT (TRC20)</option>
                <option value="GCash">GCash</option>
                <option value="GoTyme">GoTyme Bank</option>
                <option value="Maya">Maya</option>
              </select>
            </div>
            <div className="vx-field">
              <label className="vx-label" htmlFor="vwWdAmt">Amount (USD)</label>
              <input
                id="vwWdAmt"
                type="number"
                step="0.01"
                min="1"
                className="vx-input no-icon"
                placeholder="0.00"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                required
              />
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--vx-gold)', fontWeight: 600 }}>
              Deductions: −10% Admin Fee − ₱5.00 Withdrawal Fee
              {Number(withdrawAmount || 0) > 0 && ` • Est. Net: ₱${wdNetPhp.toFixed(2)} (1 USDT = ₱${phpRate.toFixed(2)})`}
            </div>
            <button type="submit" className="vx-btn-primary" disabled={busy} style={{ width: 'auto', alignSelf: 'flex-start', padding: '0 24px' }}>
              {busy ? 'Submitting...' : 'Request Withdrawal'}
            </button>
          </form>
        )}
      </div>

      {/* Transaction History */}
      <div className="vx-glass-card" style={{ padding: 22, borderRadius: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <Wallet size={16} style={{ color: '#AFFE04' }} />
          <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>VIP Wallet Transactions</h3>
        </div>
        {wallet.transactions.length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: 'var(--vx-text-muted)' }}>No VIP Wallet transactions yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {wallet.transactions.map((tx) => (
              <div key={tx.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.025)', border: '1px solid var(--vx-border)' }}>
                <div>
                  <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#fff' }}>{tx.note}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)', marginTop: 2 }}>{new Date(tx.createdAt).toLocaleString()}</div>
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: tx.type === 'send' || tx.type === 'withdraw' ? '#f87171' : '#34d399' }}>
                  {tx.type === 'send' || tx.type === 'withdraw' ? '-' : '+'}${Number(tx.amountUsd || 0).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
