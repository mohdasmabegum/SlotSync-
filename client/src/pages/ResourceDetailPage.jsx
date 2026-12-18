import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getResource, getAvailability, createBooking, confirmBooking, cancelBooking } from '../services/api.js';
import { useBookings } from '../hooks/useBookings.js';
import BookingCard from '../components/BookingCard.jsx';
import PageLayout from '../components/PageLayout.jsx';
import ToastContainer, { useToast } from '../components/Toast.jsx';
import { TYPE_ICONS, RESOURCE_TYPE_LABELS } from '../constants.js';
import styles from '../styles/ResourceDetailPage.module.css';

function toLocalDateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

// ── Countdown ──────────────────────────────────────────────────────────────
function useCountdown(expiresAt) {
  const [ms, setMs] = useState(null);
  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => setMs(Math.max(0, new Date(expiresAt) - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  return ms;
}

function fmtCountdown(ms) {
  if (ms === null) return '--:--';
  if (ms <= 0) return 'Expired';
  return `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
}

// ── Availability Calendar ──────────────────────────────────────────────────
function AvailabilityCalendar({ resourceId, selectedDate, onDateChange, onSlotSelect, selectedSlots, refreshKey }) {
  const [slots, setSlots]     = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);

  useEffect(() => {
    if (!resourceId || !selectedDate) return;
    setLoading(true);
    setError(null);
    getAvailability(resourceId, selectedDate)
      .then(data => setSlots(data.slots))
      .catch(e => setError(e.response?.data?.error || e.message))
      .finally(() => setLoading(false));
  }, [resourceId, selectedDate, refreshKey]);

  // Group by local hour using startUTC
  const byHour = {};
  slots.forEach(s => {
    const h = String(new Date(s.startUTC).getHours()).padStart(2, '0');
    if (!byHour[h]) byHour[h] = [];
    byHour[h].push(s);
  });

  // Only show hours 07–21 (business hours)
  const businessHours = Object.entries(byHour)
    .filter(([h]) => parseInt(h) >= 7 && parseInt(h) <= 21)
    .sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className={styles.calendarSection}>
      <div className={styles.calendarHeader}>
        <h3>Availability</h3>
        <input
          type="date"
          value={selectedDate}
          onChange={e => onDateChange(e.target.value)}
          min={toLocalDateString(new Date())}
          className={styles.datePicker}
        />
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 12 }}>{error}</div>}

      {loading ? (
        <div className={styles.slotsLoading}>
          {[1,2,3,4].map(i => <div key={i} className={styles.slotSkeleton} />)}
        </div>
      ) : slots.length === 0 ? (
        <p className={styles.noSlots}>Select a date to view availability.</p>
      ) : (
        <div className={styles.hoursGrid}>
          {businessHours.map(([hour, hourSlots]) => (
            <div key={hour} className={styles.hourRow}>
              <span className={styles.hourLabel}>{hour}:00</span>
              <div className={styles.slotRow}>
                {hourSlots.map(s => {
                  const isSelected = selectedSlots.includes(s.slot);
                  const localTime = new Date(s.startUTC).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  return (
                    <button
                      key={s.slot}
                      disabled={!s.available}
                      onClick={() => s.available && onSlotSelect(s)}
                      className={`${styles.slotBtn} ${
                        !s.available
                          ? s.status === 'pending' ? styles.slotPending : styles.slotBooked
                          : isSelected ? styles.slotSelected : styles.slotFree
                      }`}
                      title={s.available ? localTime : `${s.userName || ''} (${s.status})`}
                    >
                      {String(new Date(s.startUTC).getMinutes()).padStart(2,'0')}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className={styles.slotLegend}>
        <span><span className={`${styles.legendBox} ${styles.slotFree}`} />Available</span>
        <span><span className={`${styles.legendBox} ${styles.slotSelected}`} />Selected</span>
        <span><span className={`${styles.legendBox} ${styles.slotPending}`} />Pending</span>
        <span><span className={`${styles.legendBox} ${styles.slotBooked}`} />Booked</span>
      </div>
    </div>
  );
}

// ── Booking Panel ──────────────────────────────────────────────────────────
function BookingPanel({ resourceId, selectedSlotObjects, onClear, onSuccess, onError }) {
  const [userName, setUserName]     = useState('');
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState(null);
  const [booking, setBooking]       = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const remaining = useCountdown(booking?.expiresAt);
  const isExpired = remaining !== null && remaining <= 0;
  const isUrgent  = remaining !== null && remaining > 0 && remaining < 60000;

  useEffect(() => {
    if (selectedSlotObjects.length === 0) {
      setBooking(null);
      setUserName('');
      setError(null);
    }
  }, [selectedSlotObjects.length]);

  if (selectedSlotObjects.length === 0) return null;

  // Sort by startUTC to get correct start/end
  const sorted   = [...selectedSlotObjects].sort((a, b) => a.startUTC.localeCompare(b.startUTC));
  const startISO = sorted[0].startUTC;
  const endISO   = sorted[sorted.length - 1].endUTC;
  const startLocal = new Date(startISO).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const endLocal   = new Date(endISO).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const duration   = sorted.length * 15;

  const handleBook = async e => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await createBooking({ resourceId, userName, start: startISO, end: endISO });
      setBooking(res.booking);
    } catch (err) {
      setError(err.response?.data?.details?.join(', ') || err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    setConfirming(true);
    setError(null);
    try {
      await confirmBooking(booking._id);
      setBooking(null);
      setUserName('');
      onSuccess('Booking confirmed!');
    } catch (err) {
      const msg = err.response?.data?.error || err.message;
      setError(msg);
      onError && onError(msg);
    } finally {
      setConfirming(false);
    }
  };

  const handleCancel = async () => {
    setCancelling(true);
    setError(null);
    try {
      await cancelBooking(booking._id);
      setBooking(null);
      setUserName('');
      onSuccess('Hold released.');
    } catch (err) {
      const msg = err.response?.data?.error || err.message;
      setError(msg);
      onError && onError(msg);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className={styles.bookingPanel}>
      {!booking ? (
        <>
          <h3>Book Selected Slots</h3>
          <div className={styles.selectedInfo}>
            <span>🕐 {startLocal} – {endLocal}</span>
            <span>⏱ {duration} min ({sorted.length} slot{sorted.length > 1 ? 's' : ''})</span>
          </div>
          {error && <div className="alert alert-error" style={{ marginBottom: 12 }}>{error}</div>}
          <form onSubmit={handleBook} className={styles.bookForm}>
            <label className="form-label">
              Your Name
              <input
                value={userName}
                onChange={e => setUserName(e.target.value)}
                required
                placeholder="e.g. Alice Smith"
                autoFocus
              />
            </label>
            <div className={styles.bookActions}>
              <button type="button" className="btn-secondary" onClick={onClear}>Clear</button>
              <button type="submit" className="btn-primary" disabled={loading || !userName.trim()}>
                {loading ? 'Creating hold…' : 'Reserve Slot'}
              </button>
            </div>
          </form>
        </>
      ) : (
        <>
          <h3>Confirm Your Hold</h3>
          <div className={`${styles.countdown} ${isExpired ? styles.countdownExpired : isUrgent ? styles.countdownUrgent : ''}`}>
            <span className={styles.countdownIcon}>{isExpired ? '⚠️' : '⏱'}</span>
            <div>
              <div className={styles.countdownLabel}>Hold expires in</div>
              <div className={styles.countdownValue}>{fmtCountdown(remaining)}</div>
            </div>
          </div>
          <p className={styles.holdHint}>Confirm within 5 minutes or the slot will be released automatically.</p>
          {error && <div className="alert alert-error" style={{ marginBottom: 12 }}>{error}</div>}
          <div className={styles.bookActions}>
            <button className="btn-secondary" onClick={handleCancel} disabled={cancelling}>
              {cancelling ? '…' : 'Release Hold'}
            </button>
            <button className="btn-success" onClick={handleConfirm} disabled={confirming || isExpired}>
              {confirming ? 'Confirming…' : '✓ Confirm Booking'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
export default function ResourceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toasts, show: showToast, dismiss } = useToast();
  const [resource, setResource]           = useState(null);
  const [resError, setResError]           = useState(null);
  const [selectedDate, setSelectedDate]   = useState(toLocalDateString(new Date()));
  const [selectedSlotObjects, setSelectedSlotObjects] = useState([]);
  const [calRefreshKey, setCalRefreshKey] = useState(0);

  const { bookings, loading: bookingsLoading, error: bookingsError, refetch, confirm, cancel } =
    useBookings({ resourceId: id });

  useEffect(() => {
    getResource(id)
      .then(setResource)
      .catch(e => setResError(e.response?.data?.error || e.message));
  }, [id]);

  const handleSlotSelect = slotObj => {
    setSelectedSlotObjects(prev => {
      const exists = prev.find(s => s.slot === slotObj.slot);
      return exists
        ? prev.filter(s => s.slot !== slotObj.slot)
        : [...prev, slotObj];
    });
  };

  const handleBookingAction = (msg) => {
    setSelectedSlotObjects([]);
    setCalRefreshKey(k => k + 1);
    refetch();
    if (msg) showToast(msg, msg.toLowerCase().includes('cancel') || msg.toLowerCase().includes('release') ? 'info' : 'success');
  };

  const handleConfirmCard = async (bookingId) => {
    try {
      await confirm(bookingId);
      setSelectedSlotObjects([]);
      setCalRefreshKey(k => k + 1);
      showToast('Booking confirmed!', 'success');
    } catch (e) {
      showToast(e.response?.data?.error || e.message, 'error');
    }
  };

  const handleCancelCard = async (bookingId) => {
    try {
      await cancel(bookingId);
      setSelectedSlotObjects([]);
      setCalRefreshKey(k => k + 1);
      showToast('Booking cancelled.', 'info');
    } catch (e) {
      showToast(e.response?.data?.error || e.message, 'error');
    }
  };

  if (resError) return (
    <PageLayout>
      <div className="alert alert-error" style={{ marginBottom: 16 }}>{resError}</div>
      <button className="btn-secondary" onClick={() => navigate('/resources')}>← Back to Resources</button>
    </PageLayout>
  );

  if (!resource) return (
    <PageLayout><div className={styles.loadingPage}>Loading resource…</div></PageLayout>
  );

  const activeBookings    = bookings.filter(b => b.status !== 'cancelled');
  const cancelledBookings = bookings.filter(b => b.status === 'cancelled');

  return (
    <PageLayout
      title={resource.name}
      subtitle={`${RESOURCE_TYPE_LABELS[resource.type] || resource.type} · Capacity: ${resource.capacity}`}
      actions={<button className="btn-secondary" onClick={() => navigate('/resources')}>← Back</button>}
    >
      {resource.description && <p className={styles.desc}>{resource.description}</p>}

      <div className={styles.layout}>
        <div className={styles.leftCol}>
          <AvailabilityCalendar
            resourceId={id}
            selectedDate={selectedDate}
            onDateChange={date => { setSelectedDate(date); setSelectedSlotObjects([]); }}
            onSlotSelect={handleSlotSelect}
            selectedSlots={selectedSlotObjects.map(s => s.slot)}
            refreshKey={calRefreshKey}
          />
          <BookingPanel
            resourceId={id}
            selectedSlotObjects={selectedSlotObjects}
            onClear={() => setSelectedSlotObjects([])}
            onSuccess={handleBookingAction}
            onError={msg => showToast(msg, 'error')}
          />
        </div>

        <div className={styles.rightCol}>
          <div className={styles.bookingsSection}>
            <h3>Active Bookings</h3>
            {bookingsLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[1,2].map(i => <div key={i} className={styles.skeletonRow} />)}
              </div>
            ) : bookingsError ? (
              <div className="alert alert-error">{bookingsError}</div>
            ) : activeBookings.length === 0 ? (
              <p className={styles.emptyText}>No active bookings for this resource.</p>
            ) : (
              <div className={styles.bookingList}>
                {activeBookings.map(b => (
                  <BookingCard key={b._id} booking={b} onConfirm={handleConfirmCard} onCancel={handleCancelCard} />
                ))}
              </div>
            )}

            {cancelledBookings.length > 0 && (
              <>
                <h3 style={{ marginTop: 24, marginBottom: 12 }}>Cancelled</h3>
                <div className={styles.bookingList}>
                  {cancelledBookings.map(b => (
                    <BookingCard key={b._id} booking={b} onConfirm={handleConfirmCard} onCancel={handleCancelCard} />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </PageLayout>
  );
}
