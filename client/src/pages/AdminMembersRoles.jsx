import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, Search, ShieldCheck, Users, X } from 'lucide-react';

export default function AdminMembersRoles({ currentRole = 'admin' }) {
  const [members, setMembers] = useState([]);
  const [filter, setFilter] = useState('all'); // 'all' | 'user' | 'admin' | 'suspended'
  const [query, setQuery] = useState('');
  const [busyUser, setBusyUser] = useState('');
  const [toast, setToast] = useState('');

  // Full details & edit modal
  const [editMember, setEditMember] = useState(null);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    mobileNumber: '',
    referredBy: '',
    role: 'user',
    status: 'active',
    newPassword: '',
  });
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmPrompt, setConfirmPrompt] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadMembers = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/admin/members');
      if (res.ok) {
        const data = await res.json();
        setMembers(data.items || []);
      }
    } catch (err) {
      console.error('Failed to load members:', err);
    }
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const counts = useMemo(() => {
    return {
      all: members.length,
      user: members.filter((m) => m.role === 'user').length,
      admin: members.filter((m) => m.role === 'admin' || m.role === 'super_admin').length,
      suspended: members.filter((m) => m.status === 'suspended').length,
    };
  }, [members]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (filter === 'user' && m.role !== 'user') return false;
      if (filter === 'admin' && m.role !== 'admin' && m.role !== 'super_admin') return false;
      if (filter === 'suspended' && m.status !== 'suspended') return false;
      if (!q) return true;
      return (
        m.username.toLowerCase().includes(q) ||
        `${m.firstName} ${m.lastName}`.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.memberId.toLowerCase().includes(q)
      );
    });
  }, [members, filter, query]);

  const handleUpdate = async (username, patch) => {
    setBusyUser(username);
    try {
      const res = await fetch(`/api/auth/admin/members/${encodeURIComponent(username)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setMembers((prev) => prev.map((m) => (m.username === username ? data.item : m)));
        showToast(data.message || 'Member updated.');
      } else {
        showToast(data.message || 'Unable to update member.');
      }
    } finally {
      setBusyUser('');
    }
  };

  const openEditModal = (m) => {
    setEditMember(m);
    setEditForm({
      firstName: m.firstName || '',
      lastName: m.lastName || '',
      email: m.email || '',
      mobileNumber: m.mobileNumber || '',
      referredBy: m.referredBy || '',
      role: m.role || 'user',
      status: m.status || 'active',
      newPassword: '',
    });
    setEditError('');
  };

  const executeSaveEdit = async () => {
    if (!editMember) return;
    setEditError('');
    setSavingEdit(true);
    try {
      const payload = {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        email: editForm.email.trim(),
        mobileNumber: editForm.mobileNumber.trim(),
        referredBy: editForm.referredBy.trim(),
        role: editForm.role,
        status: editForm.status,
      };
      if (editForm.newPassword.trim()) {
        payload.newPassword = editForm.newPassword;
      }

      const res = await fetch(`/api/auth/admin/members/${encodeURIComponent(editMember.username)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.message || 'Unable to save member changes.');
        return;
      }
      if (data.item) {
        setMembers((prev) => prev.map((m) => (m.username === editMember.username ? data.item : m)));
      }
      setEditMember(null);
      showToast(data.message || 'Member details updated.');
    } catch {
      setEditError('Network error while saving member details.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editMember) return;
    setConfirmPrompt({
      title: `Save changes for @${editMember.username}?`,
      message: `Are you sure you want to update @${editMember.username}'s profile details${editForm.newPassword.trim() ? ' and set a new password' : ''}?`,
      confirmLabel: 'Yes, Save Changes',
      danger: false,
      onConfirm: executeSaveEdit,
    });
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
            <Users size={13} /> Access Governance
          </div>
          <h1>
            Members &amp; <span>Roles</span>
          </h1>
          <p>
            Inspect registered member accounts, Member IDs, 2FA status, role assignments, and
            account suspension controls.
          </p>
        </div>

        <div className="vx-cat-pills" role="tablist" aria-label="Filter Members">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'user', label: `Members (${counts.user})` },
            { id: 'admin', label: `Admins (${counts.admin})` },
            { id: 'suspended', label: `Suspended (${counts.suspended})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`vx-cat-pill ${filter === t.id ? 'is-active' : ''}`}
              onClick={() => setFilter(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="vx-vault-ledger" aria-label="Members Directory">
        <div className="vx-ledger-head" style={{ gap: 12, flexWrap: 'wrap' }}>
          <h2>Registered Accounts ({filtered.length})</h2>
          <div className="vx-input-wrap" style={{ minWidth: 240, maxWidth: 320 }}>
            <span className="vx-input-icon">
              <Search size={15} />
            </span>
            <input
              type="text"
              className="vx-input"
              style={{ height: 36, fontSize: '0.8rem' }}
              placeholder="Search username, email, Member ID..."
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
            No matching accounts found.
          </div>
        ) : (
          <div className="vx-ledger-table">
            <div className="vx-ledger-row is-header">
              <span>Member</span>
              <span>Member ID &amp; Upline</span>
              <span>Contact</span>
              <span>Role</span>
              <span>Status</span>
              <span>Actions</span>
            </div>

            {filtered.map((m) => (
              <div key={m.username} className="vx-ledger-row">
                <div>
                  <strong>@{m.username}</strong>
                  <div style={{ fontSize: '0.73rem', color: 'var(--vx-text-muted)' }}>
                    {m.firstName} {m.lastName}
                  </div>
                </div>

                <div>
                  <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.76rem', color: 'var(--vx-gold)' }}>
                    {m.memberId}
                  </span>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vx-text-muted)' }}>
                    {m.referredBy ? `Ref: ${m.referredBy}` : 'Direct / Root'}
                  </div>
                </div>

                <div style={{ fontSize: '0.74rem' }}>
                  <div>{m.email}</div>
                  <div style={{ color: 'var(--vx-text-muted)' }}>
                    {m.mobileNumber || '—'}{' '}
                    {m.twoFactorEnabled && (
                      <span style={{ color: 'var(--vx-success)', fontWeight: 700 }}>
                        • <ShieldCheck size={11} style={{ verticalAlign: 'middle' }} /> 2FA
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <select
                    className="vx-wd-select"
                    style={{ height: 32, fontSize: '0.76rem' }}
                    value={m.role}
                    disabled={busyUser === m.username || (m.role === 'super_admin' && currentRole !== 'super_admin')}
                    onChange={(e) => handleUpdate(m.username, { role: e.target.value })}
                    aria-label={`Role for ${m.username}`}
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                    {currentRole === 'super_admin' && <option value="super_admin">super_admin</option>}
                  </select>
                </div>

                <div>
                  <span
                    className={m.status === 'active' ? 'vx-live-pill' : 'vx-status-pending'}
                    style={
                      m.status === 'suspended'
                        ? {
                            background: 'rgba(248, 113, 113, 0.14)',
                            color: '#f87171',
                            borderColor: 'rgba(248, 113, 113, 0.3)',
                          }
                        : undefined
                    }
                  >
                    {m.status}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="vx-btn-ghost"
                    style={{ height: 30, padding: '0 10px', fontSize: '0.73rem' }}
                    onClick={() => openEditModal(m)}
                  >
                    <Eye size={13} /> Details / Edit
                  </button>
                  {m.role !== 'super_admin' && (
                    <button
                      type="button"
                      className="vx-btn-ghost"
                      style={{
                        height: 30,
                        padding: '0 10px',
                        fontSize: '0.74rem',
                        color: m.status === 'suspended' ? 'var(--vx-success)' : '#f87171',
                      }}
                      disabled={busyUser === m.username}
                      onClick={() => {
                        const isSuspended = m.status === 'suspended';
                        if (isSuspended) {
                          handleUpdate(m.username, { status: 'active' });
                          return;
                        }
                        setConfirmPrompt({
                          title: `Suspend @${m.username}?`,
                          message: `This will immediately suspend @${m.username}'s account access until reactivated.`,
                          confirmLabel: 'Yes, Suspend',
                          danger: true,
                          onConfirm: () => handleUpdate(m.username, { status: 'suspended' }),
                        });
                      }}
                    >
                      {m.status === 'suspended' ? 'Activate' : 'Suspend'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Member Full Details & Edit Modal */}
      {editMember && (
        <div
          className="vx-modal-backdrop"
          onClick={() => setEditMember(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Member Full Details & Edit"
        >
          <div
            className="vx-modal-card"
            style={{ maxWidth: 620, gridTemplateColumns: '1fr', padding: 24, maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vx-modal-head" style={{ marginBottom: 14 }}>
              <div>
                <div className="vx-active-eyebrow" style={{ marginBottom: 3 }}>
                  Member Profile • {editMember.memberId}
                </div>
                <h3>
                  @{editMember.username}{' '}
                  <span style={{ color: 'var(--vx-gold)', fontSize: '0.9rem' }}>
                    ({editMember.firstName} {editMember.lastName})
                  </span>
                </h3>
              </div>
              <button
                type="button"
                className="vx-icon-action"
                onClick={() => setEditMember(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            {/* Read-only Telemetry */}
            <div
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'rgba(24, 24, 24, 0.85)',
                border: '1px solid rgba(175, 254, 4, 0.2)',
                marginBottom: 14,
                fontSize: '0.76rem',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <span>
                  Joined:{' '}
                  <strong>
                    {editMember.createdAt ? new Date(editMember.createdAt).toLocaleString() : '—'}
                  </strong>
                </span>
                <span>
                  2FA:{' '}
                  <strong style={{ color: editMember.twoFactorEnabled ? 'var(--vx-success)' : 'var(--vx-text-muted)' }}>
                    {editMember.twoFactorEnabled ? 'Google Auth Enabled' : 'Disabled'}
                  </strong>{' '}
                  • API Keys: <strong>{editMember.apiKeysCount || 0}</strong>
                </span>
              </div>
              <div style={{ color: 'var(--vx-text-muted)' }}>
                USDT TRC20:{' '}
                <strong style={{ color: '#f8fafc', fontFamily: 'ui-monospace, monospace' }}>
                  {editMember.payoutAccounts?.usdtWallet || 'Not configured'}
                </strong>
              </div>
              <div style={{ color: 'var(--vx-text-muted)' }}>
                GCash:{' '}
                <strong style={{ color: '#f8fafc' }}>
                  {editMember.payoutAccounts?.gcashNumber
                    ? `${editMember.payoutAccounts.gcashNumber} (${editMember.payoutAccounts.gcashName || '—'})`
                    : 'Not configured'}
                </strong>
              </div>
            </div>

            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="vx-grid-2">
                <div className="vx-field">
                  <label className="vx-label" htmlFor="edFirstName">First Name</label>
                  <input
                    id="edFirstName"
                    type="text"
                    className="vx-input no-icon"
                    value={editForm.firstName}
                    onChange={(e) => setEditForm((p) => ({ ...p, firstName: e.target.value }))}
                    required
                  />
                </div>
                <div className="vx-field">
                  <label className="vx-label" htmlFor="edLastName">Last Name</label>
                  <input
                    id="edLastName"
                    type="text"
                    className="vx-input no-icon"
                    value={editForm.lastName}
                    onChange={(e) => setEditForm((p) => ({ ...p, lastName: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="vx-grid-2">
                <div className="vx-field">
                  <label className="vx-label" htmlFor="edEmail">Email Address</label>
                  <input
                    id="edEmail"
                    type="email"
                    className="vx-input no-icon"
                    value={editForm.email}
                    onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                    required
                  />
                </div>
                <div className="vx-field">
                  <label className="vx-label" htmlFor="edMobile">Mobile Number</label>
                  <input
                    id="edMobile"
                    type="text"
                    className="vx-input no-icon"
                    value={editForm.mobileNumber}
                    onChange={(e) => setEditForm((p) => ({ ...p, mobileNumber: e.target.value }))}
                  />
                </div>
              </div>

              <div className="vx-grid-2">
                <div className="vx-field">
                  <label className="vx-label" htmlFor="edReferredBy">Referred By (Username / ID)</label>
                  <input
                    id="edReferredBy"
                    type="text"
                    className="vx-input no-icon"
                    placeholder="Optional upline"
                    value={editForm.referredBy}
                    onChange={(e) => setEditForm((p) => ({ ...p, referredBy: e.target.value }))}
                  />
                </div>
                <div className="vx-field">
                  <label className="vx-label" htmlFor="edPassword">
                    New Password <span className="vx-label-optional">Optional (Min 8 chars)</span>
                  </label>
                  <input
                    id="edPassword"
                    type="password"
                    className="vx-input no-icon"
                    placeholder="Leave blank to keep current"
                    value={editForm.newPassword}
                    onChange={(e) => setEditForm((p) => ({ ...p, newPassword: e.target.value }))}
                  />
                </div>
              </div>

              <div className="vx-grid-2">
                <div className="vx-field">
                  <label className="vx-label" htmlFor="edRole">Role</label>
                  <select
                    id="edRole"
                    className="vx-wd-select"
                    style={{ height: 39 }}
                    value={editForm.role}
                    disabled={editMember.role === 'super_admin' && currentRole !== 'super_admin'}
                    onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))}
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                    {currentRole === 'super_admin' && <option value="super_admin">super_admin</option>}
                  </select>
                </div>
                <div className="vx-field">
                  <label className="vx-label" htmlFor="edStatus">Status</label>
                  <select
                    id="edStatus"
                    className="vx-wd-select"
                    style={{ height: 39 }}
                    value={editForm.status}
                    disabled={editMember.role === 'super_admin'}
                    onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}
                  >
                    <option value="active">active</option>
                    <option value="suspended">suspended</option>
                    <option value="pending">pending</option>
                  </select>
                </div>
              </div>

              {editError && (
                <div className="vx-alert is-error" role="alert">
                  <span>{editError}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
                <button
                  type="button"
                  className="vx-btn-ghost"
                  style={{ height: 38 }}
                  onClick={() => setEditMember(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="vx-btn-primary"
                  style={{ width: 'auto', padding: '0 18px', height: 38 }}
                  disabled={savingEdit}
                >
                  {savingEdit ? 'Saving...' : 'Save Member Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Confirmation Prompt Modal */}
      {confirmPrompt && (
        <div
          className="vx-modal-backdrop"
          style={{ zIndex: 1200 }}
          onClick={() => setConfirmPrompt(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Action"
        >
          <div
            className="vx-modal-card"
            style={{ maxWidth: 420, gridTemplateColumns: '1fr', padding: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  background: confirmPrompt.danger ? 'rgba(248, 113, 113, 0.14)' : 'rgba(175, 254, 4, 0.14)',
                  color: confirmPrompt.danger ? '#f87171' : 'var(--vx-gold)',
                }}
              >
                <AlertTriangle size={18} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>{confirmPrompt.title}</h3>
                <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: 'var(--vx-text-muted)', lineHeight: 1.45 }}>
                  {confirmPrompt.message}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
              <button
                type="button"
                className="vx-btn-ghost"
                style={{ height: 36 }}
                onClick={() => setConfirmPrompt(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="vx-btn-primary"
                style={{
                  width: 'auto',
                  padding: '0 16px',
                  height: 36,
                  background: confirmPrompt.danger ? '#ef4444' : undefined,
                  color: confirmPrompt.danger ? '#fff' : undefined,
                }}
                onClick={async () => {
                  const fn = confirmPrompt.onConfirm;
                  setConfirmPrompt(null);
                  await fn();
                }}
              >
                {confirmPrompt.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

