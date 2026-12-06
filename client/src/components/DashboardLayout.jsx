import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Award,
  Bell,
  CandlestickChart,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  GitFork,
  Globe,
  Headphones,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Star,
  Trophy,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import './DashboardLayout.css';
import { LanguageToggle, useI18n } from '../i18n/I18nContext';

const DASHBOARD_NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid, keywords: 'home summary stats' },
  { id: 'packages', label: 'VIP Packages', icon: Layers, keywords: 'trial starter builder trader pro elite executive titan imperial buy crypto gcash' },
  { id: 'portfolio', label: 'My Portfolio', icon: Cpu, keywords: 'vault legacy balance trading rewards total earned' },
  { id: 'trading', label: 'Trading Hub', icon: CandlestickChart, keywords: 'forex crypto indices commodities chart order book' },
  { id: 'referrals', label: 'Referral Network', icon: Users, keywords: 'invite link qr organization team bonus level' },
  { id: 'tree', label: 'Network Tree', icon: GitFork, keywords: 'genealogy hierarchy downline members' },
  { id: 'leadership', label: 'Leadership', icon: Award, keywords: 'rank bronze silver gold platinum diamond crown gsv' },
  { id: 'achievements', label: 'Achievements', icon: Trophy, keywords: 'badges milestones journey unlocked' },
];

const SETTINGS_NAV = [
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight, keywords: 'history deposits ledger' },
  { id: 'withdrawals', label: 'VIP Wallet', icon: Wallet, keywords: 'vip wallet payout cashout usdt gcash gotyme maya send receive qr' },
  { id: 'support', label: 'Support Desk', icon: Headphones, keywords: 'help ticket contact concierge' },
];

const ICON_MAP = {
  user_plus: UserPlus,
  sparkles: Sparkles,
  wallet: Wallet,
  check: CheckCircle2,
  clock: Clock,
  alert: AlertTriangle,
};

function formatRelativeTime(iso) {
  const ms = Date.now() - new Date(iso || Date.now()).getTime();
  if (!Number.isFinite(ms) || ms < 60000) return 'Just now';
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function DashboardLayout({
  activeTab = 'overview',
  onTabChange,
  pageTitle = 'Overview',
  hideSidebar = false,
  onBackToDashboard,
  children,
}) {
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('vaultx_sidebar_collapsed') === 'true';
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
  const searchInputRef = useRef(null);

  const [rightRailOpen, setRightRailOpen] = useState(() => {
    try {
      const saved = localStorage.getItem('vaultx_notif_open');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleShortcut = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (collapsed) {
          setCollapsed(false);
        }
        setTimeout(() => searchInputRef.current?.focus(), 40);
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        setSearchQuery('');
        searchInputRef.current?.blur();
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
        localStorage.setItem('vaultx_sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleRightRail = (nextVal) => {
    setRightRailOpen((prev) => {
      const resolved = typeof nextVal === 'boolean' ? nextVal : !prev;
      try {
        localStorage.setItem('vaultx_notif_open', String(resolved));
      } catch {
        // ignore storage errors
      }
      return resolved;
    });
  };

  const currentUser = useMemo(() => {
    try {
      const raw = localStorage.getItem('vaultx_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const username = currentUser?.username || 'user';
  const seenStorageKey = `vaultx_notif_seen_${username}`;

  const [notifications, setNotifications] = useState([]);
  const [activities, setActivities] = useState([]);
  const [seenAt, setSeenAt] = useState(() => {
    try {
      return Number(localStorage.getItem(`vaultx_notif_seen_${currentUser?.username || 'user'}`) || 0);
    } catch {
      return 0;
    }
  });

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch(`/api/packages/notifications?username=${encodeURIComponent(username)}`);
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(data.notifications || []);
      setActivities(data.activities || []);
    } catch {
      // ignore network glitches during background poll
    }
  }, [username]);

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 15000);
    return () => clearInterval(timer);
  }, [loadNotifications, activeTab]);

  const unreadCount = useMemo(
    () =>
      notifications.filter((n) => new Date(n.createdAt || 0).getTime() > seenAt).length,
    [notifications, seenAt]
  );

  const markAllRead = () => {
    const now = Date.now();
    setSeenAt(now);
    try {
      localStorage.setItem(seenStorageKey, String(now));
    } catch {
      // ignore
    }
  };

  const initials = useMemo(() => {
    if (!currentUser) return 'VX';
    const f = (currentUser.firstName || currentUser.username || 'V')[0];
    const l = (currentUser.lastName || 'X')[0];
    return `${f}${l}`.toUpperCase();
  }, [currentUser]);

  const displayName = currentUser
    ? `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() ||
      `@${currentUser.username}`
    : 'VIP Member';

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const handleLogout = () => {
    setProfileOpen(false);
    setLogoutConfirmOpen(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem('vaultx_user');
    window.location.href = '/login';
  };

  const handleSelectNav = (id) => {
    if (onTabChange) onTabChange(id);
    setMobileOpen(false);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchesQuery = (item) =>
    !normalizedQuery ||
    item.label.toLowerCase().includes(normalizedQuery) ||
    item.keywords.toLowerCase().includes(normalizedQuery);

  const filteredDashboardNav = DASHBOARD_NAV.filter(matchesQuery);
  const filteredSettingsNav = SETTINGS_NAV.filter(matchesQuery);
  const firstMatch = filteredDashboardNav[0] || filteredSettingsNav[0];

  return (
    <div className="vx-dash-shell">
      {!hideSidebar && (
        <>
          <div
            className={`vx-sidebar-backdrop ${mobileOpen ? 'is-open' : ''}`}
            onClick={() => setMobileOpen(false)}
          />

          {/* Left Sidebar (Logo Top + Smooth Collapse) */}
          <aside
            className={`vx-sidebar ${collapsed ? 'is-collapsed' : ''} ${
              mobileOpen ? 'is-mobile-open' : ''
            }`}
            aria-label="User Navigation"
          >
            <div className="vx-sidebar-head">
              <div className="vx-brand-box">
                {!collapsed && (
                  <a
                    href="/user"
                    aria-label="VIP Holdings Home"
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
                  title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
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

            {!collapsed && (
              <div className="vx-sidebar-search">
                <Search size={14} className="vx-search-icon" />
                <input
                  ref={searchInputRef}
                  type="text"
                  className="vx-search-input"
                  placeholder={t('nav.searchPlaceholder')}
                  aria-label={t('nav.searchPlaceholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && firstMatch) {
                      handleSelectNav(firstMatch.id);
                    }
                  }}
                />
                {searchQuery ? (
                  <button
                    type="button"
                    className="vx-kbd-hint"
                    style={{ cursor: 'pointer', border: 'none' }}
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                  >
                    ×
                  </button>
                ) : (
                  <span className="vx-kbd-hint">⌘K</span>
                )}
              </div>
            )}

            <nav className="vx-sidebar-nav">
              {filteredDashboardNav.length > 0 && (
                <div>
                  <div className="vx-nav-group-label">{collapsed ? '•••' : t('nav.dashboardSection')}</div>
                  <div className="vx-nav-list">
                    {filteredDashboardNav.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      const label = t(`nav.${item.id}`, item.label);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`vx-nav-item ${isActive ? 'is-active' : ''}`}
                          onClick={() => handleSelectNav(item.id)}
                          title={collapsed ? label : undefined}
                        >
                          <Icon
                            size={16}
                            strokeWidth={isActive ? 2.2 : 1.8}
                            style={{ flexShrink: 0 }}
                          />
                          {!collapsed && <span>{label}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredSettingsNav.length > 0 && (
                <div>
                  <div className="vx-nav-group-label">{collapsed ? '•••' : t('nav.financeSection')}</div>
                  <div className="vx-nav-list">
                    {filteredSettingsNav.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      const label = t(`nav.${item.id}`, item.label);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`vx-nav-item ${isActive ? 'is-active' : ''}`}
                          onClick={() => handleSelectNav(item.id)}
                          title={collapsed ? label : undefined}
                        >
                          <Icon
                            size={16}
                            strokeWidth={isActive ? 2.2 : 1.8}
                            style={{ flexShrink: 0 }}
                          />
                          {!collapsed && <span>{label}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!collapsed &&
                filteredDashboardNav.length === 0 &&
                filteredSettingsNav.length === 0 && (
                  <div
                    style={{
                      padding: '12px 10px',
                      fontSize: '0.78rem',
                      color: 'var(--vx-text-muted)',
                    }}
                  >
                    No matching pages for &ldquo;{searchQuery}&rdquo;
                  </div>
                )}
            </nav>
          </aside>
        </>
      )}

      {/* Center Header + Main Canvas */}
      <div className="vx-dash-center">
        <header className="vx-topbar">
          <div className="vx-topbar-left">
            {hideSidebar ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <img
                  src={theme === 'light' ? '/logo_B.png' : '/logo_W.png'}
                  alt="VIP Holdings"
                  style={{ height: 48, width: 'auto', objectFit: 'contain', display: 'block' }}
                />
                <button
                  type="button"
                  className="vx-btn-ghost"
                  style={{ height: 32, padding: '0 12px', fontSize: '0.76rem' }}
                  onClick={onBackToDashboard || (() => handleSelectNav('packages'))}
                >
                  <ArrowLeft size={14} /> {t('common.backToDashboard')}
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className="vx-mobile-menu-btn"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open navigation"
                >
                  <Menu size={17} />
                </button>

                <div className="vx-breadcrumb">
                  <Layers size={15} className="vx-breadcrumb-prefix" />
                  <Star size={14} className="vx-breadcrumb-prefix" />
                  <span className="vx-breadcrumb-prefix">{t('nav.dashboardSection')}</span>
                  <span className="vx-breadcrumb-prefix">/</span>
                  <strong>{pageTitle}</strong>
                </div>
              </>
            )}
          </div>

          <div className="vx-topbar-search">
            <Search size={15} style={{ color: 'var(--vx-text-muted)', flexShrink: 0 }} />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && firstMatch) {
                  handleSelectNav(firstMatch.id);
                }
              }}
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

            <button
              type="button"
              className="vx-icon-action"
              onClick={() => window.location.reload()}
              title={t('common.refresh')}
              aria-label={t('common.refresh')}
            >
              <RefreshCw size={15} />
            </button>
            <button
              type="button"
              className={`vx-icon-action ${rightRailOpen ? 'is-active' : ''}`}
              onClick={() => toggleRightRail()}
              title={rightRailOpen ? 'Hide Notifications Panel' : 'Show Notifications Panel'}
              aria-label="Toggle Notifications Panel"
            >
              <Bell size={15} />
              {unreadCount > 0 && <span className="vx-notif-dot" />}
            </button>
            <button type="button" className="vx-icon-action vx-hide-mobile" title="Network Online" aria-label="Network Status">
              <Globe size={15} />
            </button>

            {/* Profile Trigger & Account Menu */}
            <div className="vx-profile-wrap" ref={profileRef}>
              <button
                type="button"
                className="vx-profile-trigger"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
              >
                <span className="vx-avatar">{initials}</span>
                <span className="vx-profile-name">{displayName}</span>
                <ChevronDown size={13} color="var(--vx-text-muted)" />
              </button>

              {profileOpen && (
                <div className="vx-profile-menu" role="menu">
                  <div className="vx-profile-menu-head">
                    <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>{displayName}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--vx-gold)' }}>
                      @{currentUser?.username || 'member'} • {t('common.active')}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    className="vx-profile-menu-item"
                    onClick={() => {
                      handleSelectNav('security');
                      setProfileOpen(false);
                    }}
                  >
                    <Settings size={14} /> {t('nav.security')}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="vx-profile-menu-item is-danger"
                    onClick={handleLogout}
                  >
                    <LogOut size={14} /> {t('common.signOut')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="vx-dash-content">{children}</main>
      </div>

      {/* Right Activity Rail (Sticky + Smooth Collapsible) */}
      {!hideSidebar && (
        <aside
          className={`vx-right-rail ${rightRailOpen ? 'is-open' : 'is-collapsed'}`}
          aria-label="Activity Feed"
          aria-hidden={!rightRailOpen}
        >
        <div className="vx-rail-inner">
          <div className="vx-rail-header">
            <h3 className="vx-rail-title" style={{ margin: 0 }}>
              {t('nav.notifications')} {unreadCount > 0 ? `(${unreadCount})` : ''}
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--vx-gold)',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: '2px 4px',
                  }}
                >
                  {t('nav.markAllRead')}
                </button>
              )}
              <button
                type="button"
                className="vx-icon-action"
                style={{ width: 26, height: 26 }}
                onClick={() => toggleRightRail(false)}
                title="Collapse panel"
                aria-label="Collapse notifications panel"
              >
                <X size={14} />
              </button>
            </div>
          </div>
          <div>
            <div className="vx-rail-list">
              {notifications.length === 0 ? (
                <div style={{ fontSize: '0.76rem', color: 'var(--vx-text-muted)', padding: '6px 0' }}>
                  {t('nav.noNotifications')}
                </div>
              ) : (
                notifications.map((n) => {
                  const Icon = ICON_MAP[n.icon] || Sparkles;
                  const isUnread = new Date(n.createdAt || 0).getTime() > seenAt;
                  return (
                    <div
                      key={n.id}
                      className="vx-rail-item"
                      style={{
                        cursor: n.tab && onTabChange ? 'pointer' : 'default',
                        borderColor: isUnread ? 'rgba(226,193,133,0.3)' : undefined,
                        background: isUnread ? 'rgba(226,193,133,0.05)' : undefined,
                      }}
                      onClick={() => {
                        if (n.tab && onTabChange) onTabChange(n.tab);
                      }}
                    >
                      <span className="vx-rail-icon">
                        <Icon size={14} />
                      </span>
                      <div>
                        <div className="vx-rail-text">{n.text}</div>
                        <div className="vx-rail-time">{formatRelativeTime(n.createdAt)}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div>
            <h3 className="vx-rail-title">{t('nav.recentActivity')}</h3>
            <div className="vx-rail-list">
              {activities.length === 0 ? (
                <div style={{ fontSize: '0.76rem', color: 'var(--vx-text-muted)', padding: '6px 0' }}>
                  {t('nav.noActivity')}
                </div>
              ) : (
                activities.map((a) => (
                  <div key={a.id} className="vx-rail-item">
                    <span className="vx-avatar" style={{ width: 24, height: 24, fontSize: '0.62rem' }}>
                      {initials}
                    </span>
                    <div>
                      <div className="vx-rail-text">{a.text}</div>
                      <div className="vx-rail-time">{formatRelativeTime(a.createdAt)}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <h3 className="vx-rail-title">Support &amp; Managers</h3>
            <div className="vx-rail-list" style={{ gap: 6 }}>
              <div className="vx-contact-pill">
                <span>Account Desk</span>
                <span>•</span>
              </div>
              <div className="vx-contact-pill is-highlighted">
                <span>VIP Concierge</span>
                <span>Live</span>
              </div>
              <div className="vx-contact-pill">
                <span>Payout Verification</span>
                <span>•</span>
              </div>
            </div>
          </div>
        </div>
        </aside>
      )}

      {logoutConfirmOpen && (
        <div className="vx-modal-backdrop" role="dialog" aria-modal="true" aria-label="Sign out confirmation">
          <div className="vx-modal-card" style={{ maxWidth: 400, gridTemplateColumns: '1fr', padding: 24 }}>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8 }}>
              {t('nav.signOutConfirmTitle')}
            </div>
            <p style={{ margin: '0 0 18px', fontSize: '0.84rem', color: 'var(--vx-text-muted)' }}>
              {t('nav.signOutConfirmDesc')}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="vx-btn-ghost"
                style={{ height: 38 }}
                onClick={() => setLogoutConfirmOpen(false)}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="vx-btn-primary"
                style={{ width: 'auto', padding: '0 18px', height: 38 }}
                onClick={confirmLogout}
              >
                {t('common.signOut')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
