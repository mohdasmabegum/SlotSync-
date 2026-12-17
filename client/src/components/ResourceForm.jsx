import { useState } from 'react';
import { createResource } from '../services/api.js';
import { RESOURCE_TYPES } from '../constants.js';
import styles from '../styles/ResourceForm.module.css';

export default function ResourceForm({ onSuccess }) {
  const [form, setForm] = useState({ name: '', type: '', capacity: '', description: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const handleChange = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await createResource({ ...form, capacity: Number(form.capacity) });
      setForm({ name: '', type: '', capacity: '', description: '' });
      setOpen(false);
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.details
        ? err.response.data.details.join(', ')
        : err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <button className={styles.addBtn} onClick={() => setOpen(true)}>+ Add Resource</button>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h3>Add Resource</h3>
      {error && <p className={styles.error}>{error}</p>}
      <label>
        Name
        <input name="name" value={form.name} onChange={handleChange} required placeholder="e.g. Conference Room A" />
      </label>
      <label>
        Type
        <select name="type" value={form.type} onChange={handleChange} required>
          <option value="">Select type…</option>
          {RESOURCE_TYPES.map(t => (
            <option key={t} value={t}>{t.replace('_', ' ')}</option>
          ))}
        </select>
      </label>
      <label>
        Capacity
        <input type="number" name="capacity" value={form.capacity} onChange={handleChange} min="1" required />
      </label>
      <label>
        Description (optional)
        <input name="description" value={form.description} onChange={handleChange} placeholder="Optional description" />
      </label>
      <div className={styles.actions}>
        <button type="submit" disabled={loading}>{loading ? 'Saving…' : 'Save'}</button>
        <button type="button" className={styles.cancel} onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
