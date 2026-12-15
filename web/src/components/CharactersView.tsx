'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eraser,
  Eye,
  EyeOff,
  Lightbulb,
  PenTool,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  getLanguageMeta,
  type LanguageCode,
  type OpenLingoState,
} from '@/lib/contract';
import type {
  ScriptCharacter,
  ScriptGroup,
  ScriptLanguageCode,
} from '@/lib/course-types';
import { getScriptDeck, speakPhrase } from '@/lib/curriculum';
import {
  playCorrectSound,
  playLessonCompleteSound,
  playPopSound,
  playWrongSound,
} from '@/lib/sounds';
import { CrownIcon } from './BrandIcons';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';

export interface CharactersViewProps {
  language: LanguageCode;
  state: OpenLingoState;
  onSelectLanguage: (lang: LanguageCode) => void;
  onCompleteScriptPractice: (args: {
    language: LanguageCode;
    charResults: { charId: string; correct: boolean }[];
    xpReward: number;
  }) => void;
}

const SCRIPT_LANGS: {
  code: ScriptLanguageCode;
  scriptTitle: string;
  sampleGlyphs: string;
  accent: string;
  softBg: string;
}[] = [
  {
    code: 'hi',
    scriptTitle: 'Devanagari',
    sampleGlyphs: 'अ क म स',
    accent: '#FF9600',
    softBg: '#FFF4E0',
  },
  {
    code: 'ja',
    scriptTitle: 'Hiragana & Katakana',
    sampleGlyphs: 'あ い カ タ',
    accent: '#FF4B4B',
    softBg: '#FFF0F0',
  },
  {
    code: 'ko',
    scriptTitle: 'Hangul',
    sampleGlyphs: 'ㄱ ㅏ 한 글',
    accent: '#CE82FF',
    softBg: '#F6ECFF',
  },
];

interface DrillQuestion {
  id: string;
  mode: 'glyph_to_sound' | 'sound_to_glyph';
  target: ScriptCharacter;
  options: ScriptCharacter[];
}

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = seed;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = Math.abs(s) % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function buildGroupDrill(
  group: ScriptGroup,
  allDeckChars: ScriptCharacter[],
  attemptSeed: number
): DrillQuestion[] {
  const pool = group.characters;
  if (pool.length === 0) return [];

  const questions: DrillQuestion[] = [];
  const totalQuestions = 8;

  for (let i = 0; i < totalQuestions; i += 1) {
    const target = pool[i % pool.length];
    const mode: DrillQuestion['mode'] =
      i % 2 === 0 ? 'glyph_to_sound' : 'sound_to_glyph';

    // Pick 3 distinct distractors with distinct sounds and glyphs
    const groupCandidates = pool.filter(
      (c) => c.id !== target.id && c.sound !== target.sound && c.glyph !== target.glyph
    );
    const fallbackCandidates = allDeckChars.filter(
      (c) =>
        c.id !== target.id &&
        c.sound !== target.sound &&
        c.glyph !== target.glyph &&
        !groupCandidates.some((g) => g.id === c.id)
    );

    const shuffledDistractors = [
      ...deterministicShuffle(groupCandidates, attemptSeed + i * 17),
      ...deterministicShuffle(fallbackCandidates, attemptSeed + i * 31),
    ];

    const pickedDistractors: ScriptCharacter[] = [];
    for (const cand of shuffledDistractors) {
      if (pickedDistractors.length >= 3) break;
      if (
        !pickedDistractors.some(
          (p) => p.sound === cand.sound || p.glyph === cand.glyph
        )
      ) {
        pickedDistractors.push(cand);
      }
    }

    const options = deterministicShuffle(
      [target, ...pickedDistractors],
      attemptSeed + i * 53 + 7
    );

    questions.push({
      id: `${group.id}-q${i}-${attemptSeed}`,
      mode,
      target,
      options,
    });
  }

  return questions;
}

const MAX_CHAR_MASTERY = 5;

interface ScriptTracingPadProps {
  character: ScriptCharacter;
  soundEnabled: boolean;
  onCompleteTrace: (charId: string) => void;
}

function ScriptTracingPad({
  character,
  soundEnabled,
  onCompleteTrace,
}: ScriptTracingPadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [showGuide, setShowGuide] = useState(true);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [traceToast, setTraceToast] = useState<string | null>(null);

  const syncCanvasResolution = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.round(rect.width * dpr);
    const nextH = Math.round(rect.height * dpr);
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
  }, []);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
    isDrawingRef.current = false;
    lastPointRef.current = null;
    setHasDrawn(false);
  }, []);

  useEffect(() => {
    syncCanvasResolution();
    clearCanvas();
  }, [character.id, syncCanvasResolution, clearCanvas]);

  useEffect(() => {
    const handleResize = () => syncCanvasResolution();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [syncCanvasResolution]);

  const getRelativePoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const getStrokeWidth = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'pen' && e.pressure > 0) {
      return Math.max(4.5, Math.min(10, 4 + e.pressure * 6));
    }
    return 7;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    syncCanvasResolution();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }

    const pt = getRelativePoint(e);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = getStrokeWidth(e);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = '#0284C7';
    ctx.fillStyle = '#0284C7';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, width / 2, 0, Math.PI * 2);
    ctx.fill();

    isDrawingRef.current = true;
    lastPointRef.current = pt;
    setHasDrawn(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getRelativePoint(e);
    const prev = lastPointRef.current ?? pt;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = getStrokeWidth(e);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore pointer release errors
    }
  };

  const handleDoneTracing = () => {
    if (!hasDrawn) return;
    playCorrectSound(soundEnabled);
    onCompleteTrace(character.id);
    clearCanvas();
    setTraceToast('Nice handwriting! +5 XP');
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setTraceToast(null);
    }, 2200);
  };

  return (
    <div className="mt-5 space-y-3 border-t border-[#EBF2FA] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F6FF] text-[#0284C7]">
            <PenTool className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-sm font-black text-[#0F2744]">
              Practice Writing
            </h3>
            <p className="text-[11px] font-medium text-[#5B6E87]">
              Trace <span className="font-extrabold text-[#0284C7]">{character.glyph}</span> with your mouse or finger
            </p>
          </div>
        </div>

        {traceToast && (
          <span
            role="status"
            className="animate-slide-in inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-extrabold text-[#15803D] ring-1 ring-[#BBF7D0]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{traceToast}</span>
          </span>
        )}
      </div>

      {/* Sleek Interactive Tracing Canvas Frame with Soft Sky Border Glow */}
      <div className="relative h-44 w-full overflow-hidden rounded-2xl border border-[#93D5FB] bg-[#F7FBFF] shadow-[inset_0_2px_10px_rgba(14,165,233,0.06),0_0_0_4px_rgba(224,244,255,0.55)]">
        {/* Translucent Dotted Guideline Grid + Faint Ghost Glyph */}
        {showGuide && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center select-none"
          >
            <svg
              className="absolute inset-0 h-full w-full"
              preserveAspectRatio="none"
              viewBox="0 0 400 176"
            >
              <line
                x1="0"
                y1="88"
                x2="400"
                y2="88"
                stroke="#18A4E8"
                strokeOpacity="0.22"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />
              <line
                x1="200"
                y1="0"
                x2="200"
                y2="176"
                stroke="#18A4E8"
                strokeOpacity="0.22"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />
              <line
                x1="0"
                y1="44"
                x2="400"
                y2="44"
                stroke="#18A4E8"
                strokeOpacity="0.11"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
              <line
                x1="0"
                y1="132"
                x2="400"
                y2="132"
                stroke="#18A4E8"
                strokeOpacity="0.11"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
            </svg>
            <span
              className="font-display relative text-[112px] leading-none font-black"
              style={{ color: 'rgba(24, 164, 232, 0.16)' }}
            >
              {character.glyph}
            </span>
          </div>
        )}

        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onPointerLeave={handlePointerEnd}
          aria-label={`Tracing pad for character ${character.glyph}`}
          className="relative z-10 h-full w-full touch-none cursor-crosshair bg-transparent"
        />
      </div>

      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playPopSound(soundEnabled);
              setShowGuide((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition active:translate-y-0.5 ${
              showGuide
                ? 'border-[#BAE6FD] bg-[#E0F4FF] text-[#0369A1]'
                : 'border-[#DCE8F5] bg-white text-[#566B82] hover:border-[#BFD7EF]'
            }`}
          >
            {showGuide ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>Guide {showGuide ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playPopSound(soundEnabled);
              clearCanvas();
            }}
            disabled={!hasDrawn}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#DCE8F5] bg-white px-3 py-1.5 text-xs font-extrabold text-[#566B82] transition hover:border-[#BFD7EF] hover:text-[#172B4D] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>

        {hasDrawn && (
          <button
            type="button"
            onClick={handleDoneTracing}
            className="animate-slide-in inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0277BD] border-b-4 bg-[#18A4E8] px-4 py-1.5 text-xs font-black text-white shadow-xs transition hover:bg-[#29B6F6] active:translate-y-0.5 active:border-b-2"
          >
            <Check className="h-3.5 w-3.5 stroke-[3]" />
            <span>Done Tracing (+5 XP)</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function CharactersView({
  language,
  state,
  onSelectLanguage,
  onCompleteScriptPractice,
}: CharactersViewProps) {
  const soundEnabled = state.settings.soundEnabled;
  const langMeta = getLanguageMeta(language);
  const deck = useMemo(() => getScriptDeck(language), [language]);
  const masteryMap = state.scriptMastery ?? {};

  const allChars = useMemo(
    () => (deck ? deck.groups.flatMap((g) => g.characters) : []),
    [deck]
  );

  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);

  // Active inline 8-question drill state
  const [activeDrill, setActiveDrill] = useState<{
    group: ScriptGroup;
    questions: DrillQuestion[];
    index: number;
    results: { charId: string; correct: boolean }[];
    pickedId: string | null;
    revealed: boolean;
    showHint: boolean;
    finished: boolean;
  } | null>(null);
  const [drillAttemptCounter, setDrillAttemptCounter] = useState(1);

  // Reset selection and drill when language changes
  useEffect(() => {
    setActiveDrill(null);
    setSelectedCharId(allChars[0]?.id ?? null);
  }, [language, allChars]);

  // Auto-speak glyph on glyph_to_sound drill questions
  const currentDrillQuestion =
    activeDrill && !activeDrill.finished
      ? activeDrill.questions[activeDrill.index]
      : null;

  useEffect(() => {
    if (!currentDrillQuestion) return;
    if (currentDrillQuestion.mode === 'glyph_to_sound') {
      const t = window.setTimeout(() => {
        speakPhrase(currentDrillQuestion.target.glyph, language, false);
      }, 220);
      return () => window.clearTimeout(t);
    }
  }, [currentDrillQuestion, language]);

  const startGroupDrill = (group: ScriptGroup) => {
    playPopSound(soundEnabled);
    const seed = drillAttemptCounter * 97 + group.id.length * 13;
    setDrillAttemptCounter((c) => c + 1);
    const questions = buildGroupDrill(group, allChars, seed);
    if (questions.length === 0) return;
    setActiveDrill({
      group,
      questions,
      index: 0,
      results: [],
      pickedId: null,
      revealed: false,
      showHint: false,
      finished: false,
    });
  };

  // ==================== LATIN-SCRIPT LANGUAGE FALLBACK ====================
  if (!deck) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <section className="card-tactile bg-hero-dots bg-white p-6 text-center sm:p-8">
          <div className="flex justify-center">
            <Mascot mood="happy" size={100} className="animate-orb-float" />
          </div>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border-2 border-[#E5EDF5] bg-white px-3.5 py-1 text-xs font-black text-[#52657E]">
            <CountryFlag code={language} size="xs" />
            <span>{langMeta.name} uses the Latin Alphabet</span>
          </div>
          <h1 className="font-display mt-3 text-2xl font-black text-[#15263E] sm:text-3xl">
            Master a New Writing System!
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm font-semibold text-[#52657E]">
            Ready to learn a completely new script? OpenLingo includes interactive audio
            charts, memory mnemonics, and 8-question drills for{' '}
            <span className="font-extrabold text-[#15263E]">
              Hindi Devanagari, Japanese Kana, and Korean Hangul
            </span>
            .
          </p>
        </section>

        <div className="grid gap-4 sm:grid-cols-3">
          {SCRIPT_LANGS.map((item) => {
            const meta = getLanguageMeta(item.code);
            const targetDeck = getScriptDeck(item.code);
            const chars = targetDeck
              ? targetDeck.groups.flatMap((g) => g.characters)
              : [];
            const totalPts = chars.length * MAX_CHAR_MASTERY;
            const earnedPts = chars.reduce(
              (acc, c) => acc + Math.min(MAX_CHAR_MASTERY, masteryMap[c.id] ?? 0),
              0
            );
            const pct = totalPts > 0 ? Math.round((earnedPts / totalPts) * 100) : 0;

            return (
              <div
                key={item.code}
                className="card-tactile-interactive flex flex-col justify-between bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <CountryFlag code={item.code} size="md" />
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-black"
                      style={{ backgroundColor: item.softBg, color: '#172B4D' }}
                    >
                      {pct}% mastered
                    </span>
                  </div>
                  <div
                    className="font-display mt-4 rounded-2xl py-3 text-center text-2xl font-black tracking-widest text-[#172B4D]"
                    style={{ backgroundColor: item.softBg }}
                  >
                    {item.sampleGlyphs}
                  </div>
                  <h2 className="font-display mt-3 text-lg font-black text-[#172B4D]">
                    {meta.name}
                  </h2>
                  <p className="text-xs font-bold text-[#566B82]">
                    {item.scriptTitle} · {chars.length} characters
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playPopSound(soundEnabled);
                    onSelectLanguage(item.code);
                  }}
                  className="btn-emerald mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs"
                >
                  <span>Start {item.scriptTitle.split(' ')[0]}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Compute overall script mastery %
  const totalPossiblePts = allChars.length * MAX_CHAR_MASTERY;
  const totalEarnedPts = allChars.reduce(
    (sum, c) => sum + Math.min(MAX_CHAR_MASTERY, masteryMap[c.id] ?? 0),
    0
  );
  const overallMasteryPct =
    totalPossiblePts > 0 ? Math.round((totalEarnedPts / totalPossiblePts) * 100) : 0;
  const masteredCharsCount = allChars.filter(
    (c) => (masteryMap[c.id] ?? 0) >= MAX_CHAR_MASTERY
  ).length;

  const selectedChar =
    allChars.find((c) => c.id === selectedCharId) ?? allChars[0] ?? null;

  // ==================== INLINE 8-QUESTION CHARACTER DRILL ====================
  if (activeDrill) {
    if (activeDrill.finished) {
      const correctCount = activeDrill.results.filter((r) => r.correct).length;
      const accuracy = Math.round(
        (correctCount / Math.max(1, activeDrill.results.length)) * 100
      );

      return (
        <div className="mx-auto max-w-xl space-y-5">
          <div className="animate-slide-in rounded-3xl border-2 border-[#DCE8F5] border-b-4 bg-white p-6 text-center sm:p-8">
            <div className="flex justify-center">
              <Mascot mood="celebrating" size={112} className="animate-orb-float" />
            </div>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#E0F4FF] px-3 py-1 text-xs font-black text-[#0369A1]">
              <CountryFlag code={language} size="xs" />
              <span>{activeDrill.group.title}</span>
            </span>
            <h2 className="font-display mt-3 text-3xl font-black text-[#172B4D]">
              Script Drill Complete!
            </h2>
            <p className="mt-1 text-sm font-bold text-[#566B82]">
              Every character you nailed just gained mastery progress!
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-3xl border-2 border-[#FFE27A] border-b-4 bg-[#FFC800] p-1">
                <div className="font-display py-1 text-[11px] font-black uppercase tracking-wider text-[#5B3B00]">
                  XP Earned
                </div>
                <div className="flex items-center justify-center gap-1 rounded-2xl bg-white py-3">
                  <Zap className="h-5 w-5 fill-[#FFC800] text-[#FF9600]" />
                  <span className="font-display text-2xl font-black text-[#B78103]">
                    +20 XP
                  </span>
                </div>
              </div>

              <div className="rounded-3xl border-2 border-[#22C55E] border-b-4 bg-[#22C55E] p-1">
                <div className="font-display py-1 text-[11px] font-black uppercase tracking-wider text-white">
                  Accuracy
                </div>
                <div className="flex items-center justify-center gap-1 rounded-2xl bg-white py-3">
                  <CheckCircle2 className="h-5 w-5 text-[#22C55E]" />
                  <span className="font-display text-2xl font-black text-[#15803D]">
                    {accuracy}%
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => startGroupDrill(activeDrill.group)}
                className="btn-sky inline-flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Practice Again</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveDrill(null)}
                className="btn-emerald inline-flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 text-sm"
              >
                <span>Back to Script Grid</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    const q = activeDrill.questions[activeDrill.index];
    const progressPct = Math.round(
      ((activeDrill.index + (activeDrill.revealed ? 1 : 0)) /
        activeDrill.questions.length) *
        100
    );
    const isCorrectPick =
      activeDrill.revealed && activeDrill.pickedId === q.target.id;

    const handlePickAnswer = (opt: ScriptCharacter) => {
      if (activeDrill.revealed) return;
      const correct = opt.id === q.target.id;
      if (correct) {
        playCorrectSound(soundEnabled);
      } else {
        playWrongSound(soundEnabled);
      }
      speakPhrase(q.target.glyph, language, false);
      setActiveDrill((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          pickedId: opt.id,
          revealed: true,
          results: [...prev.results, { charId: q.target.id, correct }],
        };
      });
    };

    const handleNextDrillStep = () => {
      const nextIdx = activeDrill.index + 1;
      if (nextIdx >= activeDrill.questions.length) {
        playLessonCompleteSound(soundEnabled);
        onCompleteScriptPractice({
          language,
          charResults: activeDrill.results,
          xpReward: 20,
        });
        setActiveDrill((prev) => (prev ? { ...prev, finished: true } : null));
        return;
      }
      playPopSound(soundEnabled);
      setActiveDrill((prev) =>
        prev
          ? {
              ...prev,
              index: nextIdx,
              pickedId: null,
              revealed: false,
              showHint: false,
            }
          : null
      );
    };

    return (
      <div className="mx-auto max-w-xl space-y-5">
        {/* Drill Header */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveDrill(null)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#DCE8F5] bg-white text-[#566B82] hover:text-[#172B4D]"
            aria-label="Exit script drill"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="relative h-4 flex-1 overflow-hidden rounded-full border-2 border-[#DCE8F5] bg-[#E8F1FA]">
            <div
              className="relative h-full rounded-full bg-[#18A4E8] transition-all duration-300"
              style={{ width: `${Math.max(8, progressPct)}%` }}
            >
              <span className="absolute inset-x-2 top-0.5 h-1 rounded-full bg-white/35" />
            </div>
          </div>
          <span className="font-display text-xs font-black text-[#566B82]">
            {activeDrill.index + 1}/{activeDrill.questions.length}
          </span>
        </div>

        {/* Drill Prompt Card */}
        <div
          key={q.id}
          className="animate-slide-in rounded-3xl border-2 border-[#DCE8F5] border-b-4 bg-white p-6 text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6ECFF] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#A450E0]">
            {q.mode === 'glyph_to_sound'
              ? 'Listen & See Glyph → Pick Sound'
              : 'See Sound → Pick the Glyph'}
          </span>

          {q.mode === 'glyph_to_sound' ? (
            <div className="mt-5 flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={() => speakPhrase(q.target.glyph, language, false)}
                className="group relative flex h-28 w-28 items-center justify-center rounded-3xl border-2 border-[#84D8FF] border-b-4 bg-[#EAF7FF] font-display text-5xl font-black text-[#172B4D] transition hover:brightness-98 active:translate-y-0.5"
                title="Tap to hear sound"
              >
                {q.target.glyph}
                <span className="absolute -right-2 -bottom-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#1CB0F6] text-white shadow">
                  <Volume2 className="h-4 w-4" />
                </span>
              </button>
              <p className="text-xs font-bold text-[#566B82]">
                Which sound matches this character?
              </p>
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-center gap-3">
              <div className="inline-flex items-center gap-3 rounded-3xl border-2 border-[#DCE8F5] bg-[#F6FAFF] px-7 py-4">
                <span className="font-display text-3xl font-black text-[#1493D1]">
                  /{q.target.sound}/
                </span>
                <button
                  type="button"
                  onClick={() => speakPhrase(q.target.glyph, language, false)}
                  className="btn-sky flex h-10 w-10 items-center justify-center rounded-2xl"
                  aria-label="Hear sound"
                >
                  <Volume2 className="h-5 w-5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  setActiveDrill((prev) =>
                    prev ? { ...prev, showHint: !prev.showHint } : null
                  )
                }
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D97B00] hover:underline"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>{activeDrill.showHint ? q.target.mnemonic : 'Need a mnemonic hint?'}</span>
              </button>
            </div>
          )}

          {/* 4 Answer Choices */}
          <div className="mt-6 grid grid-cols-2 gap-3">
            {q.options.map((opt) => {
              const picked = activeDrill.pickedId === opt.id;
              const showRight = activeDrill.revealed && opt.id === q.target.id;
              const showWrong = activeDrill.revealed && picked && opt.id !== q.target.id;

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={activeDrill.revealed}
                  onClick={() => handlePickAnswer(opt)}
                  className={`flex min-h-[72px] flex-col items-center justify-center rounded-2xl border-2 border-b-4 px-4 py-3 transition active:translate-y-0.5 ${
                    showRight
                      ? 'border-[#22C55E] bg-[#D9FBE8] text-[#15803D]'
                      : showWrong
                        ? 'border-[#FF4B4B] bg-[#FFF0F0] text-[#B82525]'
                        : 'border-[#DCE8F5] bg-white text-[#172B4D] hover:border-[#84D8FF] hover:bg-[#EAF7FF]'
                  }`}
                >
                  <span
                    className={`font-display font-black ${
                      q.mode === 'sound_to_glyph' ? 'text-3xl' : 'text-xl'
                    }`}
                  >
                    {q.mode === 'sound_to_glyph' ? opt.glyph : opt.sound}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Inline Result Banner */}
          {activeDrill.revealed && (
            <div
              className={`animate-slide-in mt-5 flex flex-col gap-3 rounded-2xl border-2 p-4 text-left sm:flex-row sm:items-center sm:justify-between ${
                isCorrectPick
                  ? 'border-[#86EFAC] bg-[#D9FBE8]'
                  : 'border-[#FFB8B8] bg-[#FFDFE0]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {isCorrectPick ? (
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#16A34A]" />
                ) : (
                  <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-[#C62828]" />
                )}
                <div>
                  <div
                    className={`font-display text-sm font-black ${
                      isCorrectPick ? 'text-[#15803D]' : 'text-[#8A1C1C]'
                    }`}
                  >
                    {isCorrectPick
                      ? `Spot on! ${q.target.glyph} = "${q.target.sound}"`
                      : `${q.target.glyph} sounds like "${q.target.sound}"`}
                  </div>
                  <div className="text-xs font-semibold text-[#172B4D]/80">
                    Example: {q.target.exampleWord} ({q.target.exampleRom}) —{' '}
                    {q.target.exampleMeaning}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleNextDrillStep}
                className={`${
                  isCorrectPick ? 'btn-emerald' : 'btn-coral'
                } shrink-0 rounded-2xl px-6 py-2.5 text-xs uppercase tracking-wider`}
              >
                {activeDrill.index + 1 >= activeDrill.questions.length
                  ? 'Finish'
                  : 'Next'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== MAIN SCRIPT & ALPHABET TRAINER VIEW ====================
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header Banner */}
      <section className="card-tactile bg-hero-dots bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <CountryFlag code={language} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-black tracking-tight text-[#15263E] sm:text-2xl">
                  {deck.scriptName}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8DC] px-2.5 py-0.5 text-[11px] font-extrabold text-[#9A5B00] ring-1 ring-[#FDE68A]">
                  <CrownIcon size={14} />
                  {masteredCharsCount}/{allChars.length} Mastered
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#52657E]">
                {deck.tagline}
              </p>
            </div>
          </div>

          {/* Quick Script Language Switcher Track */}
          <div className="segmented-track inline-flex flex-wrap items-center gap-1">
            {SCRIPT_LANGS.map((item) => {
              const meta = getLanguageMeta(item.code);
              const active = item.code === language;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    playPopSound(soundEnabled);
                    onSelectLanguage(item.code);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'segmented-pill-active font-extrabold'
                      : 'font-bold text-[#5B6E87] hover:text-[#0F2744]'
                  }`}
                >
                  <CountryFlag code={item.code} size="xs" />
                  <span>{meta.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Overall Script Mastery Progress Bar */}
        <div className="mt-4 flex items-center gap-3">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#EAE3FA]">
            <div
              className="progress-shimmer relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#A78BFA] to-[#7C3AED] transition-all duration-500"
              style={{ width: `${Math.max(4, overallMasteryPct)}%` }}
            />
          </div>
          <span className="font-display text-xs font-extrabold text-[#7C3AED]">
            {overallMasteryPct}% Script Mastery
          </span>
        </div>
      </section>

      {/* Airy Hairline Character Inspector Spotlight Card */}
      {selectedChar && (() => {
        const score = Math.min(MAX_CHAR_MASTERY, masteryMap[selectedChar.id] ?? 0);
        const mastered = score >= MAX_CHAR_MASTERY;
        return (
          <section className="card-tactile bg-white p-5 sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              {/* Giant Tappable Glyph Tile */}
              <button
                type="button"
                onClick={() => speakPhrase(selectedChar.glyph, language, false)}
                className="relative mx-auto flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-3xl border border-[#BAE6FD] bg-gradient-to-b from-[#F4FAFF] to-[#E5F4FF] px-2 shadow-[0_6px_18px_-6px_rgba(2,132,199,0.22)] transition hover:-translate-y-0.5 active:scale-95 sm:mx-0"
                title="Tap to hear character"
              >
                <span className="font-display text-5xl leading-none font-black text-[#0F2744]">
                  {selectedChar.glyph}
                </span>
                <span className="mt-1.5 max-w-full truncate rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-extrabold text-[#0284C7]">
                  /{selectedChar.sound.split('(')[0].trim()}/
                </span>
                <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#0EA5E9] text-white shadow-sm">
                  <Volume2 className="h-3.5 w-3.5" />
                </span>
              </button>

              {/* Details: Mnemonic, Real Example Word, Mastery */}
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-black text-[#15263E]">
                      Sound: &ldquo;{selectedChar.sound}&rdquo;
                    </span>
                    {mastered && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8DC] px-2.5 py-0.5 text-[11px] font-extrabold text-[#9A5B00] ring-1 ring-[#FDE68A]">
                        <CrownIcon size={15} />
                        Mastered
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#5B6E87]">
                    Mastery {score}/{MAX_CHAR_MASTERY}
                  </span>
                </div>

                {/* Mastery Pips */}
                <div className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: MAX_CHAR_MASTERY }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-2 rounded-full transition-colors ${
                        idx < score
                          ? mastered
                            ? 'bg-[#FFC800]'
                            : 'bg-[#0EA5E9]'
                          : 'bg-[#E8F1FA]'
                      }`}
                    />
                  ))}
                </div>

                {/* Memory Mnemonic */}
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                  <p className="text-xs font-semibold text-[#784A00]">
                    <span className="font-extrabold">Memory Trick: </span>
                    {selectedChar.mnemonic}
                  </p>
                </div>

                {/* Real Example Word with Audio */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4EDF7] bg-[#F7FAFE] px-3.5 py-2.5">
                  <div className="min-w-0">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5B6E87]">
                      Real Word Example
                    </span>
                    <div className="font-display flex flex-wrap items-baseline gap-2 text-base font-black text-[#0F2744]">
                      <span>{selectedChar.exampleWord}</span>
                      <span className="text-xs font-bold text-[#0284C7]">
                        /{selectedChar.exampleRom}/
                      </span>
                      <span className="text-xs font-medium text-[#5B6E87]">
                        — {selectedChar.exampleMeaning}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakPhrase(selectedChar.exampleWord, language, false)}
                    className="btn-sky flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    aria-label={`Hear example word ${selectedChar.exampleWord}`}
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Script Drawing & Tracing Pad */}
            <ScriptTracingPad
              character={selectedChar}
              soundEnabled={soundEnabled}
              onCompleteTrace={(charId) => {
                onCompleteScriptPractice({
                  language,
                  charResults: [{ charId, correct: true }],
                  xpReward: 5,
                });
              }}
            />
          </section>
        );
      })()}

      {/* Character Groups & Refined Tile Grids */}
      <div className="space-y-5">
        {deck.groups.map((group) => {
          const groupMastered = group.characters.filter(
            (c) => (masteryMap[c.id] ?? 0) >= MAX_CHAR_MASTERY
          ).length;

          return (
            <section
              key={group.id}
              className="card-tactile bg-white p-5 sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-black text-[#0F2744]">
                      {group.title}
                    </h2>
                    <span className="rounded-full bg-[#F4F9FE] px-2.5 py-0.5 text-[11px] font-bold text-[#5B6E87]">
                      {groupMastered}/{group.characters.length} mastered
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-[#5B6E87]">
                    {group.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => startGroupDrill(group)}
                  className="btn-emerald inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Practice This Group (+20 XP)</span>
                </button>
              </div>

              {/* Refined Character Tiles with Gentle Hover Lift */}
              <div className="mt-4 grid grid-cols-4 gap-2.5 sm:grid-cols-5 md:grid-cols-6">
                {group.characters.map((ch) => {
                  const score = Math.min(
                    MAX_CHAR_MASTERY,
                    masteryMap[ch.id] ?? 0
                  );
                  const mastered = score >= MAX_CHAR_MASTERY;
                  const pct = Math.round((score / MAX_CHAR_MASTERY) * 100);
                  const isSelected = selectedChar?.id === ch.id;

                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        playPopSound(soundEnabled);
                        setSelectedCharId(ch.id);
                        speakPhrase(ch.glyph, language, false);
                      }}
                      className={`card-tactile-interactive group relative flex flex-col items-center justify-between !rounded-2xl px-2 py-3 text-center ${
                        isSelected
                          ? '!border-[#7DD3FC] !bg-[#F0F9FF] ring-2 ring-[#38BDF8]'
                          : mastered
                            ? '!border-[#FDE68A] !bg-[#FFFDF2]'
                            : '!bg-[#F8FBFF] hover:!bg-white'
                      }`}
                    >
                      {mastered && (
                        <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#FFC800] text-[#5B3B00]">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                      <span className="font-display text-2xl font-black text-[#0F2744] sm:text-3xl">
                        {ch.glyph}
                      </span>
                      <span className="mt-0.5 text-[11px] font-bold text-[#5B6E87]">
                        {ch.sound}
                      </span>
                      {/* Mini mastery bar */}
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E4EDF7]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: mastered ? '#FFC800' : '#0EA5E9',
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Footer Helpful Tip */}
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#E4EDF7] bg-white px-4 py-3 text-xs font-medium text-[#5B6E87]">
        <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
        <span>
          Tap any character tile to hear native audio &amp; see its memory mnemonic, then
          hit Practice to level up to gold!
        </span>
      </div>
    </div>
  );
}
