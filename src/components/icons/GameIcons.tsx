import React from 'react';

export type CardArtKind =
  | 'matrix_blade'
  | 'eigen_prism'
  | 'det_hammer'
  | 'kernel_shield'
  | 'gram_orb'
  | 'basis_twin'
  | 'transpose_mirror'
  | 'rank_titan'
  | 'limit_comet'
  | 'series_nova'
  | 'tangent_lance'
  | 'epsilon_dome'
  | 'chain_spark'
  | 'ivt_piercer'
  | 'extrema_crown'
  | 'euler_phoenix';

interface CardArtSvgProps {
  kind: CardArtKind;
  className?: string;
}

/**
 * Crisp, cohesive geometric vector illustrations in Brilliant / Duolingo / Apple Arcade style.
 * Zero blurry AI cutouts, zero system emojis — 100% razor-sharp at any DPI!
 */
export const CardArtSvg: React.FC<CardArtSvgProps> = ({ kind, className = 'h-12 w-12' }) => {
  switch (kind) {
    case 'matrix_blade':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="10" y="10" width="18" height="18" rx="5" fill="#38BDF8" stroke="#0369A1" strokeWidth="3" />
          <rect x="36" y="10" width="18" height="18" rx="5" fill="#BAE6FD" stroke="#0369A1" strokeWidth="3" />
          <rect x="10" y="36" width="18" height="18" rx="5" fill="#BAE6FD" stroke="#0369A1" strokeWidth="3" />
          <rect x="36" y="36" width="18" height="18" rx="5" fill="#0284C7" stroke="#0369A1" strokeWidth="3" />
          <path d="M16 48L48 16" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
          <path d="M38 16H48V26" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'eigen_prism':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <polygon points="32,6 56,32 32,58 8,32" fill="#A855F7" stroke="#6B21A8" strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="32,14 48,32 32,50 16,32" fill="#E9D5FF" />
          <path d="M22 42L42 22" stroke="#6B21A8" strokeWidth="4" strokeLinecap="round" />
          <circle cx="32" cy="32" r="6" fill="#FACC15" stroke="#854D0E" strokeWidth="2.5" />
        </svg>
      );
    case 'det_hammer':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <polygon points="14,44 26,16 52,20 40,48" fill="#0EA5E9" stroke="#0369A1" strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="22,40 30,22 44,24 36,42" fill="#7DD3FC" />
          <circle cx="14" cy="44" r="5" fill="#FACC15" stroke="#A16207" strokeWidth="2.5" />
          <circle cx="52" cy="20" r="5" fill="#FACC15" stroke="#A16207" strokeWidth="2.5" />
        </svg>
      );
    case 'kernel_shield':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M32 8L52 16V31C52 44 43 52 32 57C21 52 12 44 12 31V16L32 8Z" fill="#22C55E" stroke="#15803D" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M32 15L45 20.5V31C45 40 39 46 32 50C25 46 19 40 19 31V20.5L32 15Z" fill="#86EFAC" />
          <circle cx="32" cy="32" r="8" fill="#FFFFFF" stroke="#15803D" strokeWidth="3" />
        </svg>
      );
    case 'gram_orb':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M16 48V14" stroke="#0284C7" strokeWidth="5" strokeLinecap="round" />
          <path d="M16 48H50" stroke="#0284C7" strokeWidth="5" strokeLinecap="round" />
          <rect x="16" y="34" width="14" height="14" fill="#BAE6FD" stroke="#0284C7" strokeWidth="3" />
          <path d="M10 20L16 12L22 20" stroke="#0284C7" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M44 42L52 48L44 54" stroke="#0284C7" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="42" cy="22" r="9" fill="#38BDF8" stroke="#0369A1" strokeWidth="3" />
        </svg>
      );
    case 'basis_twin':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <circle cx="22" cy="36" r="14" fill="#38BDF8" stroke="#0369A1" strokeWidth="3.5" />
          <circle cx="42" cy="28" r="14" fill="#0EA5E9" stroke="#0369A1" strokeWidth="3.5" />
          <path d="M22 36L42 28" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
          <circle cx="22" cy="36" r="4.5" fill="#FEF08A" />
          <circle cx="42" cy="28" r="4.5" fill="#FEF08A" />
        </svg>
      );
    case 'transpose_mirror':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M12 52L52 12" stroke="#94A3B8" strokeWidth="3" strokeDasharray="5 5" strokeLinecap="round" />
          <rect x="12" y="14" width="16" height="16" rx="4" fill="#38BDF8" stroke="#0369A1" strokeWidth="3" />
          <rect x="36" y="34" width="16" height="16" rx="4" fill="#FACC15" stroke="#A16207" strokeWidth="3" />
          <path d="M32 18C42 18 46 22 46 30" stroke="#0284C7" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 46C22 46 18 42 18 34" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'rank_titan':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="12" y="42" width="40" height="12" rx="4" fill="#0284C7" stroke="#075985" strokeWidth="3" />
          <rect x="16" y="27" width="32" height="12" rx="4" fill="#38BDF8" stroke="#075985" strokeWidth="3" />
          <rect x="21" y="12" width="22" height="12" rx="4" fill="#FACC15" stroke="#A16207" strokeWidth="3" />
        </svg>
      );
    case 'limit_comet':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M10 18H54" stroke="#F59E0B" strokeWidth="3" strokeDasharray="5 5" strokeLinecap="round" />
          <path d="M10 52C18 32 30 22 52 21" stroke="#EA580C" strokeWidth="5" strokeLinecap="round" />
          <circle cx="50" cy="21" r="7" fill="#FACC15" stroke="#B45309" strokeWidth="3" />
        </svg>
      );
    case 'series_nova':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="10" y="38" width="9" height="16" rx="3" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.5" />
          <rect x="22" y="30" width="9" height="24" rx="3" fill="#FB923C" stroke="#C2410C" strokeWidth="2.5" />
          <rect x="34" y="20" width="9" height="34" rx="3" fill="#F97316" stroke="#C2410C" strokeWidth="2.5" />
          <rect x="46" y="11" width="9" height="43" rx="3" fill="#FACC15" stroke="#B45309" strokeWidth="2.5" />
        </svg>
      );
    case 'tangent_lance':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M10 48C20 48 26 24 38 22C46 20 50 28 54 32" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
          <path d="M14 42L50 14" stroke="#F97316" strokeWidth="5" strokeLinecap="round" />
          <circle cx="32" cy="28" r="6.5" fill="#FACC15" stroke="#B45309" strokeWidth="3" />
        </svg>
      );
    case 'epsilon_dome':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="10" y="20" width="44" height="24" rx="8" fill="#DCFCE7" stroke="#22C55E" strokeWidth="3" strokeDasharray="6 4" />
          <path d="M12 36C22 26 42 38 52 28" stroke="#15803D" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="32" cy="32" r="6" fill="#22C55E" stroke="#FFFFFF" strokeWidth="2.5" />
        </svg>
      );
    case 'chain_spark':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <circle cx="24" cy="34" r="13" stroke="#F97316" strokeWidth="5.5" fill="#FFEDD5" />
          <circle cx="40" cy="30" r="13" stroke="#EAB308" strokeWidth="5.5" fill="#FEF9C3" fillOpacity="0.8" />
          <path d="M29 25L35 39" stroke="#C2410C" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'ivt_piercer':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M8 32H56" stroke="#64748B" strokeWidth="3" strokeLinecap="round" />
          <path d="M14 50C24 46 36 18 50 14" stroke="#F97316" strokeWidth="5" strokeLinecap="round" />
          <circle cx="32" cy="32" r="7.5" fill="#EF4444" stroke="#991B1B" strokeWidth="3" />
          <circle cx="32" cy="32" r="2.8" fill="#FFFFFF" />
        </svg>
      );
    case 'extrema_crown':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M10 48C18 16 46 16 54 48" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" />
          <path d="M16 20H48" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="32,8 36,16 44,16 38,21 40,29 32,24 24,29 26,21 20,16 28,16" fill="#FACC15" stroke="#B45309" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case 'euler_phoenix':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M32 10L54 24L44 52H20L10 24L32 10Z" fill="#C084FC" stroke="#7E22CE" strokeWidth="3.5" strokeLinejoin="round" />
          <circle cx="32" cy="33" r="11" fill="#FEF08A" stroke="#CA8A04" strokeWidth="3" />
          <path d="M26 33H38M32 27V39" stroke="#7E22CE" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
  }
};

/**
 * Crisp Geometric Vector Reward Capsule (Base + Hinged Cap) for Duolingo/Brilliant-grade vault opening!
 */
export const RewardCapsuleSvg: React.FC<{
  tier: 'silver' | 'gold' | 'magic';
  open?: boolean;
  className?: string;
}> = ({ tier, open = false, className = 'h-36 w-36' }) => {
  const palette =
    tier === 'magic'
      ? { body: '#9333EA', bodyDark: '#6B21A8', band: '#FACC15', bandDark: '#CA8A04', gem: '#38BDF8' }
      : tier === 'gold'
        ? { body: '#F59E0B', bodyDark: '#B45309', band: '#FEF08A', bandDark: '#CA8A04', gem: '#EF4444' }
        : { body: '#38BDF8', bodyDark: '#0369A1', band: '#E2E8F0', bandDark: '#64748B', gem: '#FACC15' };

  return (
    <svg viewBox="0 0 120 120" fill="none" className={className}>
      {/* Soft Ground Shadow */}
      <ellipse cx="60" cy="105" rx="40" ry="9" fill="#0F172A" fillOpacity="0.16" />

      {/* Hinged Top Lid */}
      <g
        style={{
          transformOrigin: '92px 54px',
          transform: open ? 'translate(4px, -18px) rotate(-32deg)' : 'translate(0px, 0px) rotate(0deg)',
          transition: 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        <path
          d="M22 54C22 31 38 22 60 22C82 22 98 31 98 54H22Z"
          fill={palette.body}
          stroke={palette.bodyDark}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        {/* Specular Gloss Highlight on Lid */}
        <path d="M34 38C40 31 49 29 58 29" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="4.5" strokeLinecap="round" />
        {/* Lid Trim Band */}
        <rect x="49" y="22" width="22" height="32" fill={palette.band} stroke={palette.bandDark} strokeWidth="3.5" />
      </g>

      {/* Glowing Interior when Open */}
      {open && <ellipse cx="60" cy="54" rx="33" ry="8" fill="#FEF08A" />}

      {/* Capsule Base Body */}
      <path
        d="M22 54H98V86C98 94 91 100 83 100H37C29 100 22 94 22 86V54Z"
        fill={palette.body}
        stroke={palette.bodyDark}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      {/* Vertical Trim Band */}
      <rect x="49" y="54" width="22" height="46" fill={palette.band} stroke={palette.bandDark} strokeWidth="3.5" />
      {/* Rim Bar */}
      <rect x="18" y="50" width="84" height="10" rx="5" fill={palette.band} stroke={palette.bandDark} strokeWidth="3.5" />
      {/* Center Diamond Clasp */}
      <polygon
        points="60,44 71,56 60,68 49,56"
        fill={palette.gem}
        stroke="#0F172A"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="58" cy="53" r="2.5" fill="#FFFFFF" fillOpacity="0.85" />
    </svg>
  );
};
