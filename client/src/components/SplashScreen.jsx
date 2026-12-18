import { useEffect, useState } from 'react';
import { SlotSyncIcon } from './SlotSyncLogo.jsx';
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
    const holdMs = reducedMotion ? 200 : 950;
    const fadeMs = reducedMotion ? 0 : 400;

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
        <div className={styles.iconWrap}>
          <SlotSyncIcon size={72} className={styles.iconSvg} syncClassName={styles.syncMotion} />
        </div>
        <div className={styles.appName}>
          Slot<span className={styles.appNameAccent}>Sync</span>
        </div>
        <p className={styles.tagline}>Smart Scheduling. Seamless Booking.</p>
      </div>
    </div>
  );
}
