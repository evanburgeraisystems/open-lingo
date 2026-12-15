'use client';

import React from 'react';
import type { LanguageCode } from '@/lib/contract';

export type FlagSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface CountryFlagProps {
  code: LanguageCode;
  size?: FlagSize;
  className?: string;
}

const SIZE_CLASSES: Record<FlagSize, string> = {
  xs: 'h-4 w-[22px] rounded-[4px]',
  sm: 'h-5 w-7 rounded-[5px]',
  md: 'h-6 w-[34px] rounded-[6px]',
  lg: 'h-8 w-11 rounded-[8px]',
  xl: 'h-10 w-14 rounded-[10px]',
};

const LABEL_MAP: Record<LanguageCode, string> = {
  en: 'United States flag',
  es: 'Mexico flag',
  hi: 'India flag',
  fr: 'France flag',
  ja: 'Japan flag',
  de: 'Germany flag',
  it: 'Italy flag',
  ko: 'South Korea flag',
};

export function CountryFlag({ code, size = 'md', className = '' }: CountryFlagProps) {
  return (
    <span
      className={`relative inline-flex shrink-0 overflow-hidden border border-black/12 shadow-[0_1.5px_0_rgba(0,0,0,0.08)] ${SIZE_CLASSES[size]} ${className}`}
      role="img"
      aria-label={LABEL_MAP[code]}
    >
      <svg
        viewBox="0 0 36 26"
        className="h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
      >
        {code === 'en' && (
          <>
            <rect width="36" height="26" fill="#FFFFFF" />
            <rect y="0" width="36" height="2" fill="#D82626" />
            <rect y="4" width="36" height="2" fill="#D82626" />
            <rect y="8" width="36" height="2" fill="#D82626" />
            <rect y="12" width="36" height="2" fill="#D82626" />
            <rect y="16" width="36" height="2" fill="#D82626" />
            <rect y="20" width="36" height="2" fill="#D82626" />
            <rect y="24" width="36" height="2" fill="#D82626" />
            <rect width="16" height="14" fill="#1E3A8A" />
            {/* Crisp star dots */}
            <g fill="#FFFFFF">
              <circle cx="3" cy="2.8" r="0.85" />
              <circle cx="6.5" cy="2.8" r="0.85" />
              <circle cx="10" cy="2.8" r="0.85" />
              <circle cx="13.5" cy="2.8" r="0.85" />
              <circle cx="4.75" cy="5.6" r="0.85" />
              <circle cx="8.25" cy="5.6" r="0.85" />
              <circle cx="11.75" cy="5.6" r="0.85" />
              <circle cx="3" cy="8.4" r="0.85" />
              <circle cx="6.5" cy="8.4" r="0.85" />
              <circle cx="10" cy="8.4" r="0.85" />
              <circle cx="13.5" cy="8.4" r="0.85" />
              <circle cx="4.75" cy="11.2" r="0.85" />
              <circle cx="8.25" cy="11.2" r="0.85" />
              <circle cx="11.75" cy="11.2" r="0.85" />
            </g>
          </>
        )}

        {code === 'es' && (
          <>
            <rect x="0" width="12" height="26" fill="#006847" />
            <rect x="12" width="12" height="26" fill="#FFFFFF" />
            <rect x="24" width="12" height="26" fill="#CE1126" />
            {/* Stylized Coat of Arms */}
            <circle cx="18" cy="13.2" r="3.2" fill="#A66B2C" />
            <path d="M15.2 14.5 Q18 17.8 20.8 14.5" stroke="#1E8449" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            <circle cx="18" cy="12.2" r="1.4" fill="#6E4417" />
          </>
        )}

        {code === 'hi' && (
          <>
            <rect y="0" width="36" height="8.67" fill="#FF9933" />
            <rect y="8.67" width="36" height="8.67" fill="#FFFFFF" />
            <rect y="17.34" width="36" height="8.67" fill="#138808" />
            {/* Ashoka Chakra */}
            <circle cx="18" cy="13" r="3.3" fill="none" stroke="#1B3A8A" strokeWidth="1" />
            <circle cx="18" cy="13" r="0.9" fill="#1B3A8A" />
            <g stroke="#1B3A8A" strokeWidth="0.55">
              <line x1="18" y1="9.7" x2="18" y2="16.3" />
              <line x1="14.7" y1="13" x2="21.3" y2="13" />
              <line x1="15.7" y1="10.7" x2="20.3" y2="15.3" />
              <line x1="20.3" y1="10.7" x2="15.7" y2="15.3" />
            </g>
          </>
        )}

        {code === 'fr' && (
          <>
            <rect x="0" width="12" height="26" fill="#0055A4" />
            <rect x="12" width="12" height="26" fill="#FFFFFF" />
            <rect x="24" width="12" height="26" fill="#EF4135" />
          </>
        )}

        {code === 'ja' && (
          <>
            <rect width="36" height="26" fill="#FFFFFF" />
            <circle cx="18" cy="13" r="6.8" fill="#BC002D" />
          </>
        )}

        {code === 'de' && (
          <>
            <rect y="0" width="36" height="8.67" fill="#1C1C1C" />
            <rect y="8.67" width="36" height="8.67" fill="#DD0000" />
            <rect y="17.34" width="36" height="8.67" fill="#FFCE00" />
          </>
        )}

        {code === 'it' && (
          <>
            <rect x="0" width="12" height="26" fill="#009246" />
            <rect x="12" width="12" height="26" fill="#FFFFFF" />
            <rect x="24" width="12" height="26" fill="#CE2B37" />
          </>
        )}

        {code === 'ko' && (
          <>
            <rect width="36" height="26" fill="#FFFFFF" />
            {/* Taegeuk */}
            <circle cx="18" cy="13" r="5.5" fill="#0047A0" />
            <path d="M12.5 13 A5.5 5.5 0 0 1 23.5 13 A2.75 2.75 0 0 1 18 13 A2.75 2.75 0 0 0 12.5 13 Z" fill="#CD2E3A" />
            {/* Corner Trigrams */}
            <g stroke="#1C1C1C" strokeWidth="1.2" strokeLinecap="round">
              {/* Top-left */}
              <line x1="6.5" y1="7.5" x2="10.2" y2="4.6" />
              <line x1="7.6" y1="8.9" x2="11.3" y2="6.0" />
              <line x1="8.7" y1="10.3" x2="12.4" y2="7.4" />
              {/* Top-right */}
              <line x1="25.8" y1="4.6" x2="29.5" y2="7.5" />
              <line x1="24.7" y1="6.0" x2="28.4" y2="8.9" />
              <line x1="23.6" y1="7.4" x2="27.3" y2="10.3" />
              {/* Bottom-left */}
              <line x1="6.5" y1="18.5" x2="10.2" y2="21.4" />
              <line x1="7.6" y1="17.1" x2="11.3" y2="20.0" />
              <line x1="8.7" y1="15.7" x2="12.4" y2="18.6" />
              {/* Bottom-right */}
              <line x1="25.8" y1="21.4" x2="29.5" y2="18.5" />
              <line x1="24.7" y1="20.0" x2="28.4" y2="17.1" />
              <line x1="23.6" y1="18.6" x2="27.3" y2="15.7" />
            </g>
          </>
        )}

        {/* Subtle glossy highlight along top edge */}
        <rect
          x="0"
          y="0"
          width="36"
          height="5"
          fill="url(#flagShine)"
          opacity="0.22"
        />
        <defs>
          <linearGradient id="flagShine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  );
}
