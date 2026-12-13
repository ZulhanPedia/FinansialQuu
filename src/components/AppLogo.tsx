import React from 'react';

interface AppLogoProps {
  sizeClass?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({ sizeClass = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 512 512"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`${sizeClass} shrink-0`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="fqLogoBg" x1="40" y1="32" x2="472" y2="480" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2563EB" />
        <stop offset="100%" stopColor="#1E3A8A" />
      </linearGradient>
      <linearGradient id="fqLogoBill" x1="150" y1="120" x2="330" y2="210" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#34D399" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
      <linearGradient id="fqLogoWallet" x1="110" y1="170" x2="380" y2="390" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
        <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.95" />
      </linearGradient>
      <linearGradient id="fqLogoCoin" x1="324" y1="118" x2="424" y2="218" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>

    <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#fqLogoBg)" />
    <rect x="16" y="16" width="480" height="480" rx="112" stroke="#60A5FA" strokeOpacity="0.35" strokeWidth="8" />

    <rect x="136" y="132" width="212" height="72" rx="22" fill="url(#fqLogoBill)" />
    <rect x="156" y="150" width="64" height="12" rx="6" fill="#FFFFFF" fillOpacity="0.45" />

    <rect x="104" y="172" width="286" height="212" rx="44" fill="url(#fqLogoWallet)" />
    <rect x="132" y="206" width="128" height="14" rx="7" fill="#2563EB" fillOpacity="0.18" />
    <rect x="132" y="232" width="84" height="12" rx="6" fill="#2563EB" fillOpacity="0.12" />

    <rect x="292" y="242" width="114" height="74" rx="26" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="6" />
    <circle cx="332" cy="279" r="14" fill="#FDE047" />

    <circle cx="372" cy="166" r="56" fill="url(#fqLogoCoin)" stroke="#1E3A8A" strokeWidth="10" />
    <circle cx="372" cy="166" r="40" stroke="#FEF08A" strokeWidth="5" strokeOpacity="0.85" />
    <path
      d="M372 142V190M358 156C358 149 364 145 372 145C380 145 385 149 385 155C385 161 380 164 372 166C364 168 358 171 358 177C358 183 364 187 372 187C380 187 386 183 386 177"
      stroke="#78350F"
      strokeWidth="7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const FinderTrafficLights: React.FC<{ compact?: boolean; syncing?: boolean }> = ({
  compact = false,
  syncing = false,
}) => (
  <div
    className={`flex items-center ${compact ? 'gap-1' : 'gap-1.5'} shrink-0`}
    aria-label={syncing ? 'Menyinkronkan data' : undefined}
    aria-hidden={!syncing}
  >
    <span
      className={`${compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} rounded-full bg-[#FF5F57] transition-transform ${
        syncing ? 'fq-dot-bounce-1' : ''
      }`}
    />
    <span
      className={`${compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} rounded-full bg-[#FEBC2E] transition-transform ${
        syncing ? 'fq-dot-bounce-2' : ''
      }`}
    />
    <span
      className={`${compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} rounded-full bg-[#28C840] transition-transform ${
        syncing ? 'fq-dot-bounce-3' : ''
      }`}
    />
  </div>
);
