import { useId } from 'react';

interface SortxLogoProps {
  size?: number;
  className?: string;
}

/**
 * Geometric SortX emblem uniting all four Chennai waste streams
 * (Dry blue, Wet emerald, Sanitary coral, Special amber) into a symmetric X mark.
 */
export function SortxLogo({ size = 28, className = '' }: SortxLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bg = `sxBg-${uid}`;
  const rim = `sxRim-${uid}`;
  const dry = `sxDry-${uid}`;
  const wet = `sxWet-${uid}`;
  const san = `sxSan-${uid}`;
  const spe = `sxSpe-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={bg} x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#132c22" />
          <stop offset="55%" stopColor="#0a1812" />
          <stop offset="100%" stopColor="#060f0b" />
        </linearGradient>
        <linearGradient id={rim} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7ef0bb" stopOpacity="0.72" />
          <stop offset="50%" stopColor="#3bc283" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#4ca2df" stopOpacity="0.48" />
        </linearGradient>
        <linearGradient id={dry} x1="14" y1="14" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#69bfff" />
          <stop offset="100%" stopColor="#3288c9" />
        </linearGradient>
        <linearGradient id={wet} x1="50" y1="14" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6de0aa" />
          <stop offset="100%" stopColor="#2fa86e" />
        </linearGradient>
        <linearGradient id={san} x1="14" y1="50" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f5898c" />
          <stop offset="100%" stopColor="#d9464b" />
        </linearGradient>
        <linearGradient id={spe} x1="50" y1="50" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f5d581" />
          <stop offset="100%" stopColor="#d4a134" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bg})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke={`url(#${rim})`}
        strokeWidth="1.5"
      />
      <path
        d="M18 4H46C53.732 4 60 10.268 60 18V22C46 27 20 30 4 24V18C4 10.268 10.268 4 18 4Z"
        fill="#ffffff"
        fillOpacity="0.06"
      />
      <line x1="18" y1="18" x2="32" y2="32" stroke={`url(#${dry})`} strokeWidth="8.5" strokeLinecap="round" />
      <line x1="46" y1="18" x2="32" y2="32" stroke={`url(#${wet})`} strokeWidth="8.5" strokeLinecap="round" />
      <line x1="18" y1="46" x2="32" y2="32" stroke={`url(#${san})`} strokeWidth="8.5" strokeLinecap="round" />
      <line x1="46" y1="46" x2="32" y2="32" stroke={`url(#${spe})`} strokeWidth="8.5" strokeLinecap="round" />
      <rect
        x="26.4"
        y="26.4"
        width="11.2"
        height="11.2"
        rx="3"
        transform="rotate(45 32 32)"
        fill="#0a1812"
        stroke="#ecfdf5"
        strokeWidth="2"
      />
      <circle cx="32" cy="32" r="2.2" fill="#ecfdf5" />
    </svg>
  );
}
