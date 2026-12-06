import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Gem,
  Layers,
  Plus,
  QrCode,
  Shield,
  Sparkles,
  Sprout,
  Star,
  TrendingUp,
  Upload,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import './PackagesView.css';
import { useI18n } from '../i18n/I18nContext';

const ICON_BY_SLUG = {
  trial: Award,
  starter: Sprout,
  builder: Layers,
  trader: TrendingUp,
  pro: Zap,
  elite: Star,
  executive: Shield,
  titan: Gem,
  imperial: Crown,
};

function formatCountdown(targetIso, nowMs) {
  if (!targetIso) return '00:00:00';
  const diff = Math.max(0, new Date(targetIso).getTime() - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export default function PackagesView({ onNavigateWithdrawals }) {
  const { t } = useI18n();
  const currentUser = useMemo(() => {
    try {
      const raw = localStorage.getItem('vaultx_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const username = currentUser?.username || 'user';

  const [packages, setPackages] = useState([]);
  const [settings, setSettings] = useState({
    incrementDays: 5,
    maxEarningPct: 300,
    minWithdrawUsd: 5,
    cryptoWalletAddress: 'TNSXVM4Krrtr2P2kem6CsmQpWoRhnSaD2J',
    phpRate: 58,
  });
  const [myPackages, setMyPackages] = useState([]);
  const [receivingMethods, setReceivingMethods] = useState({ gotyme: [], gcash: [], crypto: [] });
  const [selectedAccountIdx, setSelectedAccountIdx] = useState(0);
  const [toast, setToast] = useState('');
  const [pkgTab, setPkgTab] = useState('available');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Purchase modal state
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [customAmount, setCustomAmount] = useState('');
  const [submittedDepositPrompt, setSubmittedDepositPrompt] = useState(null);
  const [rateLock, setRateLock] = useState(null);
  const [isClosingModal, setIsClosingModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('crypto'); // 'crypto' | 'gcash_instant' | 'gcash' | 'gotyme'
  const [txid, setTxid] = useState('');
  const [receiptFile, setReceiptFile] = useState(null); // { name, dataUrl }
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [ttpayCheckout, setTtpayCheckout] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadData = useCallback(async () => {
    try {
      await fetch('/api/packages/ttpay/sync-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      }).catch(() => {});
      const [catRes, myRes, rmRes] = await Promise.all([
        fetch('/api/packages/catalog'),
        fetch(`/api/packages/my?username=${encodeURIComponent(username)}`),
        fetch('/api/packages/receiving-methods'),
      ]);
      if (catRes.ok) {
        const catData = await catRes.json();
        setPackages(catData.packages || []);
        if (catData.settings) setSettings(catData.settings);
      }
      if (myRes.ok) {
        const myData = await myRes.json();
        setMyPackages(myData.items || []);
      }
      if (rmRes.ok) {
        const rmData = await rmRes.json();
        if (rmData.methods) setReceivingMethods(rmData.methods);
      }
    } catch (err) {
      console.error('Failed to load packages:', err);
    }
  }, [username]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const ownedCountBySlug = useMemo(() => {
    const map = {};
    for (const item of myPackages) {
      map[item.packageSlug] = (map[item.packageSlug] || 0) + 1;
    }
    return map;
  }, [myPackages]);

  const totalPrincipal = useMemo(
    () =>
      myPackages
        .filter((p) => p.status === 'active')
        .reduce((sum, p) => sum + Number(p.amountUsd || 0), 0),
    [myPackages]
  );

  const totalAvailableProfit = useMemo(
    () => myPackages.reduce((sum, p) => sum + Number(p.availableProfitUsd || 0), 0),
    [myPackages]
  );

  const lockLiveRate = useCallback(
    async (pkgSlug) => {
      setRateLock((prev) => ({ ...(prev || {}), loading: true, error: '' }));
      try {
        const res = await fetch('/api/packages/rate-lock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, packageSlug: pkgSlug }),
        });
        const data = await res.json();
        if (!res.ok) {
          setRateLock({
            lockId: null,
            ratePhp: Number(settings.phpRate || 58) + 1,
            source: 'Platform Fallback',
            expiresAtMs: Date.now() + 5 * 60 * 1000,
            loading: false,
            error: data.message || 'Unable to lock live rate.',
          });
          return;
        }
        setRateLock({
          lockId: data.lockId,
          ratePhp: Number(data.ratePhp) + 1,
          source: data.source || 'Live USDT/PHP',
          live: Boolean(data.live),
          expiresAtMs: new Date(data.expiresAt).getTime(),
          loading: false,
          error: '',
        });
      } catch {
        setRateLock({
          lockId: null,
          ratePhp: Number(settings.phpRate || 58) + 1,
          source: 'Platform Fallback',
          expiresAtMs: Date.now() + 5 * 60 * 1000,
          loading: false,
          error: 'Network error fetching live rate.',
        });
      }
    },
    [username, settings.phpRate]
  );

  const verifyTtpayOrder = useCallback(
    async (outTradeNo, manual = false) => {
      if (!outTradeNo) return;
      if (manual) {
        setTtpayCheckout((prev) => (prev ? { ...prev, checking: true } : prev));
      }
      try {
        const res = await fetch('/api/packages/ttpay/check-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ outTradeNo, username }),
        });
        const data = await res.json();
        if (data.verified && (data.status === 'active' || data.status === 'completed')) {
          setTtpayCheckout(null);
          setSelectedPkg(null);
          showToast('GCash Instant payment verified! Package activated (Day 1 started).');
          await loadData();
          return;
        }
        if (data.status === 'cancelled' || data.status === 'timeout') {
          setTtpayCheckout((prev) => (prev ? { ...prev, status: data.status, checking: false } : prev));
          setModalError(data.message || `Payment ${data.status}. Please try again.`);
          return;
        }
        if (manual) {
          setModalError(data.message || 'Payment is not confirmed yet. Please complete checkout first.');
        }
      } catch {
        if (manual) setModalError('Unable to reach verification server. Please retry.');
      } finally {
        if (manual) {
          setTtpayCheckout((prev) => (prev ? { ...prev, checking: false } : prev));
        }
      }
    },
    [username, loadData]
  );

  useEffect(() => {
    if (!ttpayCheckout?.outTradeNo || ttpayCheckout.status !== 'pending') return undefined;
    const poll = setInterval(() => {
      verifyTtpayOrder(ttpayCheckout.outTradeNo, false);
    }, 3000);
    return () => clearInterval(poll);
  }, [ttpayCheckout?.outTradeNo, ttpayCheckout?.status, verifyTtpayOrder]);

  const openModal = (pkg) => {
    setIsClosingModal(false);
    setSelectedPkg(pkg);
    setCustomAmount(
      pkg.allowCustomAmount
        ? String(pkg.minAmountUsd ?? pkg.priceUsd ?? '')
        : String(pkg.priceUsd ?? '')
    );
    setPaymentMethod('crypto');
    setSelectedAccountIdx(0);
    setTxid('');
    setReceiptFile(null);
    setCopied(false);
    setModalError('');
    setTtpayCheckout(null);
    lockLiveRate(pkg.slug);
  };

  const closeModal = () => {
    setIsClosingModal(true);
    setTimeout(() => {
      setSelectedPkg(null);
      setTtpayCheckout(null);
      setIsClosingModal(false);
    }, 190);
  };

  const handleCopyWallet = () => {
    navigator.clipboard?.writeText(settings.cryptoWalletAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleReceiptChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setModalError('Please upload an image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setModalError('Receipt image must be under 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setReceiptFile({ name: file.name, dataUrl: String(reader.result || '') });
      setModalError('');
    };
    reader.readAsDataURL(file);
  };

  const handlePurchase = async (e) => {
    e?.preventDefault();
    setModalError('');

    const effectiveUsd = selectedPkg.allowCustomAmount
      ? Number(customAmount)
      : Number(selectedPkg.priceUsd);
    if (selectedPkg.allowCustomAmount) {
      const minAmt = Number(selectedPkg.minAmountUsd || 0);
      const maxAmt = Number(selectedPkg.maxAmountUsd || 0);
      if (!Number.isFinite(effectiveUsd) || effectiveUsd < minAmt || effectiveUsd > maxAmt) {
        setModalError(`Please enter a custom amount between $${minAmt} and $${maxAmt}.`);
        return;
      }
    }

    if (['gcash_instant', 'maya_instant', 'gotyme_instant'].includes(paymentMethod)) {
      setSubmitting(true);
      try {
        const res = await fetch('/api/packages/ttpay/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username,
            packageSlug: selectedPkg.slug,
            paymentMethod,
            customAmountUsd: selectedPkg.allowCustomAmount ? effectiveUsd : undefined,
            rateLockId: rateLock?.lockId || undefined,
            paymentReference: txid.trim() || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.payUrl) {
          setModalError(data.message || 'Unable to start GCash Instant checkout.');
          return;
        }
        setTtpayCheckout({
          outTradeNo: data.outTradeNo,
          payUrl: data.payUrl,
          basePhp: data.basePhp,
          feePhp: data.feePhp,
          chargePhp: data.chargePhp,
          status: 'pending',
          checking: false,
        });
        window.open(data.payUrl, '_blank', 'noopener');
        await loadData();
      } catch {
        setModalError('Network error while starting GCash Instant checkout.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const activeList = receivingMethods[paymentMethod] || [];
    const activeAcct = activeList[selectedAccountIdx] || activeList[0] || null;
    if (!activeAcct) {
      setModalError(`No ${paymentMethod.toUpperCase()} receiving account configured by Admin yet.`);
      return;
    }

    if (!txid.trim()) {
      setModalError('Please enter your Transaction Hash / Reference Number.');
      return;
    }
    if (!receiptFile?.dataUrl) {
      setModalError('Please upload a screenshot of your payment receipt.');
      return;
    }

    const receivingAccountLabel =
      paymentMethod === 'crypto'
        ? `${activeAcct.cryptoType} (${activeAcct.network}) • ${activeAcct.walletAddress}`
        : `${activeAcct.accountName} (${activeAcct.accountId})`;

    setSubmitting(true);
    try {
      const res = await fetch('/api/packages/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          packageSlug: selectedPkg.slug,
          customAmountUsd: selectedPkg.allowCustomAmount ? effectiveUsd : undefined,
          rateLockId: rateLock?.lockId || undefined,
          paymentMethod,
          paymentReference: txid.trim(),
          receiptImage: receiptFile?.dataUrl,
          receivingAccountLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.message || 'Purchase failed.');
        return;
      }
      setSelectedPkg(null);
      setSubmittedDepositPrompt(
        data.item || {
          uid: 'PENDING',
          packageName: selectedPkg.name,
          amountUsd: effectiveUsd,
          paymentMethod,
          paymentReference: txid.trim(),
          createdAt: new Date().toISOString(),
        }
      );
      showToast(data.message);
      await loadData();
    } catch {
      setModalError('Network error while submitting purchase.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveDev = async (uid) => {
    const res = await fetch(`/api/packages/${uid}/approve`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      showToast(data.message);
      await loadData();
    }
  };

  const handleSimulateDay = async (uid) => {
    const res = await fetch(`/api/packages/${uid}/simulate-day`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      showToast(data.message);
      await loadData();
    }
  };

  const handleWithdrawProfit = async (uid) => {
    const res = await fetch(`/api/packages/${uid}/withdraw`, { method: 'POST' });
    const data = await res.json();
    showToast(data.message);
    if (res.ok) {
      await loadData();
    }
  };

  return (
    <div className="vx-pkg-page">
      {toast && (
        <div className="vx-alert is-info" role="status">
          <Sparkles size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{toast}</span>
        </div>
      )}

      {/* Centered Pricing Hero + Tab Switcher */}
      <div className="vx-pkg-hero-head">
        <h1 className="vx-pkg-hero-title">
          Choose the Plan That
          <br />
          Fuels Your Growth
        </h1>
        <p className="vx-pkg-hero-sub">
          Activate a VIP Holdings tier with USDT TRC20 or GCash Instant API and earn daily progression yields.
        </p>
        <div className="vx-pkg-tab-pill" role="tablist" aria-label="Packages view">
          <button
            type="button"
            role="tab"
            aria-selected={pkgTab === 'available'}
            className={`vx-pkg-tab-btn ${pkgTab === 'available' ? 'is-active' : ''}`}
            onClick={() => setPkgTab('available')}
          >
            Available Packages
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={pkgTab === 'active'}
            className={`vx-pkg-tab-btn ${pkgTab === 'active' ? 'is-active' : ''}`}
            onClick={() => setPkgTab('active')}
          >
            My Active Packages ({myPackages.length})
          </button>
        </div>
      </div>

      {/* Emphasized My Active Packages (Separate Tab) */}
      {pkgTab === 'active' && (
      <section className="vx-active-hero" aria-label="My Active Packages">
        <div className="vx-active-header">
          <div className="vx-active-title-wrap">
            <span className="vx-active-eyebrow">
              <Sparkles size={13} /> Multi-Package Portfolio
            </span>
            <h1 className="vx-active-title">
              My Active Packages ({myPackages.length})
            </h1>
          </div>

          <div className="vx-active-kpis">
            <div className="vx-kpi-chip">
              <span>Active Principal</span>
              <strong>${totalPrincipal.toLocaleString()}</strong>
            </div>
            <div className="vx-kpi-chip">
              <span>Available Profit</span>
              <strong>${totalAvailableProfit.toFixed(2)}</strong>
            </div>
          </div>
        </div>

        {myPackages.length === 0 ? (
          <div
            style={{
              padding: '18px 16px',
              borderRadius: 12,
              background: 'rgba(7, 11, 18, 0.5)',
              border: '1px dashed var(--vx-border-strong)',
              fontSize: '0.84rem',
              color: 'var(--vx-text-muted)',
            }}
          >
            No packages purchased yet. Choose any tier below—pay via{' '}
            <strong style={{ color: 'var(--vx-text-primary)' }}>USDT TRC20</strong> (Admin
            verified) or{' '}
            <strong style={{ color: 'var(--vx-gold)' }}>GCash Payment API</strong> (instant Day 1
            activation).
          </div>
        ) : (
          <div className="vx-active-grid">
            {myPackages.map((item) => {
              const capPct = Math.min(
                100,
                Math.round((item.totalEarnedUsd / item.maxEarningUsd) * 100)
              );
              return (
                <article key={item.uid} className="vx-active-slot">
                  {/* Top Header */}
                  <div className="vx-slot-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <span className="vx-slot-tier">{item.packageName}</span>
                      <span
                        style={{
                          fontSize: '0.66rem',
                          color: 'var(--vx-text-muted)',
                          fontFamily: 'ui-monospace, monospace',
                        }}
                      >
                        {item.uid}
                      </span>
                    </div>
                    {item.status === 'active' && (
                      <span className="vx-live-pill">
                        <span className="vx-live-dot" /> Active • Day {item.daysElapsed}
                      </span>
                    )}
                    {item.status === 'pending_approval' && (
                      <span className="vx-status-pending">
                        <Clock size={11} /> Pending
                      </span>
                    )}
                    {item.status === 'completed' && (
                      <span className="vx-status-completed">Completed</span>
                    )}
                  </div>

                  {/* 2-Column Principal & Current Rate */}
                  <div className="vx-slot-metrics">
                    <div className="vx-slot-metric-box">
                      <small>Principal</small>
                      <strong>${Number(item.amountUsd).toLocaleString()}</strong>
                    </div>
                    <div className="vx-slot-metric-box is-rate">
                      <small>Current Rate</small>
                      <strong>
                        {Number(item.currentRate).toFixed(2)}%
                        <span style={{ fontSize: '0.68rem', fontWeight: 500, color: 'var(--vx-text-muted)' }}>
                          {' '}
                          / {Number(item.maxRate).toFixed(2)}%
                        </span>
                      </strong>
                    </div>
                  </div>

                  {/* Prominent Current Withdrawable Earning */}
                  <div className="vx-slot-withdrawable-box">
                    <div>
                      <small>Withdrawable Earning</small>
                      <span style={{ fontSize: '0.68rem', color: 'var(--vx-text-muted)' }}>
                        Min: ${Number(item.minWithdrawUsd ?? settings.minWithdrawUsd ?? 5).toFixed(2)}
                      </span>
                    </div>
                    <strong>${Number(item.availableProfitUsd || 0).toFixed(2)}</strong>
                  </div>

                  {/* 300% Cap Progress */}
                  <div className="vx-slot-progress-wrap">
                    <div className="vx-slot-rate-line">
                      <span>
                        Earned:{' '}
                        <strong style={{ color: 'var(--vx-success)' }}>
                          ${Number(item.totalEarnedUsd).toFixed(2)}
                        </strong>
                      </span>
                      <span>
                        Cap: ${Number(item.maxEarningUsd).toLocaleString()} ({item.maxEarningPct}%)
                      </span>
                    </div>
                    <div className="vx-rate-bar-track">
                      <div className="vx-rate-bar-fill" style={{ width: `${capPct}%` }} />
                    </div>
                  </div>

                  {/* Streak & Live Countdown Strip */}
                  <div className="vx-slot-meta-strip">
                    <span style={{ color: 'var(--vx-text-muted)' }}>
                      Streak:{' '}
                      <strong style={{ color: 'var(--vx-text-primary)' }}>
                        {item.streakDays}/{item.incrementDays}d
                      </strong>
                    </span>
                    <span
                      style={{
                        fontFamily: 'ui-monospace, monospace',
                        color: item.status === 'active' ? 'var(--vx-gold)' : 'var(--vx-text-muted)',
                        fontWeight: item.status === 'active' ? 700 : 500,
                      }}
                    >
                      {item.status === 'active' && item.nextAccrualAt
                        ? `Next: ${formatCountdown(item.nextAccrualAt, nowMs)}`
                        : item.paymentMethod === 'gcash_instant' || item.paymentMethod === 'gcash_api'
                          ? 'GCash Instant'
                          : 'USDT TRC20'}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="vx-slot-actions">
                    {item.status === 'pending_approval' && (
                      <div
                        style={{
                          width: '100%',
                          textAlign: 'center',
                          fontSize: '0.73rem',
                          color: 'var(--vx-warning)',
                          padding: '6px 0',
                        }}
                      >
                        Awaiting Admin Verification
                      </div>
                    )}
                    {item.status === 'active' && (
                      <button
                        type="button"
                        className="vx-mini-btn is-gold"
                        onClick={() =>
                          onNavigateWithdrawals
                            ? onNavigateWithdrawals(item.uid)
                            : handleWithdrawProfit(item.uid)
                        }
                      >
                        Withdraw (${Number(item.availableProfitUsd).toFixed(2)})
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Clean Progression Strip + Package Catalog */}
      {pkgTab === 'available' && (
      <>
      <div className="vx-section-bar">
        <h2 className="vx-section-title">{t('packages.availableTitle')}</h2>
        <div className="vx-progression-strip">
          <span>
            <strong>5-{t('common.days')}</strong> {t('packages.holdProgression')}
          </span>
          <span>•</span>
          <span>
            <strong>300%</strong> {t('packages.maxEarningCap')}
          </span>
          <span>•</span>
          <span>
            <strong>10% / 5% / 3% / 1%</strong> {t('packages.referralLevels')}
          </span>
        </div>
      </div>

      {/* Minimalist 9-Tier Grid */}
      <section className="vx-tiers-grid" aria-label="Available VIP Packages">
        {packages.map((pkg) => {
          const Icon = ICON_BY_SLUG[pkg.slug] || Layers;
          const ownedCount = ownedCountBySlug[pkg.slug] || 0;
          const isImperial = pkg.slug === 'imperial';
          const ratioPct = Math.round((pkg.startingRate / pkg.maxRate) * 100);

          return (
            <article
              key={pkg.slug}
              className={`vx-tier-card ${pkg.isPopular ? 'is-popular' : ''} ${
                isImperial ? 'is-imperial' : ''
              }`}
            >
              {pkg.isPopular && <span className="vx-tier-ribbon">Popular</span>}
              {isImperial && <span className="vx-tier-ribbon">Max Tier</span>}

              <div className="vx-tier-head">
                <div className="vx-tier-name-wrap">
                  <span className="vx-tier-icon">
                    <Icon size={15} />
                  </span>
                  <span className="vx-tier-name">{pkg.name}</span>
                </div>
                {ownedCount > 0 && <span className="vx-owned-pill">×{ownedCount}</span>}
              </div>

              <div className="vx-tier-price">
                {pkg.allowCustomAmount ? (
                  <>
                    ${Number(pkg.minAmountUsd).toLocaleString()} – $
                    {Number(pkg.maxAmountUsd).toLocaleString()}
                  </>
                ) : (
                  <>${Number(pkg.priceUsd).toLocaleString()}</>
                )}
              </div>

              <div className="vx-tier-rates">
                <div className="vx-rate-row">
                  <span>Daily Rate</span>
                  <strong>
                    {pkg.startingRate === pkg.maxRate
                      ? `${Number(pkg.startingRate).toFixed(2)}% fixed`
                      : `${Number(pkg.startingRate).toFixed(2)}% → ${Number(pkg.maxRate).toFixed(2)}%`}
                  </strong>
                </div>
                <div className="vx-rate-bar-track" style={{ height: 3 }}>
                  <div className="vx-rate-bar-fill" style={{ width: `${ratioPct}%` }} />
                </div>
              </div>

              <div className="vx-tier-channels">
                USDT TRC20 • GCash • {pkg.incrementDays ?? settings.incrementDays}d max
                {pkg.allowCustomAmount && ' • Custom Amount'}
              </div>

              {(pkg.hasLimitedSlots || pkg.hasPeriodLimit) && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 6,
                    fontSize: '0.69rem',
                    marginBottom: 8,
                  }}
                >
                  {pkg.hasLimitedSlots && (
                    <span
                      style={{
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: pkg.isSoldOut ? 'rgba(248,113,113,0.14)' : 'rgba(226,193,133,0.14)',
                        color: pkg.isSoldOut ? '#f87171' : 'var(--vx-gold)',
                        fontWeight: 700,
                      }}
                    >
                      {pkg.isSoldOut
                        ? 'Sold Out'
                        : `${pkg.slotsRemaining} / ${pkg.maxSlots} slots left`}
                    </span>
                  )}
                  {pkg.hasPeriodLimit && (
                    <span
                      style={{
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: 'rgba(148,163,184,0.12)',
                        color:
                          pkg.periodState === 'active'
                            ? 'var(--vx-text-muted)'
                            : '#f87171',
                      }}
                    >
                      {pkg.periodState === 'upcoming'
                        ? `Starts ${pkg.periodStart}`
                        : pkg.periodState === 'ended'
                          ? `Ended ${pkg.periodEnd}`
                          : `${pkg.periodStart} → ${pkg.periodEnd}`}
                    </span>
                  )}
                </div>
              )}

              <button
                type="button"
                className="vx-tier-btn"
                disabled={pkg.isPurchasable === false}
                style={pkg.isPurchasable === false ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
                onClick={() => openModal(pkg)}
              >
                {pkg.isSoldOut ? (
                  t('packages.soldOut')
                ) : pkg.periodState === 'upcoming' ? (
                  t('packages.comingSoon')
                ) : pkg.periodState === 'ended' ? (
                  t('packages.periodEnded')
                ) : ownedCount > 0 ? (
                  <>
                    <Plus size={14} /> {t('packages.addAnother')}
                  </>
                ) : (
                  <>
                    {t('packages.activate')} <ArrowRight size={14} />
                  </>
                )}
              </button>
            </article>
          );
        })}
      </section>
      </>
      )}

      {/* Dual-Payment Activation Modal */}
      {selectedPkg && (
        <div
          className={`vx-modal-backdrop ${isClosingModal ? 'is-closing' : ''}`}
          onClick={closeModal}
        >
          <div className="vx-modal-card" onClick={(e) => e.stopPropagation()}>
            {/* Left Package Details Card */}
            {(() => {
              const effectiveModalUsd = selectedPkg.allowCustomAmount
                ? Math.max(0, Number(customAmount || 0))
                : Number(selectedPkg.priceUsd || 0);
              return (
                <div className="vx-modal-info">
                  <div>
                    <div className="vx-active-eyebrow" style={{ marginBottom: 8 }}>
                      <Sparkles size={13} /> Package Overview
                    </div>
                    <h3 style={{ margin: '0 0 4px', fontSize: '1.35rem', fontWeight: 800 }}>
                      {selectedPkg.name.toUpperCase()}{' '}
                      <span style={{ color: 'var(--vx-gold)' }}>
                        ${effectiveModalUsd.toLocaleString()}
                      </span>
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--vx-text-muted)' }}>
                      Terms lock permanently upon activation and remain immutable.
                    </p>
                  </div>

                  <div className="vx-detail-list">
                    <div className="vx-detail-item">
                      <span>Investment Principal</span>
                      <strong>${effectiveModalUsd.toLocaleString()}</strong>
                    </div>
                    <div className="vx-detail-item">
                      <span>Starting Rate (Day 1)</span>
                      <strong className="is-gold">
                        {Number(selectedPkg.startingRate).toFixed(2)}% ($
                        {((effectiveModalUsd * selectedPkg.startingRate) / 100).toFixed(2)}/day)
                      </strong>
                    </div>
                    <div className="vx-detail-item">
                      <span>Max Rate ({selectedPkg.incrementDays ?? settings.incrementDays}d Hold)</span>
                      <strong className="is-gold">
                        {Number(selectedPkg.maxRate).toFixed(2)}% ($
                        {((effectiveModalUsd * selectedPkg.maxRate) / 100).toFixed(2)}/day)
                      </strong>
                    </div>
                    <div className="vx-detail-item">
                      <span>
                        Max Earning Cap (
                        {selectedPkg.hasCustomRules && selectedPkg.customMaxEarningPct != null
                          ? selectedPkg.customMaxEarningPct
                          : settings.maxEarningPct}
                        %)
                      </span>
                      <strong>
                        $
                        {(
                          (effectiveModalUsd *
                            (selectedPkg.hasCustomRules && selectedPkg.customMaxEarningPct != null
                              ? selectedPkg.customMaxEarningPct
                              : settings.maxEarningPct)) /
                          100
                        ).toLocaleString()}
                      </strong>
                    </div>
                    <div className="vx-detail-item">
                      <span>Min. Daily Withdrawal</span>
                      <strong>
                        $
                        {Number(
                          selectedPkg.hasCustomRules && selectedPkg.customMinWithdrawUsd != null
                            ? selectedPkg.customMinWithdrawUsd
                            : settings.minWithdrawUsd
                        ).toFixed(2)}
                      </strong>
                    </div>
                  </div>

              <div className="vx-modal-note">
                {paymentMethod === 'crypto_trc20' ? (
                  <>
                    <strong style={{ color: 'var(--vx-gold)' }}>Crypto Verification:</strong>{' '}
                    Day 1 begins once Admin verifies your TXID. Withdrawing profit resets your daily
                    rate back to {Number(selectedPkg.startingRate).toFixed(2)}%.
                  </>
                ) : (
                  <>
                    <strong style={{ color: 'var(--vx-gold)' }}>Deposit Verification:</strong>{' '}
                    Day 1 begins once Admin verifies your payment reference and receipt screenshot.
                  </>
                )}
              </div>
            </div>
              );
            })()}

            {/* Right Payment Panel */}
            <div className="vx-modal-pay">
              <div className="vx-modal-head">
                <div>
                  <div className="vx-active-eyebrow" style={{ marginBottom: 3 }}>
                    Payment Method
                  </div>
                  <h3>Complete Activation</h3>
                </div>
                <button
                  type="button"
                  className="vx-icon-action"
                  onClick={closeModal}
                  aria-label="Close modal"
                >
                  <X size={16} />
                </button>
              </div>

              {(() => {
                const manualChannels = [
                  { id: 'crypto', label: 'Crypto' },
                  { id: 'gcash', label: 'GCash' },
                  { id: 'gotyme', label: 'GoTyme' },
                  { id: 'maya', label: 'Maya' },
                ];
                const renderPillBar = (items) => (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${items.length}, 1fr)`,
                      gap: 4,
                      padding: 4,
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.08)',
                    }}
                  >
                    {items.map((ch) => {
                      const active = paymentMethod === ch.id;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => {
                            setPaymentMethod(ch.id);
                            setSelectedAccountIdx(0);
                            setModalError('');
                            if (!['gcash_instant', 'maya_instant', 'gotyme_instant'].includes(ch.id)) setTtpayCheckout(null);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            padding: '8px 10px',
                            borderRadius: 9,
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '0.78rem',
                            fontWeight: active ? 800 : 600,
                            background: active ? '#AFFE04' : 'transparent',
                            color: active ? '#090d08' : 'var(--vx-text-muted)',
                            transition: 'all 0.15s ease',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {ch.instant && (
                            <Zap
                              size={13}
                              style={{ color: active ? '#090d08' : '#AFFE04', flexShrink: 0 }}
                            />
                          )}
                          {ch.label}
                        </button>
                      );
                    })}
                  </div>
                );
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {settings?.gcashInstantDepositEnabled && (
                      <div>
                        <div className="vx-label" style={{ fontSize: '0.68rem', marginBottom: 5, color: 'var(--vx-lime)' }}>
                          Instant Deposit (+2% Admin Fee)
                        </div>
                        {renderPillBar([
                          { id: 'gcash_instant', label: 'GCash Instant', instant: true },
                          { id: 'maya_instant', label: 'Maya Instant', instant: true },
                          { id: 'gotyme_instant', label: 'GoTyme Instant', instant: true },
                        ])}
                      </div>
                    )}
                    <div>
                      <div className="vx-label" style={{ fontSize: '0.68rem', marginBottom: 5 }}>
                        Manual Deposit (+2% Admin Fee • Admin Verified)
                      </div>
                      {renderPillBar(manualChannels)}
                    </div>
                  </div>
                );
              })()}

              {(() => {
                const isInstantGcash = ['gcash_instant', 'maya_instant', 'gotyme_instant'].includes(paymentMethod);
                const instantLabel =
                  paymentMethod === 'maya_instant'
                    ? 'Maya Instant'
                    : paymentMethod === 'gotyme_instant'
                      ? 'GoTyme Instant'
                      : 'GCash Instant';
                const activeList = receivingMethods[paymentMethod] || [];
                const activeAcct = activeList[selectedAccountIdx] || activeList[0] || null;
                const baseUsd = selectedPkg.allowCustomAmount
                  ? Math.max(0, Number(customAmount || 0))
                  : Number(selectedPkg.priceUsd || 0);
                const totalUsd = Number((baseUsd * 1.02).toFixed(2));
                const activeRatePhp = Number(rateLock?.ratePhp || settings.phpRate || 58);
                const totalPhp = Number((totalUsd * activeRatePhp).toFixed(2));
                const instantFeePhp = 0;
                const instantTotalPhp = totalPhp;
                const lockRemainingSec = rateLock?.expiresAtMs
                  ? Math.max(0, Math.ceil((rateLock.expiresAtMs - nowMs) / 1000))
                  : 0;
                const isRateExpired = Boolean(rateLock && !rateLock.loading && lockRemainingSec <= 0);
                const lockMin = String(Math.floor(lockRemainingSec / 60)).padStart(2, '0');
                const lockSec = String(lockRemainingSec % 60).padStart(2, '0');

                if (!isInstantGcash && !activeAcct) {
                  return (
                    <div
                      style={{
                        padding: 20,
                        borderRadius: 12,
                        border: '1px dashed var(--vx-border-strong)',
                        textAlign: 'center',
                        color: 'var(--vx-text-muted)',
                        fontSize: '0.82rem',
                      }}
                    >
                      No {paymentMethod.toUpperCase()} receiving account has been configured by the
                      Admin yet. Please try another method.
                    </div>
                  );
                }

                const copyTarget =
                  !activeAcct
                    ? ''
                    : paymentMethod === 'crypto'
                      ? activeAcct.walletAddress
                      : activeAcct.accountId;
                const minCustomAmt = Number(selectedPkg.minAmountUsd || 0);
                const maxCustomAmt = Number(selectedPkg.maxAmountUsd || 0);
                const parsedCustomAmt = Number(customAmount);
                const isCustomAmountInvalid =
                  Boolean(selectedPkg.allowCustomAmount) &&
                  (customAmount === '' ||
                    !Number.isFinite(parsedCustomAmt) ||
                    parsedCustomAmt < minCustomAmt ||
                    parsedCustomAmt > maxCustomAmt);

                return (
                  <form
                    onSubmit={handlePurchase}
                    style={{ display: 'flex', flexDirection: 'column', gap: 11 }}
                  >
                    {selectedPkg.allowCustomAmount && (
                      <div className="vx-field">
                        <label className="vx-label" htmlFor="customPurchaseAmt">
                          Custom Investment Amount (USD){' '}
                          <span className="vx-label-optional">
                            Min ${minCustomAmt.toLocaleString()} – Max ${maxCustomAmt.toLocaleString()}
                          </span>
                        </label>
                        <input
                          id="customPurchaseAmt"
                          type="number"
                          min={minCustomAmt}
                          max={maxCustomAmt}
                          step="any"
                          className="vx-input no-icon"
                          style={
                            isCustomAmountInvalid
                              ? { borderColor: '#f87171', boxShadow: '0 0 0 1px rgba(248,113,113,0.35)' }
                              : undefined
                          }
                          value={customAmount}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') {
                              setCustomAmount('');
                            } else {
                              const num = Number(raw);
                              if (Number.isFinite(num) && num < 0) {
                                setCustomAmount(String(minCustomAmt));
                              } else if (Number.isFinite(num) && num > maxCustomAmt) {
                                setCustomAmount(String(maxCustomAmt));
                              } else {
                                setCustomAmount(raw);
                              }
                            }
                            if (modalError) setModalError('');
                          }}
                          onBlur={() => {
                            const num = Number(customAmount);
                            if (customAmount === '' || !Number.isFinite(num) || num < minCustomAmt) {
                              setCustomAmount(String(minCustomAmt));
                            } else if (num > maxCustomAmt) {
                              setCustomAmount(String(maxCustomAmt));
                            }
                          }}
                          required
                        />
                        {isCustomAmountInvalid && (
                          <div style={{ fontSize: '0.72rem', color: '#f87171', marginTop: 4 }}>
                            Amount must be between ${minCustomAmt.toLocaleString()} and $
                            {maxCustomAmt.toLocaleString()}.
                          </div>
                        )}
                      </div>
                    )}
                    {activeList.length > 1 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {activeList.map((acct, idx) => (
                          <button
                            key={acct.id}
                            type="button"
                            className={`vx-cat-pill ${idx === selectedAccountIdx ? 'is-active' : ''}`}
                            style={{ fontSize: '0.71rem', padding: '4px 10px' }}
                            onClick={() => setSelectedAccountIdx(idx)}
                          >
                            {paymentMethod === 'crypto'
                              ? `${acct.cryptoType} (${acct.network}) #${idx + 1}`
                              : `${acct.accountName} #${idx + 1}`}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Real-Time USDT -> PHP 5-Minute Rate Lock Banner */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '8px 11px',
                        borderRadius: 10,
                        background: isRateExpired
                          ? 'rgba(248, 113, 113, 0.1)'
                          : 'rgba(226, 193, 133, 0.08)',
                        border: isRateExpired
                          ? '1px solid rgba(248, 113, 113, 0.35)'
                          : '1px solid rgba(226, 193, 133, 0.25)',
                        fontSize: '0.73rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--vx-gold)' }}>
                          1 USDT = ₱{activeRatePhp.toFixed(2)}
                        </strong>
                        <span style={{ color: 'var(--vx-text-muted)', marginLeft: 6 }}>
                          ({rateLock?.loading ? 'Fetching live rate...' : rateLock?.source || 'Live'})
                        </span>
                      </div>
                      {isRateExpired ? (
                        <button
                          type="button"
                          className="vx-btn-ghost"
                          style={{ height: 26, padding: '0 10px', fontSize: '0.7rem', color: '#f87171' }}
                          onClick={() => lockLiveRate(selectedPkg.slug)}
                        >
                          Rate Expired • Lock New 5m Rate
                        </button>
                      ) : (
                        <span
                          style={{
                            color: 'var(--vx-success)',
                            fontWeight: 700,
                            fontFamily: 'ui-monospace, monospace',
                          }}
                        >
                          Locked {lockMin}:{lockSec}
                        </span>
                      )}
                    </div>

                    {isInstantGcash ? (
                      ttpayCheckout ? (
                        <div
                          className="vx-qr-box"
                          style={{
                            gap: 10,
                            padding: 16,
                            border: '1px solid rgba(52, 211, 153, 0.35)',
                            background: 'rgba(16, 185, 129, 0.06)',
                          }}
                        >
                          <div style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--vx-success)' }}>
                            {ttpayCheckout.status === 'pending'
                              ? 'Awaiting GCash Instant Payment Confirmation...'
                              : `Checkout ${ttpayCheckout.status.toUpperCase()}`}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--vx-text-muted)', textAlign: 'center' }}>
                            Order Ref: <strong style={{ color: 'var(--vx-text)' }}>{ttpayCheckout.outTradeNo}</strong>
                            <br />
                            Total Payable: <strong style={{ color: 'var(--vx-gold)' }}>₱{Number(ttpayCheckout.chargePhp || instantTotalPhp).toLocaleString()}</strong>
                          </div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', width: '100%' }}>
                            <a
                              href={ttpayCheckout.payUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="vx-btn-primary"
                              style={{ textDecoration: 'none', padding: '0 14px', height: 36, fontSize: '0.78rem' }}
                            >
                              Open GCash Checkout
                            </a>
                            <button
                              type="button"
                              className="vx-btn-ghost"
                              style={{ height: 36, fontSize: '0.76rem' }}
                              disabled={ttpayCheckout.checking}
                              onClick={() => verifyTtpayOrder(ttpayCheckout.outTradeNo, true)}
                            >
                              {ttpayCheckout.checking ? 'Verifying...' : 'Verify Payment Now'}
                            </button>
                          </div>
                          <div
                            style={{
                              width: '100%',
                              padding: '8px 10px',
                              borderRadius: 8,
                              background: 'rgba(56, 189, 248, 0.1)',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              color: '#bae6fd',
                              fontSize: '0.73rem',
                              fontWeight: 600,
                              textAlign: 'center',
                              lineHeight: 1.4,
                            }}
                          >
                            <strong>All PH Banks &amp; E-Wallets Accepted:</strong> You can scan the checkout QR code using <strong>GCash, Maya, GoTyme, BDO, BPI, UnionBank, Metrobank</strong>, or any QRPh-enabled bank/e-wallet app.
                          </div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)', textAlign: 'center' }}>
                            Auto-checking TTpay every 3 seconds. Day 1 activates automatically once payment is strictly verified.
                          </div>
                        </div>
                      ) : (
                        <>
                          <div
                            className="vx-qr-box"
                            style={{
                              gap: 8,
                              padding: 14,
                              border: '1px solid rgba(226, 193, 133, 0.3)',
                              background: 'rgba(226, 193, 133, 0.05)',
                            }}
                          >
                            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--vx-gold)' }}>
                              {instantLabel} Checkout (Real-Time Approval)
                            </div>
                            <div
                              style={{
                                width: '100%',
                                padding: '8px 10px',
                                borderRadius: 8,
                                background: 'rgba(56, 189, 248, 0.1)',
                                border: '1px solid rgba(56, 189, 248, 0.35)',
                                color: '#bae6fd',
                                fontSize: '0.73rem',
                                fontWeight: 600,
                                textAlign: 'center',
                                lineHeight: 1.4,
                              }}
                            >
                              <strong>Accepted for ALL Banks &amp; E-Wallets (QRPh):</strong> Not limited to GCash — scan the checkout QR with <strong>GCash, Maya, GoTyme, BDO, BPI, UnionBank, Metrobank</strong>, or any QRPh app.
                            </div>
                            <div
                              style={{
                                width: '100%',
                                display: 'grid',
                                gridTemplateColumns: '1fr auto',
                                gap: '6px 12px',
                                fontSize: '0.76rem',
                                marginTop: 4,
                              }}
                            >
                              <span style={{ color: 'var(--vx-text-muted)' }}>Package Amount ({totalUsd.toFixed(2)} USD):</span>
                              <strong>₱{totalPhp.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                              <span style={{ color: 'var(--vx-text-muted)' }}>Deposit Gateway Fee (+1.1%):</span>
                              <strong style={{ color: 'var(--vx-gold)' }}>+₱{instantFeePhp.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                              <span style={{ borderTop: '1px solid var(--vx-border)', paddingTop: 6, fontWeight: 700 }}>
                                Total Payable via {instantLabel}:
                              </span>
                              <strong style={{ borderTop: '1px solid var(--vx-border)', paddingTop: 6, color: 'var(--vx-success)', fontSize: '0.88rem' }}>
                                ₱{instantTotalPhp.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </strong>
                            </div>
                            <div style={{ fontSize: '0.71rem', color: 'var(--vx-text-muted)', textAlign: 'center', marginTop: 4 }}>
                              No receipt upload required. Your package activates automatically in real time once TTpay verifies your payment.
                            </div>
                          </div>

                          <div className="vx-field">
                            <label className="vx-label" htmlFor="instantRefInput">
                              Reference ID / Note <span className="vx-label-optional">(Optional)</span>
                            </label>
                            <input
                              id="instantRefInput"
                              type="text"
                              className="vx-input no-icon"
                              placeholder="Enter reference ID or note (auto-generated if blank)"
                              value={txid}
                              onChange={(e) => setTxid(e.target.value)}
                            />
                          </div>

                          {modalError && (
                            <div className="vx-alert is-error" role="alert">
                              <span>{modalError}</span>
                            </div>
                          )}

                          <button
                            type="submit"
                            className="vx-btn-primary"
                            disabled={submitting || isCustomAmountInvalid || isRateExpired || rateLock?.loading}
                          >
                            {submitting
                              ? 'Creating GCash Instant Checkout...'
                              : isRateExpired
                                ? 'Rate Lock Expired — Refresh Above'
                                : `Pay ₱${instantTotalPhp.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} via GCash Instant`}
                          </button>
                        </>
                      )
                    ) : (
                      <>
                        <div className="vx-qr-box">
                          <div
                            className="vx-qr-frame"
                            style={
                              paymentMethod !== 'crypto'
                                ? { width: '100%', maxWidth: 280, padding: 10 }
                                : undefined
                            }
                          >
                            {paymentMethod === 'crypto' ? (
                              <QRCodeSVG value={activeAcct.walletAddress} size={180} />
                            ) : (
                              <img
                                src={activeAcct.qrImage}
                                alt={activeAcct.accountName}
                                style={{
                                  width: '100%',
                                  maxWidth: 260,
                                  height: 'auto',
                                  maxHeight: 320,
                                  objectFit: 'contain',
                                  display: 'block',
                                  margin: '0 auto',
                                  borderRadius: 8,
                                }}
                              />
                            )}
                          </div>

                          {paymentMethod === 'crypto' ? (
                            <>
                              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--vx-gold)' }}>
                                {activeAcct.cryptoType} • {activeAcct.network} (${totalUsd.toFixed(2)})
                              </div>
                              <div className="vx-wallet-mono">{activeAcct.walletAddress}</div>
                            </>
                          ) : (
                            <>
                              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--vx-gold)' }}>
                                Total Due: ₱{totalPhp.toLocaleString()} (${totalUsd.toFixed(2)})
                              </div>
                              <div style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                                {activeAcct.accountName}
                              </div>
                              <div className="vx-wallet-mono">{activeAcct.accountId}</div>
                            </>
                          )}

                          <button
                            type="button"
                            className="vx-btn-ghost"
                            style={{ height: 32, fontSize: '0.76rem' }}
                            onClick={() => {
                              navigator.clipboard?.writeText(copyTarget);
                              setCopied(true);
                              setTimeout(() => setCopied(false), 1800);
                            }}
                          >
                            {copied ? <CheckCircle2 size={13} /> : <Copy size={13} />}
                            {copied
                              ? 'Copied!'
                              : paymentMethod === 'crypto'
                                ? 'Copy Wallet Address'
                                : 'Copy Account ID'}
                          </button>
                        </div>

                        <div className="vx-field">
                          <label className="vx-label" htmlFor="txidInput">
                            {paymentMethod === 'crypto'
                              ? 'Transaction Hash (TXID)'
                              : 'Reference / Trace Number'}
                          </label>
                          <input
                            id="txidInput"
                            type="text"
                            className="vx-input no-icon"
                            placeholder={
                              paymentMethod === 'crypto'
                                ? 'Paste your transaction hash'
                                : 'Enter payment reference number'
                            }
                            value={txid}
                            onChange={(e) => setTxid(e.target.value)}
                            required
                          />
                        </div>

                        <div className="vx-field">
                          <span className="vx-label">Receipt Photo</span>
                          <label className="vx-upload-box" htmlFor="receiptInput">
                            <input
                              id="receiptInput"
                              type="file"
                              accept="image/*"
                              style={{ display: 'none' }}
                              onChange={handleReceiptChange}
                            />
                            <div className="vx-upload-meta">
                              {receiptFile ? (
                                <img
                                  src={receiptFile.dataUrl}
                                  alt="Receipt preview"
                                  className="vx-upload-thumb"
                                />
                              ) : (
                                <Upload size={16} color="var(--vx-gold)" style={{ flexShrink: 0 }} />
                              )}
                              <span className="vx-upload-text">
                                {receiptFile ? receiptFile.name : 'Upload payment receipt screenshot (PNG/JPG)'}
                              </span>
                            </div>
                            {receiptFile && (
                              <button
                                type="button"
                                className="vx-icon-action"
                                style={{ width: 26, height: 26 }}
                                onClick={(ev) => {
                                  ev.preventDefault();
                                  setReceiptFile(null);
                                }}
                                aria-label="Remove receipt photo"
                              >
                                <X size={13} />
                              </button>
                            )}
                          </label>
                        </div>

                        {modalError && (
                          <div className="vx-alert is-error" role="alert">
                            <span>{modalError}</span>
                          </div>
                        )}

                        <button
                          type="submit"
                          className="vx-btn-primary"
                          disabled={submitting || isCustomAmountInvalid || isRateExpired || rateLock?.loading}
                        >
                          {submitting
                            ? t('packages.submittingProof')
                            : isRateExpired
                              ? 'Rate Lock Expired — Refresh Above'
                              : t('packages.submitProof')}
                        </button>
                      </>
                    )}
                  </form>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Post-Submit Deposit Processing Progress Prompt */}
      {submittedDepositPrompt && (() => {
        const elapsedSec = Math.max(
          0,
          (nowMs - new Date(submittedDepositPrompt.createdAt || Date.now()).getTime()) / 1000
        );
        const progressScore = Math.min(940, 180 + Math.floor(760 * (1 - Math.exp(-elapsedSec / 45))));
        const progressPct = Math.round((progressScore / 1000) * 100);
        return (
          <div
            className="vx-modal-backdrop"
            onClick={() => setSubmittedDepositPrompt(null)}
            role="dialog"
            aria-modal="true"
            aria-label={t('packages.depositProcessingTitle')}
          >
            <div
              className="vx-modal-card"
              style={{ maxWidth: 460, gridTemplateColumns: '1fr', padding: 24 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="vx-modal-head" style={{ marginBottom: 12 }}>
                <div>
                  <div className="vx-active-eyebrow" style={{ marginBottom: 4 }}>
                    <Clock size={13} /> {t('common.pendingApproval')} • {submittedDepositPrompt.uid}
                  </div>
                  <h3 style={{ margin: 0 }}>{t('packages.depositProcessingTitle')}</h3>
                </div>
                <button
                  type="button"
                  className="vx-icon-action"
                  onClick={() => setSubmittedDepositPrompt(null)}
                  aria-label={t('common.close')}
                >
                  <X size={16} />
                </button>
              </div>

              <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--vx-text-muted)', lineHeight: 1.5 }}>
                {t('packages.depositProcessingSub')}
              </p>

              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: 'rgba(14, 22, 36, 0.85)',
                  border: '1px solid rgba(226, 193, 133, 0.22)',
                  marginBottom: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                  <span style={{ color: 'var(--vx-text-muted)' }}>
                    {submittedDepositPrompt.packageName}
                  </span>
                  <strong style={{ color: 'var(--vx-gold)' }}>
                    ${Number(submittedDepositPrompt.amountUsd || 0).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.74rem',
                      marginBottom: 6,
                    }}
                  >
                    <span style={{ color: 'var(--vx-text-muted)' }}>
                      {t('packages.verificationProgress')}
                    </span>
                    <strong style={{ color: 'var(--vx-gold)', fontFamily: 'ui-monospace, monospace' }}>
                      {progressScore} / 1000
                    </strong>
                  </div>
                  <div className="vx-rate-bar-track" style={{ height: 7 }}>
                    <div
                      className="vx-rate-bar-fill"
                      style={{
                        width: `${progressPct}%`,
                        transition: 'width 0.8s ease',
                      }}
                    />
                  </div>
                </div>

                {submittedDepositPrompt.paymentReference && (
                  <div style={{ fontSize: '0.74rem', color: 'var(--vx-text-muted)' }}>
                    Ref / TXID:{' '}
                    <strong style={{ color: '#f8fafc', fontFamily: 'ui-monospace, monospace' }}>
                      {submittedDepositPrompt.paymentReference}
                    </strong>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="vx-btn-primary"
                onClick={() => setSubmittedDepositPrompt(null)}
              >
                {t('packages.backToPackages')}
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
