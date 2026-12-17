import { useState } from 'react';
import { createBooking } from '../services/api.js';
import styles from '../styles/BookingForm.module.css';

export default function BookingForm({ resourceId, onSuccess }) {
  const [form, setForm] = useState({ userName: '', start: '', end: '' });
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setLoading(true);
    try {
      // datetime-local gives local time — convert to UTC ISO string for the API
      const startISO = new Date(form.start).toISOString();
      const endISO   = new Date(form.end).toISOString();
      const result = await createBooking({ resourceId, userName: form.userName, start: startISO, end: endISO });
      setSuccess(true);
      setForm({ userName: '', start: '', end: '' });
      onSuccess(result);
    } catch (err) {
      setError(err.response?.data?.details
        ? err.response.data.details.join(', ')
        : err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h3>New Booking</h3>
      {error   && <p className={styles.error}>{error}</p>}
      {success && <p className={styles.successMsg}>Booking created! Confirm it before the 5-minute hold expires.</p>}
      <label>
        Your Name
        <input name="userName" value={form.userName} onChange={handleChange} required placeholder="e.g. Alice" />
      </label>
      <label>
        Start
        <input type="datetime-local" name="start" value={form.start} onChange={handleChange} step="900" required />
      </label>
      <label>
        End
        <input type="datetime-local" name="end" value={form.end} onChange={handleChange} step="900" required />
      </label>
      <button type="submit" disabled={loading}>{loading ? 'Booking…' : 'Book Slot'}</button>
    </form>
  );
}
