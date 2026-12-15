'use client';

import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Layers,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  type FinishLessonPayload,
  type FlashcardItem,
  getLanguageMeta,
  getLevelMeta,
  getScenarioMeta,
} from '@/lib/contract';
import {
  CrownIcon,
  GemIcon,
  PracticeTargetIcon,
  QuestsTrophyIcon,
  StreakFlameIcon,
} from './BrandIcons';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';

interface ScorecardViewProps {
  scorecard: FinishLessonPayload;
  streakCount: number;
  sessionVocab: FlashcardItem[];
  boosted?: boolean;
  onReviewFlashcards: () => void;
  onBackToScenarios: () => void;
  onPracticeAgain: () => void;
}

export function ScorecardView({
  scorecard,
  streakCount,
  sessionVocab,
  boosted = false,
  onReviewFlashcards,
  onBackToScenarios,
  onPracticeAgain,
}: ScorecardViewProps) {
  const lang = getLanguageMeta(scorecard.language);
  const level = getLevelMeta(scorecard.level);
  const scenario = getScenarioMeta(scorecard.scenarioId);

  const clampedScore = Math.max(0, Math.min(100, Math.round(scorecard.fluencyScore)));
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (clampedScore / 100) * circumference;

  const gradeLabel =
    clampedScore >= 90
      ? 'Native Vibes!'
      : clampedScore >= 80
        ? 'Awesome Flow!'
        : clampedScore >= 65
          ? 'Solid Progress!'
          : 'Great Warm-Up!';

  const durationMins = Math.floor((scorecard.durationSeconds || 0) / 60);
  const durationSecs = (scorecard.durationSeconds || 0) % 60;
  const durationLabel = `${durationMins}:${String(durationSecs).padStart(2, '0')}`;

  const breakdowns = [
    { label: 'Fluency', value: scorecard.fluencyScore, color: '#18A4E8', bg: '#E0F4FF' },
    { label: 'Pronunciation', value: scorecard.pronunciationScore, color: '#06B6D4', bg: '#E6FAFC' },
    { label: 'Vocabulary', value: scorecard.vocabularyScore, color: '#FF9600', bg: '#FFF4E0' },
    { label: 'Grammar', value: scorecard.grammarScore, color: '#9370F5', bg: '#F3EEFF' },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Studio Celebration Hero */}
      <div className="card-tactile bg-hero-dots overflow-hidden bg-white p-6 sm:p-8">
        <div className="flex flex-col items-center gap-6 md:flex-row md:items-center md:justify-between">
          {/* Refined Circular Fluency Ring */}
          <div className="flex flex-col items-center">
            <div className="relative flex h-40 w-40 items-center justify-center">
              <svg className="h-40 w-40 -rotate-90" viewBox="0 0 140 140">
                <defs>
                  <linearGradient id="scoreRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#0284C7" />
                  </linearGradient>
                </defs>
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  stroke="#E5EDF5"
                  strokeWidth="11"
                  fill="none"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  stroke="url(#scoreRingGrad)"
                  strokeWidth="11"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-4xl font-black text-[#15263E]">
                  {clampedScore}
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#52657E]">
                  Fluency
                </span>
              </div>
            </div>
            <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#E5F6FF] px-3.5 py-1 text-xs font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD]">
              <QuestsTrophyIcon size={15} />
              <span>{gradeLabel}</span>
            </span>
          </div>

          {/* Summary Copy & Crisp Multi-Color Stat Tiles */}
          <div className="flex-1 space-y-3 text-center md:text-left">
            <div className="inline-flex flex-wrap items-center justify-center gap-2 md:justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#E5EDF5] bg-white px-3 py-1 text-xs font-extrabold text-[#15263E]">
                <CountryFlag code={lang.code} size="xs" />
                <span>
                  {lang.name} · {level.label}
                </span>
              </span>
              <span className="rounded-full border-2 border-[#E5EDF5] bg-white px-3 py-1 text-xs font-bold text-[#52657E]">
                {scenario.emoji} {scenario.title} · {durationLabel}
              </span>
            </div>

            <div className="flex items-center justify-center gap-3 md:justify-start">
              <h1 className="font-display text-2xl font-black tracking-tight text-[#15263E] sm:text-3xl">
                Voice Roleplay Complete!
              </h1>
              <Mascot mood="celebrating" accessory="headphones" size={54} className="hidden sm:block" />
            </div>

            <p className="text-sm font-medium leading-relaxed text-[#52657E] sm:text-base">
              {scorecard.summary}
            </p>

            {/* Vibrant Multi-Color BrandIcon Stat Tiles */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 md:justify-start">
              <div className="flex items-center gap-2.5 rounded-2xl border-2 border-[#FDE68A] bg-[#FFFDF2] px-3.5 py-2.5 shadow-[0_2px_0_#FDE68A]">
                <CrownIcon size={24} />
                <div className="text-left leading-tight">
                  <div className="font-display text-base font-black text-[#9A5B00]">
                    +{scorecard.totalXpEarned} XP {boosted ? '(2x!)' : ''}
                  </div>
                  <div className="text-[10px] font-bold text-[#9C7721]">Voice roleplay XP</div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-2xl border-2 border-[#BAE6FD] bg-[#F0F9FF] px-3.5 py-2.5 shadow-[0_2px_0_#BAE6FD]">
                <GemIcon size={24} />
                <div className="text-left leading-tight">
                  <div className="font-display text-base font-black text-[#0284C7]">+20 Gems</div>
                  <div className="text-[10px] font-bold text-[#0369A1]">Quest credit added</div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-2xl border-2 border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-2.5 shadow-[0_2px_0_#FED7AA]">
                <StreakFlameIcon size={24} active />
                <div className="text-left leading-tight">
                  <div className="font-display text-base font-black text-[#C2410C]">
                    {Math.max(1, streakCount)} Day Streak
                  </div>
                  <div className="text-[10px] font-bold text-[#9A3412]">Keep it burning!</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Breakdown Bars + Strengths / Next Focus */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="card-tactile space-y-4 bg-white p-5 sm:p-6">
          <h2 className="font-display text-lg font-black text-[#15263E]">Skill Breakdown</h2>
          <div className="space-y-4">
            {breakdowns.map((item) => {
              const pct = Math.max(0, Math.min(100, Math.round(item.value)));
              return (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="text-[#15263E]">{item.label}</span>
                    <span style={{ color: item.color }}>{pct}%</span>
                  </div>
                  <div
                    className="h-3 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: item.bg }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between border-t border-[#E5EDF5] pt-3.5 text-xs font-bold text-[#52657E]">
            <span>Corrections reviewed: {scorecard.correctionsCount}</span>
            <span>Vocab saved: {Math.max(scorecard.savedVocabCount, sessionVocab.length)}</span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card-tactile space-y-3 bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#14A8F0]" />
              <h2 className="font-display text-lg font-black text-[#15263E]">Your Strengths</h2>
            </div>
            <ul className="space-y-2">
              {(scorecard.strengths?.length
                ? scorecard.strengths
                : ['Confident real-time speaking', 'Natural conversational pacing']
              ).map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-bold text-[#15803D] sm:text-sm"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-tactile space-y-2 !border-[#BAE6FD] !bg-[#F0F9FF] p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <PracticeTargetIcon size={24} />
              <h2 className="font-display text-base font-black text-[#0284C7]">Next Focus</h2>
            </div>
            <p className="text-sm font-semibold text-[#15263E]">
              {scorecard.nextFocus || 'Try adding one extra follow-up question in your next chat!'}
            </p>
          </div>
        </div>
      </div>

      {/* Saved Vocab from Session */}
      {sessionVocab.length > 0 && (
        <div className="card-tactile space-y-3.5 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-black text-[#15263E]">
              Saved to Your Flashcards ({sessionVocab.length})
            </h2>
            <span className="rounded-full bg-[#E5F6FF] px-3 py-1 text-xs font-extrabold text-[#0284C7]">
              Ready to Review
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {sessionVocab.map((card) => (
              <div
                key={card.id}
                className="rounded-2xl border-2 border-[#E5EDF5] bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-black text-[#15263E]">
                    {card.word}
                  </span>
                  {card.fromVision && (
                    <span className="rounded-full bg-[#E5F6FF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#0284C7]">
                      Show Me Vision
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-[#0284C7]">{card.translation}</div>
                {card.pronunciation && (
                  <div className="mt-0.5 text-[11px] font-medium text-[#52657E]">
                    /{card.pronunciation}/
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBackToScenarios}
          className="btn-white inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm sm:text-base"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Live Tutor</span>
        </button>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onPracticeAgain}
            className="btn-gold inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm sm:text-base"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Practice Again</span>
          </button>
          <button
            type="button"
            onClick={onReviewFlashcards}
            className="btn-sky inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm sm:text-base"
          >
            <Layers className="h-4 w-4" />
            <span>Review Flashcards</span>
          </button>
        </div>
      </div>
    </div>
  );
}
