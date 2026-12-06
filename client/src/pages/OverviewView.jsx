import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  History,
  Layers,
  MoreHorizontal,
  MoreVertical,
  Plus,
  QrCode,
  Repeat,
  Shield,
  Sparkles,
  TrendingUp,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { US, JP, CN, KR, PH, IN, SG, GB } from 'country-flag-icons/react/3x2';
import './OverviewView.css';

const FLAG_BY_CODE = { US, JP, CN, KR, PH, IN, SG, GB };

function fmtUsd(val) {
  return `$${Number(val || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function OverviewView({ onNavigateTab }) {
  const currentUser = useMemo(() => {
    try {
      const raw = localStorage.getItem('vaultx_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const username = currentUser?.username || 'user';
  const fullName =
    [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(' ') ||
    username;

  const [hideBalance, setHideBalance] = useState(false);
  const [activityFilter, setActivityFilter] = useState('This week');
  const [forexRates, setForexRates] = useState([
    { pair: 'EUR/USD', price: 1.0842, change: '+0.18%' },
    { pair: 'GBP/USD', price: 1.2685, change: '+0.24%' },
    { pair: 'USD/JPY', price: 149.62, change: '-0.12%' },
    { pair: 'USD/CHF', price: 0.8814, change: '+0.09%' },
    { pair: 'AUD/USD', price: 0.6542, change: '+0.31%' },
    { pair: 'USD/CAD', price: 1.3588, change: '-0.07%' },
    { pair: 'NZD/USD', price: 0.6115, change: '+0.22%' },
    { pair: 'XAU/USD', price: 2348.50, change: '+0.45%' },
  ]);
  const [riskProjects, setRiskProjects] = useState([]);
  const [liveFeed, setLiveFeed] = useState(() => {
    const countries = [
      { code: 'US', name: 'USA' },
      { code: 'JP', name: 'Japan' },
      { code: 'CN', name: 'China' },
      { code: 'KR', name: 'South Korea' },
      { code: 'PH', name: 'Philippines' },
      { code: 'IN', name: 'India' },
    ];
    const items = [
      { title: 'VIP Trader', isWithdrawal: false, amount: 500 },
      { title: 'Withdrawal', isWithdrawal: true, amount: 185 },
      { title: 'VIP Pro', isWithdrawal: false, amount: 1000 },
      { title: 'Trading Yield', isWithdrawal: false, amount: 145 },
    ];
    return items.map((it, i) => ({
      id: `init-${i}`,
      title: it.title,
      isWithdrawal: it.isWithdrawal,
      sub: `*****${String(100000 + Math.floor(Math.random() * 899999))}`,
      countryCode: countries[i % countries.length].code,
      country: countries[i % countries.length].name,
      date: 'Just now',
      amount: `${it.isWithdrawal ? '-' : '+'}${fmtUsd(it.amount)}`,
    }));
  });

  useEffect(() => {
    const countries = [
      { code: 'US', name: 'USA' },
      { code: 'US', name: 'USA' },
      { code: 'JP', name: 'Japan' },
      { code: 'JP', name: 'Japan' },
      { code: 'CN', name: 'China' },
      { code: 'CN', name: 'China' },
      { code: 'KR', name: 'South Korea' },
      { code: 'KR', name: 'South Korea' },
      { code: 'PH', name: 'Philippines' },
      { code: 'PH', name: 'Philippines' },
      { code: 'IN', name: 'India' },
      { code: 'IN', name: 'India' },
      { code: 'SG', name: 'Singapore' },
      { code: 'GB', name: 'UK' },
    ];
    const events = [
      { title: 'VIP Starter', isWithdrawal: false },
      { title: 'VIP Builder', isWithdrawal: false },
      { title: 'VIP Trader', isWithdrawal: false },
      { title: 'VIP Pro', isWithdrawal: false },
      { title: 'Trading Yield', isWithdrawal: false },
      { title: 'Network Bonus', isWithdrawal: false },
      { title: 'Withdrawal', isWithdrawal: true },
      { title: 'Withdrawal', isWithdrawal: true },
    ];
    const amounts = [50, 75, 100, 145, 250, 320, 500, 750, 1000, 1500, 2500, 3000];
    const timer = setInterval(() => {
      const ev = events[Math.floor(Math.random() * events.length)];
      const c = countries[Math.floor(Math.random() * countries.length)];
      const amt = amounts[Math.floor(Math.random() * amounts.length)];
      const next = {
        id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: ev.title,
        isWithdrawal: ev.isWithdrawal,
        sub: `*****${String(100000 + Math.floor(Math.random() * 899999))}`,
        countryCode: c.code,
        country: c.name,
        date: 'Just now',
        amount: `${ev.isWithdrawal ? '-' : '+'}${fmtUsd(amt)}`,
      };
      setLiveFeed((prev) => [next, ...prev.slice(0, 3)]);
    }, 2000);
    return () => clearInterval(timer);
  }, []);
  const [portfolio, setPortfolio] = useState({
    legacyBalanceUsd: 0,
    tradingRewardsUsd: 0,
    networkBonusUsd: 0,
    totalEarnedUsd: 0,
    verifiedAvailableUsd: 0,
    packages: [],
  });
  const [network, setNetwork] = useState({
    teamSize: 0,
    directInvites: 0,
    totalBonusUsd: 0,
  });

  const loadAll = useCallback(async () => {
    try {
      const [pRes, nRes] = await Promise.all([
        fetch(`/api/packages/portfolio?username=${encodeURIComponent(username)}`),
        fetch(`/api/referrals/network?username=${encodeURIComponent(username)}`),
      ]);
      if (pRes.ok) setPortfolio(await pRes.json());
      if (nRes.ok) setNetwork(await nRes.json());
    } catch (err) {
      console.error('Overview load error:', err);
    }
  }, [username]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    fetch('/api/market/projects')
      .then((r) => (r.ok ? r.json() : { projects: [] }))
      .then((d) => setRiskProjects(d.projects || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      setForexRates((prev) =>
        prev.map((fx) => {
          const delta = (Math.random() - 0.48) * (fx.pair.includes('JPY') || fx.pair.includes('XAU') ? 0.15 : 0.0008);
          const nextPrice = Math.max(0.01, fx.price + delta);
          const decimals = fx.pair.includes('JPY') || fx.pair.includes('XAU') ? 2 : 4;
          return { ...fx, price: Number(nextPrice.toFixed(decimals)) };
        })
      );
    }, 2500);
    return () => clearInterval(t);
  }, []);

  const activePackages = useMemo(
    () => (portfolio.packages || []).filter((p) => p.status === 'active'),
    [portfolio.packages]
  );

  const totalCapitalUsd = useMemo(
    () => activePackages.reduce((sum, p) => sum + Number(p.amountUsd || 0), 0),
    [activePackages]
  );

  const availableUsd = Number(portfolio.verifiedAvailableUsd || 0);
  const totalEarnedUsd = Number(portfolio.totalEarnedUsd || 0);
  const networkBonusUsd = Number(portfolio.networkBonusUsd || 0);

  const primaryPkg = activePackages[0] || portfolio.packages?.[0] || null;
  const paddedId = String(currentUser?.id || 1).padStart(12, '0');
  const vipCardId = `VIP-${paddedId.slice(0, 4)}-${paddedId.slice(4, 8)}-${paddedId.slice(8, 12)}`;

  const quickActions = [
    { label: 'Packages', icon: Layers, tab: 'packages' },
    { label: 'Portfolio', icon: Wallet, tab: 'portfolio' },
    { label: 'Top up', icon: Plus, tab: 'packages' },
    { label: 'Partner', icon: UserPlus, tab: 'referrals' },
    { label: 'Trading', icon: TrendingUp, tab: 'trading' },
    { label: 'Withdraw', icon: ArrowUpRight, tab: 'withdrawals' },
    { label: 'Security', icon: Shield, tab: 'security' },
    { label: 'More', icon: MoreHorizontal, tab: 'achievements' },
  ];

  const recentItems = liveFeed;

  return (
    <div className="fn-overview">
      {/* Sub-header */}
      <div className="fn-subheader">
        <h1 className="fn-title">Overview</h1>
        <div className="fn-subheader-actions">
          <button type="button" className="fn-pill-btn">
            <Calendar size={14} />
            <span>Last 30 days</span>
          </button>
          <button
            type="button"
            className="fn-pill-btn fn-pill-btn--solid"
            onClick={() => onNavigateTab?.('transactions')}
          >
            <Download size={14} />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Row 1: 3-Column KPI Cards */}
      <div className="fn-kpi-grid">
        <div className="fn-card fn-kpi-card">
          <div className="fn-kpi-head">
            <span className="fn-kpi-label">Active Capital</span>
            <button type="button" className="fn-icon-dots" aria-label="Options">
              <MoreVertical size={15} />
            </button>
          </div>
          <div className="fn-kpi-body">
            <span className="fn-kpi-value">{fmtUsd(totalCapitalUsd)}</span>
            <span className="fn-trend fn-trend--up">
              <span className="fn-trend-dot">
                <ArrowUpRight size={12} />
              </span>
              {`${(activePackages.length > 0
                ? activePackages.reduce((s, p) => s + Number(p.currentRate || 0), 0) / activePackages.length
                : 0
              ).toFixed(1)}%`}
            </span>
          </div>
        </div>

        <div className="fn-card fn-kpi-card">
          <div className="fn-kpi-head">
            <span className="fn-kpi-label">Total Earned</span>
            <button type="button" className="fn-icon-dots" aria-label="Options">
              <MoreVertical size={15} />
            </button>
          </div>
          <div className="fn-kpi-body">
            <span className="fn-kpi-value">{fmtUsd(totalEarnedUsd)}</span>
            <span className="fn-trend fn-trend--up">
              <span className="fn-trend-dot">
                <ArrowUpRight size={12} />
              </span>
              {`${(totalCapitalUsd > 0 ? (totalEarnedUsd / totalCapitalUsd) * 100 : 0).toFixed(1)}%`}
            </span>
          </div>
        </div>

        <div className="fn-card fn-kpi-card">
          <div className="fn-kpi-head">
            <span className="fn-kpi-label">Network Bonus</span>
            <button type="button" className="fn-icon-dots" aria-label="Options">
              <MoreVertical size={15} />
            </button>
          </div>
          <div className="fn-kpi-body">
            <span className="fn-kpi-value">{fmtUsd(networkBonusUsd)}</span>
            <span className="fn-trend fn-trend--up">
              <span className="fn-trend-dot">
                <ArrowUpRight size={12} />
              </span>
              {network.teamSize || 0} team
            </span>
          </div>
        </div>
      </div>

      {/* Row 1b: Real-Time Forex Market Horizontal Carousel */}
      <div className="fn-forex-marquee" aria-label="Live Forex Market">
        <div className="fn-forex-track">
          {[...forexRates, ...forexRates].map((fx, i) => (
            <div key={`${fx.pair}-${i}`} className="fn-forex-chip">
              <span className="fn-forex-pair">{fx.pair}</span>
              <strong className="fn-forex-price">{fx.price}</strong>
              <span className={`fn-forex-chg ${fx.change.startsWith('-') ? 'is-down' : 'is-up'}`}>
                {fx.change}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Row 1c: Grouped Risk Projects Carousel (Low / Medium / High) */}
      <div className="fn-risk-groups">
        {[
          { key: 'low', label: 'Low Risk' },
          { key: 'medium', label: 'Medium Risk' },
          { key: 'high', label: 'High Risk' },
        ].map((grp) => {
          const items = riskProjects.filter((p) => p.riskLevel === grp.key);
          return (
            <div key={grp.key} className="fn-card fn-risk-group-card">
              <div className="fn-risk-group-head">
                <span>{grp.label}</span>
                <small>{items.length} projects</small>
              </div>
              {items.length === 0 ? (
                <div className="fn-risk-empty">No projects added yet</div>
              ) : (
                <div
                  className="fn-risk-carousel"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: 14,
                  }}
                >
                  {items.map((p) => {
                    const accent =
                      grp.key === 'low'
                        ? { border: 'rgba(52, 211, 153, 0.3)', bg: 'rgba(52, 211, 153, 0.10)', text: '#34d399' }
                        : grp.key === 'high'
                          ? { border: 'rgba(248, 113, 113, 0.3)', bg: 'rgba(248, 113, 113, 0.10)', text: '#f87171' }
                          : { border: 'rgba(175, 254, 4, 0.28)', bg: 'rgba(175, 254, 4, 0.10)', text: '#AFFE04' };
                    return (
                      <a
                        key={p.id}
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="fn-risk-item"
                        title={p.url}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 16,
                          padding: '18px 20px',
                          minHeight: 165,
                          borderRadius: 18,
                          background: `radial-gradient(circle at top right, ${accent.bg}, rgba(255,255,255,0.02) 65%)`,
                          border: `1px solid ${accent.border}`,
                          width: '100%',
                          textDecoration: 'none',
                          boxShadow: '0 10px 28px rgba(0,0,0,0.28)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                          <img
                            src={p.logoPath}
                            alt={p.name || grp.label}
                            style={{
                              width: 56,
                              height: 56,
                              borderRadius: 14,
                              objectFit: 'cover',
                              flexShrink: 0,
                              border: `1px solid ${accent.border}`,
                              boxShadow: `0 6px 18px ${accent.bg}`,
                            }}
                          />
                          <span
                            style={{
                              fontSize: '0.66rem',
                              fontWeight: 800,
                              letterSpacing: '0.07em',
                              textTransform: 'uppercase',
                              color: accent.text,
                              background: accent.bg,
                              border: `1px solid ${accent.border}`,
                              padding: '4px 10px',
                              borderRadius: 999,
                            }}
                          >
                            {grp.label}
                          </span>
                        </div>

                        <div>
                          <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#fff', lineHeight: 1.25 }}>
                            {p.name || 'Open Project'}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--vx-text-muted)', marginTop: 4 }}>
                            Featured Partner • Verified Ecosystem
                          </div>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            paddingTop: 12,
                            borderTop: '1px solid rgba(255,255,255,0.07)',
                          }}
                        >
                          <span style={{ fontSize: '0.72rem', color: 'var(--vx-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '58%' }}>
                            {String(p.url || '').replace(/^https?:\/\//, '')}
                          </span>
                          <span
                            style={{
                              fontSize: '0.76rem',
                              fontWeight: 800,
                              color: '#090d08',
                              background: accent.text,
                              padding: '6px 12px',
                              borderRadius: 999,
                              flexShrink: 0,
                            }}
                          >
                            Explore →
                          </span>
                        </div>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Row 2: My Card + All Activity | Available Balance */}
      <div className="fn-mid-grid">
        <div className="fn-card fn-card-activity-combo">
          {/* Left: My Card */}
          <div className="fn-mycard-col">
            <div className="fn-block-head">
              <span className="fn-block-title">My Card</span>
              <button
                type="button"
                className="fn-plus-btn"
                onClick={() => onNavigateTab?.('packages')}
                title="Add Package"
              >
                <Plus size={15} />
              </button>
            </div>
            <div className="fn-vip-card">
              <div className="fn-vip-card-top">
                <div className="fn-chip" />
                <span className="fn-card-brand">VIP</span>
              </div>
              <div className="fn-card-number">{vipCardId}</div>
              <div className="fn-card-bottom">
                <span className="fn-card-holder" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span>{fullName}</span>
                  <small style={{ color: 'var(--vx-text-muted)', fontSize: 10.5 }}>@{username}</small>
                </span>
                <div className="fn-card-meta">
                  <div>
                    <small>Active</small>
                    <span>{activePackages.length} Pkg</span>
                  </div>
                  <div>
                    <small>Rate</small>
                    <span>{primaryPkg ? `${Number(primaryPkg.currentRate || 0).toFixed(2)}%` : '2.00%'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: All Activity */}
          <div className="fn-actions-col">
            <div className="fn-block-head">
              <span className="fn-block-title">All Activity</span>
              <button
                type="button"
                className="fn-edit-pill"
                onClick={() => onNavigateTab?.('security')}
              >
                Edit
              </button>
            </div>
            <div className="fn-actions-grid">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.label}
                    type="button"
                    className="fn-action-item"
                    onClick={() => onNavigateTab?.(act.tab)}
                  >
                    <span className="fn-action-circle">
                      <Icon size={16} />
                    </span>
                    <span className="fn-action-label">{act.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Available Balance with Ambient Green Glow */}
        <div className="fn-card fn-balance-card">
          <div className="fn-balance-top">
            <div className="fn-balance-label-row">
              <span>Available Balance</span>
              <button
                type="button"
                className="fn-eye-btn"
                onClick={() => setHideBalance((v) => !v)}
                aria-label="Toggle balance visibility"
              >
                {hideBalance ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <div className="fn-currency-pill">
              <span className="fn-currency-dot" />
              <span>US Dollar</span>
            </div>
          </div>

          <div className="fn-balance-amount">
            {hideBalance ? '••••••••' : fmtUsd(availableUsd)}
          </div>

          <div className="fn-balance-actions">
            <button
              type="button"
              className="fn-bal-btn"
              onClick={() => onNavigateTab?.('withdrawals')}
            >
              <ArrowUpRight size={15} />
              <span>Withdraw</span>
            </button>
            <button
              type="button"
              className="fn-bal-btn"
              onClick={() => onNavigateTab?.('transactions')}
            >
              <History size={15} />
              <span>History</span>
            </button>
            <button
              type="button"
              className="fn-bal-more"
              onClick={() => onNavigateTab?.('portfolio')}
              aria-label="More"
            >
              <MoreVertical size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Row 3: Cashflow Chart | Recent Activity */}
      <div className="fn-bottom-grid">
        <div className="fn-card fn-cashflow-card">
          <div className="fn-cashflow-head">
            <div>
              <span className="fn-block-title">Cashflow</span>
              <div className="fn-cashflow-amount">{fmtUsd(totalEarnedUsd)}</div>
            </div>
            <div className="fn-cashflow-meta">
              <span className="fn-cashflow-date">
                {new Date().toLocaleDateString('en-US', {
                  weekday: 'short',
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
              <span className="fn-cashflow-pct">+2.1%</span>
            </div>
          </div>

          <div className="fn-chart-wrap">
            {(() => {
              const now = new Date();
              const months = Array.from({ length: 9 }, (_, i) => {
                const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
                return d.toLocaleString('en-US', { month: 'short' });
              });
              const maxCap = Math.max(100, totalCapitalUsd * 1.4, totalEarnedUsd * 1.4);
              const step = Math.ceil(maxCap / 4 / 10) * 10 || 25;
              const topVal = step * 4;
              const fmtAxis = (v) => (v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `$${v}`);
              const toY = (val) => Math.max(24, Math.min(168, 168 - (val / topVal) * 140));

              const capPts = Array.from({ length: 6 }, (_, i) => {
                const x = 44 + i * 61;
                const ratio = totalCapitalUsd > 0 ? (i + 1) / 6 : 0;
                return [x, Math.round(toY(totalCapitalUsd * ratio))];
              });
              const earnPts = Array.from({ length: 6 }, (_, i) => {
                const x = 44 + i * 61;
                const ratio = totalEarnedUsd > 0 ? Math.pow((i + 1) / 6, 1.3) : 0;
                return [x, Math.round(toY(totalEarnedUsd * ratio))];
              });
              const projPts = Array.from({ length: 4 }, (_, i) => {
                const x = 349 + i * 65;
                const projVal = totalCapitalUsd * (1 + i * 0.08);
                return [x, Math.round(toY(projVal))];
              });

              const capLine = capPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]} ${p[1]}`).join(' ');
              const capArea = `${capLine} L${capPts[5][0]} 170 L44 170 Z`;
              const earnLine = earnPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]} ${p[1]}`).join(' ');
              const projLine = projPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]} ${p[1]}`).join(' ');

              return (
                <svg viewBox="0 0 560 190" className="fn-chart-svg" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="fnAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#AFFE04" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#AFFE04" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[4, 3, 2, 1, 0].map((mult, idx) => (
                    <text key={mult} x="8" y={32 + idx * 35} className="fn-axis-text">
                      {fmtAxis(step * mult)}
                    </text>
                  ))}

                  <path d={capArea} fill="url(#fnAreaGrad)" />
                  <path
                    d={capLine}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={projLine}
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  <path
                    d={earnLine}
                    fill="none"
                    stroke="#AFFE04"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <line
                    x1="349"
                    y1="20"
                    x2="349"
                    y2="168"
                    stroke="#34d399"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                  <circle cx="349" cy={earnPts[5][1]} r="4.5" fill="#AFFE04" />

                  {months.map((m, i) => (
                    <text key={`${m}-${i}`} x={52 + i * 58} y="186" className="fn-axis-text">
                      {m}
                    </text>
                  ))}
                </svg>
              );
            })()}
          </div>
        </div>

        <div className="fn-card fn-recent-card">
          <div className="fn-block-head">
            <span className="fn-block-title">Recent Activity</span>
            <button
              type="button"
              className="fn-edit-pill"
              onClick={() =>
                setActivityFilter((f) => (f === 'This week' ? 'This month' : 'This week'))
              }
            >
              {activityFilter} ⌄
            </button>
          </div>

          <div className="fn-recent-list">
            {recentItems.map((item) => (
              <div
                key={item.id}
                className="fn-recent-row fn-recent-row--enter"
                onClick={() => onNavigateTab?.('transactions')}
              >
                <div
                  className="fn-recent-icon"
                  style={item.isWithdrawal ? { color: '#f87171', background: 'rgba(248, 113, 113, 0.12)' } : undefined}
                >
                  {item.isWithdrawal ? <ArrowUpRight size={16} /> : <ArrowDownLeft size={16} />}
                </div>
                <div className="fn-recent-info">
                  <span className="fn-recent-title">{item.title}</span>
                  <span className="fn-recent-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    {item.sub} •
                    {(() => {
                      const FlagIcon = FLAG_BY_CODE[item.countryCode];
                      return FlagIcon ? (
                        <FlagIcon style={{ width: 15, height: 11, borderRadius: 2, flexShrink: 0 }} />
                      ) : null;
                    })()}
                    {item.country}
                  </span>
                </div>
                <span className="fn-recent-date">{item.date}</span>
                <span
                  className="fn-recent-amt"
                  style={{ color: item.isWithdrawal ? '#f87171' : '#affe04' }}
                >
                  {item.amount}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
