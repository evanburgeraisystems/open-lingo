'use client';

import { type LanguageCode } from './contract';
import { speakWithBestVoice } from './voice-engine';

let sharedAudioContext: AudioContext | null = null;
let globalSoundEnabled = true;

export function isSoundEnabled(): boolean {
  return globalSoundEnabled;
}

export function setSoundEnabled(enabled: boolean): void {
  globalSoundEnabled = enabled;
}

function shouldPlay(enabled?: boolean): boolean {
  return enabled === undefined ? globalSoundEnabled : enabled;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx();
  }
  if (sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume().catch(() => {});
  }
  return sharedAudioContext;
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  endFrequency?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (endFrequency !== undefined && endFrequency !== frequency) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, endFrequency),
      now + duration
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.3));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

// Ascending C-major pentatonic scale: C5 -> D5 -> E5 -> G5 -> A5 -> C6
const COMBO_PENTATONIC_ROOTS = [
  523.25, // 1: C5
  587.33, // 2: D5
  659.25, // 3: E5
  783.99, // 4: G5
  880.0, // 5: A5
  1046.5, // 6+: C6
];

const COMBO_PENTATONIC_HARMONICS = [
  659.25, // E5
  783.99, // G5
  880.0, // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
];

/**
 * Plays a joyful ascending pentatonic chime that climbs higher on every
 * consecutive correct answer (streak 1 -> 6+ climbs C5 -> D5 -> E5 -> G5 -> A5 -> C6).
 */
export function playComboCorrect(streak: number, enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const step = Math.max(0, Math.min(COMBO_PENTATONIC_ROOTS.length - 1, Math.floor(streak) - 1));
    const rootFreq = COMBO_PENTATONIC_ROOTS[step];
    const harmFreq = COMBO_PENTATONIC_HARMONICS[step];

    // Warm marimba-like primary note
    playTone(ctx, rootFreq, 0, 0.14, 0.095, 'triangle');
    // Sparkling ascending follow-up note
    playTone(ctx, harmFreq, 0.055, 0.2, 0.09, 'triangle');
    // Bright bell overtone
    playTone(ctx, harmFreq * 1.5, 0.075, 0.16, 0.032, 'sine');

    // Extra celebratory sparkle shimmer on 5+ streaks
    if (streak >= 5) {
      playTone(ctx, rootFreq * 2, 0.115, 0.26, 0.06, 'sine');
    }
  } catch {
    // Ignore autoplay restrictions
  }
}

/**
 * Bright 4-note brass-bell chord arpeggio for Legendary Crown, Daily Challenge,
 * New Personal Best, and Lesson Complete celebrations.
 */
export function playLegendaryFanfare(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const arpeggio = [
      { freq: 523.25, offset: 0, dur: 0.18 }, // C5
      { freq: 659.25, offset: 0.085, dur: 0.18 }, // E5
      { freq: 783.99, offset: 0.17, dur: 0.2 }, // G5
      { freq: 1046.5, offset: 0.26, dur: 0.46 }, // C6
    ];

    for (const note of arpeggio) {
      // Warm brassy body
      playTone(ctx, note.freq, note.offset, note.dur, 0.085, 'triangle');
      // Bell shimmer overtone
      playTone(ctx, note.freq * 2, note.offset + 0.01, note.dur * 0.78, 0.032, 'sine');
    }

    // Lush final chord bloom (G5 + E6 alongside C6)
    playTone(ctx, 783.99, 0.265, 0.42, 0.055, 'sine');
    playTone(ctx, 1318.51, 0.28, 0.44, 0.048, 'sine');
  } catch {
    // Ignore autoplay restrictions
  }
}

/**
 * Ultra-soft, crisp woody tactile click when tapping Word Bank chips or Match Pairs cards.
 */
export function playTileTap(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    // Soft downward woody knock
    playTone(ctx, 430, 0, 0.038, 0.052, 'triangle', 250);
    // Tiny crisp transient click
    playTone(ctx, 980, 0, 0.018, 0.024, 'sine', 720);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playXpSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 587.33, 0, 0.14, 0.09, 'triangle'); // D5
    playTone(ctx, 880.0, 0.08, 0.2, 0.1, 'triangle'); // A5
    playTone(ctx, 1174.66, 0.16, 0.26, 0.08, 'sine'); // D6
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playCorrectSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 523.25, 0, 0.12, 0.09, 'triangle'); // C5
    playTone(ctx, 659.25, 0.07, 0.18, 0.1, 'triangle'); // E5
    playTone(ctx, 1046.5, 0.14, 0.22, 0.08, 'sine'); // C6
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playWrongSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 240, 0, 0.14, 0.09, 'sawtooth');
    playTone(ctx, 185, 0.1, 0.22, 0.08, 'triangle');
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playChestSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 587.33, 0, 0.12, 0.09, 'triangle');
    playTone(ctx, 783.99, 0.07, 0.14, 0.09, 'triangle');
    playTone(ctx, 987.77, 0.14, 0.16, 0.1, 'triangle');
    playTone(ctx, 1318.5, 0.22, 0.32, 0.1, 'sine');
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playCorrectionSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 440.0, 0, 0.13, 0.07, 'sine'); // A4
    playTone(ctx, 523.25, 0.09, 0.18, 0.07, 'sine'); // C5
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playFlipSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 360, 0, 0.06, 0.04, 'triangle');
    playTone(ctx, 520, 0.03, 0.07, 0.04, 'sine');
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playLessonCompleteSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 523.25, 0, 0.18, 0.09, 'triangle'); // C5
    playTone(ctx, 659.25, 0.1, 0.18, 0.09, 'triangle'); // E5
    playTone(ctx, 783.99, 0.2, 0.2, 0.1, 'triangle'); // G5
    playTone(ctx, 1046.5, 0.32, 0.42, 0.11, 'sine'); // C6
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playPopSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 640, 0, 0.05, 0.04, 'sine');
  } catch {
    // Ignore autoplay restrictions
  }
}

export function speakPhrase(text: string, language: LanguageCode, slow = false): void {
  speakWithBestVoice(text, language, { slow });
}
