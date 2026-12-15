'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Headphones,
  Layers,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Timer,
  Turtle,
  Volume2,
  X,
} from 'lucide-react';
import {
  type FlashcardItem,
  getLanguageMeta,
  type LanguageCode,
} from '@/lib/contract';
import { getCourseUnits } from '@/lib/curriculum';
import { playPopSound } from '@/lib/sounds';
import { speakWithBestVoice } from '@/lib/voice-engine';
import { CountryFlag } from './CountryFlag';

export interface AudioImmersionModalProps {
  open: boolean;
  language: LanguageCode;
  flashcards: FlashcardItem[];
  initialDeck?: 'flashcards' | number;
  soundEnabled: boolean;
  onClose: () => void;
}

interface AudioTrackItem {
  id: string;
  target: string;
  romanization?: string;
  english: string;
  example?: string;
  language: LanguageCode;
}

type LoopPhase = 'idle' | 'speaking_target' | 'pause_repeat' | 'speaking_english';

const PAUSE_OPTIONS = [2, 4, 6] as const;

function shuffleTracks(items: AudioTrackItem[], seed: number): AudioTrackItem[] {
  const copy = [...items];
  let s = Math.abs(seed) || 1;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function speakUtteranceAsync(
  text: string,
  language: LanguageCode,
  rate: number,
  runIdRef: React.MutableRefObject<number>,
  expectedRunId: number
): Promise<boolean> {
  return new Promise((resolve) => {
    if (runIdRef.current !== expectedRunId) {
      resolve(false);
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      const fallbackMs = Math.max(900, Math.min(2800, text.length * 55));
      globalThis.setTimeout(() => resolve(runIdRef.current === expectedRunId), fallbackMs);
      return;
    }

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(safetyTimer);
      resolve(ok && runIdRef.current === expectedRunId);
    };

    // Safety fallback in case built-in browser voice does not emit onend (e.g., muted/headless audio)
    const estimatedMs = Math.max(1600, Math.min(7500, Math.round((text.length * 75) / Math.max(0.5, rate)) + 1100));
    const safetyTimer = window.setTimeout(() => finish(true), estimatedMs);

    speakWithBestVoice(text, language, {
      rate,
      onEnd: () => finish(true),
    });
  });
}

export function AudioImmersionModal({
  open,
  language,
  flashcards,
  initialDeck = 1,
  soundEnabled,
  onClose,
}: AudioImmersionModalProps) {
  const langMeta = getLanguageMeta(language);
  const units = useMemo(() => getCourseUnits(language), [language]);

  const langFlashcards = useMemo(
    () => flashcards.filter((c) => c.language === language),
    [flashcards, language]
  );
  const availableFlashcards = langFlashcards.length > 0 ? langFlashcards : flashcards;

  const [deckMode, setDeckMode] = useState<'flashcards' | number>(initialDeck);
  const [isPlaying, setIsPlaying] = useState(false);
  const [phase, setPhase] = useState<LoopPhase>('idle');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [slowMode, setSlowMode] = useState(false);
  const [repeatTwice, setRepeatTwice] = useState(false);
  const [pauseSeconds, setPauseSeconds] = useState<2 | 4 | 6>(4);
  const [shuffleOn, setShuffleOn] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(1);
  const [pauseProgressPct, setPauseProgressPct] = useState(0);
  const [pauseSecondsLeft, setPauseSecondsLeft] = useState(0);

  const runIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const cancelSpeechAndTimers = useCallback(() => {
    runIdRef.current += 1;
    for (const t of timersRef.current) {
      window.clearTimeout(t);
      window.clearInterval(t);
    }
    timersRef.current = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cleanup failures
      }
    }
  }, []);

  // Sync initial deck when modal opens
  useEffect(() => {
    if (!open) {
      cancelSpeechAndTimers();
      setIsPlaying(false);
      setPhase('idle');
      setPauseProgressPct(0);
      return;
    }
    if (initialDeck === 'flashcards' && availableFlashcards.length > 0) {
      setDeckMode('flashcards');
    } else if (typeof initialDeck === 'number') {
      setDeckMode(initialDeck);
    } else {
      setDeckMode(1);
    }
    setCurrentIndex(0);
    setIsPlaying(false);
    setPhase('idle');
    setPauseProgressPct(0);
  }, [open, initialDeck, availableFlashcards.length, cancelSpeechAndTimers]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelSpeechAndTimers();
    };
  }, [cancelSpeechAndTimers]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancelSpeechAndTimers();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, cancelSpeechAndTimers, onClose]);

  const rawTracks: AudioTrackItem[] = useMemo(() => {
    if (deckMode === 'flashcards') {
      return availableFlashcards.map((c) => ({
        id: c.id,
        target: c.word,
        romanization: c.pronunciation || undefined,
        english: c.translation,
        example: c.example || undefined,
        language: c.language,
      }));
    }
    const unit = units.find((u) => u.unitNumber === deckMode) ?? units[0];
    if (!unit) return [];
    return unit.guidebookPhrases.map((p, idx) => ({
      id: `${unit.id}-p-${idx}`,
      target: p.target,
      romanization: p.romanization,
      english: p.english,
      language,
    }));
  }, [deckMode, availableFlashcards, units, language]);

  const playlist = useMemo(() => {
    if (!shuffleOn) return rawTracks;
    return shuffleTracks(rawTracks, shuffleSeed);
  }, [rawTracks, shuffleOn, shuffleSeed]);

  const safeIndex = playlist.length > 0 ? currentIndex % playlist.length : 0;
  const activeTrack = playlist[safeIndex] ?? null;
  const activeUnitMeta =
    typeof deckMode === 'number'
      ? units.find((u) => u.unitNumber === deckMode) ?? units[0]
      : null;

  // Hands-free listen & repeat playback loop
  useEffect(() => {
    if (!open || !isPlaying || !activeTrack) {
      return;
    }

    cancelSpeechAndTimers();
    const myRunId = runIdRef.current;

    const waitMs = (ms: number) =>
      new Promise<boolean>((resolve) => {
        const tid = window.setTimeout(() => {
          resolve(runIdRef.current === myRunId);
        }, ms);
        timersRef.current.push(tid);
      });

    const runPauseCountdown = (totalSec: number) =>
      new Promise<boolean>((resolve) => {
        setPhase('pause_repeat');
        const totalMs = totalSec * 1000;
        const startedAt = Date.now();
        setPauseProgressPct(0);
        setPauseSecondsLeft(totalSec);

        const intervalId = window.setInterval(() => {
          if (runIdRef.current !== myRunId) {
            window.clearInterval(intervalId);
            resolve(false);
            return;
          }
          const elapsed = Date.now() - startedAt;
          const pct = Math.min(100, Math.round((elapsed / totalMs) * 100));
          const left = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));
          setPauseProgressPct(pct);
          setPauseSecondsLeft(left);
          if (elapsed >= totalMs) {
            window.clearInterval(intervalId);
            resolve(true);
          }
        }, 100);
        timersRef.current.push(intervalId);
      });

    const playTrackSequence = async () => {
      const rate = slowMode ? 0.7 : 0.94;

      // Step 1: Speak target phrase (once or twice)
      setPhase('speaking_target');
      setPauseProgressPct(0);
      const ok1 = await speakUtteranceAsync(
        activeTrack.target,
        activeTrack.language,
        rate,
        runIdRef,
        myRunId
      );
      if (!ok1) return;

      if (repeatTwice) {
        const okGap = await waitMs(480);
        if (!okGap) return;
        const okRep = await speakUtteranceAsync(
          activeTrack.target,
          activeTrack.language,
          rate,
          runIdRef,
          myRunId
        );
        if (!okRep) return;
      }

      // Step 2: Visual Countdown Pause for learner to repeat out loud
      const okPause = await runPauseCountdown(pauseSeconds);
      if (!okPause) return;

      // Step 3: Speak English meaning
      setPhase('speaking_english');
      const okEn = await speakUtteranceAsync(
        activeTrack.english,
        'en',
        0.96,
        runIdRef,
        myRunId
      );
      if (!okEn) return;

      // Step 4: Brief breath then auto-advance
      const okEnd = await waitMs(700);
      if (!okEnd) return;

      setCurrentIndex((prev) => (playlist.length > 0 ? (prev + 1) % playlist.length : 0));
    };

    void playTrackSequence();

    return () => {
      cancelSpeechAndTimers();
    };
  }, [
    open,
    isPlaying,
    activeTrack,
    slowMode,
    repeatTwice,
    pauseSeconds,
    playlist.length,
    cancelSpeechAndTimers,
  ]);

  if (!open) return null;

  const handleClose = () => {
    cancelSpeechAndTimers();
    setIsPlaying(false);
    setPhase('idle');
    onClose();
  };

  const handleTogglePlay = () => {
    playPopSound(soundEnabled);
    if (isPlaying) {
      cancelSpeechAndTimers();
      setIsPlaying(false);
      setPhase('idle');
      setPauseProgressPct(0);
    } else if (playlist.length > 0) {
      setIsPlaying(true);
    }
  };

  const handleStep = (delta: number) => {
    if (playlist.length === 0) return;
    playPopSound(soundEnabled);
    cancelSpeechAndTimers();
    setPhase('idle');
    setPauseProgressPct(0);
    setCurrentIndex((prev) => (prev + delta + playlist.length) % playlist.length);
  };

  const handleSelectDeck = (nextDeck: 'flashcards' | number) => {
    playPopSound(soundEnabled);
    cancelSpeechAndTimers();
    setDeckMode(nextDeck);
    setCurrentIndex(0);
    setPhase('idle');
    setPauseProgressPct(0);
  };

  const isSpeaking = phase === 'speaking_target' || phase === 'speaking_english';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2744]/35 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Audio Immersion Playlist Player"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-[28px] border border-[#E4EDF7] bg-[#F7FAFE] shadow-[0_24px_64px_-16px_rgba(15,35,66,0.22)]"
      >
        {/* Top Player Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EBF2FA] bg-white px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E8F6FF] text-[#0284C7] ring-1 ring-[#BAE6FD]/80">
              <Headphones className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="font-display text-base font-black text-[#0F2744] sm:text-lg">
                  Audio Immersion
                </h2>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8F6FF] px-2 py-0.5 text-[10px] font-extrabold text-[#0284C7]">
                  Built-in Voice
                </span>
              </div>
              <p className="truncate text-xs font-bold text-[#566B82]">
                Hands-free listen &amp; repeat · Hear → Say Out Loud → Meaning
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#DCE8F5] bg-[#F6FAFF] text-[#566B82] transition hover:border-[#BFD7EF] hover:text-[#172B4D]"
            aria-label="Close Audio Immersion"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Deck Selector: Saved Flashcards OR Units 1-24 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-[#566B82]">
              <span>Choose Playlist Deck</span>
              <span className="inline-flex items-center gap-1 text-[#172B4D]">
                <CountryFlag code={language} size="xs" />
                {langMeta.name}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={availableFlashcards.length === 0}
                onClick={() => handleSelectDeck('flashcards')}
                className={`inline-flex items-center gap-1.5 rounded-2xl border-2 px-3 py-1.5 text-xs font-black transition active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 ${
                  deckMode === 'flashcards'
                    ? 'border-[#1CB0F6] border-b-[3px] bg-[#EAF7FF] text-[#1189C4]'
                    : 'border-[#DCE8F5] bg-white text-[#566B82] hover:border-[#BFD7EF]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Saved Flashcards ({availableFlashcards.length})</span>
              </button>
            </div>

            {/* Unit 1-24 Compact Scrollable Grid — crisp on both Desktop & Mobile */}
            <div className="grid max-h-36 grid-cols-4 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-6">
              {units.map((u) => {
                const active = deckMode === u.unitNumber;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleSelectDeck(u.unitNumber)}
                    className={`rounded-xl border-2 px-2 py-1.5 text-center text-xs font-extrabold transition active:translate-y-0.5 ${
                      active
                        ? 'border-[#18A4E8] border-b-[3px] bg-[#E0F4FF] text-[#0369A1]'
                        : 'border-[#DCE8F5] bg-white text-[#566B82] hover:border-[#BFD7EF]'
                    }`}
                    title={`Unit ${u.unitNumber}: ${u.title}`}
                  >
                    Unit {u.unitNumber}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Tactile Now-Playing Stage Card */}
          <div className="card-tactile relative overflow-hidden bg-gradient-to-b from-white via-[#FBFDFF] to-[#F4FAFF] p-5 sm:p-6">
            {/* Deck Context + Animated Equalizer Bars */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-[#DCE8F5] bg-[#F6FAFF] px-3 py-1 text-[11px] font-black text-[#364B63]">
                <CountryFlag code={activeTrack?.language ?? language} size="xs" />
                <span className="truncate">
                  {deckMode === 'flashcards'
                    ? 'Saved Flashcards'
                    : activeUnitMeta
                      ? `Unit ${activeUnitMeta.unitNumber} · ${activeUnitMeta.title}`
                      : `Unit ${deckMode}`}
                </span>
              </span>

              {/* Animated Sound Bars */}
              <div className="flex items-end gap-1 rounded-full bg-[#EAF7FF] px-3 py-1.5" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((bar) => (
                  <span
                    key={bar}
                    className={`w-1 rounded-full bg-[#1CB0F6] transition-all ${
                      isSpeaking ? 'animate-eq-bar h-4' : 'h-1.5 opacity-40'
                    }`}
                    style={
                      isSpeaking
                        ? { animationDelay: `${bar * 120}ms` }
                        : undefined
                    }
                  />
                ))}
              </div>
            </div>

            {/* Track Content */}
            {activeTrack ? (
              <div className="my-5 space-y-3 text-center">
                {/* Phase Status Pill */}
                <div className="flex justify-center">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-wider ${
                      phase === 'speaking_target'
                        ? 'bg-[#EAF7FF] text-[#1189C4]'
                        : phase === 'pause_repeat'
                          ? 'bg-[#FFF4E0] text-[#CC6D00]'
                          : phase === 'speaking_english'
                            ? 'bg-[#E0F4FF] text-[#0369A1]'
                            : 'bg-[#F6FAFF] text-[#566B82]'
                    }`}
                  >
                    {phase === 'speaking_target' && (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Listening · {getLanguageMeta(activeTrack.language).name}</span>
                      </>
                    )}
                    {phase === 'pause_repeat' && (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Repeat Out Loud! ({pauseSecondsLeft}s)</span>
                      </>
                    )}
                    {phase === 'speaking_english' && (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>English Meaning</span>
                      </>
                    )}
                    {phase === 'idle' && (
                      <>
                        <Headphones className="h-3.5 w-3.5" />
                        <span>Ready · Phrase {safeIndex + 1} of {playlist.length}</span>
                      </>
                    )}
                  </span>
                </div>

                {/* Target Phrase */}
                <div className="font-display text-2xl font-black tracking-tight text-[#172B4D] sm:text-3xl">
                  {activeTrack.target}
                </div>

                {activeTrack.romanization && (
                  <div className="text-sm font-bold text-[#1493D1]">
                    /{activeTrack.romanization}/
                  </div>
                )}

                {/* Visual Countdown Bar during Pause Phase */}
                <div className="mx-auto max-w-xs pt-1">
                  <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#DCE8F5] bg-[#F6FAFF]">
                    <div
                      className="h-full rounded-full transition-all duration-100"
                      style={{
                        width:
                          phase === 'pause_repeat'
                            ? `${pauseProgressPct}%`
                            : phase === 'speaking_english'
                              ? '100%'
                              : phase === 'speaking_target'
                                ? '25%'
                                : '0%',
                        backgroundColor:
                          phase === 'pause_repeat'
                            ? '#FF9600'
                            : phase === 'speaking_english'
                              ? '#18A4E8'
                              : '#1CB0F6',
                      }}
                    />
                  </div>
                </div>

                {/* English Meaning Reveal Card */}
                <div
                  className={`mx-auto mt-3 max-w-md rounded-2xl border-2 px-4 py-3 transition-all ${
                    phase === 'speaking_english'
                      ? 'border-[#18A4E8] bg-[#E0F4FF] text-[#0369A1]'
                      : 'border-[#DCE8F5] bg-white text-[#364B63]'
                  }`}
                >
                  <div className="text-[10px] font-black uppercase tracking-wider opacity-70">
                    English Meaning
                  </div>
                  <div className="font-display mt-0.5 text-base font-black sm:text-lg">
                    {activeTrack.english}
                  </div>
                </div>
              </div>
            ) : (
              <div className="my-8 text-center text-sm font-bold text-[#566B82]">
                No phrases found in this deck yet. Pick any Unit above to start listening!
              </div>
            )}

            {/* Primary Transport Controls: Prev · Play/Pause · Next */}
            <div className="mt-4 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                disabled={playlist.length <= 1}
                className="btn-white flex h-12 w-12 items-center justify-center rounded-2xl text-[#364B63] disabled:opacity-40"
                aria-label="Previous phrase"
              >
                <SkipBack className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={playlist.length === 0}
                className="btn-emerald flex h-16 w-16 items-center justify-center rounded-full shadow-md disabled:opacity-45"
                aria-label={isPlaying ? 'Pause audio immersion' : 'Play audio immersion'}
              >
                {isPlaying ? (
                  <Pause className="h-7 w-7 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-7 w-7 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={playlist.length <= 1}
                className="btn-white flex h-12 w-12 items-center justify-center rounded-2xl text-[#364B63] disabled:opacity-40"
                aria-label="Next phrase"
              >
                <SkipForward className="h-5 w-5" />
              </button>
            </div>

            {/* Smooth Playlist Progress Bar */}
            <div className="mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#566B82]">
                <span>
                  Phrase {playlist.length > 0 ? safeIndex + 1 : 0} of {playlist.length}
                </span>
                <span className="text-[#1189C4]">
                  {playlist.length > 0
                    ? Math.round(((safeIndex + 1) / playlist.length) * 100)
                    : 0}
                  %
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#DCE8F5] bg-white">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#29B6F6] to-[#06B6D4] transition-all duration-300"
                  style={{
                    width:
                      playlist.length > 0
                        ? `${Math.max(8, Math.round(((safeIndex + 1) / playlist.length) * 100))}%`
                        : '0%',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Playback Toggles: Slow 0.7x · Repeat 2x · Shuffle · Pause Timer (2s/4s/6s) */}
          <div className="card-tactile space-y-3 bg-white p-4">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  playPopSound(soundEnabled);
                  setSlowMode((v) => !v);
                }}
                aria-pressed={slowMode}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-[3px] px-2.5 py-2.5 text-xs font-black transition active:translate-y-0.5 ${
                  slowMode
                    ? 'border-[#1CB0F6] bg-[#EAF7FF] text-[#1189C4]'
                    : 'border-[#DCE8F5] bg-[#F6FAFF] text-[#566B82] hover:border-[#BFD7EF]'
                }`}
              >
                <Turtle className="h-4 w-4" />
                <span>Slow 0.7x</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playPopSound(soundEnabled);
                  setRepeatTwice((v) => !v);
                }}
                aria-pressed={repeatTwice}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-[3px] px-2.5 py-2.5 text-xs font-black transition active:translate-y-0.5 ${
                  repeatTwice
                    ? 'border-[#CE82FF] bg-[#F6ECFF] text-[#8B35C9]'
                    : 'border-[#DCE8F5] bg-[#F6FAFF] text-[#566B82] hover:border-[#BFD7EF]'
                }`}
              >
                <Repeat className="h-4 w-4" />
                <span>Repeat 2x</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playPopSound(soundEnabled);
                  setShuffleOn((v) => {
                    const next = !v;
                    if (next) setShuffleSeed((s) => s + 1);
                    return next;
                  });
                  setCurrentIndex(0);
                }}
                aria-pressed={shuffleOn}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-[3px] px-2.5 py-2.5 text-xs font-black transition active:translate-y-0.5 ${
                  shuffleOn
                    ? 'border-[#18A4E8] bg-[#E0F4FF] text-[#0369A1]'
                    : 'border-[#DCE8F5] bg-[#F6FAFF] text-[#566B82] hover:border-[#BFD7EF]'
                }`}
              >
                <Shuffle className="h-4 w-4" />
                <span>Shuffle</span>
              </button>
            </div>

            {/* Pause Timer Segmented Pill (2s / 4s / 6s) */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#E8F1FA] bg-[#F6FAFF] px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#364B63]">
                <Timer className="h-4 w-4 text-[#FF9600]" />
                Repeat-Out-Loud Pause
              </span>
              <div className="inline-flex rounded-xl border-2 border-[#DCE8F5] bg-white p-0.5">
                {PAUSE_OPTIONS.map((sec) => {
                  const active = pauseSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        playPopSound(soundEnabled);
                        setPauseSeconds(sec);
                      }}
                      className={`rounded-lg px-3 py-1 text-xs font-black transition ${
                        active
                          ? 'bg-[#FFF4E0] text-[#CC6D00]'
                          : 'text-[#566B82] hover:text-[#172B4D]'
                      }`}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Mini Up-Next Phrase Queue */}
          {playlist.length > 1 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#566B82]">
                Playlist Queue ({playlist.length})
              </div>
              <div className="grid max-h-36 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
                {playlist.map((item, idx) => {
                  const isCurrent = idx === safeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        playPopSound(soundEnabled);
                        cancelSpeechAndTimers();
                        setCurrentIndex(idx);
                        setPhase('idle');
                        setPauseProgressPct(0);
                      }}
                      className={`flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 text-left transition ${
                        isCurrent
                          ? 'border-[#1CB0F6] bg-[#EAF7FF]'
                          : 'border-[#DCE8F5] bg-white hover:border-[#BFD7EF]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-display truncate text-xs font-black text-[#172B4D]">
                          {idx + 1}. {item.target}
                        </div>
                        <div className="truncate text-[11px] font-semibold text-[#566B82]">
                          {item.english}
                        </div>
                      </div>
                      {isCurrent && (
                        <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#1189C4]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
