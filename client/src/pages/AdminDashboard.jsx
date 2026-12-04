import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  BadgePercent,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  KeyRound,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  QrCode,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import AdminPackageManager from './AdminPackageManager';
import AdminDepositApprovals from './AdminDepositApprovals';
import AdminWithdrawalApprovals from './AdminWithdrawalApprovals';
import AdminReceivingMethods from './AdminReceivingMethods';
import AdminOverviewView from './AdminOverviewView';
import AdminMembersRoles from './AdminMembersRoles';
import AdminReferralAudit from './AdminReferralAudit';
import AdminDeveloperFees from './AdminDeveloperFees';
import AdminRegistrationOtps from './AdminRegistrationOtps';
import AdminLeadership from './AdminLeadership';
import AdminProjects from './AdminProjects';
import AdminAutoSweepHistory from './AdminAutoSweepHistory';
import '../components/DashboardLayout.css';

const ADMIN_NAV = [
  { id: 'overview', label: 'Operations Overview', icon: LayoutGrid, keywords: 'home stats metrics' },
  { id: 'approvals', label: 'Deposit Approvals', icon: ShieldCheck, keywords: 'crypto usdt txid receipt pending approve' },
  { id: 'receiving', label: 'Receiving Methods', icon: QrCode, keywords: 'gotyme gcash crypto wallet qr deposit' },
  { id: 'packages', label: 'Package Manager', icon: Layers, keywords: 'crud add edit delete tiers rates settings' },
  { id: 'payouts', label: 'Payout Audit', icon: Wallet, keywords: 'withdrawals history' },
  { id: 'developer_fees', label: 'Developer 5% Fee', icon: BadgePercent, keywords: 'developer fee 5% paid unpaid proof master' },
];

const GOVERNANCE_NAV = [
  { id: 'members', label: 'Members & Roles', icon: Users, keywords: 'users accounts roles' },
  { id: 'otps', label: 'Registration OTPs', icon: KeyRound, keywords: 'otp verification code register email' },
  { id: 'leadership', label: 'Leadership Bonus', icon: Award, keywords: 'vip bronze silver gold diamond leadership split' },
  { id: 'projects', label: 'Risk Projects', icon: Layers, keywords: 'low medium high risk projects logo link' },
  { id: 'referrals', label: 'Referral Audit', icon: ArrowLeftRight, keywords: 'bonuses levels commissions' },
  { id: 'autosweep', label: 'Auto-Sweep History', icon: RefreshCw, keywords: 'ttpay sweep gcash transfer retry', superOnly: true },
  { id: 'system', label: 'System & Admins', icon: Crown, keywords: 'super admin config', superOnly: true },
];

const TAB_TITLES = {
  overview: 'Operations Overview',
  approvals: 'Deposit Approvals',
  receiving: 'Receiving Methods',
  packages: 'Package Manager',
  payouts: 'Payout Audit',
  developer_fees: 'Developer 5% Fee',
  members: 'Members & Roles',
  otps: 'Registration OTPs',
  leadership: 'Leadership Bonus',
  projects: 'Risk Projects',
  referrals: 'Referral Audit',
  autosweep: 'Auto-Sweep History',
  system: 'System & Admins',
};

export default function AdminDashboard({ role = 'admin' }) {
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const hash = window.location.hash.replace(/^#/, '').toLowerCase();
      if (TAB_TITLES[hash]) return hash;
    } catch {
      // ignore
    }
    return 'overview';
  });

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('vaultx_admin_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('vip_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('vip_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const profileRef = useRef(null);
  const searchRef = useRef(null);

  const [ecosystem, setEcosystem] = useState({
    metrics: { totalMembers: 0, activePackagesCount: 0, totalVolumeUsd: 0, totalRewardsUsd: 0 },
  });

  const currentUser = useMemo(() => {
    try {
      const raw = localStorage.getItem('vaultx_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    fetch('/api/referrals/ecosystem')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setEcosystem(d);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleShortcut = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (collapsed) setCollapsed(false);
        setTimeout(() => searchRef.current?.focus(), 40);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleShortcut);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleShortcut);
    };
  }, [collapsed]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vaultx_admin_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSelectNav = (id) => {
    setActiveTab(id);
    setMobileOpen(false);
    try {
      window.history.replaceState(null, '', `#${id}`);
    } catch {
      // ignore
    }
  };

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const handleLogout = () => {
    setProfileOpen(false);
    setLogoutConfirmOpen(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem('vaultx_user');
    window.location.href = role === 'super_admin' ? '/master/login' : '/admin/login';
  };

  const q = searchQuery.trim().toLowerCase();
  const matches = (item) =>
    !q || item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q);

  const visibleAdminNav = ADMIN_NAV.filter(matches);
  const visibleGovNav = GOVERNANCE_NAV.filter(
    (item) => (!item.superOnly || role === 'super_admin') && matches(item)
  );

  const displayName = currentUser
    ? `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() ||
      `@${currentUser.username}`
    : role === 'super_admin'
      ? 'Super Admin'
      : 'VIP Holdings Admin';

  const initials = currentUser
    ? `${(currentUser.firstName || 'A')[0]}${(currentUser.lastName || 'D')[0]}`.toUpperCase()
    : 'AD';

  return (
    <div className="vx-dash-shell">
      <div
        className={`vx-sidebar-backdrop ${mobileOpen ? 'is-open' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      {/* Admin Sidebar */}
      <aside
        className={`vx-sidebar ${collapsed ? 'is-collapsed' : ''} ${
          mobileOpen ? 'is-mobile-open' : ''
        }`}
        aria-label="Admin Navigation"
      >
        <div className="vx-sidebar-head">
          <div className="vx-brand-box">
            {!collapsed && (
              <a
                href={role === 'super_admin' ? '/super-admin' : '/admin'}
                aria-label="VIP Holdings Admin"
                style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}
              >
                <img
                  src={theme === 'light' ? '/logo_B.png' : '/logo_W.png'}
                  alt="VIP Holdings"
                  style={{ height: 32, width: 'auto', objectFit: 'contain', display: 'block' }}
                />
              </a>
            )}

            <button
              type="button"
              className="vx-collapse-btn"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            </button>
          </div>

          <button
            type="button"
            className="vx-mobile-close-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={15} />
          </button>
        </div>



        <nav className="vx-sidebar-nav">
          {visibleAdminNav.length > 0 && (
            <div>
              <div className="vx-nav-group-label">{collapsed ? '•••' : 'Operations'}</div>
              <div className="vx-nav-list">
                {visibleAdminNav.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`vx-nav-item ${isActive ? 'is-active' : ''}`}
                      onClick={() => handleSelectNav(item.id)}
                      title={collapsed ? item.label : undefined}
                    >
                      <Icon size={16} strokeWidth={isActive ? 2.2 : 1.8} style={{ flexShrink: 0 }} />
                      {!collapsed && <span>{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {visibleGovNav.length > 0 && (
            <div>
              <div className="vx-nav-group-label">{collapsed ? '•••' : 'Governance'}</div>
              <div className="vx-nav-list">
                {visibleGovNav.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`vx-nav-item ${isActive ? 'is-active' : ''}`}
                      onClick={() => handleSelectNav(item.id)}
                      title={collapsed ? item.label : undefined}
                    >
                      <Icon size={16} strokeWidth={isActive ? 2.2 : 1.8} style={{ flexShrink: 0 }} />
                      {!collapsed && <span>{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="vx-dash-center">
        <header className="vx-topbar">
          <div className="vx-topbar-left">
            <button
              type="button"
              className="vx-mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={17} />
            </button>

            <div className="vx-breadcrumb">
              <Shield size={15} color="var(--vx-gold)" />
              <span>{role === 'super_admin' ? 'Super Admin' : 'Admin Console'}</span>
              <span>/</span>
              <strong>{TAB_TITLES[activeTab] || 'Operations Overview'}</strong>
            </div>
          </div>

          <div className="vx-topbar-search">
            <Search size={15} style={{ color: 'var(--vx-text-muted)', flexShrink: 0 }} />
            <input
              ref={searchRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search or type a command"
              aria-label="Search or type a command"
            />
            <span className="vx-kbd-pill">⌘ + Space</span>
          </div>

          <div className="vx-topbar-right">
            <div className="vx-theme-pill" role="group" aria-label="Theme mode">
              <button
                type="button"
                className={`vx-theme-pill-btn ${theme === 'light' ? 'is-active' : ''}`}
                onClick={() => setTheme('light')}
                aria-label="Light mode"
              >
                <Sun size={13} />
                <span>Light</span>
              </button>
              <button
                type="button"
                className={`vx-theme-pill-btn ${theme === 'dark' ? 'is-active' : ''}`}
                onClick={() => setTheme('dark')}
                aria-label="Dark mode"
              >
                <Moon size={13} />
                <span>Dark</span>
              </button>
            </div>
            <span
              className="vx-feed-badge"
              style={{
                background: 'rgba(175, 254, 4, 0.12)',
                border: '1px solid rgba(175, 254, 4, 0.32)',
                color: 'var(--vx-gold)',
                padding: '5px 11px',
                borderRadius: '999px',
                fontSize: '11px',
                letterSpacing: '0.06em',
              }}
            >
              {role === 'super_admin' ? 'SUPER ADMIN' : 'ADMIN'}
            </span>

            <button
              type="button"
              className="vx-icon-action"
              onClick={() => window.location.reload()}
              title="Refresh"
              aria-label="Refresh"
            >
              <RefreshCw size={15} />
            </button>

            <div className="vx-profile-wrap" ref={profileRef}>
              <button
                type="button"
                className="vx-profile-trigger"
                onClick={() => setProfileOpen((v) => !v)}
              >
                <span className="vx-avatar">{initials}</span>
                <span>{displayName}</span>
                <ChevronDown size={13} color="var(--vx-text-muted)" />
              </button>

              {profileOpen && (
                <div className="vx-profile-menu" role="menu">
                  <div className="vx-profile-menu-head">
                    <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>{displayName}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--vx-gold)' }}>
                      @{currentUser?.username || 'admin'} •{' '}
                      {role === 'super_admin' ? 'Super Admin' : 'Admin'}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    className="vx-profile-menu-item"
                    onClick={() => {
                      window.location.href = '/user';
                    }}
                  >
                    <LayoutGrid size={14} /> User Portal
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="vx-profile-menu-item is-danger"
                    onClick={handleLogout}
                  >
                    <LogOut size={14} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="vx-dash-content">
          {activeTab === 'packages' ? (
            <AdminPackageManager />
          ) : activeTab === 'approvals' ? (
            <AdminDepositApprovals />
          ) : activeTab === 'receiving' ? (
            <AdminReceivingMethods />
          ) : activeTab === 'payouts' ? (
            <AdminWithdrawalApprovals />
          ) : activeTab === 'developer_fees' ? (
            <AdminDeveloperFees role={role} adminUsername={currentUser?.username || 'admin'} />
          ) : activeTab === 'members' ? (
            <AdminMembersRoles currentRole={role} />
          ) : activeTab === 'otps' ? (
            <AdminRegistrationOtps />
          ) : activeTab === 'leadership' ? (
            <AdminLeadership adminUsername={currentUser?.username || 'admin'} />
          ) : activeTab === 'projects' ? (
            <AdminProjects />
          ) : activeTab === 'referrals' ? (
            <AdminReferralAudit />
          ) : activeTab === 'autosweep' && role === 'super_admin' ? (
            <AdminAutoSweepHistory role={role} />
          ) : activeTab === 'system' && role === 'super_admin' ? (
            <div className="vx-ov-page">
              <section className="vx-ov-hero">
                <div>
                  <div className="vx-active-eyebrow">
                    <Crown size={13} /> Master Admin Node • master.vipholdings.com
                  </div>
                  <h1>
                    Master Admin <span>Control</span>
                  </h1>
                  <p>
                    Exclusive governance console for the Developer / Super Admin. Regular admins are
                    blocked from this subdomain and cannot approve 5% developer fee payouts.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="vx-btn-primary"
                    style={{ width: 'auto', padding: '0 16px', height: 38 }}
                    onClick={() => handleSelectNav('developer_fees')}
                  >
                    <BadgePercent size={15} /> Review 5% Developer Fees
                  </button>
                  <button
                    type="button"
                    className="vx-btn-ghost"
                    style={{ height: 38 }}
                    onClick={() => handleSelectNav('members')}
                  >
                    <Users size={15} /> Manage Admins &amp; Members
                  </button>
                </div>
              </section>
            </div>
          ) : (
            <AdminOverviewView
              role={role}
              adminUsername={currentUser?.username || 'admin'}
              onNavigateTab={handleSelectNav}
            />
          )}
        </main>
      </div>

      {logoutConfirmOpen && (
        <div className="vx-modal-backdrop" role="dialog" aria-modal="true" aria-label="Sign out confirmation">
          <div className="vx-modal-card" style={{ maxWidth: 400, gridTemplateColumns: '1fr', padding: 24 }}>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8 }}>
              Sign Out of Admin Console?
            </div>
            <p style={{ margin: '0 0 18px', fontSize: '0.84rem', color: 'var(--vx-text-muted)' }}>
              Are you sure you want to sign out?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="vx-btn-ghost"
                style={{ height: 38 }}
                onClick={() => setLogoutConfirmOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="vx-btn-primary"
                style={{ width: 'auto', padding: '0 18px', height: 38 }}
                onClick={confirmLogout}
              >
                Yes, Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

