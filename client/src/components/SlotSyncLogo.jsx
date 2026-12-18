import { useId } from 'react';

export function SlotSyncIcon({ size = 32, className = '', syncClassName = '' }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `ss-bg-${uid}`;
  const accentId = `ss-acc-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="55%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id={accentId} x1="18" y1="22" x2="48" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="15" fill={`url(#${bgId})`} />
      {/* Minimal calendar frame */}
      <rect x="15" y="17" width="34" height="32" rx="7" stroke="#ffffff" strokeWidth="2.6" strokeOpacity="0.92" />
      <path d="M23 13v6M41 13v6" stroke="#93c5fd" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M16 25.5h32" stroke="#ffffff" strokeWidth="2" strokeOpacity="0.35" />
      {/* Time-slot bars */}
      <rect x="21" y="30.5" width="11" height="4" rx="2" fill="#ffffff" fillOpacity="0.9" />
      <rect x="21" y="38.5" width="15" height="4" rx="2" fill={`url(#${accentId})`} />
      {/* Synchronization arc */}
      <g className={syncClassName} style={{ transformOrigin: '39px 38px' }}>
        <path d="M42.5 34.5a6.5 6.5 0 0 1-4.8 9.2" stroke="#38bdf8" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M40.5 32.5l2.5 1.8-2.1 2.2" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export default function SlotSyncLogo({
  variant = 'horizontal',
  size = 'sm',
  theme = 'light',
}) {
  const iconSizes = { sm: 30, md: 38, lg: 48 };
  const fontSizes = { sm: '1.12rem', md: '1.35rem', lg: '1.65rem' };
  const iconSize = iconSizes[size] || 30;

  if (variant === 'icon') {
    return <SlotSyncIcon size={iconSize} />;
  }

  const textColor = theme === 'dark' ? '#f8fafc' : '#0f172a';
  const accentColor = theme === 'dark' ? '#60a5fa' : '#2563eb';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 9,
        lineHeight: 1,
      }}
    >
      <SlotSyncIcon size={iconSize} />
      <span
        style={{
          fontSize: fontSizes[size] || '1.12rem',
          fontWeight: 800,
          letterSpacing: '-0.03em',
          color: textColor,
        }}
      >
        Slot<span style={{ color: accentColor }}>Sync</span>
      </span>
    </span>
  );
}
