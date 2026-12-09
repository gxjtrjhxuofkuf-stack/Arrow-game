import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

export const ArrowEscapeLogo: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 212 68"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Arrow Escape"
  >
    {/* Architectural Emblem Mark */}
    <rect x="4" y="8" width="52" height="52" rx="14" fill="#132347" />
    <path
      d="M17 44V26C17 23.8 18.8 22 21 22H37"
      stroke="#FFFFFF"
      strokeWidth="5.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M32 15L43 22L32 29"
      stroke="#60A5FA"
      strokeWidth="5.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M28 45H41"
      stroke="#93C5FD"
      strokeWidth="4.6"
      strokeLinecap="round"
    />
    {/* Crisp Wordmark */}
    <text
      x="70"
      y="34"
      fill="#132347"
      fontFamily='system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif'
      fontWeight="900"
      fontSize="26"
      letterSpacing="-0.03em"
    >
      ARROW
    </text>
    <text
      x="70"
      y="56"
      fill="#2563EB"
      fontFamily='system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif'
      fontWeight="800"
      fontSize="20"
      letterSpacing="0.14em"
    >
      ESCAPE
    </text>
  </svg>
);

export const HeartSocketIcon: React.FC<{ state: 'full' | 'cracked' | 'empty'; size?: number }> = ({
  state,
  size = 24,
}) => {
  const fill = state === 'full' ? '#DC2626' : state === 'cracked' ? '#FCA5A5' : '#E5DFD3';
  const stroke = state === 'full' ? '#991B1B' : state === 'cracked' ? '#DC2626' : '#C5BDB0';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 20.5C12 20.5 4 15.2 4 9.2C4 6.5 6.1 4.5 8.6 4.5C10.2 4.5 11.4 5.3 12 6.5C12.6 5.3 13.8 4.5 15.4 4.5C17.9 4.5 20 6.5 20 9.2C20 15.2 12 20.5 12 20.5Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {state === 'full' && (
        <path
          d="M7.6 8.2C7.8 7.3 8.6 6.8 9.4 6.9"
          stroke="#FCA5A5"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
      {state === 'cracked' && (
        <path
          d="M12.2 6.8L10.6 10.6L13.4 13.2L11.6 17.6"
          stroke="#991B1B"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

export const StarIcon: React.FC<{ filled?: boolean; size?: number; className?: string }> = ({
  filled = true,
  size = 20,
  className = '',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 2.8L14.8 8.5L21.1 9.4L16.5 13.8L17.6 20.1L12 17.1L6.4 20.1L7.5 13.8L2.9 9.4L9.2 8.5L12 2.8Z"
      fill={filled ? '#F59E0B' : '#E5DFD3'}
      stroke={filled ? '#B45309' : '#C7BFB0'}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

export const CoinIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9.2" fill="#F59E0B" stroke="#B45309" strokeWidth="1.8" />
    <circle cx="12" cy="12" r="6" stroke="#FEF3C7" strokeWidth="1.4" />
    <path d="M12 8.5V15.5M9.5 11.2L12 8.7L14.5 11.2" stroke="#FFFBEB" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Required "watch ad" icon: small TV screen with play triangle */
export const WatchAdIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="2.5" y="5.5" width="19" height="13.5" rx="3" stroke="currentColor" strokeWidth="2" />
    <path d="M9 2.8L12 5.5L15 2.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M10.2 9.4L15.4 12.25L10.2 15.1V9.4Z" fill="currentColor" />
  </svg>
);

export const UndoIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M9 7L4 12L9 17" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4.5 12H15C17.8 12 20 14.2 20 17V18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const HintIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M9 18H15M10 21H14M12 3C8.7 3 6 5.6 6 8.8C6 11 7.2 12.6 8.5 13.8C9.1 14.3 9.5 15 9.6 15.8H14.4C14.5 15 14.9 14.3 15.5 13.8C16.8 12.6 18 11 18 8.8C18 5.6 15.3 3 12 3Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const RestartIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4 12A8 8 0 1 1 6.4 17.7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M4 17.5V12H9.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="6.5" y="5" width="4" height="14" rx="1.4" fill="currentColor" />
    <rect x="13.5" y="5" width="4" height="14" rx="1.4" fill="currentColor" />
  </svg>
);

export const BackIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const GridIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="4" y="4" width="6.5" height="6.5" rx="2" stroke="currentColor" strokeWidth="2" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="2" stroke="currentColor" strokeWidth="2" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="2" stroke="currentColor" strokeWidth="2" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" stroke="currentColor" strokeWidth="2" />
  </svg>
);

export const CalendarIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3.5" y="5.5" width="17" height="15" rx="3" stroke="currentColor" strokeWidth="2" />
    <path d="M3.5 10H20.5M8 3.5V6.5M16 3.5V6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <circle cx="12" cy="15" r="1.8" fill="currentColor" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="2" />
    <path
      d="M12 3.2V5.3M12 18.7V20.8M4.8 7.6L6.6 8.7M17.4 15.3L19.2 16.4M4.8 16.4L6.6 15.3M17.4 8.7L19.2 7.6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const HelpIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
    <path
      d="M9.6 9.3C9.9 8.1 10.9 7.3 12.1 7.3C13.5 7.3 14.5 8.2 14.5 9.4C14.5 10.5 13.8 11.1 12.8 11.7C12.2 12.1 12 12.5 12 13.3"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <circle cx="12" cy="16.5" r="1.1" fill="currentColor" />
  </svg>
);

export const LockIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="5" y="11" width="14" height="9.5" rx="2.5" stroke="currentColor" strokeWidth="2" />
    <path d="M8.5 11V8C8.5 6.1 10.1 4.5 12 4.5C13.9 4.5 15.5 6.1 15.5 8V11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M5 12.5L9.5 17L19 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const GiftIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3.5" y="9" width="17" height="4" rx="1.2" stroke="currentColor" strokeWidth="2" />
    <path d="M5.5 13V19.5C5.5 20.1 6 20.5 6.5 20.5H17.5C18 20.5 18.5 20.1 18.5 19.5V13" stroke="currentColor" strokeWidth="2" />
    <path d="M12 9V20.5M12 9C10 9 7.5 7.8 7.5 6C7.5 4.8 8.4 4 9.5 4C11.1 4 12 6.5 12 9ZM12 9C14 9 16.5 7.8 16.5 6C16.5 4.8 15.6 4 14.5 4C12.9 4 12 6.5 12 9Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M7.5 5.2L19 12L7.5 18.8V5.2Z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);
