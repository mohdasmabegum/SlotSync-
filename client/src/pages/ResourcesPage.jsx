import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getResources, createResource, updateResource, deactivateResource, reactivateResource } from '../services/api.js';
import { RESOURCE_TYPES, RESOURCE_TYPE_LABELS, TYPE_ICONS } from '../constants.js';
import PageLayout from '../components/PageLayout.jsx';
import ToastContainer, { useToast } from '../components/Toast.jsx';
import styles from '../styles/ResourcesPage.module.css';

// ── Resource Modal (create + edit) ─────────────────────────────────────────
function ResourceModal({ initial, onSave, onClose }) {
  const isEdit = !!initial?._id;
  const [form, setForm] = useState({
    name:        initial?.name        ?? '',
    type:        initial?.type        ?? '',
    capacity:    initial?.capacity    != null ? String(initial.capacity) : '',
    description: initial?.description ?? '',
  });
  const [error, setError]   = useState(null);
  const [saving, setSaving] = useState(false);

  const set = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = { ...form, capacity: Number(form.capacity) };
      if (isEdit) {
        await updateResource(initial._id, payload);
      } else {
        await createResource(payload);
      }
      onSave(isEdit ? 'Resource updated successfully.' : 'Resource created successfully.');
    } catch (err) {
      setError(err.response?.data?.details?.join(', ') || err.response?.data?.error || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h2>{isEdit ? 'Edit Resource' : 'Add Resource'}</h2>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
        </div>
        {error && <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div>}
        <form onSubmit={handleSubmit} className={styles.modalForm}>
          <label className="form-label">
            Name
            <input name="name" value={form.name} onChange={set} required placeholder="e.g. Conference Room A" />
          </label>
          <label className="form-label">
            Type
            <select name="type" value={form.type} onChange={set} required>
              <option value="">Select type…</option>
              {RESOURCE_TYPES.map(t => <option key={t} value={t}>{RESOURCE_TYPE_LABELS[t]}</option>)}
            </select>
          </label>
          <label className="form-label">
            Capacity
            <input type="number" name="capacity" value={form.capacity} onChange={set} min="1" required placeholder="e.g. 10" />
          </label>
          <label className="form-label">
            Description <span className={styles.optional}>(optional)</span>
            <textarea name="description" value={form.description} onChange={set} rows={2} placeholder="Optional description" />
          </label>
          <div className={styles.modalActions}>
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Resource'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Deactivate Confirm Dialog ──────────────────────────────────────────────
function DeactivateDialog({ resource, onConfirm, onClose }) {
  const [loading, setLoading] = useState(false);
  const go = async () => { setLoading(true); await onConfirm(); setLoading(false); };
  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h2>Deactivate Resource</h2>
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
        </div>
        <p className={styles.confirmText}>
          Deactivate <strong>{resource.name}</strong>? It will no longer accept new bookings.
          Existing confirmed bookings are unaffected.
        </p>
        <div className={styles.modalActions}>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-danger" onClick={go} disabled={loading}>
            {loading ? 'Deactivating…' : 'Deactivate'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
export default function ResourcesPage() {
  const navigate = useNavigate();
  const { toasts, show: showToast, dismiss } = useToast();
  const [resources, setResources]           = useState([]);
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState(null);
  const [modal, setModal]                   = useState(null);
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [search, setSearch]                 = useState('');
  const [typeFilter, setTypeFilter]         = useState('');
  const [showInactive, setShowInactive]     = useState(false);

  const fetchResources = useCallback(() => {
    setLoading(true);
    setError(null);
    getResources({ includeInactive: true })
      .then(setResources)
      .catch(e => setError(e.response?.data?.error || e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchResources(); }, [fetchResources]);

  const handleDeactivate = async () => {
    try {
      await deactivateResource(deactivateTarget._id);
      setDeactivateTarget(null);
      fetchResources();
      showToast(`"${deactivateTarget.name}" deactivated.`, 'info');
    } catch (e) {
      setError(e.response?.data?.error || e.message);
      setDeactivateTarget(null);
    }
  };

  const handleReactivate = async (resource) => {
    try {
      await reactivateResource(resource._id);
      fetchResources();
      showToast(`"${resource.name}" reactivated.`, 'success');
    } catch (e) {
      showToast(e.response?.data?.error || e.message, 'error');
    }
  };

  const filtered = resources.filter(r => {
    const matchSearch = r.name.toLowerCase().includes(search.toLowerCase()) ||
                        (r.description || '').toLowerCase().includes(search.toLowerCase());
    const matchType   = !typeFilter || r.type === typeFilter;
    const matchActive = showInactive ? true : r.is_active !== false;
    return matchSearch && matchType && matchActive;
  });

  const activeCount   = resources.filter(r => r.is_active !== false).length;
  const inactiveCount = resources.filter(r => r.is_active === false).length;

  return (
    <PageLayout
      title="Resources"
      subtitle={`${activeCount} active${inactiveCount > 0 ? ` · ${inactiveCount} inactive` : ''}`}
      actions={<button className="btn-primary" onClick={() => setModal('add')}>+ Add Resource</button>}
    >
      {/* Filters */}
      <div className={styles.filters}>
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon}>🔍</span>
          <input
            className={styles.searchInput}
            placeholder="Search resources…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && <button className={styles.clearSearch} onClick={() => setSearch('')}>✕</button>}
        </div>
        <select className={styles.typeSelect} value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
          <option value="">All types</option>
          {RESOURCE_TYPES.map(t => <option key={t} value={t}>{RESOURCE_TYPE_LABELS[t]}</option>)}
        </select>
        <button
          className={showInactive ? styles.filterBtnActive : styles.filterBtn}
          onClick={() => setShowInactive(v => !v)}
        >
          {showInactive ? '✓ ' : ''}Show inactive{inactiveCount > 0 ? ` (${inactiveCount})` : ''}
        </button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {loading ? (
        <div className={styles.grid}>
          {[1,2,3,4,5,6].map(i => <div key={i} className={styles.skeleton} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.empty}>
          {resources.length === 0 ? (
            <>
              <span className={styles.emptyIcon}>🏢</span>
              <p>No resources yet. Add your first resource to get started.</p>
              <button className="btn-primary" onClick={() => setModal('add')}>+ Add Resource</button>
            </>
          ) : (
            <>
              <span className={styles.emptyIcon}>🔍</span>
              <p>No resources match your filters.</p>
              <button className="btn-secondary" onClick={() => { setSearch(''); setTypeFilter(''); }}>Clear filters</button>
            </>
          )}
        </div>
      ) : (
        <div className={styles.grid}>
          {filtered.map(r => (
            <div key={r._id} className={`${styles.card} ${r.is_active === false ? styles.cardInactive : ''}`}>
              <div className={styles.cardTop} onClick={() => r.is_active !== false && navigate(`/resources/${r._id}`)}>
                <div className={styles.typeIconWrap}>{TYPE_ICONS[r.type] || '📦'}</div>
                <div className={styles.cardInfo}>
                  <h3>{r.name}</h3>
                  <div className={styles.cardBadges}>
                    <span className={styles.typeBadge}>{RESOURCE_TYPE_LABELS[r.type] || r.type}</span>
                    {r.is_active === false && <span className="badge badge-inactive">Inactive</span>}
                  </div>
                </div>
              </div>
              <div className={styles.cardMeta} onClick={() => r.is_active !== false && navigate(`/resources/${r._id}`)}>
                <span className={styles.capacityTag}>👥 {r.capacity} {r.capacity === 1 ? 'seat' : 'seats'}</span>
                {r.description && <p className={styles.desc}>{r.description}</p>}
              </div>
              <div className={styles.cardActions}>
                {r.is_active !== false ? (
                  <button className={styles.viewBtn} onClick={() => navigate(`/resources/${r._id}`)}>
                    View & Book
                  </button>
                ) : (
                  <button className={styles.reactivateBtn} onClick={e => { e.stopPropagation(); handleReactivate(r); }}>
                    Reactivate
                  </button>
                )}
                <button className={styles.editBtn} onClick={e => { e.stopPropagation(); setModal(r); }}>
                  Edit
                </button>
                {r.is_active !== false && (
                  <button className={styles.deleteBtn} onClick={e => { e.stopPropagation(); setDeactivateTarget(r); }}>
                    Deactivate
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <ResourceModal
          initial={modal === 'add' ? null : modal}
          onSave={(msg) => { setModal(null); fetchResources(); showToast(msg, 'success'); }}
          onClose={() => setModal(null)}
        />
      )}

      {deactivateTarget && (
        <DeactivateDialog
          resource={deactivateTarget}
          onConfirm={handleDeactivate}
          onClose={() => setDeactivateTarget(null)}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </PageLayout>
  );
}
