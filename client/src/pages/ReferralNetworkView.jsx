import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Copy,
  Filter,
  Layers,
  Link2,
  MousePointerClick,
  Percent,
  QrCode,
  Share2,
  TrendingUp,
  User,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import './ReferralNetworkView.css';

const TEN_LEVELS = [
  { level: 1, pct: 5 },
  { level: 2, pct: 3 },
  { level: 3, pct: 2 },
  { level: 4, pct: 1 },
  { level: 5, pct: 1 },
  { level: 6, pct: 1 },
  { level: 7, pct: 0.5 },
  { level: 8, pct: 0.5 },
  { level: 9, pct: 0.5 },
  { level: 10, pct: 0.5 },
];

function normalizeLevels(apiLevels = []) {
  const byLevel = new Map((apiLevels || []).map((l) => [Number(l.level), l]));
  return TEN_LEVELS.map((tier) => {
    const match = byLevel.get(tier.level);
    return {
      level: tier.level,
      pct: tier.pct,
      count: Number(match?.count || 0),
      earnedUsd: Number(match?.earnedUsd || 0),
      members: Array.isArray(match?.members) ? match.members : [],
    };
  });
}

export default function ReferralNetworkView({ onNavigateTab }) {
  const currentUser = useMemo(() => {
    try {
      const raw = localStorage.getItem('vaultx_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const username = currentUser?.username || 'user';
  const [data, setData] = useState({
    username,
    referralCode: currentUser?.referralCode || username,
    directInvites: 0,
    totalTeam: 0,
    weeklyGrowth: 0,
    monthlyGrowth: 0,
    linkClicks: 0,
    conversionRate: 0,
    totalReferralEarnedUsd: 0,
    withdrawableReferralUsd: 0,
    totalWithdrawnReferralUsd: 0,
    levels: normalizeLevels([]),
    feed: [],
  });

  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const loadNetwork = useCallback(async () => {
    try {
      const res = await fetch(`/api/referrals/network?username=${encodeURIComponent(username)}`);
      if (!res.ok) return;
      const json = await res.json();
      setData((prev) => ({
        ...prev,
        ...json,
        levels: normalizeLevels(json.levels),
      }));
    } catch (err) {
      console.error('Referral network load error:', err);
    }
  }, [username]);

  useEffect(() => {
    loadNetwork();
  }, [loadNetwork]);

  const referralUrl = `${window.location.origin}/register?ref=${encodeURIComponent(username)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join VIP Holdings',
          text: 'Join my VIP Holdings partner network',
          url: referralUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    handleCopy();
  };

  const maxLevelCount = Math.max(1, ...data.levels.map((l) => l.count || 0));

  return (
    <div className="ph-ref-page">
      {/* Row 1: Two Separate Top Cards (Invite Hero | 10-Level Activation Bonus) */}
      <div className="ph-top-grid">
        <section className="ph-card ph-invite-card">
          <span className="ph-eyebrow">REFERRAL NETWORK</span>
          <div className="ph-invite-title-row">
            <h1>Invite &amp; Grow Your Network</h1>
            <span className="ph-user-pill">@{data.username || username}</span>
          </div>

          <div className="ph-invite-bar">
            <div className="ph-link-input">
              <Link2 size={14} />
              <span>{referralUrl}</span>
            </div>
            <button type="button" className="ph-btn-neon" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button type="button" className="ph-btn-ghost" onClick={handleShare}>
              <Share2 size={14} />
              <span>Share Link</span>
            </button>
            <button type="button" className="ph-btn-ghost" onClick={() => setShowQr(true)}>
              <QrCode size={14} />
              <span>Show QR</span>
            </button>
          </div>
        </section>

        <section className="ph-card ph-bonus-card">
          <div className="ph-card-head">
            <span className="ph-eyebrow ph-eyebrow--neon">
              <Zap size={13} /> ONE-TIME ACTIVATION BONUS
            </span>
            <span className="ph-muted-tag">Per Package (10 Levels)</span>
          </div>
          <div className="ph-bonus-grid">
            {data.levels.map((lvl) => (
              <div
                key={lvl.level}
                className={`ph-bonus-tile ${lvl.level === 1 ? 'is-primary' : ''}`}
              >
                <small>{lvl.level === 1 ? 'Direct L1' : `Level ${lvl.level}`}</small>
                <strong>{lvl.pct}%</strong>
                <span>+${Number(lvl.earnedUsd || 0).toFixed(2)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Row 2: 4 Equal KPI Cards */}
      <div className="ph-kpi-grid">
        <div className="ph-card ph-kpi-card">
          <div className="ph-kpi-top">
            <span className="ph-kpi-icon">
              <Users size={15} />
            </span>
            <span className="ph-kpi-label">Direct Invites</span>
            <span className="ph-kpi-pill">+{data.weeklyGrowth || 0} this week</span>
          </div>
          <div className="ph-kpi-val ph-kpi-val--neon">{data.directInvites || 0}</div>
          <svg className="ph-sparkline" viewBox="0 0 120 18" preserveAspectRatio="none">
            <path d="M2 14 Q28 12, 48 10 T92 12 T118 8" fill="none" stroke="#affe04" strokeWidth="1.5" opacity="0.65" />
          </svg>
        </div>

        <div className="ph-card ph-kpi-card">
          <div className="ph-kpi-top">
            <span className="ph-kpi-icon">
              <Layers size={15} />
            </span>
            <span className="ph-kpi-label">Total Team (L1–L10)</span>
            <span className="ph-kpi-pill">+{data.monthlyGrowth || 0} this month</span>
          </div>
          <div className="ph-kpi-val ph-kpi-val--neon">{data.totalTeam || 0}</div>
          <svg className="ph-sparkline" viewBox="0 0 120 18" preserveAspectRatio="none">
            <path d="M2 13 Q32 15, 58 9 T98 11 T118 7" fill="none" stroke="#affe04" strokeWidth="1.5" opacity="0.65" />
          </svg>
        </div>

        <div className="ph-card ph-kpi-card">
          <div className="ph-kpi-top">
            <span className="ph-kpi-icon">
              <Award size={15} />
            </span>
            <span className="ph-kpi-label">Withdrawable Referral</span>
            <button
              type="button"
              className="ph-link-btn"
              onClick={() => onNavigateTab?.('withdrawals')}
            >
              Withdraw →
            </button>
          </div>
          <div className="ph-kpi-val ph-kpi-val--neon">
            ${Number(data.withdrawableReferralUsd || 0).toFixed(2)}
          </div>
          <div className="ph-kpi-sub">
            Total Earned: ${Number(data.totalReferralEarnedUsd || 0).toFixed(2)}
          </div>
        </div>

        <div className="ph-card ph-kpi-card">
          <div className="ph-kpi-top">
            <span className="ph-kpi-icon">
              <TrendingUp size={15} />
            </span>
            <span className="ph-kpi-label">Total Withdrawn</span>
            <span className="ph-kpi-pill">{Number(data.conversionRate || 0)}% conv.</span>
          </div>
          <div className="ph-kpi-val">
            ${Number(data.totalWithdrawnReferralUsd || 0).toFixed(2)}
          </div>
          <div className="ph-kpi-sub">Referral payouts claimed</div>
        </div>
      </div>

      {/* Row 3: Conversion Funnel | 10-Level Network Structure */}
      <div className="ph-bottom-grid">
        <section className="ph-card ph-funnel-card">
          <div className="ph-card-head">
            <span className="ph-eyebrow ph-eyebrow--neon">
              <Filter size={13} /> CONVERSION FUNNEL
            </span>
          </div>

          <div className="ph-funnel-body">
            {/* 3-Tier Neon Green SVG Funnel */}
            <svg className="ph-funnel-svg" viewBox="0 0 120 100" aria-hidden="true">
              <polygon points="8,6 112,6 98,32 22,32" fill="#affe04" />
              <polygon points="24,37 96,37 82,63 38,63" fill="#7bb800" />
              <polygon points="40,68 80,68 68,94 52,94" fill="#466900" />
            </svg>

            <div className="ph-funnel-stats">
              <div className="ph-funnel-row">
                <span className="ph-funnel-lbl">
                  <MousePointerClick size={14} /> Link Clicks
                </span>
                <strong>{data.linkClicks || 0}</strong>
              </div>
              <div className="ph-funnel-row">
                <span className="ph-funnel-lbl">
                  <UserPlus size={14} /> Registrations
                </span>
                <strong>{data.directInvites || 0}</strong>
              </div>
              <div className="ph-funnel-row">
                <span className="ph-funnel-lbl">
                  <Percent size={14} /> Conv. Rate
                </span>
                <strong className="is-neon">{Number(data.conversionRate || 0)}%</strong>
              </div>
            </div>
          </div>

          <div className="ph-funnel-footer">
            <div>
              <Calendar size={13} />
              <span>Weekly Growth</span>
              <strong className="is-neon">+{data.weeklyGrowth || 0}</strong>
            </div>
            <span className="ph-divider" />
            <div>
              <Calendar size={13} />
              <span>Monthly Growth</span>
              <strong className="is-neon">+{data.monthlyGrowth || 0}</strong>
            </div>
          </div>
        </section>

        <section className="ph-card ph-structure-card">
          <div className="ph-card-head">
            <span className="ph-eyebrow ph-eyebrow--neon">
              <Layers size={13} /> 10-LEVEL NETWORK STRUCTURE
            </span>
          </div>

          <div className="ph-structure-body">
            {/* Mini Network Tree Visual */}
            <div className="ph-mini-tree">
              <div className="ph-tree-root-circle">
                <User size={18} />
              </div>
              <div className="ph-tree-root-pill">@{data.username || username}</div>
              <div className="ph-tree-stem" />
              <div className="ph-tree-branch-bar" />
              <div className="ph-tree-nodes">
                <div className="ph-tree-node">
                  <small>L1</small>
                  <strong>5%</strong>
                </div>
                <div className="ph-tree-node">
                  <small>L2</small>
                  <strong>3%</strong>
                </div>
                <div className="ph-tree-node">
                  <small>L3</small>
                  <strong>2%</strong>
                </div>
                <div className="ph-tree-node">
                  <small>L4–10</small>
                  <strong>1%–.5%</strong>
                </div>
              </div>
            </div>

            {/* 10-Level Progress Bars */}
            <div className="ph-level-bars">
              {data.levels.map((lvl) => {
                const widthPct = Math.max(4, Math.round(((lvl.count || 0) / maxLevelCount) * 100));
                return (
                  <div key={lvl.level} className="ph-level-row">
                    <span className="ph-level-name">
                      Level {lvl.level} <em className="is-neon">({lvl.pct}%)</em>
                    </span>
                    <span className="ph-level-cnt">{lvl.count || 0}</span>
                    <div className="ph-level-track">
                      <div className="ph-level-fill" style={{ width: `${widthPct}%` }} />
                    </div>
                    <span className="ph-level-amt">
                      +${Number(lvl.earnedUsd || 0).toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Row 4: Live Earnings & Network Feed */}
      <section className="ph-card ph-feed-card">
        <div className="ph-card-head">
          <span className="ph-eyebrow ph-eyebrow--neon">LIVE EARNINGS &amp; NETWORK FEED</span>
          <span className="ph-realtime-badge">Real-Time</span>
        </div>
        {data.feed && data.feed.length > 0 ? (
          <div className="ph-feed-list">
            {data.feed.map((ev) => (
              <div key={ev.id} className="ph-feed-row">
                <div>
                  <strong>{ev.title}</strong>
                  <small>{ev.subtitle}</small>
                </div>
                <span className="is-neon">
                  {ev.amountUsd > 0 ? `+$${Number(ev.amountUsd).toFixed(2)}` : ev.badge}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="ph-empty-text">
            Share your referral link above. New member joins and one-time package activation bonuses
            (10-Level: 5% down to 0.5%) will appear here live.
          </p>
        )}
      </section>

      {/* Row 5: My Organization (10 Levels) */}
      <section className="ph-card ph-org-card">
        <div className="ph-org-header">
          <div>
            <span className="ph-eyebrow ph-eyebrow--neon">
              <Users size={13} /> MY ORGANIZATION
            </span>
            <h2 className="ph-org-title">Direct Referrals ({data.directInvites || 0})</h2>
            <p className="ph-empty-text" style={{ marginTop: 4 }}>
              {(data.directInvites || 0) === 0
                ? 'No direct referrals yet. Share your referral link to build your Level 1 team.'
                : `Showing all ${data.totalTeam || 0} members across your 10-level organization.`}
            </p>
          </div>
          <div className="ph-org-summary-box">
            <div>
              <small>Direct Referrals</small>
              <strong className="is-neon">{data.directInvites || 0}</strong>
            </div>
            <span className="ph-org-summary-div" />
            <div>
              <small>Total Team</small>
              <strong className="is-neon">{data.totalTeam || 0}</strong>
            </div>
          </div>
        </div>

        {/* 10-Node Horizontal Tree Bar */}
        <div className="ph-org-tree-strip">
          <div className="ph-org-tree-line" />
          <div className="ph-org-tree-nodes">
            {data.levels.map((lvl) => (
              <div key={lvl.level} className="ph-org-tree-item">
                <span className="ph-org-tree-stem" />
                <span className="ph-org-tree-circle">{lvl.level}</span>
                <span className="ph-org-tree-pill">
                  Level {lvl.level} ({lvl.count || 0})
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 2-Column Level Rows (L1-L5 left, L6-L10 right) */}
        <div className="ph-org-cols">
          {[data.levels.slice(0, 5), data.levels.slice(5, 10)].map((col, colIdx) => (
            <div key={colIdx} className="ph-org-col">
              {col.map((lvl) => (
                <div key={lvl.level} className="ph-org-row">
                  <div className="ph-org-row-left">
                    <span className="ph-org-badge">L{lvl.level}</span>
                    <span className="ph-org-row-div" />
                    <strong>
                      Level {lvl.level} ({lvl.count || 0})
                    </strong>
                  </div>
                  <div className="ph-org-row-right">
                    {lvl.members && lvl.members.length > 0 ? (
                      <div className="ph-org-members">
                        {lvl.members.slice(0, 3).map((m) => (
                          <span key={m.username} className="ph-org-member-pill">
                            @{m.username}
                          </span>
                        ))}
                        {lvl.members.length > 3 && (
                          <small>+{lvl.members.length - 3} more</small>
                        )}
                      </div>
                    ) : (
                      <span className="ph-org-empty-inline">
                        <span className="ph-org-dot" /> No members yet.
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* QR Modal */}
      {showQr && (
        <div className="ph-qr-backdrop" onClick={() => setShowQr(false)}>
          <div className="ph-qr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ph-qr-head">
              <strong>Referral QR Code</strong>
              <button type="button" onClick={() => setShowQr(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="ph-qr-box">
              <QRCodeSVG value={referralUrl} size={180} bgColor="#ffffff" fgColor="#111111" />
            </div>
            <p className="ph-qr-url">{referralUrl}</p>
          </div>
        </div>
      )}
    </div>
  );
}
