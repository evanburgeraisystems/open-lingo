'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Lightbulb,
  Lock,
  Play,
  Shield,
  Sparkles,
  Star,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  getTutorName,
  type LanguageCode,
  type OpenLingoState,
  type ScenarioId,
} from '@/lib/contract';
import {
  COURSE_SECTIONS,
  type ChestNodeData,
  type CourseSectionId,
  type CurriculumUnit,
  type LessonNodeData,
  type PathNode,
} from '@/lib/course-types';
import {
  getCourseStats,
  getCourseUnits,
  getUnitsBySection,
} from '@/lib/curriculum';
import { ensureTodayQuests } from '@/lib/storage';
import { playChestSound, playPopSound, speakPhrase } from '@/lib/sounds';
import {
  ChestIcon,
  CrownIcon,
  GemIcon,
  SpeakMicIcon,
  StreakFlameIcon,
} from './BrandIcons';
import { Mascot } from './Mascot';

export interface LearnPathViewProps {
  language: LanguageCode;
  state: OpenLingoState;
  onSelectLanguage: (lang: LanguageCode) => void;
  onSelectSection: (sectionId: CourseSectionId) => void;
  onStartLesson: (unit: CurriculumUnit, node: LessonNodeData) => void;
  onStartLegendaryExam?: (unit: CurriculumUnit) => void;
  onOpenStory: (storyId: string) => void;
  onOpenCharacters: () => void;
  onClaimChest: (chestId: string, gems: number) => void;
  onStartRoleplay: (scenarioId: ScenarioId) => void;
  onOpenPlacementQuiz?: () => void;
  onStartUnitRoleplay?: (unit: CurriculumUnit) => void;
}

// Smooth periodic winding S-curve horizontal offsets (in px) for 12–13 nodes per unit
const S_CURVE_OFFSETS = [0, 48, 66, 44, 0, -48, -66, -44];
const PATH_STAGE_WIDTH = 340;
const NODE_ROW_HEIGHT = 128;
const NODE_CENTER_Y = 44;

const SCRIPT_SHORTCUT_META: Partial<
  Record<LanguageCode, { scriptLabel: string; glyph: string }>
> = {
  hi: { scriptLabel: 'Script', glyph: 'हि' },
  ja: { scriptLabel: 'Script', glyph: 'あ' },
  ko: { scriptLabel: 'Script', glyph: '한' },
};

function getUnitBannerStyle(sectionId: CourseSectionId, isLegendary: boolean): {
  gradientClass: string;
  shadowClass: string;
} {
  if (isLegendary) {
    return {
      gradientClass:
        'legendary-shimmer bg-gradient-to-br from-[#FFD23F] via-[#FF9E0B] to-[#D97706]',
      shadowClass: 'shadow-[0_14px_32px_-12px_rgba(217,119,6,0.42)]',
    };
  }
  switch (sectionId) {
    case 'everyday':
      return {
        gradientClass: 'bg-gradient-to-br from-[#6BA4FF] via-[#4686F5] to-[#2563EB]',
        shadowClass: 'shadow-[0_14px_32px_-12px_rgba(37,99,235,0.34)]',
      };
    case 'conversation':
      return {
        gradientClass: 'bg-gradient-to-br from-[#22D3EE] via-[#06B6D4] to-[#0891B2]',
        shadowClass: 'shadow-[0_14px_32px_-12px_rgba(8,145,178,0.34)]',
      };
    case 'fluency':
      return {
        gradientClass: 'bg-gradient-to-br from-[#A78BFA] via-[#8B5CF6] to-[#6D28D9]',
        shadowClass: 'shadow-[0_14px_32px_-12px_rgba(109,40,217,0.34)]',
      };
    case 'foundations':
    default:
      return {
        gradientClass: 'bg-gradient-to-br from-[#2CC1FF] via-[#12A3EE] to-[#0284C7]',
        shadowClass: 'shadow-[0_14px_32px_-12px_rgba(2,132,199,0.36)]',
      };
  }
}

function getLessonNodeGradient(sectionId: CourseSectionId): {
  background: string;
  bevel: string;
  ringColor: string;
} {
  switch (sectionId) {
    case 'everyday':
      return {
        background: 'linear-gradient(180deg, #74A8FF 0%, #4686F5 58%, #2563EB 100%)',
        bevel: '#1D4ED8',
        ringColor: '#60A5FA',
      };
    case 'conversation':
      return {
        background: 'linear-gradient(180deg, #3BE0F5 0%, #06B6D4 58%, #0891B2 100%)',
        bevel: '#0E7490',
        ringColor: '#22D3EE',
      };
    case 'fluency':
      return {
        background: 'linear-gradient(180deg, #B59BFF 0%, #8B5CF6 58%, #6D28D9 100%)',
        bevel: '#5B21B6',
        ringColor: '#A78BFA',
      };
    case 'foundations':
    default:
      return {
        background: 'linear-gradient(180deg, #4CD2FF 0%, #16A8F0 58%, #0284C7 100%)',
        bevel: '#0369A1',
        ringColor: '#38BDF8',
      };
  }
}

export function LearnPathView({
  language,
  state,
  onSelectSection,
  onStartLesson,
  onStartLegendaryExam,
  onOpenStory,
  onOpenCharacters,
  onClaimChest,
  onStartRoleplay,
  onOpenPlacementQuiz,
  onStartUnitRoleplay,
}: LearnPathViewProps) {
  const activeTutorName = getTutorName(language, state.settings.voiceGender);
  const activeSectionId: CourseSectionId =
    state.activeSectionByLang?.[language] ?? 'foundations';

  const allUnits = useMemo(() => getCourseUnits(language), [language]);
  const sectionUnits = useMemo(
    () => getUnitsBySection(language, activeSectionId),
    [language, activeSectionId]
  );
  const courseStats = useMemo(
    () => getCourseStats(language, state.completedNodes),
    [language, state.completedNodes]
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [guidebookUnit, setGuidebookUnit] = useState<CurriculumUnit | null>(null);
  const [jumpedUnits, setJumpedUnits] = useState<Record<string, boolean>>({});
  const [chestToast, setChestToast] = useState<string | null>(null);
  const [revealedWordKey, setRevealedWordKey] = useState<string | null>(null);

  // Close Unit Grammar Guidebook modal on Escape
  useEffect(() => {
    if (!guidebookUnit) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setGuidebookUnit(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guidebookUnit]);

  const todayQuests = useMemo(
    () => ensureTodayQuests(state.dailyQuests),
    [state.dailyQuests]
  );
  const dailyXpCurrent = todayQuests.xpEarnedToday;

  // Find the next recommended lesson in the active section for the Continue CTA
  const nextResumeTarget = useMemo(() => {
    for (const unit of sectionUnits) {
      for (const node of unit.nodes) {
        if (node.kind === 'lesson' && (state.completedNodes[node.id] ?? 0) === 0) {
          return { unit, lesson: node };
        }
      }
    }
    const firstUnit = sectionUnits[0];
    const firstLesson = firstUnit?.nodes.find(
      (n): n is LessonNodeData => n.kind === 'lesson'
    );
    return firstUnit && firstLesson ? { unit: firstUnit, lesson: firstLesson } : null;
  }, [sectionUnits, state.completedNodes]);

  const completedStoriesSet = useMemo(
    () => new Set(state.completedStories ?? []),
    [state.completedStories]
  );

  const legendaryUnitsSet = useMemo(
    () => new Set(state.legendaryUnits ?? []),
    [state.legendaryUnits]
  );

  // Per-section lesson completion stats for the 4 course stage tabs
  const sectionStats = useMemo(() => {
    const map: Record<CourseSectionId, { done: number; total: number }> = {
      foundations: { done: 0, total: 0 },
      everyday: { done: 0, total: 0 },
      conversation: { done: 0, total: 0 },
      fluency: { done: 0, total: 0 },
    };
    for (const unit of allUnits) {
      const bucket = map[unit.sectionId];
      if (!bucket) continue;
      for (const node of unit.nodes) {
        if (node.kind === 'lesson') {
          bucket.total += 1;
          if ((state.completedNodes[node.id] ?? 0) > 0) {
            bucket.done += 1;
          }
        }
      }
    }
    return map;
  }, [allUnits, state.completedNodes]);

  // Identify the active (next incomplete) node within the currently displayed section
  const activeNodeId = useMemo(() => {
    let firstIncomplete: string | null = null;
    for (const unit of sectionUnits) {
      for (const node of unit.nodes) {
        if (node.kind === 'lesson') {
          if ((state.completedNodes[node.id] ?? 0) === 0 && !firstIncomplete) {
            firstIncomplete = node.id;
          }
        } else if (node.kind === 'chest') {
          if (!state.claimedChests.includes(node.id) && !firstIncomplete) {
            firstIncomplete = node.id;
          }
        }
      }
    }
    return firstIncomplete ?? sectionUnits[0]?.nodes[0]?.id ?? null;
  }, [sectionUnits, state.completedNodes, state.claimedChests]);

  // Determine whether a node in the active section is unlocked
  const isNodeUnlocked = (
    unit: CurriculumUnit,
    unitIdx: number,
    nodeIdx: number
  ): boolean => {
    if (jumpedUnits[unit.id]) return true;

    const currentNode = unit.nodes[nodeIdx];
    if (currentNode?.kind === 'story' || currentNode?.kind === 'roleplay') {
      return true;
    }

    if (unitIdx === 0 && nodeIdx === 0) return true;

    if (nodeIdx > 0) {
      for (let i = nodeIdx - 1; i >= 0; i -= 1) {
        const prev = unit.nodes[i];
        if (prev.kind === 'lesson') {
          return (state.completedNodes[prev.id] ?? 0) > 0;
        }
      }
      return true;
    }

    const prevUnit = sectionUnits[unitIdx - 1];
    if (!prevUnit) return true;
    const prevLessons = prevUnit.nodes.filter(
      (n): n is LessonNodeData => n.kind === 'lesson'
    );
    const lastPrevLesson = prevLessons[prevLessons.length - 1];
    return lastPrevLesson
      ? (state.completedNodes[lastPrevLesson.id] ?? 0) > 0
      : true;
  };

  const handleOpenChest = (chest: ChestNodeData) => {
    if (state.claimedChests.includes(chest.id)) return;
    playChestSound(state.settings.soundEnabled);
    onClaimChest(chest.id, chest.gemsReward);
    setChestToast(`+${chest.gemsReward} Gems claimed from ${chest.title}!`);
    window.setTimeout(() => setChestToast(null), 2600);
  };

  const scriptShortcut = SCRIPT_SHORTCUT_META[language];

  return (
    <div className="mx-auto max-w-[680px] space-y-3.5 bg-white">
      {/* Floating Chest Claim Toast */}
      {chestToast && (
        <div className="animate-slide-in fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full border-2 border-[#FDE68A] bg-[#FFFBEB] px-5 py-2.5 text-sm font-extrabold text-[#92400E] shadow-[0_14px_32px_-8px_rgba(180,83,9,0.28)] lg:bottom-8">
          <span className="inline-flex items-center gap-2">
            <GemIcon size={18} />
            {chestToast}
          </span>
        </div>
      )}

      {/* ==================== 1. RAZOR-CLEAN STAGE SWITCHER + UTILITY PILLS ==================== */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <nav
          aria-label="Course stages"
          className="segmented-track flex flex-1 items-center gap-1 overflow-x-auto sm:grid sm:grid-cols-4 sm:overflow-visible"
        >
          {COURSE_SECTIONS.map((sec) => {
            const isSelected = sec.id === activeSectionId;
            const stats = sectionStats[sec.id];
            const sectionDone = stats.total > 0 && stats.done >= stats.total;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  playPopSound(state.settings.soundEnabled);
                  onSelectSection(sec.id);
                  setSelectedNodeId(null);
                }}
                aria-current={isSelected ? 'page' : undefined}
                className={`font-display flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11px] transition-all duration-150 active:scale-[0.98] sm:text-xs ${
                  isSelected
                    ? 'segmented-pill-active font-extrabold'
                    : 'font-bold text-[#52657E] hover:text-[#15263E]'
                }`}
              >
                <span>
                  {sec.sectionNumber}. {sec.stageLabel}
                </span>
                {sectionDone && (
                  <Check className="h-3.5 w-3.5 shrink-0 stroke-[3] text-[#16A34A]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Compact Crisp Utility Pills */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 sm:justify-end">
          {onOpenPlacementQuiz && (
            <button
              type="button"
              onClick={() => {
                playPopSound(state.settings.soundEnabled);
                onOpenPlacementQuiz();
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#CBE7FA] bg-[#F2FAFF] px-3 py-1.5 text-[11px] font-extrabold text-[#0284C7] transition hover:border-[#7DD3FC] hover:bg-[#E5F6FF] active:scale-[0.98]"
              title="Take a 1-minute level check to find your starting stage"
            >
              <Sparkles className="h-3 w-3 shrink-0 text-[#0EA5E9]" />
              <span className="whitespace-nowrap">Find my level</span>
            </button>
          )}
          {scriptShortcut && (
            <button
              type="button"
              onClick={() => {
                playPopSound(state.settings.soundEnabled);
                onOpenCharacters();
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#E5D5FF] bg-[#F7F1FF] px-2.5 py-1.5 text-[11px] font-extrabold text-[#7C3AED] transition hover:bg-[#EFE5FF] active:scale-[0.98]"
              title="Practice reading and writing the script"
            >
              <span>{scriptShortcut.glyph}</span>
              <span className="whitespace-nowrap">{scriptShortcut.scriptLabel} →</span>
            </button>
          )}
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5EDF5] bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#52657E]"
            title={`${courseStats.completedLessons} of ${courseStats.totalLessons} lessons completed`}
          >
            <span className="h-2 w-2 rounded-full bg-[#14A8F0]" />
            <span className="whitespace-nowrap">
              {courseStats.totalLessons} Lessons
              {courseStats.percent > 0 ? ` · ${courseStats.percent}%` : ''}
            </span>
          </span>
        </div>
      </div>

      {/* ==================== 2. OPTIONAL SLIM 1-LINE STREAK-AT-RISK STRIP ==================== */}
      {state.streak.count >= 1 && dailyXpCurrent === 0 && nextResumeTarget && (
        <section
          aria-label="Streak at risk reminder"
          className="animate-slide-in flex items-center justify-between gap-2.5 rounded-2xl border-2 border-[#FDE2B4] bg-[#FFF9EC] px-4 py-2"
        >
          <div className="flex min-w-0 items-center gap-2">
            <StreakFlameIcon size={20} active />
            <p className="truncate text-xs font-extrabold text-[#9A4E00]">
              Protect your {state.streak.count}-day streak today!
            </p>
            {state.streakFreezes > 0 && (
              <span className="hidden items-center gap-1 rounded-full border border-[#BAE6FD] bg-white px-2 py-0.5 text-[10px] font-bold text-[#0284C7] sm:inline-flex">
                <Shield className="h-3 w-3 text-[#14A8F0]" />
                Freeze Armed
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onStartLesson(nextResumeTarget.unit, nextResumeTarget.lesson)}
            className="btn-gold inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1 text-xs"
          >
            <Zap className="h-3.5 w-3.5 fill-current" />
            <span>Quick Lesson</span>
          </button>
        </section>
      )}

      {/* ==================== 6 WINDING SKILL-TREE UNITS IN ACTIVE SECTION ==================== */}
      <div className="space-y-6">
        {sectionUnits.map((unit, unitIdx) => {
          const unitUnlocked = isNodeUnlocked(unit, unitIdx, 0);
          const unitLessons = unit.nodes.filter(
            (n): n is LessonNodeData => n.kind === 'lesson'
          );
          const unitDoneCount = unitLessons.filter(
            (n) => (state.completedNodes[n.id] ?? 0) > 0
          ).length;
          const legendaryKey = `${language}-u${unit.unitNumber}`;
          const isLegendary =
            legendaryUnitsSet.has(legendaryKey) || legendaryUnitsSet.has(unit.id);
          const allLessonsDone = unitLessons.length > 0 && unitDoneCount >= unitLessons.length;
          const unitProgressRatio =
            unitLessons.length > 0 ? Math.min(1, unitDoneCount / unitLessons.length) : 0;
          const unitRingCircumference = 2 * Math.PI * 19;
          const sampleWords = unit.guidebookPhrases.slice(0, 4);
          const storyNodeIdx = unit.nodes.findIndex((n) => n.kind === 'story');
          const bannerStyle = getUnitBannerStyle(unit.sectionId, isLegendary);

          return (
            <section key={unit.id} className="space-y-3">
              {/* Luminous Multi-Stop Gradient Unit Header Banner */}
              <div
                className={`relative overflow-hidden rounded-[26px] p-4 text-white ring-1 ring-inset ring-white/25 sm:p-5 ${bannerStyle.gradientClass} ${bannerStyle.shadowClass}`}
              >
                {/* Subtle translucent geometric light circles */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/15"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-20 -bottom-14 h-32 w-32 rounded-full bg-white/10"
                />
                {isLegendary && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-10 left-10 h-28 w-28 rounded-full bg-[#FFF5B8]/25"
                  />
                )}

                <div className="relative flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    {/* Refined Circular Progress Ring (e.g. 0/10) */}
                    <div
                      className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 backdrop-blur-xs"
                      title={`${unitDoneCount} of ${unitLessons.length} lessons completed`}
                    >
                      <svg viewBox="0 0 48 48" className="h-12 w-12 -rotate-90">
                        <circle
                          cx="24"
                          cy="24"
                          r="19"
                          fill="none"
                          stroke="rgba(255,255,255,0.28)"
                          strokeWidth="4"
                        />
                        <circle
                          cx="24"
                          cy="24"
                          r="19"
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={unitRingCircumference}
                          strokeDashoffset={
                            unitRingCircumference * (1 - unitProgressRatio)
                          }
                          className="transition-all duration-500 ease-out"
                        />
                      </svg>
                      <span className="font-display absolute text-[11px] font-extrabold leading-none text-white">
                        {unitDoneCount}/{unitLessons.length}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur-xs">
                          Unit {unit.unitNumber} · {unit.stageLabel}
                        </span>
                        {isLegendary && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/50 bg-white/25 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur-xs">
                            <CrownIcon size={14} />
                            <span>LEGENDARY ★</span>
                          </span>
                        )}
                      </div>
                      <h2 className="font-display text-balance mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">
                        {unit.title}
                      </h2>
                      <p className="mt-0.5 text-xs font-semibold text-white/90 sm:text-[13px]">
                        {unit.subtitle}
                      </p>
                    </div>

                    {isLegendary && (
                      <Mascot
                        mood="celebrating"
                        accessory="crown"
                        size={52}
                        className="hidden shrink-0 drop-shadow-sm sm:block"
                      />
                    )}
                  </div>

                  {/* Frosted Glass Guidebook + Gleaming Golden Test Out Button */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {!unitUnlocked && !isLegendary && (
                      <button
                        type="button"
                        onClick={() => {
                          playPopSound(state.settings.soundEnabled);
                          setJumpedUnits((prev) => ({ ...prev, [unit.id]: true }));
                        }}
                        className="rounded-2xl border border-white/30 bg-white/20 px-3 py-1.5 text-xs font-extrabold text-white backdrop-blur-sm transition hover:bg-white/30 active:scale-95"
                      >
                        Jump Here
                      </button>
                    )}
                    {onStartLegendaryExam && (
                      <button
                        type="button"
                        onClick={() => {
                          playPopSound(state.settings.soundEnabled);
                          onStartLegendaryExam(unit);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-extrabold transition ${
                          isLegendary
                            ? 'border-2 border-white/80 bg-white text-[#9A5B00] shadow-sm hover:bg-white/95 active:scale-95'
                            : 'btn-gold'
                        }`}
                        title={
                          isLegendary
                            ? `Replay Unit ${unit.unitNumber} Legendary Mastery Exam`
                            : `Take Unit ${unit.unitNumber} Mastery Exam (+100 XP, +30 Gems)`
                        }
                      >
                        <CrownIcon size={18} />
                        <span>
                          {isLegendary
                            ? 'Replay Exam'
                            : allLessonsDone
                              ? 'Legendary'
                              : 'Test Out'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        playPopSound(state.settings.soundEnabled);
                        setGuidebookUnit(unit);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-2xl border border-white/35 bg-white/20 px-3.5 py-2 text-xs font-extrabold text-white backdrop-blur-sm transition hover:bg-white/30 active:scale-95"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>Guidebook</span>
                    </button>
                  </div>
                </div>

                {/* Airy Translucent KEY WORDS Audio Chips */}
                {sampleWords.length > 0 && (
                  <div className="relative mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/20 pt-2.5">
                    <span className="mr-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white/80">
                      Key Words
                    </span>
                    {sampleWords.map((phrase, wIdx) => {
                      const wordKey = `${unit.id}-kw-${wIdx}`;
                      const isRevealed = revealedWordKey === wordKey;
                      return (
                        <button
                          key={wordKey}
                          type="button"
                          onClick={() => {
                            speakPhrase(phrase.target, language, false);
                            setRevealedWordKey((cur) =>
                              cur === wordKey ? null : wordKey
                            );
                          }}
                          title={`${phrase.target} — ${phrase.english}${
                            phrase.romanization ? ` (/${phrase.romanization}/)` : ''
                          }`}
                          className={`group inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold backdrop-blur-xs transition active:scale-95 ${
                            isRevealed
                              ? 'border-white bg-white text-[#0F2744] shadow-xs'
                              : 'border-white/25 bg-white/15 text-white hover:border-white/50 hover:bg-white/25'
                          }`}
                        >
                          <Volume2
                            className={`h-3 w-3 shrink-0 ${
                              isRevealed ? 'text-[#0284C7]' : 'text-white/85'
                            }`}
                          />
                          <span className="truncate font-extrabold">{phrase.target}</span>
                          <span
                            className={`truncate font-semibold ${
                              isRevealed
                                ? 'text-[#5B6E87]'
                                : 'hidden text-white/85 group-hover:inline'
                            }`}
                          >
                            · {phrase.english}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Winding S-Curve Path Stage with Smooth Curved SVG Stepping-Stone Track */}
              <div className="relative flex flex-col items-center pt-7 pb-3">
                {/* Side Mascot Companion cheering along the path (Soft floating speech bubble!) */}
                <div
                  className={`pointer-events-none absolute hidden sm:flex sm:flex-col sm:items-center ${
                    unitIdx % 2 === 0 ? 'left-2 top-44' : 'right-2 top-44'
                  }`}
                >
                  <div className="mb-1.5 max-w-[152px] rounded-2xl border border-[#E5EDF5] bg-white px-3 py-1.5 text-center text-[11px] font-bold text-[#15263E] shadow-[0_8px_20px_-6px_rgba(15,35,66,0.12)]">
                    {isLegendary
                      ? 'Legendary Crown earned!'
                      : unitDoneCount === unitLessons.length && unitLessons.length > 0
                        ? 'Unit mastered! Amazing!'
                        : unitIdx === 0
                          ? 'Tap START to jump in!'
                          : unitIdx === 1
                            ? 'Keep your streak rolling!'
                            : 'Ready to speak live?'}
                  </div>
                  <Mascot
                    mood={
                      isLegendary ||
                      (unitDoneCount === unitLessons.length && unitLessons.length > 0)
                        ? 'celebrating'
                        : unitIdx === 0
                          ? 'happy'
                          : unitIdx === 1
                            ? 'idle'
                            : 'celebrating'
                    }
                    accessory={isLegendary ? 'crown' : 'none'}
                    size={88}
                    className="animate-orb-float"
                  />
                </div>

                {/* Scholarly Pip wearing Glasses beside Story Nodes */}
                {storyNodeIdx !== -1 && (
                  <div
                    className={`pointer-events-none absolute hidden sm:flex sm:flex-col sm:items-center ${
                      unitIdx % 2 === 0 ? 'left-2' : 'right-2'
                    }`}
                    style={{ top: storyNodeIdx * NODE_ROW_HEIGHT + 8 }}
                  >
                    <div className="mb-1 max-w-[144px] rounded-2xl border border-[#EDE3FF] bg-white px-3 py-1.5 text-center text-[11px] font-bold text-[#7C3AED] shadow-[0_8px_20px_-6px_rgba(109,40,217,0.14)]">
                      Story time!
                    </div>
                    <Mascot
                      mood="happy"
                      accessory="glasses"
                      size={70}
                      className="animate-orb-float"
                    />
                  </div>
                )}

                {/* Secondary Pip milestone lower on the path (with Studio Headphones for Live Call!) */}
                {unit.nodes.length >= 6 && (
                  <div
                    className={`pointer-events-none absolute hidden sm:flex sm:flex-col sm:items-center ${
                      unitIdx % 2 === 0 ? 'right-3 bottom-24' : 'left-3 bottom-24'
                    }`}
                  >
                    <div className="mb-1 max-w-[144px] rounded-2xl border border-[#D4EEFF] bg-white px-3 py-1.5 text-center text-[11px] font-bold text-[#0284C7] shadow-[0_8px_20px_-6px_rgba(2,132,199,0.14)]">
                      Ready to speak live?
                    </div>
                    <Mascot
                      mood="speaking"
                      accessory="headphones"
                      size={68}
                      audioLevel={0.45}
                      className="animate-orb-float"
                    />
                  </div>
                )}

                {/* Stepping-Stone Nodes + Smooth Curved SVG Connector */}
                {(() => {
                  const stageHeight = unit.nodes.length * NODE_ROW_HEIGHT;
                  const nodePoints = unit.nodes.map((node, nodeIdx) => {
                    const rawOffset =
                      S_CURVE_OFFSETS[nodeIdx % S_CURVE_OFFSETS.length];
                    const offsetX = unitIdx % 2 === 0 ? rawOffset : -rawOffset;
                    const isCompleted =
                      node.kind === 'lesson'
                        ? (state.completedNodes[node.id] ?? 0) > 0
                        : node.kind === 'chest'
                          ? state.claimedChests.includes(node.id)
                          : node.kind === 'story'
                            ? completedStoriesSet.has(node.storyId)
                            : state.completedScenarios.some(
                                (s) =>
                                  s.scenarioId === node.scenarioId &&
                                  s.language === language
                              );
                    return {
                      node,
                      nodeIdx,
                      offsetX,
                      x: PATH_STAGE_WIDTH / 2 + offsetX,
                      y: nodeIdx * NODE_ROW_HEIGHT + NODE_CENTER_Y,
                      isCompleted,
                    };
                  });

                  const fullPathD = nodePoints
                    .map((pt, i) => {
                      if (i === 0) return `M ${pt.x} ${pt.y}`;
                      const prev = nodePoints[i - 1];
                      const midY = (prev.y + pt.y) / 2;
                      return `C ${prev.x} ${midY}, ${pt.x} ${midY}, ${pt.x} ${pt.y}`;
                    })
                    .join(' ');

                  return (
                    <div
                      className="relative flex flex-col items-center"
                      style={{ width: PATH_STAGE_WIDTH }}
                    >
                      {/* Curved Dotted Stepping-Stone SVG Road */}
                      <svg
                        aria-hidden="true"
                        width={PATH_STAGE_WIDTH}
                        height={stageHeight}
                        viewBox={`0 0 ${PATH_STAGE_WIDTH} ${stageHeight}`}
                        className="pointer-events-none absolute inset-0 z-0 overflow-visible"
                      >
                        <path
                          d={fullPathD}
                          fill="none"
                          stroke="#DCE8F5"
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray="2 16"
                        />
                        {nodePoints.map((pt, i) => {
                          if (i === 0) return null;
                          const prev = nodePoints[i - 1];
                          if (!prev.isCompleted) return null;
                          const midY = (prev.y + pt.y) / 2;
                          const segD = `M ${prev.x} ${prev.y} C ${prev.x} ${midY}, ${pt.x} ${midY}, ${pt.x} ${pt.y}`;
                          return (
                            <path
                              key={`seg-${prev.node.id}-${pt.node.id}`}
                              d={segD}
                              fill="none"
                              stroke={isLegendary ? '#F59E0B' : unit.color}
                              strokeWidth="9"
                              strokeLinecap="round"
                              strokeDasharray="2 16"
                            />
                          );
                        })}
                      </svg>

                      {/* Node Rows (locked height for exact SVG alignment) */}
                      {nodePoints.map(({ node, nodeIdx, offsetX, isCompleted }) => {
                        const unlocked = isNodeUnlocked(unit, unitIdx, nodeIdx);
                        const isActive = node.id === activeNodeId;
                        const isSelected = selectedNodeId === node.id;

                        return (
                          <div
                            key={node.id}
                            className={`relative flex w-full flex-col items-center ${
                              isSelected ? 'z-30' : 'z-10'
                            }`}
                            style={{ height: NODE_ROW_HEIGHT }}
                          >
                            <div
                              className="relative flex flex-col items-center pt-1"
                              style={{ transform: `translateX(${offsetX}px)` }}
                            >
                              {/* Bouncing START Floating Pill above active node */}
                              {isActive && node.kind === 'lesson' && (
                                <div className="animate-start-bounce pointer-events-none absolute -top-9 z-20 whitespace-nowrap">
                                  <span
                                    className="font-display relative inline-block rounded-full bg-white px-4 py-1 text-[11px] font-black tracking-wider shadow-[0_6px_18px_-4px_rgba(2,132,199,0.28)] ring-1 ring-[#BAE6FD]"
                                    style={{
                                      color: unit.darkColor,
                                    }}
                                  >
                                    START
                                    <span className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-white shadow-[2px_2px_3px_rgba(2,132,199,0.08)]" />
                                  </span>
                                </div>
                              )}

                              {/* Fixed 80px Node Anchor Box so button center aligns strictly to NODE_CENTER_Y */}
                              <div className="flex h-[80px] items-center justify-center">
                                <PathNodeButton
                                  node={node}
                                  unit={unit}
                                  unlocked={unlocked || isLegendary}
                                  completed={isCompleted}
                                  isActive={isActive}
                                  isLegendaryUnit={isLegendary}
                                  onClick={() => {
                                    if (node.kind === 'chest') {
                                      if (unlocked && !isCompleted) {
                                        handleOpenChest(node);
                                      } else {
                                        playPopSound(state.settings.soundEnabled);
                                        setSelectedNodeId(isSelected ? null : node.id);
                                      }
                                      return;
                                    }
                                    playPopSound(state.settings.soundEnabled);
                                    setSelectedNodeId(isSelected ? null : node.id);
                                  }}
                                />
                              </div>

                              {/* Crisp 2-line label with pure white halo on white canvas (zero overlap!) */}
                              <span className="mt-2 line-clamp-2 max-w-[150px] rounded-xl bg-white/95 px-2.5 py-0.5 text-center text-[11px] font-bold leading-snug text-[#415670] ring-4 ring-white">
                                {node.title}
                              </span>
                            </div>

                            {/* Action Popover Card — centered in stage so it never clips on 390px mobile */}
                            {isSelected && (
                              <div className="absolute left-1/2 top-[96px] z-40 -translate-x-1/2">
                                <NodePopoverCard
                                  node={node}
                                  unit={unit}
                                  tutorName={activeTutorName}
                                  unlocked={unlocked}
                                  completed={isCompleted}
                                  completions={
                                    node.kind === 'lesson'
                                      ? state.completedNodes[node.id] ?? 0
                                      : 0
                                  }
                                  onStartLesson={() => {
                                    if (node.kind === 'lesson') {
                                      setSelectedNodeId(null);
                                      onStartLesson(unit, node);
                                    }
                                  }}
                                  onOpenStory={() => {
                                    if (node.kind === 'story') {
                                      setSelectedNodeId(null);
                                      onOpenStory(node.storyId);
                                    }
                                  }}
                                  onStartRoleplay={() => {
                                    if (node.kind === 'roleplay') {
                                      setSelectedNodeId(null);
                                      if (onStartUnitRoleplay) {
                                        onStartUnitRoleplay(unit);
                                      } else {
                                        onStartRoleplay(node.scenarioId);
                                      }
                                    }
                                  }}
                                  onUnlockJump={() => {
                                    setJumpedUnits((prev) => ({
                                      ...prev,
                                      [unit.id]: true,
                                    }));
                                  }}
                                  onClose={() => setSelectedNodeId(null)}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </section>
          );
        })}
      </div>

      {/* ==================== UPGRADED GRAMMAR GUIDEBOOK MODAL ==================== */}
      {guidebookUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2744]/40 p-4 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Unit ${guidebookUnit.unitNumber} Grammar Guidebook`}
          onClick={() => setGuidebookUnit(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-slide-in flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-[28px] border border-[#E4EDF7] bg-white shadow-[0_24px_60px_-14px_rgba(15,35,66,0.28)]"
          >
            {/* Luminous Gradient Modal Header */}
            <div
              className={`flex items-center justify-between gap-3 p-5 text-white ${
                getUnitBannerStyle(guidebookUnit.sectionId, false).gradientClass
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-xs">
                  <Mascot mood="happy" accessory="glasses" size={40} />
                </span>
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/90">
                    Unit {guidebookUnit.unitNumber} · {guidebookUnit.stageLabel} Guidebook
                  </div>
                  <h3 className="font-display text-xl font-extrabold">
                    {guidebookUnit.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuidebookUnit(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-xs transition hover:bg-white/30"
                aria-label="Close guidebook"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body: Grammar Note + Table + Tip + Key Phrases */}
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {guidebookUnit.grammarNote && (
                <div className="space-y-3 rounded-2xl border border-[#E4EDF7] bg-[#F7FAFE] p-4">
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                      style={{ backgroundColor: guidebookUnit.darkColor }}
                    >
                      Grammar Blueprint
                    </span>
                  </div>
                  <h4 className="font-display text-lg font-extrabold text-[#0F2744]">
                    {guidebookUnit.grammarNote.title}
                  </h4>
                  <p className="text-sm font-medium leading-relaxed text-[#3D526B]">
                    {guidebookUnit.grammarNote.explanation}
                  </p>

                  {guidebookUnit.grammarNote.table &&
                    guidebookUnit.grammarNote.table.rows.length > 0 && (
                      <div className="overflow-x-auto rounded-2xl border border-[#E4EDF7] bg-white">
                        <table className="w-full border-collapse text-left text-xs sm:text-sm">
                          <thead>
                            <tr style={{ backgroundColor: guidebookUnit.softBg }}>
                              {guidebookUnit.grammarNote.table.headers.map(
                                (header, hIdx) => (
                                  <th
                                    key={hIdx}
                                    className="font-display border-b border-[#E4EDF7] px-3.5 py-2.5 font-extrabold text-[#0F2744]"
                                  >
                                    {header}
                                  </th>
                                )
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {guidebookUnit.grammarNote.table.rows.map(
                              (row, rIdx) => (
                                <tr
                                  key={rIdx}
                                  className={
                                    rIdx % 2 === 1 ? 'bg-[#F8FBFF]' : 'bg-white'
                                  }
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className={`border-b border-[#EDF3FA] px-3.5 py-2.5 ${
                                        cIdx === 0
                                          ? 'font-bold text-[#0F2744]'
                                          : 'font-medium text-[#5B6E87]'
                                      }`}
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              )
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                  {guidebookUnit.grammarNote.tip && (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                      <p className="text-xs font-medium leading-relaxed text-[#78350F]">
                        <span className="font-extrabold">Quick Tip: </span>
                        {guidebookUnit.grammarNote.tip}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Tap-to-Hear Key Phrases */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#6C819B]">
                  Key Phrases — Tap Speaker to Listen
                </p>
                {guidebookUnit.guidebookPhrases.map((phrase, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4EDF7] bg-[#F7FAFE] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="font-display text-base font-extrabold text-[#0F2744]">
                        {phrase.target}
                      </div>
                      {phrase.romanization && (
                        <div className="text-xs font-semibold text-[#0284C7]">
                          /{phrase.romanization}/
                        </div>
                      )}
                      <div className="text-xs font-medium text-[#5B6E87]">
                        {phrase.english}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakPhrase(phrase.target, language)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E8F6FF] text-[#0284C7] transition hover:bg-[#D4EEFF] active:scale-95"
                      aria-label={`Listen to ${phrase.target}`}
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 border-t border-[#E4EDF7] bg-white p-4 sm:flex-row">
              {onStartUnitRoleplay && (
                <button
                  type="button"
                  onClick={() => {
                    playPopSound(state.settings.soundEnabled);
                    const targetUnit = guidebookUnit;
                    setGuidebookUnit(null);
                    onStartUnitRoleplay(targetUnit);
                  }}
                  className="btn-sky flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 text-sm"
                >
                  <SpeakMicIcon size={20} className="rounded-full bg-white/90 p-0.5" />
                  <span>Speak This Unit Live</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setGuidebookUnit(null)}
                className="btn-emerald flex-1 rounded-2xl py-3 text-sm"
              >
                Got It!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type PuckStyle = React.CSSProperties & { '--puck-depth'?: string };

function PuckCrescentHighlight() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 76 30"
      className="pointer-events-none absolute inset-x-0 top-[3px] h-[26px] w-full"
      fill="none"
    >
      <path
        d="M15 17 C21 6.5, 55 6.5, 61 17 C53 10.5, 23 10.5, 15 17 Z"
        fill="rgba(255,255,255,0.46)"
      />
    </svg>
  );
}

function PathNodeButton({
  node,
  unit,
  unlocked,
  completed,
  isActive,
  isLegendaryUnit = false,
  onClick,
}: {
  node: PathNode;
  unit: CurriculumUnit;
  unlocked: boolean;
  completed: boolean;
  isActive: boolean;
  isLegendaryUnit?: boolean;
  onClick: () => void;
}) {
  // 1. Treasure Chest Node (76x76 3D Jewel Puck with bespoke ChestIcon)
  if (node.kind === 'chest') {
    const claimable = unlocked && !completed;
    const chestStyle: PuckStyle = {
      '--puck-depth': claimable ? '#D97706' : '#CBD5E1',
      background: completed
        ? 'linear-gradient(180deg, #F8FAFC 0%, #E2E8F0 100%)'
        : claimable
          ? 'linear-gradient(180deg, #FFE670 0%, #FFC20A 58%, #F59E0B 100%)'
          : 'linear-gradient(180deg, #F1F5F9 0%, #E2E8F0 100%)',
    };

    return (
      <button
        type="button"
        onClick={onClick}
        style={chestStyle}
        className={`puck-3d group relative flex h-[76px] w-[76px] items-center justify-center border-2 ${
          claimable
            ? 'animate-chest-wobble border-[#F59E0B]'
            : 'border-[#DCE6F2]'
        }`}
        aria-label={node.title}
      >
        {claimable && <PuckCrescentHighlight />}
        <ChestIcon
          size={42}
          opened={completed}
          className={!unlocked && !completed ? 'opacity-65 grayscale-[35%]' : 'drop-shadow-xs'}
        />
        {completed && (
          <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#22C55E] text-white shadow-xs">
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          </span>
        )}
        {claimable && (
          <span className="font-display absolute -right-2 -top-2 inline-flex items-center gap-0.5 rounded-full border-2 border-white bg-[#0EA5E9] px-2 py-0.5 text-[10px] font-black text-white shadow-sm">
            +{node.gemsReward}
          </span>
        )}
      </button>
    );
  }

  // 2. Interactive Story Node (76x76 3D Jewel Violet/Gold Puck)
  if (node.kind === 'story') {
    const storyStyle: PuckStyle = {
      '--puck-depth': completed ? '#D97706' : '#6D28D9',
      background: completed
        ? 'linear-gradient(180deg, #FFE46B 0%, #FFC20A 58%, #F59E0B 100%)'
        : 'linear-gradient(180deg, #C084FC 0%, #9333EA 62%, #7C3AED 100%)',
    };

    return (
      <button
        type="button"
        onClick={onClick}
        style={storyStyle}
        className={`puck-3d relative flex h-[76px] w-[76px] items-center justify-center border-2 ${
          completed ? 'border-[#EAB308] text-[#5B3B00]' : 'border-[#7C3AED] text-white'
        }`}
        aria-label={node.title}
      >
        <PuckCrescentHighlight />
        <BookOpen className="h-7 w-7 drop-shadow-xs" />
        {completed && (
          <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#22C55E] text-white shadow-xs">
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          </span>
        )}
        <span className="font-display absolute -bottom-2 rounded-full border-2 border-white bg-[#7C3AED] px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white shadow-xs">
          Story
        </span>
      </button>
    );
  }

  // 3. Live AI Roleplay Checkpoint Node (76x76 3D Jewel Puck with bespoke SpeakMicIcon)
  if (node.kind === 'roleplay') {
    const roleplayStyle: PuckStyle = {
      '--puck-depth': completed ? '#D97706' : '#0284C7',
      background: completed
        ? 'linear-gradient(180deg, #FFF7C2 0%, #FFE066 60%, #FBBF24 100%)'
        : 'linear-gradient(180deg, #FFFFFF 0%, #E5F6FF 62%, #BAE6FD 100%)',
    };

    return (
      <button
        type="button"
        onClick={onClick}
        style={roleplayStyle}
        className={`puck-3d relative flex h-[76px] w-[76px] items-center justify-center border-2 ${
          completed ? 'border-[#EAB308]' : 'border-[#38BDF8]'
        }`}
        aria-label={node.title}
      >
        <PuckCrescentHighlight />
        <SpeakMicIcon size={38} className="drop-shadow-xs" />
        {completed && (
          <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#22C55E] text-white shadow-xs">
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          </span>
        )}
        <span className="font-display absolute -bottom-2 rounded-full border-2 border-white bg-[#0284C7] px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white shadow-xs">
          AI Call
        </span>
      </button>
    );
  }

  // 4. Jewel-Like Regular Lesson Node (76x76 8px-deep .puck-3d cylinder + concentric active halo)
  const isGoldCrowned = completed || isLegendaryUnit;
  const nodePalette = getLessonNodeGradient(unit.sectionId);

  const puckStyle: PuckStyle = isGoldCrowned
    ? {
        '--puck-depth': '#D97706',
        background: 'linear-gradient(180deg, #FFE670 0%, #FFC20A 58%, #F59E0B 100%)',
        borderColor: '#EAB308',
        color: '#FFFFFF',
      }
    : unlocked
      ? {
          '--puck-depth': nodePalette.bevel,
          background: nodePalette.background,
          borderColor: nodePalette.bevel,
          color: '#FFFFFF',
        }
      : {
          '--puck-depth': '#CBD5E1',
          background: 'linear-gradient(180deg, #F1F5F9 0%, #E2E8F0 100%)',
          borderColor: '#CBD5E1',
          color: '#94A3B8',
        };

  return (
    <div className="relative flex items-center justify-center">
      {isActive && (
        <>
          {/* Outer pulsing concentric sky-blue ring halo */}
          <span
            aria-hidden="true"
            className="animate-node-halo pointer-events-none absolute -inset-4 rounded-full border-[4px]"
            style={{
              borderColor: isLegendaryUnit ? '#F59E0B' : nodePalette.ringColor,
            }}
          />
          {/* Inner luminous ring halo */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 rounded-full border-[3px] opacity-45"
            style={{
              borderColor: isLegendaryUnit ? '#FBBF24' : '#7DD3FC',
            }}
          />
        </>
      )}
      <button
        type="button"
        onClick={onClick}
        style={puckStyle}
        className="puck-3d relative flex h-[76px] w-[76px] items-center justify-center border-2"
        aria-label={node.title}
      >
        {(unlocked || isGoldCrowned) && <PuckCrescentHighlight />}
        {isGoldCrowned ? (
          <CrownIcon size={36} className="drop-shadow-xs" />
        ) : unlocked ? (
          <Star className="h-8 w-8 fill-white text-white drop-shadow-xs" />
        ) : (
          <Lock className="h-6 w-6" />
        )}
        {isLegendaryUnit && (
          <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#9333EA] to-[#6B21A8] text-[10px] font-black text-white shadow">
            ★
          </span>
        )}
      </button>
    </div>
  );
}

function NodePopoverCard({
  node,
  unit,
  tutorName,
  unlocked,
  completed,
  completions,
  onStartLesson,
  onOpenStory,
  onStartRoleplay,
  onUnlockJump,
  onClose,
}: {
  node: PathNode;
  unit: CurriculumUnit;
  tutorName: string;
  unlocked: boolean;
  completed: boolean;
  completions: number;
  onStartLesson: () => void;
  onOpenStory: () => void;
  onStartRoleplay: () => void;
  onUnlockJump: () => void;
  onClose: () => void;
}) {
  const isRoleplay = node.kind === 'roleplay';
  const isStory = node.kind === 'story';
  const isChest = node.kind === 'chest';

  const accentColor = isStory
    ? '#8B5CF6'
    : isRoleplay
      ? '#0EA5E9'
      : unit.color;

  const previewWords =
    node.kind === 'lesson' ? node.taughtVocab.slice(0, 3) : [];

  return (
    <div className="animate-spring-pop relative z-30 mt-3 w-[308px] overflow-hidden rounded-3xl border border-[#E4EDF7] bg-white shadow-[0_22px_52px_-12px_rgba(15,35,66,0.22)]">
      {/* Top Colored Accent Strip */}
      <div className="h-1.5 w-full" style={{ backgroundColor: accentColor }} />

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                style={{
                  backgroundColor: isStory
                    ? '#F5EEFF'
                    : isRoleplay
                      ? '#E8F6FF'
                      : unit.softBg,
                  color: isStory
                    ? '#7C3AED'
                    : isRoleplay
                      ? '#0284C7'
                      : unit.darkColor,
                }}
              >
                {isStory
                  ? 'Interactive Story'
                  : isRoleplay
                    ? 'Live Voice Checkpoint'
                    : isChest
                      ? 'Bonus Chest'
                      : node.focusLabel || `Unit ${unit.unitNumber} · ${unit.stageLabel}`}
              </span>
              {node.kind === 'lesson' && node.focusLabel && (
                <span className="rounded-full bg-[#F4F8FD] px-2 py-0.5 text-[10px] font-bold text-[#5B6E87]">
                  Unit {unit.unitNumber} · {unit.stageLabel}
                </span>
              )}
            </div>
            <h3 className="font-display mt-1.5 text-base font-extrabold leading-snug text-[#0F2744]">
              {node.title}
            </h3>
            {'subtitle' in node && (
              <p className="mt-0.5 text-xs font-medium text-[#5B6E87]">
                {node.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F4F8FD] text-[#5B6E87] transition hover:text-[#0F2744]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {node.kind === 'lesson' && (
          <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between rounded-2xl bg-[#F6FAFE] px-3 py-2 text-[11px] font-bold text-[#5B6E87]">
              <span>{node.exercises.length} interactive challenges</span>
              <span className="font-extrabold text-[#B45309]">
                +{node.xpReward} XP · +{node.gemsReward} Gems
              </span>
            </div>

            {previewWords.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#6C819B]">
                  Words you&apos;ll practice:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {previewWords.map((item) => (
                    <span
                      key={item.word}
                      className="inline-flex max-w-full items-center gap-1 rounded-xl bg-[#EDF8FF] px-2.5 py-1 text-[11px] font-bold text-[#0284C7]"
                    >
                      <span className="truncate font-extrabold">{item.word}</span>
                      <span className="truncate font-medium text-[#3B698D]">
                        · {item.translation}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {unlocked ? (
              <button
                type="button"
                onClick={onStartLesson}
                className="btn-emerald flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm tracking-wide"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>
                  {completed
                    ? `Practice Again (${completions}x)`
                    : 'Start Lesson'}
                </span>
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-[#5B6E87]">
                  Complete earlier lessons first, or jump straight into this unit!
                </p>
                <button
                  type="button"
                  onClick={onUnlockJump}
                  className="btn-sky flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Unlock &amp; Jump Here</span>
                </button>
              </div>
            )}
          </div>
        )}

        {node.kind === 'story' && (
          <div className="mt-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#5B6E87]">
              <span>Tap any word for instant meaning</span>
              <span className="font-extrabold text-[#7C3AED]">
                +{node.xpReward} XP · +{node.gemsReward} Gems
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenStory}
              className="btn-violet flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm"
            >
              <BookOpen className="h-4 w-4" />
              <span>{completed ? 'Read Story Again' : 'Read Interactive Story'}</span>
            </button>
          </div>
        )}

        {node.kind === 'roleplay' && (
          <div className="mt-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#5B6E87]">
              <span>Live voice &amp; camera with {tutorName}</span>
              <span className="font-extrabold text-[#0284C7]">+{node.xpReward} XP</span>
            </div>
            <button
              type="button"
              onClick={onStartRoleplay}
              className="btn-sky flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm"
            >
              <SpeakMicIcon size={20} className="rounded-full bg-white/90 p-0.5" />
              <span>Launch Live Roleplay</span>
            </button>
          </div>
        )}

        {node.kind === 'chest' && (
          <p className="mt-2 text-xs font-medium text-[#5B6E87]">
            {completed
              ? 'You already opened this chest!'
              : `Complete the lesson right above to unlock +${node.gemsReward} bonus Gems!`}
          </p>
        )}
      </div>
    </div>
  );
}
