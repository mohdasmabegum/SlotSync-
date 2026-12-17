import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getResources, getAvailability, getWeekAvailability,
  createBooking, confirmBooking, cancelBooking
} from '../services/api.js';
import PageLayout from '../components/PageLayout.jsx';
import ToastContainer, { useToast } from '../components/Toast.jsx';
import styles from '../styles/SchedulePage.module.css';

// ── Helpers ────────────────────────────────────────────────────────────────
function toLocalDateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

function getWeekStart(anchor) {
  const day = anchor.getDay();
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() - ((day + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  return monday;
}

function getWeekDays(anchor) {
  const monday = getWeekStart(anchor);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

const DAY_LABELS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
// Business hours 07:00–22:00 local
const HOURS = Array.from({ length: 15 }, (_, i) => i + 7);

// ── Countdown hook ─────────────────────────────────────────────────────────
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

// ── Booking Modal ──────────────────────────────────────────────────────────
function BookingModal({ slot, resourceId, resourceName, onClose, onBooked, onError }) {
  const [userName, setUserName]     = useState('');
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState(null);
  const [booking, setBooking]       = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const remaining = useCountdown(booking?.expiresAt);
  const isExpired = remaining !== null && remaining <= 0;
  const isUrgent  = remaining !== null && remaining > 0 && remaining < 60000;

  // slot.startUTC and slot.endUTC are ISO strings from the API
  const localStart = new Date(slot.startUTC).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const localEnd   = new Date(slot.endUTC).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const localDate  = new Date(slot.startUTC).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

  const handleBook = async e => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await createBooking({ resourceId, userName, start: slot.startUTC, end: slot.endUTC });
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
      onBooked('Booking confirmed!');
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
      onBooked('Hold released.');
    } catch (err) {
      const msg = err.response?.data?.error || err.message;
      setError(msg);
      onError && onError(msg);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.bookModal}>
        <div className={styles.bookModalHeader}>
          <div>
            <h2>{booking ? 'Confirm Your Hold' : 'Book Slot'}</h2>
            <p className={styles.bookModalSub}>{resourceName} · {localDate} · {localStart}–{localEnd}</p>
          </div>
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
        </div>

        {error && <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div>}

        {!booking ? (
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
            <div className={styles.bookFormActions}>
              <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={loading || !userName.trim()}>
                {loading ? 'Creating hold…' : 'Reserve Slot'}
              </button>
            </div>
          </form>
        ) : (
          <div className={styles.holdSection}>
            <div className={`${styles.countdown} ${isExpired ? styles.countdownExpired : isUrgent ? styles.countdownUrgent : ''}`}>
              <span className={styles.countdownIcon}>{isExpired ? '⚠️' : '⏱'}</span>
              <div>
                <div className={styles.countdownLabel}>Hold expires in</div>
                <div className={styles.countdownValue}>{fmtCountdown(remaining)}</div>
              </div>
            </div>
            <p className={styles.holdHint}>Confirm within 5 minutes or the slot will be released.</p>
            <div className={styles.bookFormActions}>
              <button className="btn-secondary" onClick={handleCancel} disabled={cancelling}>
                {cancelling ? '…' : 'Release Hold'}
              </button>
              <button className="btn-success" onClick={handleConfirm} disabled={confirming || isExpired}>
                {confirming ? 'Confirming…' : '✓ Confirm Booking'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
export default function SchedulePage() {
  const { toasts, show: showToast, dismiss } = useToast();
  const [resources, setResources]               = useState([]);
  const [selectedResource, setSelectedResource] = useState('');
  const [anchor, setAnchor]                     = useState(() => { const d = new Date(); d.setHours(0,0,0,0); return d; });
  const [view, setView]                         = useState('week');
  const [slotData, setSlotData]                 = useState({});
  const [loading, setLoading]                   = useState(false);
  const [error, setError]                       = useState(null);
  const [bookingSlot, setBookingSlot]           = useState(null);
  const [refreshKey, setRefreshKey]             = useState(0);

  const anchorRef = useRef(anchor);
  anchorRef.current = anchor;

  useEffect(() => {
    getResources()
      .then(r => {
        setResources(r);
        if (r.length > 0) setSelectedResource(r[0]._id);
      })
      .catch(() => {});
  }, []);

  const loadSlots = useCallback(() => {
    if (!selectedResource) return;
    setLoading(true);
    setError(null);
    const currentAnchor = anchorRef.current;

    if (view === 'week') {
      const weekStart = toLocalDateString(getWeekStart(currentAnchor));
      getWeekAvailability(selectedResource, weekStart)
        .then(results => {
          const map = {};
          results.forEach(({ slots }) => {
            slots.forEach(s => {
              const localDs = toLocalDateString(new Date(s.startUTC));
              if (!map[localDs]) map[localDs] = [];
              map[localDs].push(s);
            });
          });
          setSlotData(map);
        })
        .catch(e => setError(e.response?.data?.error || e.message))
        .finally(() => setLoading(false));
    } else {
      const dateStr = toLocalDateString(currentAnchor);
      getAvailability(selectedResource, dateStr)
        .then(data => {
          const map = {};
          data.slots.forEach(s => {
            const localDs = toLocalDateString(new Date(s.startUTC));
            if (!map[localDs]) map[localDs] = [];
            map[localDs].push(s);
          });
          setSlotData(map);
        })
        .catch(e => setError(e.response?.data?.error || e.message))
        .finally(() => setLoading(false));
    }
  // anchor is read via anchorRef; include anchor as dep via the effect below
  }, [selectedResource, view, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-run when anchor changes (anchorRef keeps it stable inside loadSlots)
  useEffect(() => { loadSlots(); }, [loadSlots, anchor]); // eslint-disable-line react-hooks/exhaustive-deps

  const prevPeriod = () => setAnchor(a => {
    const d = new Date(a); d.setDate(d.getDate() - (view === 'week' ? 7 : 1)); return d;
  });
  const nextPeriod = () => setAnchor(a => {
    const d = new Date(a); d.setDate(d.getDate() + (view === 'week' ? 7 : 1)); return d;
  });
  const goToday = () => { const d = new Date(); d.setHours(0,0,0,0); setAnchor(d); };

  const weekDays = getWeekDays(anchor);
  const daysToRender = view === 'week' ? weekDays : [anchor];
  const todayStr = toLocalDateString(new Date());

  const formatHeader = () => {
    if (view === 'day') {
      return anchor.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    }
    const s = weekDays[0], e = weekDays[6];
    if (s.getMonth() === e.getMonth()) return s.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    return `${s.toLocaleDateString(undefined, { month: 'short' })} – ${e.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`;
  };

  // Get slots for a given local date and local hour
  function getSlotsForHour(date, hour) {
    const ds = toLocalDateString(date);
    return (slotData[ds] || []).filter(s => new Date(s.startUTC).getHours() === hour);
  }

  const selectedRes = resources.find(r => r._id === selectedResource);

  const handleSlotClick = (slot) => {
    if (!slot.available) return;
    setBookingSlot(slot);
  };

  const handleBooked = (msg) => {
    setBookingSlot(null);
    setRefreshKey(k => k + 1);
    if (msg) showToast(msg, msg.toLowerCase().includes('release') ? 'info' : 'success');
  };

  return (
    <PageLayout
      title="Schedule"
      subtitle="View availability and book slots"
      actions={
        <div className={styles.viewToggle}>
          <button className={view === 'week' ? styles.toggleActive : styles.toggleBtn} onClick={() => setView('week')}>Week</button>
          <button className={view === 'day'  ? styles.toggleActive : styles.toggleBtn} onClick={() => setView('day')}>Day</button>
        </div>
      }
    >
      <div className={styles.toolbar}>
        <div className={styles.navGroup}>
          <button className={styles.navBtn} onClick={prevPeriod}>‹</button>
          <button className={styles.todayBtn} onClick={goToday}>Today</button>
          <button className={styles.navBtn} onClick={nextPeriod}>›</button>
          <span className={styles.periodLabel}>{formatHeader()}</span>
        </div>
        <div className={styles.resourceSelect}>
          <label>Resource:</label>
          <select value={selectedResource} onChange={e => setSelectedResource(e.target.value)}>
            {resources.length === 0
              ? <option value="">No resources</option>
              : resources.map(r => <option key={r._id} value={r._id}>{r.name}</option>)
            }
          </select>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 12 }}>{error}</div>}

      {resources.length === 0 && !loading ? (
        <div className={styles.noResources}>
          <p>No resources available. Add a resource first.</p>
        </div>
      ) : (
        <>
          <div className={styles.calendarWrap}>
            <div
              className={styles.calendar}
              style={{ gridTemplateColumns: `60px repeat(${daysToRender.length}, 1fr)` }}
            >
              {/* Header row */}
              <div className={styles.timeGutter} />
              {daysToRender.map(d => {
                const ds = toLocalDateString(d);
                const isToday = ds === todayStr;
                return (
                  <div key={ds} className={`${styles.dayHeader} ${isToday ? styles.todayHeader : ''}`}>
                    <span className={styles.dayName}>{DAY_LABELS[(d.getDay() + 6) % 7]}</span>
                    <span className={`${styles.dayNum} ${isToday ? styles.todayNum : ''}`}>{d.getDate()}</span>
                  </div>
                );
              })}

              {/* Hour rows */}
              {HOURS.map(hour => (
                <div key={hour} style={{ display: 'contents' }}>
                  <div className={styles.hourLabel}>{String(hour).padStart(2, '0')}:00</div>
                  {daysToRender.map(d => {
                    const ds = toLocalDateString(d);
                    const slots = getSlotsForHour(d, hour);
                    return (
                      <div key={`${ds}-${hour}`} className={styles.hourCell}>
                        {loading
                          ? Array.from({ length: 4 }, (_, i) => <div key={i} className={styles.slotLoading} />)
                          : slots.length === 0
                            ? Array.from({ length: 4 }, (_, i) => (
                                <div key={i} className={`${styles.slot} ${styles.slotAvailable}`}
                                  style={{ opacity: 0.3, cursor: 'default' }} />
                              ))
                            : slots.map(s => {
                                const localTime = new Date(s.startUTC).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                const mins = new Date(s.startUTC).getMinutes();
                                return (
                                  <div
                                    key={s.slot}
                                    className={`${styles.slot} ${
                                      s.available ? styles.slotAvailable
                                      : s.status === 'pending' ? styles.slotPending
                                      : styles.slotBooked
                                    }`}
                                    onClick={() => handleSlotClick(s)}
                                    title={s.available ? `Book ${localTime}` : `${s.userName || ''} (${s.status})`}
                                  >
                                    {s.available
                                      ? <span className={styles.slotMins}>{String(mins).padStart(2,'0')}</span>
                                      : <span className={styles.slotUser}>{s.userName}</span>
                                    }
                                  </div>
                                );
                              })
                        }
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className={styles.legend}>
            <span><span className={`${styles.legendDot} ${styles.ldAvailable}`} />Available (click to book)</span>
            <span><span className={`${styles.legendDot} ${styles.ldPending}`} />Pending hold</span>
            <span><span className={`${styles.legendDot} ${styles.ldBooked}`} />Confirmed</span>
          </div>
        </>
      )}

      {bookingSlot && selectedRes && (
        <BookingModal
          slot={bookingSlot}
          resourceId={selectedResource}
          resourceName={selectedRes.name}
          onClose={() => setBookingSlot(null)}
          onBooked={handleBooked}
          onError={msg => showToast(msg, 'error')}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </PageLayout>
  );
}
