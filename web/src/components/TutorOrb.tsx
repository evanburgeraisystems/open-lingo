'use client';

import React from 'react';
import type { LanguageCode } from '@/lib/contract';
import { CountryFlag } from './CountryFlag';
import { Mascot, type MascotMood } from './Mascot';

export type TutorVisualState = 'connecting' | 'listening' | 'thinking' | 'speaking';

interface TutorOrbProps {
  state: TutorVisualState;
  audioLevel: number; // 0..1
  tutorName: string;
  language: LanguageCode;
  slowMode: boolean;
  darkStudio?: boolean;
}

export function TutorOrb({
  state,
  audioLevel,
  tutorName,
  language,
  slowMode,
  darkStudio = true,
}: TutorOrbProps) {
  const clamped = Math.max(0, Math.min(1, audioLevel));
  const speakingScale = state === 'speaking' ? 1 + clamped * 0.08 : 1;
  const ringColor =
    state === 'speaking'
      ? '#38BDF8'
      : state === 'thinking'
        ? '#FFC800'
        : state === 'connecting'
          ? '#94A3B8'
          : '#22D3EE';

  const mascotMood: MascotMood =
    state === 'speaking'
      ? 'speaking'
      : state === 'thinking'
        ? 'thinking'
        : state === 'listening'
          ? 'happy'
          : 'idle';

  const statusMeta: Record<
    TutorVisualState,
    {
      label: string;
      badgeClass: string;
      dotColor: string;
    }
  > = darkStudio
    ? {
        connecting: {
          label: 'Connecting to tutor...',
          badgeClass:
            'bg-white/10 border border-white/20 text-slate-200 backdrop-blur-md',
          dotColor: 'bg-slate-300',
        },
        listening: {
          label: 'Listening to you...',
          badgeClass:
            'bg-cyan-400/15 border border-cyan-300/35 text-cyan-100 backdrop-blur-md shadow-[0_0_20px_rgba(34,211,238,0.2)]',
          dotColor: 'bg-cyan-300',
        },
        thinking: {
          label: `${tutorName} is thinking...`,
          badgeClass:
            'bg-amber-400/15 border border-amber-300/35 text-amber-100 backdrop-blur-md shadow-[0_0_20px_rgba(255,200,0,0.2)]',
          dotColor: 'bg-amber-300',
        },
        speaking: {
          label: slowMode
            ? `${tutorName} is speaking slowly`
            : `${tutorName} is speaking`,
          badgeClass:
            'bg-sky-400/15 border border-sky-300/30 text-sky-100 backdrop-blur-md shadow-[0_0_22px_rgba(56,189,248,0.26)]',
          dotColor: 'bg-sky-300',
        },
      }
    : {
        connecting: {
          label: 'Connecting to tutor...',
          badgeClass: 'bg-[#F1F7FE] text-[#52657E] ring-1 ring-[#E5EDF5]',
          dotColor: 'bg-[#94A3B8]',
        },
        listening: {
          label: 'Listening to you...',
          badgeClass: 'bg-[#E5F6FF] text-[#0284C7] ring-1 ring-[#BAE6FD]',
          dotColor: 'bg-[#14A8F0]',
        },
        thinking: {
          label: `${tutorName} is thinking...`,
          badgeClass: 'bg-[#FFF8DC] text-[#9A5B00] ring-1 ring-[#FDE68A]',
          dotColor: 'bg-[#FF9600]',
        },
        speaking: {
          label: slowMode
            ? `${tutorName} is speaking slowly`
            : `${tutorName} is speaking`,
          badgeClass: 'bg-[#E5F6FF] text-[#0284C7] ring-1 ring-[#BAE6FD]',
          dotColor: 'bg-[#14A8F0]',
        },
      };

  const current = statusMeta[state];
  const barMultipliers = [0.38, 0.72, 0.96, 1.0, 0.88, 0.64, 0.36];

  return (
    <div className="flex flex-col items-center justify-center py-2">
      {/* Studio Centerpiece Holographic Mascot Orb Stage */}
      <div className="relative flex h-52 w-52 items-center justify-center sm:h-56 sm:w-56">
        {darkStudio ? (
          <>
            {/* Multi-layered Electric-Sky / Royal-Blue Aurora Halo */}
            <div
              aria-hidden="true"
              className="animate-aurora-pulse pointer-events-none absolute -inset-4 rounded-full bg-sky-400/20 blur-2xl"
              style={{
                background:
                  state === 'thinking'
                    ? 'radial-gradient(circle, rgba(255,200,0,0.32) 0%, rgba(56,189,248,0.18) 52%, transparent 75%)'
                    : 'radial-gradient(circle, rgba(56,189,248,0.38) 0%, rgba(37,99,235,0.22) 52%, transparent 76%)',
              }}
            />

            {/* Reactive Outer Translucent Luminous Ring */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border border-cyan-200/20 transition-all duration-200"
              style={{
                background: `radial-gradient(circle, ${ringColor}28 0%, ${ringColor}0a 58%, transparent 76%)`,
                transform: `scale(${1 + clamped * 0.22})`,
              }}
            />

            {/* Mid Crisp Concentric Electric-Sky Ring */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-3.5 rounded-full border border-sky-300/35 transition-all duration-150"
              style={{
                boxShadow:
                  state === 'speaking'
                    ? `0 0 28px ${ringColor}45, inset 0 0 22px ${ringColor}28`
                    : `0 0 16px ${ringColor}25`,
                transform: `scale(${1 + clamped * 0.13})`,
              }}
            />

            {/* Inner Holographic Rim */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-7 rounded-full border-2 transition-all duration-150"
              style={{
                borderColor: ringColor,
                opacity: state === 'speaking' ? 0.72 : 0.36,
                transform: `scale(${speakingScale})`,
              }}
            />

            {/* Sleek Glowing Center Stage Disc Behind Pip */}
            <div
              className="animate-orb-float relative z-10 flex h-36 w-36 items-center justify-center rounded-full border-2 border-sky-200/50 bg-gradient-to-b from-[#1A437A] via-[#0F2A54] to-[#081934] shadow-[0_0_42px_rgba(56,189,248,0.42),inset_0_2px_18px_rgba(186,230,253,0.34)] transition-transform duration-150 sm:h-40 sm:w-40"
              style={{ transform: `scale(${speakingScale})` }}
            >
              {/* Soft Inner Halo Behind Pip for Maximum Pop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2.5 rounded-full bg-gradient-to-b from-sky-300/25 via-cyan-300/10 to-transparent"
              />
              <Mascot
                mood={mascotMood}
                accessory="headphones"
                size={122}
                audioLevel={clamped}
                className="relative z-10 drop-shadow-[0_6px_16px_rgba(0,0,0,0.38)]"
              />

              {/* Crisp Frosted Flag Badge */}
              <span className="absolute -right-1 bottom-0 z-20 flex items-center justify-center rounded-xl border border-white/25 bg-[#0A1A34]/95 p-1.5 shadow-[0_8px_18px_rgba(0,0,0,0.45)] backdrop-blur-md">
                <CountryFlag code={language} size="sm" />
              </span>
            </div>
          </>
        ) : (
          <>
            {/* Light Studio Fallback */}
            <div
              aria-hidden="true"
              className="animate-orb-ring pointer-events-none absolute inset-0 rounded-full transition-all duration-300"
              style={{
                background: `radial-gradient(circle, ${ringColor}2e 0%, ${ringColor}0d 55%, transparent 74%)`,
                transform: `scale(${1 + clamped * 0.24})`,
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-3.5 rounded-full transition-all duration-200"
              style={{
                background: `radial-gradient(circle, ${ringColor}24 0%, ${ringColor}08 62%, transparent 76%)`,
                border: `1.5px solid ${ringColor}${state === 'speaking' ? '55' : '30'}`,
                transform: `scale(${1 + clamped * 0.14})`,
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-7 rounded-full border-2 transition-all duration-150"
              style={{
                borderColor: ringColor,
                opacity: state === 'speaking' ? 0.5 : 0.24,
                transform: `scale(${speakingScale})`,
              }}
            />
            <div
              className="animate-orb-float relative z-10 flex h-36 w-36 items-center justify-center rounded-full border-2 border-white bg-gradient-to-b from-white via-[#F6FBFF] to-[#E3F4FF] shadow-[0_16px_38px_-10px_rgba(2,132,199,0.28),0_0_0_4px_rgba(186,230,253,0.45)] transition-transform duration-150 sm:h-40 sm:w-40"
              style={{ transform: `scale(${speakingScale})` }}
            >
              <Mascot mood={mascotMood} accessory="headphones" size={120} audioLevel={clamped} />
              <span className="absolute -right-1 bottom-0 flex items-center justify-center rounded-xl border border-[#E5EDF5] bg-white p-1.5 shadow-[0_6px_16px_-4px_rgba(15,35,66,0.16)]">
                <CountryFlag code={language} size="sm" />
              </span>
            </div>
          </>
        )}
      </div>

      {/* Vibrant Neon-Sky 7-Bar Audio Equalizer */}
      <div
        className="mt-1.5 flex h-8 items-center justify-center gap-1.5"
        aria-hidden="true"
      >
        {barMultipliers.map((mult, idx) => {
          const dynamicHeight =
            state === 'speaking'
              ? Math.max(9, Math.round(11 + clamped * 20 * mult))
              : state === 'listening'
                ? Math.max(7, Math.round(8 + (idx % 2 === 0 ? 4 : 7) * mult))
                : state === 'thinking'
                  ? 9
                  : 6;
          return (
            <span
              key={idx}
              className={`w-[5px] rounded-full transition-all duration-150 ease-out ${
                state === 'thinking' ? 'animate-pulse' : ''
              }`}
              style={{
                height: `${dynamicHeight}px`,
                background:
                  state === 'speaking'
                    ? darkStudio
                      ? 'linear-gradient(180deg, #7CE8FF 0%, #14A8F0 100%)'
                      : 'linear-gradient(180deg, #38BDF8 0%, #0284C7 100%)'
                    : state === 'listening'
                      ? darkStudio
                        ? 'linear-gradient(180deg, #67E8F9 0%, #22D3EE 100%)'
                        : 'linear-gradient(180deg, #22D3EE 0%, #0EA5E9 100%)'
                      : state === 'thinking'
                        ? 'linear-gradient(180deg, #FFE047 0%, #FF9600 100%)'
                        : darkStudio
                          ? 'rgba(186, 230, 253, 0.35)'
                          : '#CBDDF0',
                boxShadow:
                  darkStudio && (state === 'speaking' || state === 'listening')
                    ? '0 0 10px rgba(56, 189, 248, 0.6)'
                    : undefined,
              }}
            />
          );
        })}
      </div>

      {/* Frosted Live Status Pill */}
      <div
        className={`mt-2 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-extrabold sm:text-sm ${current.badgeClass}`}
      >
        <span
          className={`h-2 w-2 rounded-full ${current.dotColor} ${
            state === 'speaking' || state === 'listening' ? 'animate-pulse' : ''
          }`}
        />
        <span>{current.label}</span>
      </div>
    </div>
  );
}
