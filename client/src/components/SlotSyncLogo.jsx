export function SlotSyncIcon({ size = 32, className = '' }) {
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
        <linearGradient id="slotsync-grad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#4338ca" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="14" fill="url(#slotsync-grad)" />
      <rect x="14" y="16" width="36" height="34" rx="7" stroke="#ffffff" strokeWidth="3" fill="rgba(255,255,255,0.08)" />
      <path d="M22 12v7M42 12v7" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
      <path d="M15.5 25.5h33" stroke="#ffffff" strokeWidth="2.5" strokeOpacity="0.85" />
      <rect x="20" y="31" width="10" height="4.5" rx="2" fill="#c7d2fe" />
      <rect x="34" y="31" width="10" height="4.5" rx="2" fill="#ffffff" />
      <rect x="20" y="39" width="14" height="4.5" rx="2" fill="#34d399" />
      <path d="M40 43.5a5 5 0 0 0 4.5-5" stroke="#a5b4fc" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export default function SlotSyncLogo({
  variant = 'horizontal',
  size = 'sm',
  theme = 'light',
}) {
  const iconSizes = { sm: 32, md: 40, lg: 54 };
  const fontSizes = { sm: '1.15rem', md: '1.35rem', lg: '1.9rem' };
  const iconSize = iconSizes[size] || 32;

  if (variant === 'icon') {
    return <SlotSyncIcon size={iconSize} />;
  }

  const textColor = theme === 'dark' ? '#ffffff' : 'var(--gray-900)';
  const accentColor = theme === 'dark' ? '#a5b4fc' : 'var(--primary)';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: size === 'lg' ? 12 : 9,
        lineHeight: 1,
      }}
    >
      <SlotSyncIcon size={iconSize} />
      <span
        style={{
          fontSize: fontSizes[size] || '1.15rem',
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
