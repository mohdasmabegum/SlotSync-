import { useState, useEffect } from 'react';
import styles from '../styles/BookingCard.module.css';

function useCountdown(expiresAt) {
  const [remaining, setRemaining] = useState(null);
  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => {
      const diff = new Date(expiresAt) - Date.now();
      setRemaining(diff <= 0 ? 0 : diff);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  return remaining;
}

function formatCountdown(ms) {
  if (ms === null) return null;
  if (ms <= 0) return 'Expired';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function BookingCard({ booking, onConfirm, onCancel }) {
  const [actionError, setActionError] = useState(null);
  const [confirming, setConfirming]   = useState(false);
  const [cancelling, setCancelling]   = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const resource  = booking.resourceId;
  const remaining = useCountdown(booking.status === 'pending' ? booking.expiresAt : null);
  const countdown = formatCountdown(remaining);
  const isExpired = remaining !== null && remaining <= 0;
  const isUrgent  = remaining !== null && remaining > 0 && remaining < 60000;

  const handleConfirm = async () => {
    setActionError(null);
    setConfirming(true);
    try { await onConfirm(booking._id); }
    catch (e) { setActionError(e.response?.data?.error || e.message); }
    finally { setConfirming(false); }
  };

  const handleCancel = async () => {
    setActionError(null);
    setCancelling(true);
    setConfirmCancel(false);
    try { await onCancel(booking._id); }
    catch (e) { setActionError(e.response?.data?.error || e.message); }
    finally { setCancelling(false); }
  };

  const startDate = new Date(booking.start);
  const endDate   = new Date(booking.end);
  const dateStr   = startDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const startTime = startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const endTime   = endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const duration  = Math.round((endDate - startDate) / 60000);

  return (
    <div className={`${styles.card} ${styles[booking.status]}`}>
      <div className={styles.cardLeft}>
        <div className={styles.header}>
          <div className={styles.resourceName}>{resource?.name || 'Unknown Resource'}</div>
          <span className={`badge badge-${booking.status}`}>{booking.status}</span>
        </div>

        <div className={styles.meta}>
          <span className={styles.metaItem}>👤 {booking.userName}</span>
          <span className={styles.metaItem}>📅 {dateStr}</span>
          <span className={styles.metaItem}>🕐 {startTime} – {endTime}</span>
          <span className={styles.metaItem}>⏱ {duration} min</span>
        </div>

        {booking.status === 'pending' && countdown && (
          <div className={`${styles.hold} ${isExpired ? styles.holdExpired : isUrgent ? styles.holdUrgent : ''}`}>
            <span>{isExpired ? '⚠️' : '⏳'}</span>
            <span>{isExpired ? 'Hold expired — please rebook' : `Hold expires in ${countdown}`}</span>
          </div>
        )}

        {confirmCancel && (
          <div className={styles.confirmCancelBar}>
            <span>Cancel this booking?</span>
            <button className={styles.confirmYes} onClick={handleCancel} disabled={cancelling}>
              {cancelling ? '…' : 'Yes, cancel'}
            </button>
            <button className={styles.confirmNo} onClick={() => setConfirmCancel(false)}>Keep</button>
          </div>
        )}

        {actionError && <p className={styles.actionError}>{actionError}</p>}
      </div>

      <div className={styles.actions}>
        {booking.status === 'pending' && !isExpired && (
          <button className={styles.confirmBtn} onClick={handleConfirm} disabled={confirming}>
            {confirming ? '…' : '✓ Confirm'}
          </button>
        )}
        {booking.status !== 'cancelled' && !confirmCancel && (
          <button className={styles.cancelBtn} onClick={() => setConfirmCancel(true)} disabled={cancelling}>
            {cancelling ? '…' : '✕ Cancel'}
          </button>
        )}
      </div>
    </div>
  );
}
