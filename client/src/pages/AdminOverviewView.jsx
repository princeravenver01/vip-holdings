import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Crown,
  DollarSign,
  FileText,
  Layers,
  Plus,
  Printer,
  Shield,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';

export default function AdminOverviewView({ role = 'admin', adminUsername = 'admin', onNavigateTab }) {
  const [ecosystem, setEcosystem] = useState({
    metrics: {
      totalMembers: 0,
      activeMembersCount: 0,
      activePackagesCount: 0,
      completedPackagesCount: 0,
      pendingDepositsCount: 0,
      pendingDepositsUsd: 0,
      pendingWithdrawalsCount: 0,
      pendingWithdrawalsUsd: 0,
      paidWithdrawalsUsd: 0,
      totalVolumeUsd: 0,
      totalRewardsUsd: 0,
      totalGrossUsd: 0,
      totalReferralsUsd: 0,
      totalReferralAllocationUsd: 0,
      totalReferralsDistributedUsd: 0,
      totalNetUsd: 0,
      totalMemberInterestUsd: 0,
      unpaidActiveProfitsUsd: 0,
      totalAdminProfitDepositedUsd: 0,
      netPayablesPositionUsd: 0,
      outstandingWithdrawableUsd: 0,
    },
    adminProfitDeposits: [],
    topEarners: [],
    topRanks: [],
  });

  const [profitAmount, setProfitAmount] = useState('');
  const [profitNote, setProfitNote] = useState('');
  const [submittingProfit, setSubmittingProfit] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3600);
  };

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/referrals/ecosystem');
      if (res.ok) {
        const data = await res.json();
        setEcosystem((prev) => ({
          ...prev,
          ...data,
          metrics: { ...prev.metrics, ...(data.metrics || {}) },
        }));
      }
    } catch (err) {
      console.error('Failed to load ecosystem overview:', err);
    }
  }, []);

  useEffect(() => {
    loadOverview();
    const timer = setInterval(loadOverview, 12000);
    return () => clearInterval(timer);
  }, [loadOverview]);

  const handleDepositProfit = async (e) => {
    e.preventDefault();
    const amt = Number(profitAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a valid profit amount greater than 0.');
      return;
    }
    setSubmittingProfit(true);
    try {
      const res = await fetch('/api/packages/admin/deposit-profit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountUsd: amt,
          note: profitNote.trim() || 'Generated investment profit deposit',
          adminUsername,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || 'Unable to deposit profit.');
        return;
      }
      if (data.overview) {
        setEcosystem((prev) => ({
          ...prev,
          ...data.overview,
          metrics: { ...prev.metrics, ...(data.overview.metrics || {}) },
        }));
      }
      setProfitAmount('');
      setProfitNote('');
      showToast(data.message || 'Profit deposited to treasury.');
    } catch {
      showToast('Network error while depositing profit.');
    } finally {
      setSubmittingProfit(false);
    }
  };

  const m = ecosystem.metrics;
  const isPayablesPositive = Number(m.netPayablesPositionUsd || 0) >= 0;

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportPreset, setReportPreset] = useState('today');
  const [reportStart, setReportStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [reportEnd, setReportEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [excludedDepositUids, setExcludedDepositUids] = useState(() => new Set());
  const [excludedWithdrawalIds, setExcludedWithdrawalIds] = useState(() => new Set());

  const loadSalesReport = useCallback(async (preset, startDate, endDate) => {
    setReportLoading(true);
    try {
      const params = new URLSearchParams({ preset });
      if (preset === 'custom') {
        if (startDate) params.set('startDate', startDate);
        if (endDate) params.set('endDate', endDate);
      }
      const res = await fetch(`/api/packages/admin/sales-report?${params.toString()}`);
      if (res.ok) {
        setReportData(await res.json());
        setExcludedDepositUids(new Set());
        setExcludedWithdrawalIds(new Set());
      }
    } catch (err) {
      console.error('Failed to load sales report:', err);
    } finally {
      setReportLoading(false);
    }
  }, []);

  useEffect(() => {
    if (reportModalOpen) {
      loadSalesReport(reportPreset, reportStart, reportEnd);
    }
  }, [reportModalOpen, reportPreset, reportStart, reportEnd, loadSalesReport]);

  const isSuperAdmin = role === 'super_admin';
  const filteredDeposits = useMemo(() => {
    const all = reportData?.approvedDeposits || [];
    if (!isSuperAdmin) return all;
    return all.filter((d) => !excludedDepositUids.has(d.uid));
  }, [reportData, isSuperAdmin, excludedDepositUids]);

  const filteredWithdrawals = useMemo(() => {
    const all = reportData?.withdrawals || [];
    if (!isSuperAdmin) return all;
    return all.filter((w) => !excludedWithdrawalIds.has(w.id));
  }, [reportData, isSuperAdmin, excludedWithdrawalIds]);

  const effectiveSummary = useMemo(() => {
    const base = reportData?.summary || {};
    if (!isSuperAdmin || (excludedDepositUids.size === 0 && excludedWithdrawalIds.size === 0)) {
      return base;
    }
    const paidDeps = filteredDeposits.filter((d) => !d.isFreeAccount);
    const freeDeps = filteredDeposits.filter((d) => d.isFreeAccount);
    const totalGrossSalesUsd = Number(
      filteredDeposits.reduce((sum, d) => sum + Number(d.amountUsd || 0), 0).toFixed(2)
    );
    const paidGrossSalesUsd = Number(
      paidDeps.reduce((sum, d) => sum + Number(d.amountUsd || 0), 0).toFixed(2)
    );
    const freeGrossSalesUsd = Number(
      freeDeps.reduce((sum, d) => sum + Number(d.amountUsd || 0), 0).toFixed(2)
    );
    const netSalesAfterReferralsUsd = Number((totalGrossSalesUsd * 0.81).toFixed(2));
    const developerFee5PctUsd = Number((totalGrossSalesUsd * 0.05).toFixed(2));
    const paidWithdrawalsUsd = Number(
      filteredWithdrawals
        .filter((w) => w.status === 'completed')
        .reduce((sum, w) => sum + Number(w.amountUsd || 0), 0)
        .toFixed(2)
    );
    const totalWithdrawalAdminFeeUsd = Number(
      filteredWithdrawals.reduce((sum, w) => sum + Number(w.feeUsd || 0), 0).toFixed(2)
    );
    const totalWithdrawalFixedFeePhp = Number(
      filteredWithdrawals.reduce((sum, w) => sum + Number(w.feePhp || 0), 0).toFixed(2)
    );
    const totalWithdrawalNetPhp = Number(
      filteredWithdrawals.reduce((sum, w) => sum + Number(w.netPhp || 0), 0).toFixed(2)
    );
    return {
      ...base,
      totalGrossSalesUsd,
      paidGrossSalesUsd,
      freeGrossSalesUsd,
      paidDepositsCount: paidDeps.length,
      freeDepositsCount: freeDeps.length,
      approvedDepositsCount: filteredDeposits.length,
      netSalesAfterReferralsUsd,
      developerFee5PctUsd,
      paidWithdrawalsUsd,
      withdrawalsCount: filteredWithdrawals.length,
      totalWithdrawalAdminFeeUsd,
      totalWithdrawalFixedFeePhp,
      totalWithdrawalNetPhp,
    };
  }, [reportData, isSuperAdmin, excludedDepositUids, excludedWithdrawalIds, filteredDeposits, filteredWithdrawals]);

  const handlePrintSalesPdf = () => {
    if (!reportData) return;
    const esc = (v) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const fmtUsd = (n) =>
      `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString() : '—');
    const s = effectiveSummary || {};

    const depositRows = filteredDeposits
      .map((d) => {
        const devFeeUsd = Number((Number(d.amountUsd || 0) * 0.05).toFixed(2));
        const acctBadge = d.isFreeAccount
          ? '<span class="badge err">FREE / NOT PAID</span>'
          : '<span class="badge ok">PAID</span>';
        const refHtml = d.referrerUsername
          ? `<strong>${esc(d.referrerFullName || d.referrerUsername)}</strong><div class="muted">@${esc(d.referrerUsername)} • ${
              d.referrerIsFree
                ? '<span class="badge err">FREE</span>'
                : '<span class="badge ok">PAID</span>'
            }</div>`
          : '<span class="muted">Direct / None</span>';
        return `
        <tr>
          <td><strong>${esc(d.uid)}</strong><div class="muted">@${esc(d.username)}</div><div style="margin-top:3px;">${acctBadge}</div></td>
          <td>${esc(d.packageName)}</td>
          <td>${refHtml}</td>
          <td class="num gold">${fmtUsd(d.amountUsd)}</td>
          <td class="num" style="color:#b68a3d;">${fmtUsd(devFeeUsd)}</td>
          <td>${esc(String(d.paymentMethod || '').toUpperCase())}<div class="muted">${esc(d.paymentReference)}</div></td>
          <td>${d.totalDuePhp != null ? `₱${Number(d.totalDuePhp).toLocaleString()}<div class="muted">@ ₱${Number(d.lockedRatePhp || 0).toFixed(2)}</div>` : '—'}</td>
          <td><span class="badge ok">${esc(d.status)}</span><div class="muted">${fmtDate(d.activatedAt)}</div></td>
        </tr>`;
      })
      .join('');

    const withdrawalRows = filteredWithdrawals
      .map((w) => {
        const acctBadge = w.isFreeAccount
          ? '<span class="badge err">FREE / NOT PAID</span>'
          : '<span class="badge ok">PAID</span>';
        return `
        <tr>
          <td><strong>${esc(w.id)}</strong><div class="muted">@${esc(w.username)}</div><div style="margin-top:3px;">${acctBadge}</div></td>
          <td>${esc(w.packageName)}<div class="muted">${esc(w.packageUid)}</div></td>
          <td class="num">${fmtUsd(w.amountUsd)}<div class="muted">−${Number(w.feePct || 5)}% (${fmtUsd(w.feeUsd)}) − ₱${Number(w.feePhp || 50)}</div></td>
          <td>${esc(w.payoutMethod)}<div class="muted">${esc(w.payoutAccount)}</div></td>
          <td>${w.netPhp != null ? `<strong>₱${Number(w.netPhp).toLocaleString()}</strong><div class="muted">${w.netUsd != null ? `${fmtUsd(w.netUsd)} net` : ''}</div>` : '—'}</td>
          <td><span class="badge ${w.status === 'rejected' ? 'err' : w.status === 'pending_approval' ? 'warn' : 'ok'}">${esc(w.status)}</span><div class="muted">${fmtDate(w.createdAt)}</div></td>
        </tr>`;
      })
      .join('');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>VIP Holdings Sales Report - ${esc(reportData.rangeLabel)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #f8fafc; }
    .toolbar { display: flex; justify-content: flex-end; gap: 10px; margin-bottom: 16px; }
    .btn { background: #0f172a; color: #e2c185; border: none; padding: 9px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .sheet { max-width: 960px; margin: 0 auto; background: #fff; border-radius: 14px; padding: 28px; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2c185; padding-bottom: 16px; margin-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 800; color: #0f172a; letter-spacing: -0.02em; }
    .brand span { color: #b68a3d; }
    .meta { text-align: right; font-size: 12px; color: #475569; line-height: 1.5; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 22px; }
    .kpi { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; }
    .kpi-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 700; }
    .kpi-val { font-size: 19px; font-weight: 800; color: #0f172a; margin-top: 4px; }
    .kpi-sub { font-size: 11px; color: #64748b; margin-top: 2px; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; margin: 22px 0 10px; border-left: 4px solid #e2c185; padding-left: 10px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; background: #0f172a; color: #f8fafc; padding: 9px 10px; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; }
    td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    tr:nth-child(even) td { background: #f8fafc; }
    .num { font-weight: 700; white-space: nowrap; }
    .gold { color: #9a6e22; }
    .muted { font-size: 10.5px; color: #64748b; margin-top: 2px; word-break: break-all; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 700; text-transform: uppercase; }
    .badge.ok { background: #dcfce7; color: #166534; }
    .badge.warn { background: #fef3c7; color: #92400e; }
    .badge.err { background: #fee2e2; color: #991b1b; }
    .empty { padding: 16px; text-align: center; color: #64748b; border: 1px dashed #cbd5e1; border-radius: 8px; font-size: 12px; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .sheet { box-shadow: none; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">VIP Holdings <span>PH</span> — Sales &amp; Treasury Report</div>
        <div style="font-size:12px;color:#475569;margin-top:4px;">Period: <strong>${esc(reportData.rangeLabel)}</strong></div>
      </div>
      <div class="meta">
        Generated: ${esc(fmtDate(reportData.generatedAt))}<br/>
        Prepared by: @${esc(adminUsername)}
      </div>
    </div>

    <div class="kpis">
      <div class="kpi">
        <div class="kpi-label">Gross Sales (Deposits)</div>
        <div class="kpi-val">${fmtUsd(s.totalGrossSalesUsd)}</div>
        <div class="kpi-sub">Paid: ${fmtUsd(s.paidGrossSalesUsd)} (${s.paidDepositsCount || 0}) • Free: ${fmtUsd(s.freeGrossSalesUsd)} (${s.freeDepositsCount || 0})</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Net After 19% Referrals</div>
        <div class="kpi-val">${fmtUsd(s.netSalesAfterReferralsUsd)}</div>
        <div class="kpi-sub">Distributed: ${fmtUsd(s.totalReferralsDistributedUsd)}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Withdrawals (−5% &amp; −₱50)</div>
        <div class="kpi-val">${fmtUsd(s.paidWithdrawalsUsd)}</div>
        <div class="kpi-sub">Fees: −${fmtUsd(s.totalWithdrawalAdminFeeUsd)} − ₱${Number(s.totalWithdrawalFixedFeePhp || 0).toLocaleString()} • Net: ₱${Number(s.totalWithdrawalNetPhp || 0).toLocaleString()}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Developer 5% Fee</div>
        <div class="kpi-val">${fmtUsd(s.developerFee5PctUsd)}</div>
        <div class="kpi-sub">Treasury Profit: ${fmtUsd(s.adminProfitDepositsUsd)}</div>
      </div>
    </div>

    <h2>Approved Deposits &amp; Transaction Details (${filteredDeposits.length})</h2>
    ${
      filteredDeposits.length === 0
        ? '<div class="empty">No approved deposits in this date range.</div>'
        : `<table><thead><tr><th>Package / Member</th><th>Tier</th><th>Referrer</th><th>Amount</th><th>5% Dev Fee</th><th>Channel &amp; Reference</th><th>PHP Basis</th><th>Status &amp; Date</th></tr></thead><tbody>${depositRows}</tbody><tfoot><tr style="background:#f1f5f9;font-weight:800;"><td colspan="3">Total (${filteredDeposits.length} deposits)</td><td class="num gold">${fmtUsd(s.totalGrossSalesUsd)}</td><td class="num" style="color:#9a6e22;">${fmtUsd(s.developerFee5PctUsd)}</td><td colspan="3"></td></tr></tfoot></table>`
    }

    <h2>Withdrawals &amp; Payout Details (${filteredWithdrawals.length})</h2>
    ${
      filteredWithdrawals.length === 0
        ? '<div class="empty">No withdrawals recorded in this date range.</div>'
        : `<table><thead><tr><th>ID / Member</th><th>Source</th><th>Amount</th><th>Channel &amp; Account</th><th>PHP Payout</th><th>Status &amp; Date</th></tr></thead><tbody>${withdrawalRows}</tbody></table>`
    }
  </div>
  <script>setTimeout(() => { window.print(); }, 350);</script>
</body>
</html>`;

    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      iframe.style.opacity = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);
      iframe.contentDocument.open();
      iframe.contentDocument.write(html);
      iframe.contentDocument.close();
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          const blob = new Blob([html], { type: 'text/html' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `VIP-Holdings-Sales-Report-${new Date().toISOString().slice(0, 10)}.html`;
          a.click();
        }
        setTimeout(() => iframe.remove(), 2500);
      }, 300);
    } catch (err) {
      showToast('Unable to open print dialog: ' + (err?.message || 'Unknown error'));
    }
  };

  const fmt = (v) =>
    Number(v || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const maxEarner = Math.max(
    1,
    ...(ecosystem.topEarners || []).map((u) => Number(u.totalEarnedUsd || 0))
  );
  const maxGsv = Math.max(
    1,
    ...(ecosystem.topRanks || []).map((u) => Number(u.gsvUsd || 0))
  );

  return (
    <div className="ao-page">
      {toast && (
        <div className="vx-alert is-info" role="status">
          <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
          <span>{toast}</span>
        </div>
      )}

      {/* Header Row */}
      <div className="ao-header">
        <div>
          <span className="ao-eyebrow">
            {role === 'super_admin' ? <Crown size={13} /> : <Shield size={13} />} VIP HOLDINGS OPERATIONS CONSOLE
          </span>
          <h1>Operations Overview</h1>
          <p>
            Real-time treasury accounting, member payables coverage, referral deductions, package
            volume, and governance queues.
          </p>
        </div>
        <div className="ao-header-actions">
          <button type="button" className="ao-btn ao-btn--outline" onClick={handlePrintSalesPdf}>
            <FileText size={14} /> Sales Report PDF
          </button>
          <button type="button" className="ao-btn" onClick={() => onNavigateTab?.('deposits')}>
            Pending Deposits ({m.pendingDepositsCount || 0})
          </button>
          <button
            type="button"
            className="ao-btn ao-btn--neon"
            onClick={() => onNavigateTab?.('withdrawals')}
          >
            Pending Withdrawals ({m.pendingWithdrawalsCount || 0})
          </button>
        </div>
      </div>

      {/* Row 1: 5-Column Treasury Strip */}
      <div className="ao-row-5">
        <div className="ao-card ao-kpi">
          <span className="ao-kpi-lbl">
            <DollarSign size={14} /> Total Gross (Money In)
          </span>
          <div className="ao-kpi-val">${fmt(m.totalGrossUsd)}</div>
          <span className="ao-kpi-sub">
            Approved package deposits ({m.activePackagesCount || 0} packages)
          </span>
        </div>

        <div className="ao-card ao-donut-card">
          <div className="ao-donut-mini">
            <svg viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r="30"
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="10"
              />
              <circle
                cx="40"
                cy="40"
                r="30"
                fill="none"
                stroke="#affe04"
                strokeWidth="10"
                strokeDasharray="152 188"
                transform="rotate(-90 40 40)"
              />
            </svg>
            <div className="ao-donut-mini-txt">
              <strong>
                ${Number(m.totalGrossUsd || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </strong>
              <small>Gross</small>
            </div>
          </div>
          <div className="ao-donut-legend">
            <div>
              <strong>${fmt(m.totalNetUsd)}</strong>
              <small>Net Treasury</small>
            </div>
            <div>
              <strong style={{ color: '#affe04' }}>${fmt(m.totalReferralAllocationUsd)}</strong>
              <small>Referral Reserve</small>
            </div>
          </div>
        </div>

        <div className="ao-card ao-kpi">
          <span className="ao-kpi-lbl">
            <TrendingUp size={14} /> Total Net (After Referrals)
          </span>
          <div className="ao-kpi-val">${fmt(m.totalNetUsd)}</div>
          <span className="ao-kpi-sub">
            -${fmt(m.totalReferralAllocationUsd)} reserve • ${fmt(m.totalReferralsDistributedUsd)} paid
          </span>
        </div>

        <div className="ao-card ao-kpi ao-kpi--glow">
          <span className="ao-kpi-lbl">
            <Wallet size={14} /> Total Payables Balance
          </span>
          <div className="ao-kpi-val" style={{ color: '#affe04' }}>
            {(m.netPayablesPositionUsd || 0) >= 0 ? '+' : ''}${fmt(m.netPayablesPositionUsd)}
          </div>
          <span className="ao-kpi-sub">
            Surplus vs ${fmt(m.unpaidActiveProfitsUsd)} unpaid profits
          </span>
        </div>

        <div className="ao-card ao-kpi">
          <span className="ao-kpi-lbl">
            <Layers size={14} /> Admin Deposited Profit
          </span>
          <div className="ao-kpi-val">${fmt(m.totalAdminProfitDepositedUsd)}</div>
          <span className="ao-kpi-sub">Generated investment funds injected</span>
        </div>
      </div>

      {/* Row 2: 4-Column Compact Metrics */}
      <div className="ao-row-4">
        <div className="ao-card ao-compact-card">
          <span className="ao-kpi-lbl">
            <Users size={14} /> Members
          </span>
          <div className="ao-compact-body">
            <strong>{m.totalMembers || 0}</strong>
            <span className="ao-compact-div" />
            <small>{m.activeMembersCount || 0} verified active</small>
          </div>
        </div>
        <div className="ao-card ao-compact-card">
          <span className="ao-kpi-lbl">
            <Layers size={14} /> Packages
          </span>
          <div className="ao-compact-body">
            <strong>{m.activePackagesCount || 0}</strong>
            <span className="ao-compact-div" />
            <small>
              {m.completedPackagesCount || 0} completed • {m.pendingDepositsCount || 0} pending
            </small>
          </div>
        </div>
        <div className="ao-card ao-compact-card">
          <span className="ao-kpi-lbl">
            <TrendingUp size={14} /> Unpaid Active Profits
          </span>
          <div className="ao-compact-body">
            <strong>${fmt(m.unpaidActiveProfitsUsd)}</strong>
            <span className="ao-compact-div" />
            <small>Not yet withdrawn • ${fmt(m.totalMemberInterestUsd)} accrued</small>
          </div>
        </div>
        <div className="ao-card ao-compact-card">
          <span className="ao-kpi-lbl">
            <Wallet size={14} /> Withdrawals
          </span>
          <div className="ao-compact-body">
            <strong>${fmt(m.paidWithdrawalsUsd)}</strong>
            <span className="ao-compact-div" />
            <small>
              Paid • ${fmt(m.pendingWithdrawalsUsd)} pending ({m.pendingWithdrawalsCount || 0})
            </small>
          </div>
        </div>
      </div>

      {/* Row 3: Cashflow Comparison Chart + Treasury Rebalance */}
      <div className="ao-row-mid">
        <div className="ao-card">
          <div className="ao-chart-head">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <TrendingUp size={15} color="#affe04" /> Cashflow Comparison
            </span>
            <div className="ao-chart-legend">
              <span>● Total Gross: ${fmt(m.totalGrossUsd)}</span>
              <span style={{ color: '#affe04' }}>● Total Net: ${fmt(m.totalNetUsd)}</span>
            </div>
          </div>
          <svg viewBox="0 0 520 175" className="ao-chart-svg" preserveAspectRatio="none">
            <defs>
              <linearGradient id="aoGrossGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M20 158 Q95 110, 170 86 T330 52 T495 32 L495 162 L20 162 Z"
              fill="url(#aoGrossGrad)"
            />
            <path
              d="M20 158 Q95 110, 170 86 T330 52 T495 32"
              fill="none"
              stroke="#34d399"
              strokeWidth="2.2"
            />
            <path
              d="M20 158 Q100 124, 180 104 T340 76 T495 62"
              fill="none"
              stroke="#affe04"
              strokeWidth="2"
            />
            <circle cx="495" cy="32" r="4" fill="#34d399" />
            <circle cx="495" cy="62" r="4" fill="#affe04" />
          </svg>
        </div>

        <div className="ao-mid-right">
          <div className="ao-card">
            <span className="ao-eyebrow">TREASURY REBALANCE</span>
            <h3 style={{ margin: '4px 0 4px', fontSize: 15 }}>Deposit Generated Profit</h3>
            <p style={{ margin: 0, fontSize: 11.5, color: 'var(--vx-text-muted)' }}>
              Deposit profits generated from member investments to keep the payables balance
              positive.
            </p>
            <form onSubmit={handleDepositProfit} className="ao-rebalance-form">
              <label>
                Profit Amount (USD)
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="e.g. 500.00"
                  value={profitAmount}
                  onChange={(e) => setProfitAmount(e.target.value)}
                />
              </label>
              <label>
                Note / Source
                <input
                  type="text"
                  placeholder="e.g. Daily AI trading yield"
                  value={profitNote}
                  onChange={(e) => setProfitNote(e.target.value)}
                />
              </label>
              <button
                type="submit"
                className="ao-btn ao-btn--neon"
                style={{ gridColumn: '1 / -1', justifyContent: 'center' }}
              >
                <Plus size={14} /> Deposit Profit to Treasury
              </button>
            </form>
          </div>

          <div className="ao-card">
            <span className="ao-kpi-lbl">
              <FileText size={14} /> Recent Treasury Profit Deposits
            </span>
            {(ecosystem.adminProfitDeposits || []).length === 0 ? (
              <p
                style={{
                  margin: '12px 0 0',
                  fontSize: 12,
                  color: 'var(--vx-text-muted)',
                  textAlign: 'center',
                }}
              >
                No admin profit deposits recorded yet.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                {(ecosystem.adminProfitDeposits || []).slice(0, 3).map((d, i) => (
                  <div
                    key={d.id || i}
                    style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}
                  >
                    <span style={{ color: 'var(--vx-text-secondary)' }}>
                      {d.note || 'Treasury Deposit'}
                    </span>
                    <strong style={{ color: '#affe04' }}>+${fmt(d.amountUsd)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 4: Top Earners & Top Leadership Ranks */}
      <div className="ao-row-2">
        <div className="ao-card">
          <span className="ao-kpi-lbl">
            <TrendingUp size={14} color="#affe04" /> Top Earners
          </span>
          <div className="ao-lb-list">
            {(ecosystem.topEarners || []).slice(0, 5).map((u, idx) => {
              const pct = Math.max(
                0,
                Math.round((Number(u.totalEarnedUsd || 0) / maxEarner) * 100)
              );
              return (
                <div key={u.username || idx} className="ao-lb-row">
                  <span className="ao-lb-num">#{idx + 1}</span>
                  <span className="ao-lb-user">@{u.username}</span>
                  <div className="ao-lb-bar-track">
                    <div className="ao-lb-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="ao-lb-val">${fmt(u.totalEarnedUsd)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ao-card">
          <span className="ao-kpi-lbl">
            <Award size={14} color="#affe04" /> Top Leadership Ranks
          </span>
          <div className="ao-lb-list">
            {(ecosystem.topRanks || []).slice(0, 5).map((u, idx) => {
              const pct = Math.max(0, Math.round((Number(u.gsvUsd || 0) / maxGsv) * 100));
              return (
                <div key={u.username || idx} className="ao-lb-row ao-lb-row--rank">
                  <span className="ao-lb-num">#{idx + 1}</span>
                  <span className="ao-lb-user">@{u.username}</span>
                  <span className="ao-rank-pill">{u.currentRankName || 'Bronze'}</span>
                  <div className="ao-lb-bar-track">
                    <div className="ao-lb-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="ao-lb-val" style={{ color: '#affe04' }}>
                    ${Number(u.gsvUsd || 0).toLocaleString()} GSV
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 5: Full-Width Referral Summary Strip */}
      <div className="ao-card ao-ref-strip">
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          <Users size={16} color="#affe04" /> Referral Summary
        </span>
        <div className="ao-ref-strip-item">
          <small>10-Level Referral Reserve</small>
          <strong style={{ color: '#affe04' }}>${fmt(m.totalReferralAllocationUsd)}</strong>
        </div>
        <div className="ao-ref-strip-item">
          <small>Distributed to L1–L10 Uplines</small>
          <strong>${fmt(m.totalReferralsDistributedUsd)}</strong>
        </div>
        <div className="ao-ref-strip-item">
          <small>Total Combined Rewards</small>
          <strong style={{ color: '#affe04' }}>${fmt(m.totalRewardsUsd)}</strong>
        </div>
        <div className="ao-ref-strip-item">
          <small>Withdrawable User Profit</small>
          <strong>${fmt(m.unpaidActiveProfitsUsd)}</strong>
        </div>
      </div>
    </div>
  );
}
