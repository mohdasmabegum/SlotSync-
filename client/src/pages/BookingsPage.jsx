import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBookings } from '../hooks/useBookings.js';
import BookingCard from '../components/BookingCard.jsx';
import PageLayout from '../components/PageLayout.jsx';
import ToastContainer, { useToast } from '../components/Toast.jsx';
import styles from '../styles/BookingsPage.module.css';

const TABS = [
  { key: '',          label: 'All' },
  { key: 'pending',   label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function BookingsPage() {
  const navigate = useNavigate();
  const { toasts, show: showToast, dismiss } = useToast();
  const [date, setDate]     = useState('');
  const [tab, setTab]       = useState('');
  const [search, setSearch] = useState('');

  // Fetch all bookings (optionally filtered by date) — filter by status client-side
  // so tab counts are always accurate. tzOffset is added automatically by useBookings.
  const params = {};
  if (date) params.date = date;

  const { bookings, loading, error, confirm, cancel } = useBookings(params);

  const counts = useMemo(() => ({
    '':          bookings.length,
    pending:     bookings.filter(b => b.status === 'pending').length,
    confirmed:   bookings.filter(b => b.status === 'confirmed').length,
    cancelled:   bookings.filter(b => b.status === 'cancelled').length,
  }), [bookings]);

  const filtered = useMemo(() => {
    let result = bookings;
    if (tab) result = result.filter(b => b.status === tab);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(b =>
        (b.resourceId?.name || '').toLowerCase().includes(q) ||
        (b.userName || '').toLowerCase().includes(q)
      );
    }
    return result;
  }, [bookings, tab, search]);

  const handleConfirm = async (id) => {
    try {
      await confirm(id);
      showToast('Booking confirmed.', 'success');
    } catch (e) {
      showToast(e.response?.data?.error || e.message, 'error');
    }
  };

  const handleCancel = async (id) => {
    try {
      await cancel(id);
      showToast('Booking cancelled.', 'info');
    } catch (e) {
      showToast(e.response?.data?.error || e.message, 'error');
    }
  };

  return (
    <PageLayout
      title="Bookings"
      subtitle="Manage all resource reservations"
      actions={
        <button className="btn-primary" onClick={() => navigate('/schedule')}>
          + New Booking
        </button>
      }
    >
      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {TABS.map(t => (
            <button
              key={t.key}
              className={`${styles.tab} ${tab === t.key ? styles.tabActive : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
              <span className={`${styles.tabCount} ${tab === t.key ? styles.tabCountActive : ''}`}>
                {counts[t.key]}
              </span>
            </button>
          ))}
        </div>

        <div className={styles.filters}>
          <div className={styles.searchWrap}>
            <span className={styles.searchIcon}>🔍</span>
            <input
              className={styles.searchInput}
              placeholder="Search by resource or name…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && <button className={styles.clearBtn} onClick={() => setSearch('')}>✕</button>}
          </div>
          <div className={styles.dateWrap}>
            <span className={styles.dateLabel}>📅</span>
            <input
              type="date"
              className={styles.dateInput}
              value={date}
              onChange={e => setDate(e.target.value)}
            />
            {date && <button className={styles.clearBtn} onClick={() => setDate('')}>✕</button>}
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {loading ? (
        <div className={styles.list}>
          {[1,2,3,4].map(i => <div key={i} className={styles.skeleton} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyIcon}>📭</span>
          <p>
            {bookings.length === 0
              ? (date ? 'No bookings on this date.' : 'No bookings found.')
              : tab
                ? `No ${tab} bookings${date ? ' on this date' : ''}${search ? ' matching your search' : ''}.`
                : 'No bookings match your search.'}
          </p>
          {(search || date || tab) && (
            <button className="btn-secondary" onClick={() => { setSearch(''); setDate(''); setTab(''); }}>
              Clear filters
            </button>
          )}
          {!search && !date && !tab && (
            <button className="btn-primary" onClick={() => navigate('/schedule')}>
              Make a Booking
            </button>
          )}
        </div>
      ) : (
        <div className={styles.list}>
          {filtered.map(b => (
            <BookingCard key={b._id} booking={b} onConfirm={handleConfirm} onCancel={handleCancel} />
          ))}
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </PageLayout>
  );
}
