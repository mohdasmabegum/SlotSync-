import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import SlotSyncLogo from './SlotSyncLogo.jsx';
import styles from '../styles/Navbar.module.css';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { to: '/',          label: 'Dashboard', end: true },
    { to: '/resources', label: 'Resources', end: false },
    { to: '/bookings',  label: 'Bookings',  end: false },
    { to: '/schedule',  label: 'Schedule',  end: false },
  ];

  return (
    <header className={styles.header}>
      <nav className={styles.nav}>
        <NavLink to="/" className={styles.brand} aria-label="SlotSync Home">
          <SlotSyncLogo variant="horizontal" size="sm" theme="light" />
        </NavLink>

        <div className={`${styles.links} ${menuOpen ? styles.open : ''}`}>
          {navItems.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </NavLink>
          ))}
        </div>

        <button
          className={styles.hamburger}
          onClick={() => setMenuOpen(o => !o)}
          aria-label="Toggle menu"
        >
          <span className={`${styles.bar} ${menuOpen ? styles.barOpen1 : ''}`} />
          <span className={`${styles.bar} ${menuOpen ? styles.barOpen2 : ''}`} />
          <span className={`${styles.bar} ${menuOpen ? styles.barOpen3 : ''}`} />
        </button>
      </nav>
    </header>
  );
}
