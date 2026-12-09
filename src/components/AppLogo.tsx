import React from 'react';

interface AppLogoProps {
  sizeClass?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({ sizeClass = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`${sizeClass} shrink-0`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="fqLogoBg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2563EB" />
        <stop offset="100%" stopColor="#1E3A8A" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#fqLogoBg)" />
    <rect
      x="13"
      y="16"
      width="38"
      height="32"
      rx="6"
      fill="#FFFFFF"
      fillOpacity="0.16"
      stroke="#FFFFFF"
      strokeOpacity="0.3"
      strokeWidth="1.5"
    />
    <rect x="19" y="34" width="5.5" height="9" rx="2" fill="#FFFFFF" fillOpacity="0.75" />
    <rect x="27.5" y="29" width="5.5" height="14" rx="2" fill="#FFFFFF" fillOpacity="0.92" />
    <rect x="36" y="24" width="5.5" height="19" rx="2" fill="#34D399" />
    <circle cx="44" cy="24" r="4" fill="#34D399" />
    <path
      d="M42.2 24L43.5 25.3L45.8 22.8"
      stroke="#FFFFFF"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const FinderTrafficLights: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div
    className={`flex items-center ${compact ? 'gap-1' : 'gap-1.5'} shrink-0`}
    aria-hidden="true"
  >
    <span className={`${compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} rounded-full bg-[#FF5F57]`} />
    <span className={`${compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} rounded-full bg-[#FEBC2E]`} />
    <span className={`${compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} rounded-full bg-[#28C840]`} />
  </div>
);
