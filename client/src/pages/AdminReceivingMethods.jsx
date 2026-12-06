import React, { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  Copy,
  Landmark,
  Plus,
  QrCode,
  Smartphone,
  Trash2,
  Upload,
  Wallet,
  Zap,
} from 'lucide-react';

const CHANNELS = [
  { id: 'gotyme', label: 'GoTyme Bank', icon: Landmark, badge: 'MAX 5 ACCOUNTS' },
  { id: 'gcash', label: 'GCash', icon: Smartphone, badge: 'MAX 5 ACCOUNTS' },
  { id: 'maya', label: 'Maya', icon: Smartphone, badge: 'MAX 5 ACCOUNTS' },
  { id: 'crypto', label: 'Crypto Wallet', icon: Wallet, badge: 'AUTO QR • MAX 5' },
];

export default function AdminReceivingMethods() {
  const [methods, setMethods] = useState({ gotyme: [], gcash: [], maya: [], crypto: [] });
  const [activeChannel, setActiveChannel] = useState('gotyme');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // GoTyme / GCash form
  const [accountName, setAccountName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [qrImage, setQrImage] = useState('');
  const [qrFileName, setQrFileName] = useState('');

  // Crypto form
  const [cryptoType, setCryptoType] = useState('USDT');
  const [network, setNetwork] = useState('TRC20');
  const [walletAddress, setWalletAddress] = useState('');

  // TTpay Auto-Sweep Treasury destination state
  const [sweepCfg, setSweepCfg] = useState({
    enabled: false,
    channel: 'gcash',
    accountName: '',
    accountNumber: '',
    gcashInstantDepositEnabled: true,
    ttpayInstantWithdrawalEnabled: true,
  });
  const [sweepLogs, setSweepLogs] = useState([]);
  const [savingSweep, setSavingSweep] = useState(false);
  const [sweepFeedback, setSweepFeedback] = useState({ type: '', text: '' });
  const [retryingUid, setRetryingUid] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadMethods = useCallback(async () => {
    try {
      const bust = Date.now();
      const [rmRes, sweepRes] = await Promise.all([
        fetch(`/api/packages/receiving-methods?_t=${bust}`, { cache: 'no-store' }),
        fetch(`/api/packages/admin/ttpay-sweep-config?_t=${bust}`, { cache: 'no-store' }),
      ]);
      if (rmRes.ok) {
        const data = await rmRes.json();
        if (data.methods) setMethods(data.methods);
      }
      if (sweepRes.ok) {
        const sData = await sweepRes.json();
        if (sData.config) setSweepCfg((prev) => ({ ...prev, ...sData.config }));
        if (Array.isArray(sData.logs)) setSweepLogs(sData.logs);
      }
    } catch (err) {
      console.error('Failed to load receiving methods:', err);
    }
  }, []);

  const handleSaveSweep = async (e) => {
    e.preventDefault();
    setError('');
    setSweepFeedback({ type: '', text: '' });
    setSavingSweep(true);
    try {
      const res = await fetch('/api/packages/admin/ttpay-sweep-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sweepCfg),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.message || 'Unable to save TTpay auto-sweep settings.';
        setError(msg);
        setSweepFeedback({ type: 'error', text: msg });
        return;
      }
      if (data.config) setSweepCfg((prev) => ({ ...prev, ...data.config }));
      const msg = data.message || 'TTpay Auto-Sweep destination saved.';
      showToast(msg);
      setSweepFeedback({ type: 'ok', text: msg });
    } catch {
      const msg = 'Network error saving TTpay auto-sweep settings.';
      setError(msg);
      setSweepFeedback({ type: 'error', text: msg });
    } finally {
      setSavingSweep(false);
    }
  };

  const handleToggleInstantFeature = async (field, nextVal) => {
    setError('');
    setSweepFeedback({ type: '', text: '' });
    setSweepCfg((prev) => ({ ...prev, [field]: nextVal }));
    try {
      const res = await fetch('/api/packages/admin/ttpay-sweep-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: nextVal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSweepCfg((prev) => ({ ...prev, [field]: !nextVal }));
        const msg = data.message || 'Unable to update feature switch.';
        setError(msg);
        setSweepFeedback({ type: 'error', text: msg });
        return;
      }
      if (data.config) setSweepCfg((prev) => ({ ...prev, ...data.config }));
      const label =
        field === 'gcashInstantDepositEnabled'
          ? 'GCash Instant Deposit'
          : 'TTpay Instant Withdrawal';
      const msg = `${label} ${nextVal ? 'Enabled' : 'Disabled'}.`;
      showToast(msg);
      setSweepFeedback({ type: 'ok', text: msg });
    } catch {
      setSweepCfg((prev) => ({ ...prev, [field]: !nextVal }));
      const msg = 'Network error updating feature switch.';
      setError(msg);
      setSweepFeedback({ type: 'error', text: msg });
    }
  };

  const handleRetrySweep = async (uid) => {
    setRetryingUid(uid);
    try {
      const res = await fetch(`/api/packages/admin/ttpay-sweep-retry/${encodeURIComponent(uid)}`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to retry auto-sweep.');
      } else {
        showToast(`Auto-sweep ${data.autoSweep?.status || 'processed'} for ${uid}.`);
      }
      await loadMethods();
    } catch {
      setError('Network error retrying auto-sweep.');
    } finally {
      setRetryingUid('');
    }
  };

  useEffect(() => {
    loadMethods();
  }, [loadMethods]);

  const handleQrUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload a PNG or JPG QR code image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('QR image must be under 4MB.');
      return;
    }
    setError('');
    setQrFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setQrImage(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const currentList = methods[activeChannel] || [];
  const isAtLimit = currentList.length >= 5;

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    if (isAtLimit) {
      setError('Maximum of 5 receiving accounts reached for this method.');
      return;
    }

    setSaving(true);
    try {
      const payload =
        activeChannel === 'crypto'
          ? { channel: 'crypto', cryptoType, network, walletAddress }
          : { channel: activeChannel, accountName, accountId, qrImage };

      const res = await fetch('/api/packages/admin/receiving-methods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to add receiving account.');
        return;
      }
      if (data.methods) setMethods(data.methods);
      setAccountName('');
      setAccountId('');
      setQrImage('');
      setQrFileName('');
      setWalletAddress('');
      showToast('Receiving account added successfully.');
    } catch {
      setError('Network error while saving receiving account.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (channel, id) => {
    try {
      const res = await fetch(`/api/packages/admin/receiving-methods/${channel}/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.methods) {
        setMethods(data.methods);
        showToast('Receiving account removed.');
      }
    } catch {
      setError('Unable to remove receiving account.');
    }
  };

  const handleCopy = (val) => {
    navigator.clipboard?.writeText(val);
    showToast('Copied to clipboard.');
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
            <QrCode size={13} /> Deposit Channels
          </div>
          <h1>
            Receiving <span>Methods</span>
          </h1>
          <p>
            Configure up to 5 receiving accounts per accepted payment method (GoTyme, GCash, Maya, and
            Crypto). Crypto QR codes are auto-generated from the wallet address.
          </p>
        </div>

        <div className="vx-cat-pills" role="tablist" aria-label="Receiving Method Channels">
          {CHANNELS.map((c) => {
            const Icon = c.icon;
            const count = (methods[c.id] || []).length;
            return (
              <button
                key={c.id}
                type="button"
                className={`vx-cat-pill ${activeChannel === c.id ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveChannel(c.id);
                  setError('');
                }}
              >
                <Icon size={13} /> {c.label} ({count}/5)
              </button>
            );
          })}
        </div>
      </section>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 18,
          alignItems: 'start',
        }}
      >
        {/* Add Form */}
        <section className="vx-vault-ledger" aria-label="Add Receiving Account">
          <div className="vx-ledger-head">
            <h2>
              Add {CHANNELS.find((c) => c.id === activeChannel)?.label} ({currentList.length}/5)
            </h2>
          </div>

          <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {activeChannel === 'crypto' ? (
              <>
                <div className="vx-grid-2">
                  <div className="vx-field">
                    <label className="vx-label" htmlFor="rmCryptoType">
                      Crypto Type
                    </label>
                    <input
                      id="rmCryptoType"
                      type="text"
                      className="vx-input no-icon"
                      placeholder="e.g. USDT, USDC, BTC"
                      value={cryptoType}
                      onChange={(e) => setCryptoType(e.target.value)}
                      required
                    />
                  </div>
                  <div className="vx-field">
                    <label className="vx-label" htmlFor="rmNetwork">
                      Network
                    </label>
                    <input
                      id="rmNetwork"
                      type="text"
                      className="vx-input no-icon"
                      placeholder="e.g. TRC20, ERC20, BEP20"
                      value={network}
                      onChange={(e) => setNetwork(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="vx-field">
                  <label className="vx-label" htmlFor="rmWallet">
                    Wallet Address
                  </label>
                  <input
                    id="rmWallet"
                    type="text"
                    className="vx-input no-icon"
                    style={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.8rem' }}
                    placeholder="Enter receiving wallet address"
                    value={walletAddress}
                    onChange={(e) => setWalletAddress(e.target.value)}
                    required
                  />
                </div>

                {walletAddress.trim() && (
                  <div className="vx-qr-box" style={{ padding: 14 }}>
                    <div className="vx-qr-frame">
                      <QRCodeSVG value={walletAddress.trim()} size={120} />
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--vx-gold)' }}>
                      Auto-generated QR Preview ({cryptoType.toUpperCase()} • {network.toUpperCase()})
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="vx-field">
                  <label className="vx-label" htmlFor="rmAcctName">
                    Account Name
                  </label>
                  <input
                    id="rmAcctName"
                    type="text"
                    className="vx-input no-icon"
                    placeholder="e.g. VIP Holdings Corp / Juan Dela Cruz"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    required
                  />
                </div>

                <div className="vx-field">
                  <label className="vx-label" htmlFor="rmAcctId">
                    Account ID / Number
                  </label>
                  <input
                    id="rmAcctId"
                    type="text"
                    className="vx-input no-icon"
                    placeholder={activeChannel === 'gotyme' ? 'e.g. 012345678901' : 'e.g. 09171234567'}
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    required
                  />
                </div>

                <div className="vx-field">
                  <span className="vx-label">QR Picture Upload</span>
                  <label className="vx-upload-box" style={{ cursor: 'pointer' }}>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      onChange={handleQrUpload}
                    />
                    <div className="vx-upload-left">
                      <Upload size={16} color="var(--vx-gold)" />
                      <span className="vx-upload-text">
                        {qrFileName || 'Upload QR Code Image (PNG/JPG)'}
                      </span>
                    </div>
                  </label>
                  {qrImage && (
                    <div style={{ marginTop: 8, textAlign: 'center' }}>
                      <img
                        src={qrImage}
                        alt="QR Preview"
                        style={{
                          width: 120,
                          height: 120,
                          objectFit: 'contain',
                          borderRadius: 10,
                          background: '#fff',
                          padding: 6,
                        }}
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {error && (
              <div className="vx-alert is-error" role="alert">
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="vx-btn-primary"
              disabled={saving || isAtLimit}
            >
              <Plus size={15} />
              {isAtLimit
                ? 'Maximum 5 Accounts Reached'
                : saving
                  ? 'Saving...'
                  : 'Add Receiving Account'}
            </button>
          </form>
        </section>

        {/* Saved List */}
        <section className="vx-vault-ledger" aria-label="Configured Receiving Accounts">
          <div className="vx-ledger-head">
            <h2>Configured Accounts ({currentList.length}/5)</h2>
          </div>

          {currentList.length === 0 ? (
            <div
              style={{
                padding: 22,
                borderRadius: 12,
                border: '1px dashed var(--vx-border-strong)',
                textAlign: 'center',
                color: 'var(--vx-text-muted)',
                fontSize: '0.82rem',
              }}
            >
              No {CHANNELS.find((c) => c.id === activeChannel)?.label} receiving accounts added yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {currentList.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    background: 'rgba(14, 22, 36, 0.8)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ background: '#fff', padding: 6, borderRadius: 10, flexShrink: 0 }}>
                    {item.channel === 'crypto' ? (
                      <QRCodeSVG value={item.walletAddress} size={72} />
                    ) : (
                      <img
                        src={item.qrImage}
                        alt={item.accountName}
                        style={{ width: 72, height: 72, objectFit: 'contain', display: 'block' }}
                      />
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 180 }}>
                    {item.channel === 'crypto' ? (
                      <>
                        <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--vx-gold)' }}>
                          {item.cryptoType} • {item.network}
                        </div>
                        <div
                          style={{
                            fontSize: '0.74rem',
                            fontFamily: 'ui-monospace, monospace',
                            color: 'var(--vx-text-secondary)',
                            wordBreak: 'break-all',
                            marginTop: 4,
                          }}
                        >
                          {item.walletAddress}
                        </div>
                      </>
                    ) : (
                      <>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>{item.accountName}</div>
                        <div
                          style={{
                            fontSize: '0.78rem',
                            fontFamily: 'ui-monospace, monospace',
                            color: 'var(--vx-gold)',
                            marginTop: 3,
                          }}
                        >
                          {item.accountId}
                        </div>
                      </>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="vx-icon-action"
                      onClick={() =>
                        handleCopy(item.channel === 'crypto' ? item.walletAddress : item.accountId)
                      }
                      title="Copy"
                    >
                      <Copy size={14} />
                    </button>
                    <button
                      type="button"
                      className="vx-icon-action"
                      style={{ color: '#f87171', borderColor: 'rgba(248,113,113,0.3)' }}
                      onClick={() => handleDelete(item.channel || activeChannel, item.id)}
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Payment Gateway Enable / Disable Controls */}
      <section className="vx-glass-card" style={{ padding: 20, marginTop: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <Zap size={18} style={{ color: 'var(--vx-lime)' }} />
          <div>
            <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>
              Payment Gateway (Instant Deposit &amp; Real-Time Withdrawal)
            </h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.76rem', color: 'var(--vx-text-muted)' }}>
              Enable or disable the automated payment gateway anytime. Instant deposits include a +2% gateway fee; withdrawals still require Admin approval before real-time disbursement.
            </p>
          </div>
        </div>

        <div className="vx-grid-2" style={{ gap: 12 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.025)',
              border: '1px solid var(--vx-border)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>Instant Deposit Gateway</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)' }}>
                Show Instant payment tabs (+2% fee) in Member Packages
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleToggleInstantFeature('gcashInstantDepositEnabled', !sweepCfg.gcashInstantDepositEnabled)}
              className={sweepCfg.gcashInstantDepositEnabled ? 'vx-btn-primary' : 'vx-btn-ghost'}
              style={{ minWidth: 96, height: 34, fontSize: '0.78rem' }}
            >
              {sweepCfg.gcashInstantDepositEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.025)',
              border: '1px solid var(--vx-border)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>Instant Withdrawal Disbursement</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)' }}>
                Auto-disburse in real time when Admin approves payout
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleToggleInstantFeature('ttpayInstantWithdrawalEnabled', !sweepCfg.ttpayInstantWithdrawalEnabled)}
              className={sweepCfg.ttpayInstantWithdrawalEnabled ? 'vx-btn-primary' : 'vx-btn-ghost'}
              style={{ minWidth: 96, height: 34, fontSize: '0.78rem' }}
            >
              {sweepCfg.ttpayInstantWithdrawalEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

