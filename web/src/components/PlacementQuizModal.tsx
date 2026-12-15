'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  RotateCcw,
  Sparkles,
  Turtle,
  Volume2,
  X,
} from 'lucide-react';
import { getLanguageMeta, type LanguageCode } from '@/lib/contract';
import type { CourseSectionId, StageLabel } from '@/lib/course-types';
import {
  buildAdaptivePlacementQuestions,
  speakPhrase,
} from '@/lib/curriculum';
import {
  playCorrectSound,
  playLegendaryFanfare,
  playPopSound,
  playWrongSound,
} from '@/lib/sounds';
import { ConfettiBurst } from './ConfettiBurst';
import { CountryFlag } from './CountryFlag';
import { Mascot, type MascotMood } from './Mascot';

export interface PlacementQuizModalProps {
  isOpen: boolean;
  language: LanguageCode;
  soundEnabled?: boolean;
  showRewardBadge?: boolean;
  onApplyPlacement: (args: {
    sectionId: CourseSectionId;
    stageLabel: StageLabel;
    correctCount: number;
    totalQuestions: number;
  }) => void;
  onClose: () => void;
}

interface PlacementRecommendation {
  sectionId: CourseSectionId;
  stageLabel: StageLabel;
  unitHint: string;
  headline: string;
  summary: string;
  accentColor: string;
  softBg: string;
}

const STAGE_PILL_STYLES: Record<
  StageLabel,
  { bg: string; text: string; border: string }
> = {
  Beginner: { bg: '#E0F4FF', text: '#0277BD', border: '#BAE6FD' },
  Everyday: { bg: '#EAF2FF', text: '#2563EB', border: '#BFDBFE' },
  Conversational: { bg: '#E6FAFC', text: '#0891B2', border: '#A5F3FC' },
  Confident: { bg: '#F3EEFF', text: '#7C3AED', border: '#DDD6FE' },
};

function getPlacementRecommendation(correctCount: number): PlacementRecommendation {
  if (correctCount >= 5) {
    return {
      sectionId: 'fluency',
      stageLabel: 'Confident',
      unitHint: 'Jump to Unit 19',
      headline: 'Whoa — you already know your stuff!',
      summary:
        'You nailed every single question. Jump straight into Unit 19 for natural expressions, culture, and confident conversations.',
      accentColor: '#9370F5',
      softBg: '#F3EEFF',
    };
  }
  if (correctCount >= 3) {
    return {
      sectionId: 'conversation',
      stageLabel: 'Conversational',
      unitHint: 'Jump to Unit 13',
      headline: 'Great ear — ready for real conversations!',
      summary:
        'You have strong foundations. Jump straight into Unit 13 for past stories, opinions, and lively speaking practice.',
      accentColor: '#06B6D4',
      softBg: '#E6FAFC',
    };
  }
  if (correctCount === 2) {
    return {
      sectionId: 'everyday',
      stageLabel: 'Everyday',
      unitHint: 'Jump to Unit 7',
      headline: 'Nice start — ready for everyday flow!',
      summary:
        'You already know key basics. Jump straight into Unit 7 for directions, routines, shopping, and daily life.',
      accentColor: '#4F8FF7',
      softBg: '#EAF2FF',
    };
  }
  return {
    sectionId: 'foundations',
    stageLabel: 'Beginner',
    unitHint: 'Start at Unit 1',
    headline: 'Fresh start — the best way to build strong habits!',
    summary:
      'Start right at Unit 1 with friendly greetings, essential words, and clear step-by-step speaking practice.',
    accentColor: '#18A4E8',
    softBg: '#E0F4FF',
  };
}

export function PlacementQuizModal({
  isOpen,
  language,
  soundEnabled = true,
  showRewardBadge = true,
  onApplyPlacement,
  onClose,
}: PlacementQuizModalProps) {
  const langMeta = getLanguageMeta(language);
  const questions = useMemo(
    () => buildAdaptivePlacementQuestions(language),
    [language]
  );
  const totalQuestions = questions.length;

  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [phase, setPhase] = useState<'quiz' | 'result'>('quiz');

  const resetQuiz = useCallback(() => {
    setQuestionIndex(0);
    setSelectedOptionId(null);
    setCorrectCount(0);
    setPhase('quiz');
  }, []);

  useEffect(() => {
    if (isOpen) {
      resetQuiz();
    }
  }, [isOpen, language, resetQuiz]);

  const currentQuestion = questions[questionIndex];
  const answered = selectedOptionId !== null;
  const isCurrentCorrect =
    answered && currentQuestion
      ? selectedOptionId === currentQuestion.correctOptionId
      : false;

  const recommendation = useMemo(
    () => getPlacementRecommendation(correctCount),
    [correctCount]
  );

  const handleSelectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion || selectedOptionId !== null) return;
      setSelectedOptionId(optionId);
      if (optionId === currentQuestion.correctOptionId) {
        setCorrectCount((prev) => prev + 1);
        playCorrectSound(soundEnabled);
      } else {
        playWrongSound(soundEnabled);
      }
    },
    [currentQuestion, selectedOptionId, soundEnabled]
  );

  const handleAdvance = useCallback(() => {
    if (!answered) return;
    if (questionIndex + 1 >= totalQuestions) {
      setPhase('result');
      playLegendaryFanfare(soundEnabled);
    } else {
      playPopSound(soundEnabled);
      setQuestionIndex((prev) => prev + 1);
      setSelectedOptionId(null);
    }
  }, [answered, questionIndex, totalQuestions, soundEnabled]);

  const handleApply = useCallback(() => {
    playPopSound(soundEnabled);
    onApplyPlacement({
      sectionId: recommendation.sectionId,
      stageLabel: recommendation.stageLabel,
      correctCount,
      totalQuestions,
    });
  }, [
    correctCount,
    onApplyPlacement,
    recommendation.sectionId,
    recommendation.stageLabel,
    soundEnabled,
    totalQuestions,
  ]);

  // Keyboard shortcuts: Escape to close, 1–4 to answer, Enter to continue
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playPopSound(soundEnabled);
        onClose();
        return;
      }

      if (phase === 'quiz' && currentQuestion) {
        if (!answered && ['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          const opt = currentQuestion.options[idx];
          if (opt) {
            e.preventDefault();
            handleSelectOption(opt.id);
          }
          return;
        }
        if (answered && e.key === 'Enter') {
          e.preventDefault();
          handleAdvance();
        }
        return;
      }

      if (phase === 'result' && e.key === 'Enter') {
        e.preventDefault();
        handleApply();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    answered,
    currentQuestion,
    handleAdvance,
    handleApply,
    handleSelectOption,
    isOpen,
    onClose,
    phase,
    soundEnabled,
  ]);

  if (!isOpen || totalQuestions === 0) return null;

  const progressPct =
    phase === 'result'
      ? 100
      : Math.round(((questionIndex + (answered ? 1 : 0)) / totalQuestions) * 100);

  const pipMood: MascotMood =
    phase === 'result'
      ? 'celebrating'
      : !answered
        ? 'thinking'
        : isCurrentCorrect
          ? 'happy'
          : 'oops';

  const pipPromptLine =
    phase === 'result'
      ? recommendation.headline
      : !answered
        ? `Question ${questionIndex + 1} of ${totalQuestions} — pick the best match!`
        : isCurrentCorrect
          ? 'Spot on! You have a sharp ear.'
          : 'No worries — every guess helps me find your exact sweet spot!';

  const stageStyle = currentQuestion
    ? STAGE_PILL_STYLES[currentQuestion.stage]
    : STAGE_PILL_STYLES.Beginner;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2744]/35 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`1-Minute ${langMeta.name} Level Check`}
      onClick={() => {
        playPopSound(soundEnabled);
        onClose();
      }}
    >
      <ConfettiBurst active={phase === 'result'} count={48} />

      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-[28px] border border-[#E4EDF7] bg-[#F7FAFE] text-[#0F2744] shadow-[0_24px_64px_-16px_rgba(15,35,66,0.22)]"
      >
        {/* ==================== TOP BAR: PROGRESS + CLOSE ==================== */}
        <div className="flex items-center gap-3 border-b border-[#EBF2FA] bg-white px-4 py-3.5 sm:px-5">
          <div className="flex shrink-0 items-center gap-2">
            <CountryFlag code={language} size="xs" />
            <span className="font-display text-xs font-black text-[#0284C7] sm:text-sm">
              1-Min Level Check
            </span>
          </div>

          <div className="flex-1">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E8F1FA]">
              <div
                className="progress-shimmer relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#38BDF8] to-[#0284C7] transition-all duration-300 ease-out"
                style={{ width: `${Math.max(12, progressPct)}%` }}
              />
            </div>
          </div>

          <span className="shrink-0 text-xs font-extrabold text-[#5B6E87]">
            {phase === 'result'
              ? 'Done!'
              : `${questionIndex + 1} / ${totalQuestions}`}
          </span>

          <button
            type="button"
            onClick={() => {
              playPopSound(soundEnabled);
              onClose();
            }}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#E4EDF7] bg-[#F7FAFE] text-[#5B6E87] transition hover:border-[#BAE6FD] hover:text-[#0F2744]"
            aria-label="Close level check"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ==================== SCROLLABLE BODY ==================== */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {phase === 'quiz' && currentQuestion ? (
            <div key={currentQuestion.id} className="animate-step-in space-y-4">
              {/* Pip Header + Stage Pill */}
              <div className="flex items-center gap-3">
                <Mascot mood={pipMood} size={62} className="shrink-0" />
                <div className="card-tactile relative flex-1 !rounded-2xl bg-white px-4 py-3">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B6E87]">
                      Question {questionIndex + 1} of {totalQuestions}
                    </span>
                    <span
                      className="rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                      style={{
                        backgroundColor: stageStyle.bg,
                        color: stageStyle.text,
                        borderColor: stageStyle.border,
                      }}
                    >
                      {currentQuestion.stage}
                    </span>
                  </div>
                  <p className="font-display text-xs font-extrabold leading-snug text-[#0F2744] sm:text-sm">
                    {pipPromptLine}
                  </p>
                </div>
              </div>

              {/* Prompt Card + Normal & 0.7× Slow Speaker Audio */}
              <div className="card-tactile bg-white p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B6E87]">
                      {langMeta.name} Level Check
                    </div>
                    <h2 className="font-display mt-1 text-xl font-black leading-snug text-[#0F2744] sm:text-2xl">
                      {currentQuestion.prompt}
                    </h2>
                    {currentQuestion.promptRomanization && (
                      <div className="mt-0.5 text-xs font-bold text-[#0284C7] sm:text-sm">
                        /{currentQuestion.promptRomanization}/
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speakPhrase(
                          currentQuestion.speakText,
                          currentQuestion.speakLang,
                          false
                        )
                      }
                      className="btn-sky inline-flex h-11 items-center gap-1.5 rounded-2xl px-3.5 text-xs"
                      aria-label="Listen at normal speed"
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>Listen</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        speakPhrase(
                          currentQuestion.speakText,
                          currentQuestion.speakLang,
                          true
                        )
                      }
                      className="btn-white inline-flex h-11 items-center gap-1.5 rounded-2xl px-3 text-xs text-[#0277BD]"
                      title="Listen slowly (0.7×)"
                      aria-label="Listen slowly"
                    >
                      <Turtle className="h-4 w-4" />
                      <span>0.7×</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 4 Tactile Answer Buttons (1–4 Hotkeys Supported) */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {currentQuestion.options.map((opt, idx) => {
                  const isCorrectOpt = opt.id === currentQuestion.correctOptionId;
                  const isPicked = selectedOptionId === opt.id;

                  const optionClasses = answered
                    ? isCorrectOpt
                      ? 'border-[#22C55E] bg-[#D9FBE8] text-[#15803D] shadow-[0_4px_0_#16A34A]'
                      : isPicked
                        ? 'border-[#FF4B4B] bg-[#FFF0F0] text-[#C62828] shadow-[0_4px_0_#D93535]'
                        : 'border-[#DCE8F5] bg-white/70 text-[#7C92AA] opacity-70'
                    : 'border-[#DCE8F5] bg-white text-[#172B4D] shadow-[0_4px_0_#DCE8F5] hover:-translate-y-0.5 hover:border-[#84D8FF] active:translate-y-0.5';

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelectOption(opt.id)}
                      className={`flex min-h-[58px] items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all duration-150 ${optionClasses}`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 text-xs font-black ${
                            answered && isCorrectOpt
                              ? 'border-[#22C55E] bg-[#22C55E] text-white'
                              : answered && isPicked
                                ? 'border-[#FF4B4B] bg-[#FF4B4B] text-white'
                                : 'border-[#DCE8F5] bg-[#F6FAFF] text-[#566B82]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display text-sm font-black leading-snug sm:text-[15px]">
                            {opt.text}
                          </div>
                          {opt.romanization && (
                            <div className="text-[11px] font-bold opacity-80">
                              /{opt.romanization}/
                            </div>
                          )}
                        </div>
                      </div>
                      {answered && isCorrectOpt && (
                        <Check className="h-5 w-5 shrink-0 stroke-[3] text-[#16A34A]" />
                      )}
                      {answered && isPicked && !isCorrectOpt && (
                        <X className="h-5 w-5 shrink-0 stroke-[3] text-[#D93535]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Instant Explanation + Next CTA */}
              {answered ? (
                <div
                  className={`animate-slide-in flex flex-col gap-3 rounded-2xl border-2 p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                    isCurrentCorrect
                      ? 'border-[#86EFAC] bg-[#D9FBE8]/85 text-[#15803D]'
                      : 'border-[#BAE6FD] bg-[#E0F4FF]/90 text-[#0369A1]'
                  }`}
                >
                  <p className="text-xs font-bold leading-relaxed">
                    {currentQuestion.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={handleAdvance}
                    className="btn-sky inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl px-5 py-2.5 text-sm"
                  >
                    <span>
                      {questionIndex + 1 >= totalQuestions
                        ? 'See My Level'
                        : 'Next Question'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <p className="text-center text-[11px] font-bold text-[#6D8299]">
                  Tip: Press keys 1–4 to answer fast, or Esc to close anytime.
                </p>
              )}
            </div>
          ) : (
            /* ==================== CELEBRATION RESULT SCREEN ==================== */
            <div className="animate-step-in space-y-5 text-center">
              <div className="flex flex-col items-center">
                <div className="relative flex items-center justify-center">
                  <div
                    aria-hidden="true"
                    className="animate-orb-ring absolute h-24 w-24 rounded-full bg-[#38BDF8]/25"
                  />
                  <Mascot
                    mood="celebrating"
                    accessory="crown"
                    size={96}
                    className="animate-orb-float relative z-10"
                  />
                </div>

                <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border-2 border-[#BAE6FD] bg-[#E0F4FF] px-3.5 py-1 text-xs font-black text-[#0277BD]">
                  <Sparkles className="h-3.5 w-3.5 text-[#18A4E8]" />
                  <span>
                    Score: {correctCount}/{totalQuestions} Correct
                  </span>
                </span>

                <h2 className="font-display mt-3 text-2xl font-black tracking-tight text-[#172B4D] sm:text-3xl">
                  {recommendation.headline}
                </h2>
                <p className="mt-1.5 max-w-md text-xs font-semibold leading-relaxed text-[#566B82] sm:text-sm">
                  {recommendation.summary}
                </p>
              </div>

              {/* Recommended Stage Card */}
              <div
                className="rounded-3xl border-2 border-b-4 bg-white p-4 text-left sm:p-5"
                style={{ borderColor: recommendation.accentColor }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                      style={{ backgroundColor: recommendation.accentColor }}
                    >
                      <Compass className="h-6 w-6" />
                    </span>
                    <div>
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#566B82]">
                        Recommended {langMeta.name} Stage
                      </div>
                      <div className="font-display text-xl font-black text-[#172B4D]">
                        {recommendation.stageLabel} · {recommendation.unitHint}
                      </div>
                    </div>
                  </div>
                  {showRewardBadge && (
                    <span
                      className="hidden rounded-full px-3 py-1 text-xs font-black sm:inline-block"
                      style={{
                        backgroundColor: recommendation.softBg,
                        color: recommendation.accentColor,
                      }}
                    >
                      +30 XP · +20 Gems
                    </span>
                  )}
                </div>
              </div>

              {/* Primary & Secondary Actions */}
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={handleApply}
                  className="btn-sky inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl px-6 py-3 text-base"
                >
                  <span>Jump to {recommendation.stageLabel} Path</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPopSound(soundEnabled);
                    resetQuiz();
                  }}
                  className="btn-white inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm text-[#566B82]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Retake</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
