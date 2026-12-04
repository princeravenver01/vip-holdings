import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Plus, Trash2, Upload } from 'lucide-react';

const RISK_GROUPS = [
  { key: 'low', label: 'Low Risk' },
  { key: 'medium', label: 'Medium Risk' },
  { key: 'high', label: 'High Risk' },
];

export default function AdminProjects() {
  const [projects, setProjects] = useState([]);
  const [riskLevel, setRiskLevel] = useState('low');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [logoImage, setLogoImage] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadProjects = useCallback(async () => {
    try {
      const res = await fetch('/api/market/projects');
      if (res.ok) {
        const d = await res.json();
        setProjects(d.projects || []);
      }
    } catch (err) {
      console.error('Load projects error:', err);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setLogoImage(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!url.trim() || !logoImage) {
      showToast('Please provide both a project Link URL and a Logo image.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/market/admin/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ riskLevel, name: name.trim(), url: url.trim(), logoImage }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.message || 'Could not save project.');
      } else {
        setName('');
        setUrl('');
        setLogoImage('');
        showToast('Project added.');
        loadProjects();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    const res = await fetch(`/api/market/admin/projects/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Project removed.');
      loadProjects();
    }
  };

  return (
    <div className="vx-ov-page">
      {toast && (
        <div className="vx-alert is-info" role="status">
          <span>{toast}</span>
        </div>
      )}

      <section className="vx-ov-panel">
        <div className="vx-ov-panel-head">
          <div>
            <h2>Risk-Tiered Projects</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--vx-text-muted)' }}>
              Add project links and logos under Low Risk, Medium Risk, or High Risk. Displayed on the User Overview.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAdd}
          style={{ display: 'grid', gridTemplateColumns: '140px 1fr 1.4fr 1fr auto', gap: 10, alignItems: 'end' }}
        >
          <div className="vx-field">
            <label className="vx-label">Risk Group</label>
            <select
              className="vx-select"
              value={riskLevel}
              onChange={(e) => setRiskLevel(e.target.value)}
            >
              {RISK_GROUPS.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
          <div className="vx-field">
            <label className="vx-label">Project Name</label>
            <input
              type="text"
              className="vx-input no-icon"
              placeholder="e.g. Alpha Vault"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="vx-field">
            <label className="vx-label">Project Link (URL) *</label>
            <input
              type="url"
              className="vx-input no-icon"
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
          </div>
          <div className="vx-field">
            <label className="vx-label">Logo Image *</label>
            <label
              className="vx-btn-ghost"
              style={{ height: 40, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer', padding: '0 12px' }}
            >
              <Upload size={14} />
              <span>{logoImage ? 'Logo Selected ✓' : 'Upload Logo'}</span>
              <input type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
            </label>
          </div>
          <button type="submit" className="vx-btn-primary" style={{ height: 40, padding: '0 16px' }} disabled={saving}>
            <Plus size={14} /> {saving ? 'Saving...' : 'Add'}
          </button>
        </form>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16 }}>
        {RISK_GROUPS.map((g) => {
          const items = projects.filter((p) => p.riskLevel === g.key);
          return (
            <section key={g.key} className="vx-ov-panel">
              <div className="vx-ov-panel-head">
                <h3>
                  {g.label} ({items.length})
                </h3>
              </div>
              {items.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--vx-text-muted)' }}>No projects added yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {items.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: '#1c1c1c',
                        border: '1px solid rgba(255,255,255,0.07)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <img
                          src={p.logoPath}
                          alt={p.name || 'Project'}
                          style={{ width: 32, height: 32, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: 'block', fontSize: 13 }}>{p.name || 'Project'}</strong>
                          <a
                            href={p.url}
                            target="_blank"
                            rel="noreferrer"
                            style={{ fontSize: 11, color: '#affe04', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          >
                            <ExternalLink size={10} /> {p.url}
                          </a>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="vx-btn-ghost"
                        style={{ height: 28, padding: '0 8px' }}
                        onClick={() => handleDelete(p.id)}
                        aria-label="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
