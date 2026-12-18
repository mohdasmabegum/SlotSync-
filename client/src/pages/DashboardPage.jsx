import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getResources, getBookings, TZ_OFFSET } from '../services/api.js';
import { TYPE_ICONS, RESOURCE_TYPE_LABELS } from '../constants.js';
import PageLayout from '../components/PageLayout.jsx';
import { SlotSyncIcon } from '../components/SlotSyncLogo.jsx';
import styles from '../styles/DashboardPage.module.css';

function StatCard({ label, value, icon, color, onClick }) {
  return (
    <div className={`${styles.statCard} ${styles[color]} ${onClick ? styles.clickable : ''}`} onClick={onClick}>
      <div className={styles.statIconWrap}>{icon}</div>
      <div className={styles.statBody}>
        <div className={styles.statValue}>{value}</div>
        <div className={styles.statLabel}>{label}</div>
      </div>
    </div>
  );
}

function Skeleton({ height = 52, count = 3 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.skeletonRow} style={{ height }} />
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [resources, setResources] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(() => {
    Promise.all([getResources(), getBookings({ tzOffset: TZ_OFFSET })])
      .then(([r, b]) => { setResources(r); setBookings(b); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadDashboard();
    window.addEventListener('focus', loadDashboard);
    return () => window.removeEventListener('focus', loadDashboard);
  }, [loadDashboard]);

  const now = new Date();
  // Use local date parts to avoid UTC-vs-local mismatch
  const todayLocal = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;

  const todayBookings = bookings.filter(b => {
    if (!b.start || b.status === 'cancelled') return false;
    const d = new Date(b.start);
    const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    return ds === todayLocal;
  });

  const upcomingBookings = bookings
    .filter(b => b.status === 'confirmed' && new Date(b.start) > now)
    .sort((a, b) => new Date(a.start) - new Date(b.start))
    .slice(0, 5);

  const pending   = bookings.filter(b => b.status === 'pending').length;
  const confirmed = bookings.filter(b => b.status === 'confirmed').length;
  const cancelled = bookings.filter(b => b.status === 'cancelled').length;
  const total     = bookings.length;

  const activeResources = resources.filter(r => r.is_active !== false).length;

  const stats = [
    { label: 'Active Resources', value: activeResources, icon: '🏢', color: 'blue',   onClick: () => navigate('/resources') },
    { label: "Today's Bookings", value: todayBookings.length, icon: '📅', color: 'purple', onClick: () => navigate('/bookings') },
    { label: 'Pending Holds',    value: pending,   icon: '⏳', color: 'amber',  onClick: () => navigate('/bookings') },
    { label: 'Confirmed',        value: confirmed, icon: '✅', color: 'green',  onClick: () => navigate('/bookings') },
  ];

  const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const fmtDate = iso => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <PageLayout
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          <SlotSyncIcon size={30} />
          <span>Dashboard</span>
        </span>
      }
      subtitle={`Smart Scheduling · ${new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`}
      actions={
        <>
          <button className="btn-secondary" onClick={() => navigate('/schedule')}>📅 Schedule</button>
          <button className="btn-primary"   onClick={() => navigate('/resources')}>+ New Resource</button>
        </>
      }
    >
      {/* Stats */}
      {loading ? (
        <div className={styles.statsGrid}>
          {[1,2,3,4].map(i => <div key={i} className={styles.skeletonStat} />)}
        </div>
      ) : (
        <div className={styles.statsGrid}>
          {stats.map(s => <StatCard key={s.label} {...s} />)}
        </div>
      )}

      {/* Main content grid */}
      <div className={styles.mainGrid}>

        {/* Today's Reservations */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitle}>
              <span className={styles.sectionDot} style={{ background: 'var(--primary)' }} />
              Today's Reservations
            </div>
            <button className="btn-ghost" style={{ fontSize: '0.8rem', padding: '4px 10px' }} onClick={() => navigate('/bookings')}>View all →</button>
          </div>
          {loading ? <Skeleton count={3} /> : todayBookings.length === 0 ? (
            <div className={styles.emptyState}>
              <span>📭</span>
              <p>No reservations today</p>
            </div>
          ) : (
            <div className={styles.itemList}>
              {todayBookings.slice(0, 6).map(b => (
                <div key={b._id} className={styles.bookingItem} onClick={() => navigate('/bookings')}>
                  <div className={`${styles.statusBar} ${styles[`bar_${b.status}`]}`} />
                  <div className={styles.bookingItemBody}>
                    <div className={styles.bookingItemTop}>
                      <span className={styles.bookingResource}>{b.resourceId?.name || 'Unknown'}</span>
                      <span className={`badge badge-${b.status}`}>{b.status}</span>
                    </div>
                    <div className={styles.bookingItemMeta}>
                      <span>👤 {b.userName}</span>
                      <span>🕐 {fmtTime(b.start)} – {fmtTime(b.end)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Confirmed */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitle}>
              <span className={styles.sectionDot} style={{ background: 'var(--success)' }} />
              Upcoming Confirmed
            </div>
            <button className="btn-ghost" style={{ fontSize: '0.8rem', padding: '4px 10px' }} onClick={() => navigate('/bookings')}>View all →</button>
          </div>
          {loading ? <Skeleton count={3} /> : upcomingBookings.length === 0 ? (
            <div className={styles.emptyState}>
              <span>🗓️</span>
              <p>No upcoming bookings</p>
            </div>
          ) : (
            <div className={styles.itemList}>
              {upcomingBookings.map(b => (
                <div key={b._id} className={styles.bookingItem} onClick={() => navigate('/bookings')}>
                  <div className={`${styles.statusBar} ${styles.bar_confirmed}`} />
                  <div className={styles.bookingItemBody}>
                    <div className={styles.bookingItemTop}>
                      <span className={styles.bookingResource}>{b.resourceId?.name || 'Unknown'}</span>
                      <span className={styles.bookingDate}>{fmtDate(b.start)}</span>
                    </div>
                    <div className={styles.bookingItemMeta}>
                      <span>👤 {b.userName}</span>
                      <span>🕐 {fmtTime(b.start)} – {fmtTime(b.end)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Resources */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitle}>
              <span className={styles.sectionDot} style={{ background: 'var(--info)' }} />
              Resources
            </div>
            <button className="btn-ghost" style={{ fontSize: '0.8rem', padding: '4px 10px' }} onClick={() => navigate('/resources')}>Manage →</button>
          </div>
          {loading ? <Skeleton count={4} height={44} /> : resources.length === 0 ? (
            <div className={styles.emptyState}>
              <span>🏢</span>
              <p>No resources yet</p>
              <button className="btn-primary" style={{ fontSize: '0.8rem' }} onClick={() => navigate('/resources')}>Add Resource</button>
            </div>
          ) : (
            <div className={styles.itemList}>
              {resources.slice(0, 6).map(r => (
                <div key={r._id} className={styles.resourceItem} onClick={() => navigate(`/resources/${r._id}`)}>
                  <span className={styles.resourceItemIcon}>{TYPE_ICONS[r.type] || '📦'}</span>
                  <div className={styles.resourceItemInfo}>
                    <span className={styles.resourceItemName}>{r.name}</span>
                    <span className={styles.resourceItemMeta}>{RESOURCE_TYPE_LABELS[r.type]} · {r.capacity} seats</span>
                  </div>
                  <span className={styles.resourceItemArrow}>›</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Booking Summary */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitle}>
              <span className={styles.sectionDot} style={{ background: 'var(--warning)' }} />
              Booking Summary
            </div>
          </div>
          {loading ? <Skeleton count={2} height={36} /> : total === 0 ? (
            <div className={styles.emptyState}>
              <span>📊</span>
              <p>No booking data yet</p>
            </div>
          ) : (
            <>
              <div className={styles.summaryBar}>
                {confirmed > 0 && <div className={`${styles.barSeg} ${styles.barConfirmed}`} style={{ width: `${(confirmed/total)*100}%` }} title={`Confirmed: ${confirmed}`} />}
                {pending   > 0 && <div className={`${styles.barSeg} ${styles.barPending}`}   style={{ width: `${(pending/total)*100}%`   }} title={`Pending: ${pending}`} />}
                {cancelled > 0 && <div className={`${styles.barSeg} ${styles.barCancelled}`} style={{ width: `${(cancelled/total)*100}%` }} title={`Cancelled: ${cancelled}`} />}
              </div>
              <div className={styles.summaryStats}>
                <div className={styles.summaryStat}>
                  <div className={styles.summaryStatValue} style={{ color: 'var(--success)' }}>{confirmed}</div>
                  <div className={styles.summaryStatLabel}>Confirmed</div>
                </div>
                <div className={styles.summaryStat}>
                  <div className={styles.summaryStatValue} style={{ color: 'var(--warning-dark)' }}>{pending}</div>
                  <div className={styles.summaryStatLabel}>Pending</div>
                </div>
                <div className={styles.summaryStat}>
                  <div className={styles.summaryStatValue} style={{ color: 'var(--danger)' }}>{cancelled}</div>
                  <div className={styles.summaryStatLabel}>Cancelled</div>
                </div>
                <div className={styles.summaryStat}>
                  <div className={styles.summaryStatValue} style={{ color: 'var(--gray-700)' }}>{total}</div>
                  <div className={styles.summaryStatLabel}>Total</div>
                </div>
              </div>
              <div className={styles.summaryLegend}>
                <span><span className={`${styles.dot} ${styles.dotConfirmed}`} />Confirmed ({confirmed})</span>
                <span><span className={`${styles.dot} ${styles.dotPending}`} />Pending ({pending})</span>
                <span><span className={`${styles.dot} ${styles.dotCancelled}`} />Cancelled ({cancelled})</span>
              </div>
            </>
          )}
        </section>
      </div>
    </PageLayout>
  );
}
