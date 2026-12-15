'use client';

import React, { useId } from 'react';

export interface BrandIconProps {
  size?: number;
  className?: string;
}

/**
 * 1. LearnHouseIcon — Sky-blue roof, sunny cream wall, coral door & glowing yellow window
 */
export function LearnHouseIcon({ size = 28, className = '' }: BrandIconProps) {
  const uid = useId().replace(/:/g, '');
  const roofGrad = `bi-roof-${uid}`;
  const wallGrad = `bi-wall-${uid}`;
  const doorGrad = `bi-door-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={roofGrad} x1="20" y1="4" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#46CEFF" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={wallGrad} x1="20" y1="16" x2="20" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF5" />
          <stop offset="100%" stopColor="#FFEEC2" />
        </linearGradient>
        <linearGradient id={doorGrad} x1="16" y1="22" x2="16" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF7070" />
          <stop offset="100%" stopColor="#E63946" />
        </linearGradient>
      </defs>

      {/* Chimney */}
      <rect x="26.5" y="7.5" width="5" height="9" rx="2" fill="#0284C7" />
      <rect x="27.4" y="8.5" width="1.6" height="4" rx="0.8" fill="#7DD3FC" opacity="0.7" />

      {/* Sunny Cream House Body */}
      <path
        d="M8.5 18.5 L20 9.5 L31.5 18.5 V32.2 C31.5 34 30 35.5 28.2 35.5 H11.8 C10 35.5 8.5 34 8.5 32.2 Z"
        fill={`url(#${wallGrad})`}
        stroke="#E4C47C"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Warm shadow under eaves */}
      <path d="M9.5 19 L20 11 L30.5 19 L30.5 22 L20 14 L9.5 22 Z" fill="#F0CF82" opacity="0.55" />

      {/* Coral Rounded Door */}
      <path
        d="M12.5 35.5 V25.8 C12.5 23.8 14.1 22.2 16.1 22.2 C18.1 22.2 19.7 23.8 19.7 25.8 V35.5 Z"
        fill={`url(#${doorGrad})`}
      />
      {/* Door glint & golden knob */}
      <rect x="13.8" y="24.5" width="1.5" height="5" rx="0.75" fill="#FFB3B3" opacity="0.65" />
      <circle cx="17.8" cy="29.4" r="1.1" fill="#FFE047" />

      {/* Glowing Yellow Window */}
      <rect
        x="22.2"
        y="22.6"
        width="6.6"
        height="6.6"
        rx="2"
        fill="#FFD84D"
        stroke="#0EA5E9"
        strokeWidth="1.4"
      />
      <path d="M25.5 23.2 V28.6 M22.8 25.9 H28.2" stroke="#0EA5E9" strokeWidth="1.1" opacity="0.75" />
      <rect x="23.4" y="23.7" width="1.6" height="1.6" rx="0.5" fill="#FFFBEB" />

      {/* Plump Sky-Blue Roof */}
      <path
        d="M4.5 19.2 L18.2 6.5 C19.2 5.5 20.8 5.5 21.8 6.5 L35.5 19.2 C36.6 20.2 35.9 22 34.4 22 H31.6 L20 11.4 L8.4 22 H5.6 C4.1 22 3.4 20.2 4.5 19.2 Z"
        fill={`url(#${roofGrad})`}
        stroke="#0369A1"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Roof Specular Highlight */}
      <path
        d="M8.5 17.5 L19.2 7.8"
        stroke="#BAE6FD"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}

/**
 * 2. SpeakMicIcon — Vibrant sky-blue & electric-cyan studio mic with glowing sound waves & gold stand
 */
export function SpeakMicIcon({ size = 28, className = '' }: BrandIconProps) {
  const uid = useId().replace(/:/g, '');
  const micGrad = `bi-mic-${uid}`;
  const goldGrad = `bi-mic-gold-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={micGrad} x1="20" y1="5" x2="20" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5BE2FF" />
          <stop offset="55%" stopColor="#14A8F0" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={goldGrad} x1="20" y1="22" x2="20" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE152" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      {/* Glowing Cyan Sound Waves */}
      <path
        d="M8.2 12.2 C6.2 14.8 6.2 19.2 8.2 21.8"
        stroke="#38BDF8"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M4.6 9.8 C1.8 14 1.8 20 4.6 24.2"
        stroke="#93E2FF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M31.8 12.2 C33.8 14.8 33.8 19.2 31.8 21.8"
        stroke="#38BDF8"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M35.4 9.8 C38.2 14 38.2 20 35.4 24.2"
        stroke="#93E2FF"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Gold U-Cradle & Stand */}
      <path
        d="M11.8 18.5 C11.8 23.6 15.5 27.2 20 27.2 C24.5 27.2 28.2 23.6 28.2 18.5"
        stroke={`url(#${goldGrad})`}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path d="M20 27.5 V33.5" stroke="#EA8C00" strokeWidth="3.2" strokeLinecap="round" />
      <rect x="13.5" y="32.2" width="13" height="3.6" rx="1.8" fill={`url(#${goldGrad})`} />
      <rect x="15.5" y="33" width="5" height="1.1" rx="0.55" fill="#FFF7B2" opacity="0.85" />

      {/* Vibrant Sky-Cyan Studio Capsule */}
      <rect
        x="14"
        y="5.5"
        width="12"
        height="18.2"
        rx="6"
        fill={`url(#${micGrad})`}
        stroke="#0369A1"
        strokeWidth="1.3"
      />
      {/* Specular shine */}
      <rect x="16.2" y="7.8" width="2.4" height="8.2" rx="1.2" fill="#E0F7FF" opacity="0.85" />
      {/* Grille accents */}
      <path
        d="M16.8 18.5 H23.2 M17.5 15.2 H22.5"
        stroke="#0369A1"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.45"
      />
    </svg>
  );
}

/**
 * 3. PracticeTargetIcon — Crisp coral-red & white bullseye target with sky-blue feathered dart hitting center
 */
export function PracticeTargetIcon({ size = 28, className = '' }: BrandIconProps) {
  const uid = useId().replace(/:/g, '');
  const ringGrad = `bi-target-red-${uid}`;
  const dartGrad = `bi-target-dart-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={ringGrad} x1="18" y1="6" x2="18" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF6B6B" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
        <linearGradient id={dartGrad} x1="25" y1="5" x2="35" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#56D4FF" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>

      {/* Outer Coral Ring */}
      <circle cx="18.5" cy="21.5" r="14.5" fill={`url(#${ringGrad})`} />
      {/* Top specular arc */}
      <path
        d="M10.5 11.8 A12.5 12.5 0 0 1 22.5 9.6"
        stroke="#FFB3BE"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.65"
      />
      {/* Crisp White Ring */}
      <circle cx="18.5" cy="21.5" r="10.2" fill="#FFFFFF" />
      {/* Inner Coral Ring */}
      <circle cx="18.5" cy="21.5" r="6.4" fill={`url(#${ringGrad})`} />
      {/* Center Bullseye Dot */}
      <circle cx="18.5" cy="21.5" r="2.7" fill="#FFF1F2" />

      {/* Sky-Blue Feathered Dart */}
      <path
        d="M19.2 20.8 L32.2 7.8"
        stroke="#0F2744"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Dart Fletching Feathers */}
      <path
        d="M27.6 12.4 L28 6.4 L33.4 4.2 L32.6 7.4 Z"
        fill={`url(#${dartGrad})`}
        stroke="#0369A1"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M27.6 12.4 L33.6 12 L35.8 6.6 L32.6 7.4 Z"
        fill="#38BDF8"
        stroke="#0369A1"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* Impact Sparkle */}
      <circle cx="18.5" cy="21.5" r="1.4" fill="#FFD84D" />
    </svg>
  );
}

/**
 * 4. QuestsTrophyIcon — Gleaming multi-tone gold trophy cup with sparkles & cobalt base
 */
export function QuestsTrophyIcon({ size = 28, className = '' }: BrandIconProps) {
  const uid = useId().replace(/:/g, '');
  const cupGrad = `bi-trophy-cup-${uid}`;
  const baseGrad = `bi-trophy-base-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={cupGrad} x1="12" y1="6" x2="28" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF07A" />
          <stop offset="48%" stopColor="#FFC800" />
          <stop offset="100%" stopColor="#E68A00" />
        </linearGradient>
        <linearGradient id={baseGrad} x1="20" y1="28" x2="20" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>

      {/* Curved Gold Handles */}
      <path
        d="M11.5 10.5 H7.8 C6.4 10.5 5.5 11.8 5.8 13.4 C6.5 17.5 9 20.2 12.8 20.6"
        stroke="#F59E0B"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M28.5 10.5 H32.2 C33.6 10.5 34.5 11.8 34.2 13.4 C33.5 17.5 31 20.2 27.2 20.6"
        stroke="#E68A00"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Gold Stem */}
      <rect x="17.5" y="23.5" width="5" height="6.2" rx="1.4" fill="#EA8C00" />

      {/* Cobalt Pedestal Base */}
      <rect x="13" y="28.6" width="14" height="3.2" rx="1.6" fill="#3B82F6" />
      <rect x="10.2" y="31.2" width="19.6" height="4.4" rx="2.2" fill={`url(#${baseGrad})`} />
      <rect x="13" y="32.3" width="6.5" height="1.2" rx="0.6" fill="#93C5FD" opacity="0.7" />

      {/* Plump Gleaming Cup Body */}
      <path
        d="M10.5 8.2 C10.5 7.2 11.3 6.5 12.2 6.5 H27.8 C28.7 6.5 29.5 7.2 29.5 8.2 V14.6 C29.5 20.6 25.4 25.2 20 25.2 C14.6 25.2 10.5 20.6 10.5 14.6 Z"
        fill={`url(#${cupGrad})`}
        stroke="#CC7A00"
        strokeWidth="1.2"
      />
      {/* Specular Ribbon Highlight */}
      <path
        d="M13.6 9.6 V15.4 C13.6 18.2 15 20.6 17.2 22"
        stroke="#FFFBE0"
        strokeWidth="2.3"
        strokeLinecap="round"
        opacity="0.88"
      />
      {/* Center Star Emblem */}
      <path
        d="M20 11.4 L21.2 14 L24 14.4 L22 16.3 L22.5 19.1 L20 17.8 L17.5 19.1 L18 16.3 L16 14.4 L18.8 14 Z"
        fill="#FFFBEB"
        opacity="0.92"
      />

      {/* Crisp Sparkles */}
      <path
        d="M34.2 4.5 L35 6.4 L37 7.2 L35 8 L34.2 9.9 L33.4 8 L31.4 7.2 L33.4 6.4 Z"
        fill="#FFD84D"
      />
      <circle cx="6.2" cy="7.2" r="1.4" fill="#38BDF8" />
    </svg>
  );
}

/**
 * 5. ProfileCatIcon — Cute mini circular sky-blue tabby cat emblem with pink ears
 */
export function ProfileCatIcon({ size = 28, className = '' }: BrandIconProps) {
  const uid = useId().replace(/:/g, '');
  const badgeGrad = `bi-cat-bg-${uid}`;
  const furGrad = `bi-cat-fur-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={badgeGrad} x1="20" y1="3" x2="20" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F6FF" />
          <stop offset="100%" stopColor="#BAE6FD" />
        </linearGradient>
        <linearGradient id={furGrad} x1="20" y1="10" x2="20" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#94E2FF" />
          <stop offset="55%" stopColor="#46C4FF" />
          <stop offset="100%" stopColor="#149BE3" />
        </linearGradient>
      </defs>

      {/* Circular Emblem Badge */}
      <circle cx="20" cy="20" r="17" fill={`url(#${badgeGrad})`} stroke="#7DD3FC" strokeWidth="1.6" />

      {/* Pointed Cat Ears */}
      <path
        d="M9.5 19.2 C8.5 13.8 8.8 9.2 11.2 8.2 C13.5 7.4 16.8 10.6 18.4 14.2 Z"
        fill={`url(#${furGrad})`}
        stroke="#0A69A4"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M11.3 17 C10.8 13.6 11 11 12.2 10.4 C13.4 9.9 15.4 12 16.4 14.4 Z" fill="#FDA4AF" />
      <path
        d="M30.5 19.2 C31.5 13.8 31.2 9.2 28.8 8.2 C26.5 7.4 23.2 10.6 21.6 14.2 Z"
        fill={`url(#${furGrad})`}
        stroke="#0A69A4"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M28.7 17 C29.2 13.6 29 11 27.8 10.4 C26.6 9.9 24.6 12 23.6 14.4 Z" fill="#FDA4AF" />

      {/* Plump Head */}
      <ellipse
        cx="20"
        cy="23.2"
        rx="12.6"
        ry="10.4"
        fill={`url(#${furGrad})`}
        stroke="#0A69A4"
        strokeWidth="1.5"
      />

      {/* Forehead Tabby Stripes */}
      <path d="M20 13.2 L19.2 17.6 H20.8 Z" fill="#0A69A4" opacity="0.82" />
      <path d="M16.2 14.1 L16.8 17.5 L17.9 16.8 Z" fill="#0A69A4" opacity="0.82" />
      <path d="M23.8 14.1 L23.2 17.5 L22.1 16.8 Z" fill="#0A69A4" opacity="0.82" />

      {/* Muzzle & Blushes */}
      <ellipse cx="20" cy="27.4" rx="5.8" ry="3.7" fill="#F4FBFF" />
      <ellipse cx="12.4" cy="26.2" rx="2.4" ry="1.4" fill="#FDA4AF" opacity="0.75" />
      <ellipse cx="27.6" cy="26.2" rx="2.4" ry="1.4" fill="#FDA4AF" opacity="0.75" />

      {/* Sparkling Eyes */}
      <circle cx="15" cy="22.4" r="3" fill="#0E203E" />
      <circle cx="14.1" cy="21.2" r="1.15" fill="#FFFFFF" />
      <circle cx="25" cy="22.4" r="3" fill="#0E203E" />
      <circle cx="24.1" cy="21.2" r="1.15" fill="#FFFFFF" />

      {/* Pink Nose & Smile */}
      <path d="M20 26.8 L18.4 25.1 H21.6 Z" fill="#FB7185" />
      <path
        d="M17.4 28 Q18.7 29.6 20 27.9 Q21.3 29.6 22.6 28"
        stroke="#0F2744"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 6. StreakFlameIcon — Roaring layered orange-gold-yellow flame when active, sculpted slate silhouette when 0
 */
export function StreakFlameIcon({
  size = 22,
  active = true,
  className = '',
}: BrandIconProps & { active?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const outerGrad = `bi-flame-outer-${uid}`;
  const innerGrad = `bi-flame-inner-${uid}`;
  const idleGrad = `bi-flame-idle-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={outerGrad} x1="16" y1="3" x2="16" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFBA08" />
          <stop offset="52%" stopColor="#FF7B00" />
          <stop offset="100%" stopColor="#EA4300" />
        </linearGradient>
        <linearGradient id={innerGrad} x1="16" y1="12" x2="16" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF699" />
          <stop offset="100%" stopColor="#FFC300" />
        </linearGradient>
        <linearGradient id={idleGrad} x1="16" y1="3" x2="16" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#CBD8E6" />
          <stop offset="100%" stopColor="#94A9BF" />
        </linearGradient>
      </defs>

      {/* Outer Sculpted Flame */}
      <path
        d="M17.2 3.2 C17.8 8.4 13.8 11.4 12.2 14.1 C11.4 12.6 11.2 10.8 11.6 9.3 C7.8 12.2 5.8 16.2 6.2 20.5 C6.7 25.6 10.9 29 16 29 C21.5 29 25.8 25 25.8 19.6 C25.8 13.4 21.8 7.6 17.2 3.2 Z"
        fill={active ? `url(#${outerGrad})` : `url(#${idleGrad})`}
      />

      {active ? (
        <>
          {/* Bright Inner Flame Core */}
          <path
            d="M16.2 12.4 C14.1 15.6 11.2 17.8 11.4 21.4 C11.6 24.4 13.6 26.5 16.2 26.5 C19.1 26.5 21.2 24.2 21.1 21.1 C21 17.9 18.6 15.4 16.2 12.4 Z"
            fill={`url(#${innerGrad})`}
          />
          {/* White-Hot Specular Tear */}
          <ellipse cx="16.1" cy="22.4" rx="2.1" ry="2.8" fill="#FFFDF0" opacity="0.92" />
        </>
      ) : (
        <path
          d="M16.1 14.5 C14.5 17 12.6 18.8 12.8 21.4 C13 23.6 14.4 25.2 16.2 25.2 C18.2 25.2 19.7 23.5 19.6 21.2 C19.5 18.8 17.8 16.8 16.1 14.5 Z"
          fill="#E5EDF5"
        />
      )}
    </svg>
  );
}

/**
 * 7. GemIcon — Faceted sparkling cyan/sky diamond gem with white specular glint
 */
export function GemIcon({ size = 22, className = '' }: BrandIconProps) {
  const uid = useId().replace(/:/g, '');
  const gemGrad = `bi-gem-main-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gemGrad} x1="16" y1="4" x2="16" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6CE2FF" />
          <stop offset="50%" stopColor="#14B8FF" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>

      {/* Main Faceted Body */}
      <path
        d="M9.2 5.5 H22.8 L28.5 12.8 L16 27.6 L3.5 12.8 Z"
        fill={`url(#${gemGrad})`}
        stroke="#0277BD"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Upper Crown Bright Facet */}
      <path d="M9.5 6.2 H22.5 L20.2 12.6 H11.8 Z" fill="#A5EEFF" />
      {/* Left Highlight Facet */}
      <path d="M9.5 6.2 L11.8 12.6 H4.6 Z" fill="#5EDBFF" />
      {/* Right Deep Facet */}
      <path d="M22.5 6.2 L27.4 12.6 H20.2 Z" fill="#0EA5E9" />
      {/* Lower Right Deep Shadow Facet */}
      <path d="M20.2 12.6 H27.4 L16 26.6 Z" fill="#0369A1" opacity="0.58" />
      {/* Center Specular Facet */}
      <path d="M11.8 12.6 H20.2 L16 26.6 Z" fill="#38BDF8" opacity="0.88" />
      {/* Crisp White Specular Sparkle */}
      <path
        d="M11.4 7.8 L13.4 9.5 L11.4 11.2 L9.4 9.5 Z"
        fill="#FFFFFF"
        opacity="0.92"
      />
      <circle cx="15.8" cy="15.2" r="1.3" fill="#E0F9FF" opacity="0.9" />
    </svg>
  );
}

/**
 * 8. HeartIcon — Plump glossy coral-red 3D heart with specular shine
 */
export function HeartIcon({
  size = 22,
  filled = true,
  className = '',
}: BrandIconProps & { filled?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const heartGrad = `bi-heart-fill-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={heartGrad} x1="16" y1="5" x2="16" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF7575" />
          <stop offset="48%" stopColor="#FF4B4B" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>
      </defs>

      <path
        d="M16 27.6 C15.4 27.6 14.8 27.4 14.3 27 C9.2 22.8 4 18.2 4 12.3 C4 8.2 7.2 5 11.1 5 C13.3 5 15.1 6.1 16 7.8 C16.9 6.1 18.7 5 20.9 5 C24.8 5 28 8.2 28 12.3 C28 18.2 22.8 22.8 17.7 27 C17.2 27.4 16.6 27.6 16 27.6 Z"
        fill={filled ? `url(#${heartGrad})` : '#E5EDF5'}
        stroke={filled ? '#C81E1E' : '#CBD8E6'}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {filled && (
        <>
          {/* Glossy Top-Left Specular Shine */}
          <ellipse
            cx="10.2"
            cy="10.4"
            rx="3.1"
            ry="1.8"
            transform="rotate(-32 10.2 10.4)"
            fill="#FFD1D1"
            opacity="0.88"
          />
          <circle cx="8.1" cy="14.2" r="1.05" fill="#FFE4E6" opacity="0.82" />
        </>
      )}
    </svg>
  );
}

/**
 * 9. ChestIcon — Rich warm golden-oak & gleaming brass treasure chest
 */
export function ChestIcon({
  size = 28,
  opened = false,
  className = '',
}: BrandIconProps & { opened?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const woodGrad = `bi-chest-wood-${uid}`;
  const brassGrad = `bi-chest-brass-${uid}`;
  const glowGrad = `bi-chest-glow-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={woodGrad} x1="20" y1="10" x2="20" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D9822B" />
          <stop offset="55%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#7C2D12" />
        </linearGradient>
        <linearGradient id={brassGrad} x1="20" y1="8" x2="20" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF07A" />
          <stop offset="50%" stopColor="#FFC800" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <radialGradient id={glowGrad} cx="50%" cy="60%" r="55%">
          <stop offset="0%" stopColor="#FFF9C4" stopOpacity="1" />
          <stop offset="60%" stopColor="#FFD54F" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#FFD54F" stopOpacity="0" />
        </radialGradient>
      </defs>

      {opened && (
        <>
          {/* Radiant Treasure Glow */}
          <ellipse cx="20" cy="14" rx="14" ry="9" fill={`url(#${glowGrad})`} />
          {/* Tilted Open Lid */}
          <path
            d="M7 16 L10 7.5 C10.6 6.2 12 5.5 13.5 5.5 H26.5 C28 5.5 29.4 6.2 30 7.5 L33 16 Z"
            fill="#92400E"
            stroke="#78350F"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="13" y="5.8" width="3.2" height="10" fill={`url(#${brassGrad})`} />
          <rect x="23.8" y="5.8" width="3.2" height="10" fill={`url(#${brassGrad})`} />
          {/* Sparkling Gems & Gold Inside */}
          <circle cx="15" cy="17.2" r="2.6" fill="#FFD84D" />
          <circle cx="24.5" cy="17.4" r="2.6" fill="#FFC800" />
          <path d="M20 12.2 L23.5 16.5 L20 19.5 L16.5 16.5 Z" fill="#38BDF8" />
        </>
      )}

      {/* Lower Wooden Box */}
      <rect
        x="6"
        y={opened ? 18.5 : 19}
        width="28"
        height="15.5"
        rx="3.2"
        fill={`url(#${woodGrad})`}
        stroke="#78350F"
        strokeWidth="1.5"
      />

      {!opened && (
        /* Closed Domed Oak Lid */
        <path
          d="M6 19.2 V14.2 C6 10.6 9 8 12.6 8 H27.4 C31 8 34 10.6 34 14.2 V19.2 Z"
          fill={`url(#${woodGrad})`}
          stroke="#78350F"
          strokeWidth="1.5"
        />
      )}

      {/* Gleaming Brass Vertical Straps */}
      <rect
        x="10.5"
        y={opened ? 18.5 : 8.2}
        width="3.4"
        height={opened ? 15.5 : 26.2}
        rx="1"
        fill={`url(#${brassGrad})`}
      />
      <rect
        x="26.1"
        y={opened ? 18.5 : 8.2}
        width="3.4"
        height={opened ? 15.5 : 26.2}
        rx="1"
        fill={`url(#${brassGrad})`}
      />

      {/* Horizontal Brass Rim */}
      <rect
        x="5.4"
        y="17.8"
        width="29.2"
        height="3.4"
        rx="1.6"
        fill={`url(#${brassGrad})`}
        stroke="#B45309"
        strokeWidth="0.9"
      />

      {/* Center Brass Lock & Sky Jewel */}
      <rect
        x="16.6"
        y="16.2"
        width="6.8"
        height="8.4"
        rx="2.2"
        fill={`url(#${brassGrad})`}
        stroke="#B45309"
        strokeWidth="1.1"
      />
      <circle cx="20" cy="20.4" r="1.9" fill="#38BDF8" stroke="#0369A1" strokeWidth="0.9" />
    </svg>
  );
}

/**
 * 10. CrownIcon — Gleaming 3-point royal gold crown with sapphire & ruby gems
 */
export function CrownIcon({ size = 26, className = '' }: BrandIconProps) {
  const uid = useId().replace(/:/g, '');
  const goldGrad = `bi-crown-gold-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={goldGrad} x1="18" y1="7" x2="18" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF07A" />
          <stop offset="50%" stopColor="#FFC800" />
          <stop offset="100%" stopColor="#E68A00" />
        </linearGradient>
      </defs>

      {/* 3-Point Royal Crown Body */}
      <path
        d="M6.5 26.5 L4.5 13 L12.5 18.2 L18 8.5 L23.5 18.2 L31.5 13 L29.5 26.5 C29.2 28.2 27.8 29.4 26 29.4 H10 C8.2 29.4 6.8 28.2 6.5 26.5 Z"
        fill={`url(#${goldGrad})`}
        stroke="#C27803"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Bright Specular Left Bevel */}
      <path d="M12.5 18.2 L18 9.8 L20.2 26.2 H9.2 Z" fill="#FFF8B8" opacity="0.58" />

      {/* Bottom Rim Band */}
      <path d="M7.2 25.4 H28.8" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />

      {/* Tip Orbs */}
      <circle cx="4.6" cy="12.4" r="2.2" fill="#FFF07A" stroke="#C27803" strokeWidth="1.2" />
      <circle cx="18" cy="7.8" r="2.5" fill="#FFF07A" stroke="#C27803" strokeWidth="1.2" />
      <circle cx="31.4" cy="12.4" r="2.2" fill="#FFF07A" stroke="#C27803" strokeWidth="1.2" />

      {/* Center Ruby Diamond */}
      <path
        d="M18 16.2 L21.2 19.8 L18 23.4 L14.8 19.8 Z"
        fill="#FF4B6E"
        stroke="#BE123C"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <circle cx="17.2" cy="18.8" r="0.9" fill="#FFE4E6" />

      {/* Side Sapphire Gems */}
      <circle cx="10.8" cy="21.4" r="1.7" fill="#38BDF8" stroke="#0284C7" strokeWidth="0.9" />
      <circle cx="25.2" cy="21.4" r="1.7" fill="#38BDF8" stroke="#0284C7" strokeWidth="0.9" />
    </svg>
  );
}
