import React from 'react';
import type { BossCrestKind } from '../../game/bossEngine';

interface BossCrestSvgProps {
  kind: BossCrestKind;
  className?: string;
}

/**
 * Sharp, engraved medieval woodcut-style heraldic crests for each Boss.
 * Zero soft gradients, zero cartoon gloss — pure iron, bone parchment, bronze, and dried blood.
 */
export const BossCrestSvg: React.FC<BossCrestSvgProps> = ({ kind, className = 'h-16 w-16' }) => {
  if (kind === 'determinator') {
    return (
      <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
        {/* Engraved Heater Shield */}
        <path
          d="M12 10 H68 V44 L40 72 L12 44 Z"
          fill="#151210"
          stroke="#C89B3C"
          strokeWidth="3"
        />
        <path
          d="M17 15 H63 V42 L40 65 L17 42 Z"
          fill="none"
          stroke="#5A4624"
          strokeWidth="1.5"
        />
        {/* Determinant Bars | | */}
        <line x1="25" y1="22" x2="25" y2="50" stroke="#C89B3C" strokeWidth="2.5" />
        <line x1="55" y1="22" x2="55" y2="50" stroke="#C89B3C" strokeWidth="2.5" />
        {/* Iron Great Helm */}
        <path
          d="M31 23 H49 L51 39 L40 49 L29 39 Z"
          fill="#26211D"
          stroke="#E8DFCE"
          strokeWidth="2"
        />
        {/* Visor Cross Slit */}
        <line x1="32" y1="33" x2="48" y2="33" stroke="#9E1B1B" strokeWidth="3" />
        <line x1="40" y1="25" x2="40" y2="45" stroke="#9E1B1B" strokeWidth="2.5" />
        {/* Rivets */}
        <circle cx="34" cy="27" r="1.2" fill="#C89B3C" />
        <circle cx="46" cy="27" r="1.2" fill="#C89B3C" />
      </svg>
    );
  }

  if (kind === 'hydra') {
    return (
      <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
        {/* Engraved Shield */}
        <path
          d="M12 10 H68 V44 L40 72 L12 44 Z"
          fill="#151210"
          stroke="#C89B3C"
          strokeWidth="3"
        />
        <path
          d="M17 15 H63 V42 L40 65 L17 42 Z"
          fill="none"
          stroke="#5A4624"
          strokeWidth="1.5"
        />
        {/* Three Woodcut Hydra Necks & Fangs */}
        <path
          d="M40 58 V30 M40 44 L26 28 L22 33 M40 44 L54 28 L58 33"
          stroke="#E8DFCE"
          strokeWidth="2.5"
          strokeLinecap="square"
        />
        {/* Center Crowned Serpent Head */}
        <polygon points="40,18 46,28 40,33 34,28" fill="#9E1B1B" stroke="#E8DFCE" strokeWidth="1.8" />
        {/* Left & Right Heads */}
        <polygon points="24,23 30,28 24,33 19,28" fill="#2A241E" stroke="#C89B3C" strokeWidth="1.8" />
        <polygon points="56,23 61,28 56,33 50,28" fill="#2A241E" stroke="#C89B3C" strokeWidth="1.8" />
        {/* Engraved Sigma Base */}
        <path d="M31 53 H49 L41 47 L49 41 H31" stroke="#C89B3C" strokeWidth="2.2" fill="none" />
      </svg>
    );
  }

  // inquisitor
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      {/* Sharp Octagonal Inquisitor Seal */}
      <polygon
        points="24,8 56,8 72,24 72,56 56,72 24,72 8,56 8,24"
        fill="#151210"
        stroke="#C89B3C"
        strokeWidth="3"
      />
      <polygon
        points="26,13 54,13 67,26 67,54 54,67 26,67 13,54 13,26"
        fill="none"
        stroke="#9E1B1B"
        strokeWidth="1.5"
      />
      {/* Executioner Sword & Scales */}
      <line x1="40" y1="18" x2="40" y2="60" stroke="#E8DFCE" strokeWidth="2.5" />
      <line x1="22" y1="30" x2="58" y2="30" stroke="#C89B3C" strokeWidth="2.5" />
      {/* Scale Pans */}
      <path d="M22 30 L18 42 H26 Z" fill="#9E1B1B" stroke="#E8DFCE" strokeWidth="1.5" />
      <path d="M58 30 L54 42 H62 Z" fill="#9E1B1B" stroke="#E8DFCE" strokeWidth="1.5" />
      {/* 0/0 Inquisitor Crown Eye */}
      <circle cx="40" cy="23" r="4" fill="#9E1B1B" stroke="#C89B3C" strokeWidth="1.8" />
      <polygon points="35,54 45,54 40,62" fill="#C89B3C" />
    </svg>
  );
};
