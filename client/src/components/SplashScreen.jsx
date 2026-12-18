import { useEffect, useState } from 'react';
import SlotSyncLogo from './SlotSyncLogo.jsx';
import styles from '../styles/SplashScreen.module.css';

const SPLASH_KEY = 'slotsync_splash_shown';

export default function SplashScreen() {
  const [visible, setVisible] = useState(() => {
    try {
      return !sessionStorage.getItem(SPLASH_KEY);
    } catch {
      return false;
    }
  });
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) return;

    try {
      sessionStorage.setItem(SPLASH_KEY, '1');
    } catch {
      // Ignore storage errors in restricted contexts
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const holdMs = reducedMotion ? 250 : 850;
    const fadeMs = reducedMotion ? 0 : 350;

    const fadeTimer = setTimeout(() => setFading(true), holdMs);
    const hideTimer = setTimeout(() => setVisible(false), holdMs + fadeMs);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className={`${styles.overlay} ${fading ? styles.fading : ''}`}
      role="status"
      aria-label="Loading SlotSync"
    >
      <div className={styles.content}>
        <SlotSyncLogo variant="horizontal" size="lg" theme="light" />
        <p className={styles.tagline}>Smart Scheduling. Seamless Booking.</p>
        <div className={styles.slotsTrack} aria-hidden="true">
          <span className={styles.slotBar} />
          <span className={styles.slotBar} />
          <span className={styles.slotBar} />
        </div>
      </div>
    </div>
  );
}
