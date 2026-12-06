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

  // Send form
  const [toRecipient, setToRecipient] = useState('');
  const [sendAmount, setSendAmount] = useState('');

  // Withdraw form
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
    navigator.clipboard?.writeText(wallet.walletId);
    showToast(`Copied ${wallet.walletId}`);
  };

  const wdGrossPhp = Number(withdrawAmount || 0) * phpRate;
  const wdNetPhp = Math.max(0, wdGrossPhp - wdGrossPhp * 0.10 - 5);

  return (
    <div className="vx-ov-page">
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

      {/* Balance Hero */}
      <div className="vx-glass-card" style={{ padding: 22, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--vx-lime)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
              VIP Holdings Internal Wallet
            </div>
            <div style={{ fontSize: '2.1rem', fontWeight: 900, color: '#fff', marginTop: 4 }}>
              ${Number(wallet.balanceUsd || 0).toFixed(2)}
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 6, fontSize: '0.8rem', color: 'var(--vx-text-muted)' }}>
              <span>Wallet ID: <strong style={{ color: '#fff' }}>{wallet.walletId}</strong></span>
              <button type="button" className="vx-icon-action" onClick={copyWalletId} title="Copy Wallet ID">
                <Copy size={13} />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[
              { id: 'transfer', label: 'Transfer Earnings', icon: ArrowDownLeft },
              { id: 'send', label: 'Send', icon: Send },
              { id: 'receive', label: 'Receive QR', icon: QrCode },
              { id: 'withdraw', label: 'Withdraw', icon: ArrowUpRight },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { setTab(t.id); setError(''); }}
                  className={active ? 'vx-btn-primary' : 'vx-btn-ghost'}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 38, fontSize: '0.8rem' }}
                >
                  <Icon size={14} />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tab Content */}
      <div className="vx-glass-card" style={{ padding: 20, marginBottom: 16 }}>
        {tab === 'transfer' && (
          <div>
            <h3 style={{ margin: '0 0 12px', fontSize: '0.96rem', fontWeight: 800 }}>
              Transfer Package &amp; Referral Earnings to VIP Wallet
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--vx-border)' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Referral Network Bonus</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--vx-text-muted)' }}>
                    Available: <strong style={{ color: 'var(--vx-lime)' }}>${refAvailUsd.toFixed(2)}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  className="vx-btn-primary"
                  disabled={busy || refAvailUsd <= 0}
                  onClick={() => handleTransferIn('referral')}
                  style={{ height: 34, fontSize: '0.78rem' }}
                >
                  Transfer to Wallet
                </button>
              </div>

              {packages.map((p) => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--vx-border)' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{p.packageName}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--vx-text-muted)' }}>
                      Available Profit: <strong style={{ color: 'var(--vx-lime)' }}>${Number(p.availableProfitUsd || 0).toFixed(2)}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="vx-btn-primary"
                    disabled={busy}
                    onClick={() => handleTransferIn('package', p.id)}
                    style={{ height: 34, fontSize: '0.78rem' }}
                  >
                    Transfer to Wallet
                  </button>
                </div>
              ))}

              {packages.length === 0 && refAvailUsd <= 0 && (
                <div style={{ fontSize: '0.82rem', color: 'var(--vx-text-muted)' }}>
                  No available package profits or referral bonuses to transfer right now.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'send' && (
          <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 440 }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>Send to Another VIP Wallet</h3>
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
                <button type="button" className="vx-btn-ghost" onClick={handleScanQrPrompt} title="Scan QR" style={{ flexShrink: 0 }}>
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
            <button type="submit" className="vx-btn-primary" disabled={busy}>
              {busy ? 'Sending...' : 'Send Funds'}
            </button>
          </form>
        )}

        {tab === 'receive' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '12px 0' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>Receive via VIP Wallet QR</h3>
            <div style={{ padding: 14, background: '#fff', borderRadius: 16 }}>
              <QRCodeSVG value={wallet.walletId || `VIP-${String(username || '').toUpperCase()}`} size={168} />
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fff' }}>{wallet.walletId}</div>
            <button type="button" className="vx-btn-ghost" onClick={copyWalletId} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Copy size={14} /> Copy Wallet ID
            </button>
          </div>
        )}

        {tab === 'withdraw' && (
          <form onSubmit={handleWithdraw} style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 460 }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>Withdraw from VIP Wallet</h3>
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
            <div style={{ fontSize: '0.74rem', color: 'var(--vx-gold)', fontWeight: 600 }}>
              Deductions: −10% Admin Fee − ₱5.00 Withdrawal Fee
              {Number(withdrawAmount || 0) > 0 && ` • Est. Net: ₱${wdNetPhp.toFixed(2)} (1 USDT = ₱${phpRate.toFixed(2)})`}
            </div>
            <button type="submit" className="vx-btn-primary" disabled={busy}>
              {busy ? 'Submitting...' : 'Request Withdrawal'}
            </button>
          </form>
        )}
      </div>

      {/* Transaction History */}
      <div className="vx-glass-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Wallet size={16} style={{ color: 'var(--vx-lime)' }} />
          <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>VIP Wallet Transactions</h3>
        </div>
        {wallet.transactions.length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: 'var(--vx-text-muted)' }}>No VIP Wallet transactions yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {wallet.transactions.map((tx) => (
              <div key={tx.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--vx-border)' }}>
                <div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#fff' }}>{tx.note}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)' }}>{new Date(tx.createdAt).toLocaleString()}</div>
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 800, color: tx.type === 'send' || tx.type === 'withdraw' ? '#f87171' : '#34d399' }}>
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
