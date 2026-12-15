'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  Turtle,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  getLanguageMeta,
  type LanguageCode,
  type OpenLingoState,
} from '@/lib/contract';
import type {
  InteractiveStory,
  StageLabel,
  StoryDialogueLine,
  StoryQuestionStep,
  StoryWordGloss,
} from '@/lib/course-types';
import { getStoriesForLanguage, getStoryById } from '@/lib/curriculum';
import {
  playCorrectSound,
  playLessonCompleteSound,
  playPopSound,
  playWrongSound,
} from '@/lib/sounds';
import {
  detectVoiceGender,
  getPreferredVoiceGender,
  pickBestVoice,
  speakWithBestVoice,
} from '@/lib/voice-engine';
import { GemIcon, QuestsTrophyIcon } from './BrandIcons';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';
import { SceneIllustration, pickStorySceneTheme } from './SceneIllustration';

export interface StoriesViewProps {
  language: LanguageCode;
  initialStoryId?: string | null;
  state: OpenLingoState;
  onClearInitialStory?: () => void;
  onCompleteStory: (args: {
    storyId: string;
    language: LanguageCode;
    xpReward: number;
    gemsReward: number;
  }) => void;
  onSaveStoryVocab: (item: {
    word: string;
    translation: string;
    pronunciation: string;
    example: string;
  }) => void;
}

type StageFilter = 'All' | StageLabel;

const STAGE_FILTERS: StageFilter[] = [
  'All',
  'Beginner',
  'Everyday',
  'Conversational',
  'Confident',
];

const STAGE_BADGE_STYLES: Record<
  StageLabel,
  { bg: string; text: string; border: string }
> = {
  Beginner: { bg: '#E0F4FF', text: '#0369A1', border: '#BAE6FD' },
  Everyday: { bg: '#EAF2FF', text: '#1D4ED8', border: '#BFDBFE' },
  Conversational: { bg: '#FFF4E0', text: '#C46D00', border: '#FFD08A' },
  Confident: { bg: '#F6ECFF', text: '#8B35C9', border: '#DFB5FF' },
};

const CHARACTER_VOICE_PITCHES = [0.9, 1.18, 1.05, 0.95] as const;

const BONUS_ROUND_XP = 15;

const CONFETTI_PIECES = Array.from({ length: 22 }).map((_, i) => ({
  id: i,
  left: `${(i * 4.6) % 98}%`,
  delay: `${(i % 6) * 0.12}s`,
  color: ['#9370F5', '#29B6F6', '#06B6D4', '#FFC800', '#FF9600', '#FF4B4B'][
    i % 6
  ],
  size: i % 2 === 0 ? 10 : 8,
}));

interface TextSegment {
  text: string;
  gloss?: StoryWordGloss;
}

interface BonusPair {
  id: string;
  word: string;
  rom?: string;
  meaning: string;
}

/**
 * Speaks a story line or gloss with an optional character-specific pitch
 * and invokes onEnd once playback finishes (or falls back smoothly if speech is unavailable).
 */
function speakStorySpeech({
  text,
  language,
  pitch = 1.0,
  slow = false,
  onEnd,
}: {
  text: string;
  language: LanguageCode;
  pitch?: number;
  slow?: boolean;
  onEnd?: () => void;
}): () => void {
  let settled = false;
  let fallbackTimer: number | null = null;

  const finish = () => {
    if (settled) return;
    settled = true;
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    onEnd?.();
  };

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onEnd && typeof globalThis !== 'undefined') {
      const estimatedMs = Math.min(4800, Math.max(1500, text.length * 55));
      fallbackTimer = globalThis.setTimeout(finish, estimatedMs) as unknown as number;
    }
    return () => {
      settled = true;
      if (fallbackTimer !== null) globalThis.clearTimeout(fallbackTimer);
    };
  }

  try {
    const preferredGender = getPreferredVoiceGender();
    const bestVoice = pickBestVoice(language, preferredGender);
    const explicitGenderMatch = bestVoice
      ? detectVoiceGender(bestVoice.name) === preferredGender
      : false;
    const adjustedPitch = explicitGenderMatch
      ? pitch
      : Math.max(
          0.75,
          Math.min(1.28, pitch + (preferredGender === 'male' ? -0.12 : 0.04))
        );

    if (onEnd) {
      // Safety net in case a browser speech engine drops the onend event
      const maxWaitMs = Math.min(11000, Math.max(2600, text.length * 115));
      fallbackTimer = window.setTimeout(finish, maxWaitMs);
    }

    speakWithBestVoice(text, language, {
      slow,
      pitch: adjustedPitch,
      gender: preferredGender,
      onEnd: onEnd ? finish : undefined,
    });
  } catch {
    if (onEnd) {
      fallbackTimer = window.setTimeout(finish, 1800);
    }
  }

  return () => {
    settled = true;
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
  };
}

function cancelStorySpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cleanup error
    }
  }
}

/**
 * Builds a deterministic pitch assignment per unique speaker name in a story
 * so every character sounds distinct while reading.
 */
function buildSpeakerPitchMap(story: InteractiveStory | null): Record<string, number> {
  if (!story) return {};
  const map: Record<string, number> = {};
  let index = 0;
  for (const step of story.steps) {
    if (step.type === 'dialogue' && step.speaker) {
      const key = step.speaker.trim().toLowerCase();
      if (!(key in map)) {
        map[key] =
          CHARACTER_VOICE_PITCHES[index % CHARACTER_VOICE_PITCHES.length];
        index += 1;
      }
    }
  }
  return map;
}

/**
 * Extracts 4 unique vocabulary pairs straight from a story's word glosses
 * for the end-of-story matching bonus round.
 */
function extractBonusPairs(story: InteractiveStory): BonusPair[] {
  const seenWords = new Set<string>();
  const seenMeanings = new Set<string>();
  const candidates: BonusPair[] = [];

  for (const step of story.steps) {
    if (step.type === 'question') continue;
    for (const g of step.glosses) {
      const cleanWord = g.word.trim();
      const cleanMeaning = g.meaning.trim();
      const wordKey = cleanWord.toLowerCase();
      const meaningKey = cleanMeaning.toLowerCase();
      if (
        !cleanWord ||
        !cleanMeaning ||
        seenWords.has(wordKey) ||
        seenMeanings.has(meaningKey)
      ) {
        continue;
      }
      seenWords.add(wordKey);
      seenMeanings.add(meaningKey);
      candidates.push({
        id: `${story.id}-pair-${candidates.length}`,
        word: cleanWord,
        rom: g.rom,
        meaning: cleanMeaning,
      });
    }
  }

  if (candidates.length <= 4) return candidates;

  // Spread selections across the whole story so learners review start, middle & end
  const picked: BonusPair[] = [];
  const stepSize = Math.max(1, Math.floor(candidates.length / 4));
  for (let i = 0; i < candidates.length && picked.length < 4; i += stepSize) {
    picked.push(candidates[i]);
  }
  for (const item of candidates) {
    if (picked.length >= 4) break;
    if (!picked.some((p) => p.id === item.id)) {
      picked.push(item);
    }
  }
  return picked.slice(0, 4);
}

function deterministicShuffle<T>(items: T[], seedText: string): T[] {
  const copy = [...items];
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  seed = Math.abs(seed) || 17;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    const j = seed % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Splits a dialogue/narration string into plain text and clickable gloss segments,
 * matching longest glosses first (case-insensitive) without breaking native scripts.
 */
function segmentLineWithGlosses(
  text: string,
  glosses: StoryWordGloss[]
): { segments: TextSegment[]; unmatchedGlosses: StoryWordGloss[] } {
  if (!glosses || glosses.length === 0) {
    return { segments: [{ text }], unmatchedGlosses: [] };
  }

  const sorted = [...glosses]
    .filter((g) => g.word.trim().length > 0)
    .sort((a, b) => b.word.length - a.word.length);

  const lowerText = text.toLowerCase();
  const ranges: { start: number; end: number; gloss: StoryWordGloss }[] = [];
  const matchedWords = new Set<string>();

  for (const gloss of sorted) {
    const rawNeedle = gloss.word.trim().toLowerCase();
    if (!rawNeedle) continue;
    const strippedNeedle = rawNeedle
      .replace(/^[¡¿"'«»(\[]+|[?!.,;:"'»)\]]+$/g, '')
      .trim();
    const candidates =
      strippedNeedle && strippedNeedle !== rawNeedle
        ? [rawNeedle, strippedNeedle]
        : [rawNeedle];

    let didMatch = false;
    for (const needle of candidates) {
      let searchFrom = 0;
      while (searchFrom < lowerText.length) {
        const idx = lowerText.indexOf(needle, searchFrom);
        if (idx === -1) break;
        const end = idx + needle.length;
        const overlaps = ranges.some((r) => idx < r.end && end > r.start);
        if (!overlaps) {
          ranges.push({ start: idx, end, gloss });
          matchedWords.add(rawNeedle);
          didMatch = true;
          break;
        }
        searchFrom = idx + 1;
      }
      if (didMatch) break;
    }
  }

  ranges.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const r of ranges) {
    if (r.start > cursor) {
      segments.push({ text: text.slice(cursor, r.start) });
    }
    segments.push({ text: text.slice(r.start, r.end), gloss: r.gloss });
    cursor = r.end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  const unmatchedGlosses = glosses.filter(
    (g) => !matchedWords.has(g.word.trim().toLowerCase())
  );

  return { segments, unmatchedGlosses };
}

export function StoriesView({
  language,
  initialStoryId,
  state,
  onClearInitialStory,
  onCompleteStory,
  onSaveStoryVocab,
}: StoriesViewProps) {
  const soundEnabled = state.settings.soundEnabled;
  const langMeta = getLanguageMeta(language);

  // Order stories cleanly by unit progression (Unit 2 -> 3 -> 4 -> 6 -> 7 -> 8 -> 10 -> 12)
  const stories = useMemo(
    () =>
      [...getStoriesForLanguage(language)].sort(
        (a, b) => a.unitNumber - b.unitNumber
      ),
    [language]
  );

  const completedSet = useMemo(
    () => new Set(state.completedStories ?? []),
    [state.completedStories]
  );

  const [stageFilter, setStageFilter] = useState<StageFilter>('All');
  const [activeStory, setActiveStory] = useState<InteractiveStory | null>(null);
  const [revealedCount, setRevealedCount] = useState(1);
  const [showTranslations, setShowTranslations] = useState(false);

  // Auto-Play Cinema Mode
  const [autoPlay, setAutoPlay] = useState(false);
  const [cinemaKick, setCinemaKick] = useState(0);

  // Active inline gloss popover (scoped to stepId + word)
  const [activeGloss, setActiveGloss] = useState<{
    stepId: string;
    gloss: StoryWordGloss;
    example: string;
  } | null>(null);
  const [savedGlossKeys, setSavedGlossKeys] = useState<Record<string, boolean>>(
    {}
  );

  // Question checkpoint state per stepId
  const [answeredQuestions, setAnsweredQuestions] = useState<
    Record<string, { selectedId: string; correct: boolean }>
  >({});

  // End-of-story "Match the Story Words" Bonus Round state
  const [bonusRoundStory, setBonusRoundStory] =
    useState<InteractiveStory | null>(null);

  // Completed celebration screen
  const [completedStoryResult, setCompletedStoryResult] = useState<{
    story: InteractiveStory;
    wordsSavedCount: number;
    bonusXpEarned: number;
  } | null>(null);

  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const speakerPitchMap = useMemo(
    () => buildSpeakerPitchMap(activeStory),
    [activeStory]
  );

  const getPitchForLine = useCallback(
    (line: StoryDialogueLine): number => {
      if (line.type === 'narration' || !line.speaker) return 1.0;
      const key = line.speaker.trim().toLowerCase();
      return speakerPitchMap[key] ?? 1.05;
    },
    [speakerPitchMap]
  );

  const openStory = useCallback(
    (story: InteractiveStory) => {
      cancelStorySpeech();
      playPopSound(soundEnabled);
      setActiveStory(story);
      setRevealedCount(1);
      setAutoPlay(false);
      setActiveGloss(null);
      setAnsweredQuestions({});
      setBonusRoundStory(null);
      setCompletedStoryResult(null);
      setSavedGlossKeys({});
    },
    [soundEnabled]
  );

  // Honor initialStoryId passed from LearnPathView Story Node
  useEffect(() => {
    if (!initialStoryId) return;
    const found = getStoryById(initialStoryId);
    if (found) {
      cancelStorySpeech();
      setActiveStory(found);
      setRevealedCount(1);
      setAutoPlay(false);
      setActiveGloss(null);
      setAnsweredQuestions({});
      setBonusRoundStory(null);
      setCompletedStoryResult(null);
      setSavedGlossKeys({});
    }
  }, [initialStoryId]);

  // If language changes while in library, close any mismatched story unless initialStoryId matches
  useEffect(() => {
    if (activeStory && activeStory.language !== language && !initialStoryId) {
      cancelStorySpeech();
      setActiveStory(null);
      setAutoPlay(false);
      setBonusRoundStory(null);
      setCompletedStoryResult(null);
    }
  }, [language, activeStory, initialStoryId]);

  // Stop speech on unmount
  useEffect(() => {
    return () => cancelStorySpeech();
  }, []);

  // Auto-speak each newly revealed line (with distinct character pitch)
  // and advance automatically when Auto-Play Cinema Mode is active.
  useEffect(() => {
    if (!activeStory || bonusRoundStory || completedStoryResult) return;

    const latestStep = activeStory.steps[revealedCount - 1];
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });

    if (!latestStep) return;

    // Always pause Auto-Play automatically when a Comprehension Checkpoint appears
    if (latestStep.type === 'question') {
      if (autoPlay) setAutoPlay(false);
      return;
    }

    let cancelSpeech: (() => void) | null = null;
    let advanceTimer: number | null = null;

    const startTimer = window.setTimeout(() => {
      const pitch = getPitchForLine(latestStep);
      cancelSpeech = speakStorySpeech({
        text: latestStep.text,
        language: activeStory.language,
        pitch,
        slow: false,
        onEnd: autoPlay
          ? () => {
              const hasMoreSteps = revealedCount < activeStory.steps.length;
              if (!hasMoreSteps) {
                setAutoPlay(false);
                return;
              }
              advanceTimer = window.setTimeout(() => {
                setActiveGloss(null);
                setRevealedCount((n) =>
                  Math.min(activeStory.steps.length, n + 1)
                );
              }, 650);
            }
          : undefined,
      });
    }, 180);

    return () => {
      window.clearTimeout(startTimer);
      if (advanceTimer !== null) window.clearTimeout(advanceTimer);
      cancelSpeech?.();
    };
  }, [
    activeStory,
    revealedCount,
    autoPlay,
    cinemaKick,
    bonusRoundStory,
    completedStoryResult,
    getPitchForLine,
  ]);

  const finishStoryAndReward = useCallback(
    (story: InteractiveStory, bonusXp: number) => {
      cancelStorySpeech();
      setAutoPlay(false);
      setBonusRoundStory(null);
      playLessonCompleteSound(soundEnabled);
      onCompleteStory({
        storyId: story.id,
        language: story.language,
        xpReward: story.xpReward + bonusXp,
        gemsReward: story.gemsReward,
      });
      setCompletedStoryResult({
        story,
        wordsSavedCount: Object.keys(savedGlossKeys).length,
        bonusXpEarned: bonusXp,
      });
    },
    [onCompleteStory, savedGlossKeys, soundEnabled]
  );

  const handleExitToLibrary = () => {
    cancelStorySpeech();
    playPopSound(soundEnabled);
    setActiveStory(null);
    setAutoPlay(false);
    setBonusRoundStory(null);
    setCompletedStoryResult(null);
    setActiveGloss(null);
    onClearInitialStory?.();
  };

  const handleSaveGloss = (gloss: StoryWordGloss, example: string) => {
    const key = gloss.word.trim().toLowerCase();
    if (savedGlossKeys[key]) return;
    playCorrectSound(soundEnabled);
    setSavedGlossKeys((prev) => ({ ...prev, [key]: true }));
    onSaveStoryVocab({
      word: gloss.word,
      translation: gloss.meaning,
      pronunciation: gloss.rom || '',
      example,
    });
  };

  // ==================== STORY COMPLETE CELEBRATION ====================
  if (completedStoryResult) {
    const { story, wordsSavedCount, bonusXpEarned } = completedStoryResult;
    const totalXp = story.xpReward + bonusXpEarned;
    const currentIdx = stories.findIndex((s) => s.id === story.id);
    const nextStory =
      currentIdx >= 0 && currentIdx + 1 < stories.length
        ? stories[currentIdx + 1]
        : null;

    return (
      <div className="relative mx-auto max-w-xl py-4">
        <div className="pointer-events-none fixed inset-x-0 top-0 z-10 overflow-hidden">
          {CONFETTI_PIECES.map((c) => (
            <span
              key={c.id}
              className="animate-confetti absolute top-0 rounded-sm"
              style={{
                left: c.left,
                animationDelay: c.delay,
                backgroundColor: c.color,
                width: `${c.size}px`,
                height: `${c.size * 1.4}px`,
              }}
            />
          ))}
        </div>

        <div className="card-tactile animate-slide-in relative z-20 overflow-hidden bg-white text-center">
          <div className="relative h-32 w-full overflow-hidden">
            <SceneIllustration
              theme={pickStorySceneTheme(story.id, story.title)}
              className="h-full w-full"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-white via-white/30 to-transparent" />
          </div>

          <div className="-mt-12 p-6 pt-0 sm:p-8 sm:pt-0">
            <div className="flex justify-center">
              <Mascot
                mood="celebrating"
                accessory="glasses"
                size={120}
                className="animate-orb-float drop-shadow-sm"
              />
            </div>

            <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#F5F3FF] px-3.5 py-1 text-xs font-extrabold text-[#7C3AED] ring-1 ring-[#DDD6FE]">
              <CountryFlag code={story.language} size="xs" />
              <span>
                {story.stageLabel} Story · Unit {story.unitNumber}
              </span>
            </div>

            <h1 className="font-display mt-3 text-3xl font-black tracking-tight text-[#15263E]">
              Story Complete!
            </h1>
            <p className="mt-1 text-sm font-medium text-[#52657E]">
              You finished &ldquo;{story.title}&rdquo; ({story.nativeTitle})
              {wordsSavedCount > 0
                ? ` and saved ${wordsSavedCount} new flashcard${wordsSavedCount === 1 ? '' : 's'}!`
                : '!'}
            </p>

            {bonusXpEarned > 0 && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#E5F6FF] px-3.5 py-1 text-xs font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD]">
                <QuestsTrophyIcon size={16} />
                <span>Includes +{bonusXpEarned} Bonus XP from Word Match!</span>
              </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3.5">
              <div className="rounded-2xl border-2 border-[#FDE68A] bg-[#FFFDF2] p-4 shadow-[0_2px_0_#FDE68A]">
                <div className="font-display text-[11px] font-extrabold uppercase tracking-wider text-[#9A5B00]">
                  XP Earned
                </div>
                <div className="mt-1 flex items-center justify-center gap-1.5">
                  <Zap className="h-5 w-5 fill-[#FFC800] text-[#FF9600]" />
                  <span className="font-display text-2xl font-black text-[#9A5B00]">
                    +{totalXp}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border-2 border-[#BAE6FD] bg-[#F0F9FF] p-4 shadow-[0_2px_0_#BAE6FD]">
                <div className="font-display text-[11px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                  Gems Won
                </div>
                <div className="mt-1 flex items-center justify-center gap-1.5">
                  <GemIcon size={22} />
                  <span className="font-display text-2xl font-black text-[#0284C7]">
                    +{story.gemsReward}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleExitToLibrary}
                className="btn-white flex-1 rounded-2xl py-3.5 text-sm"
              >
                Back to Stories
              </button>
              {nextStory && (
                <button
                  type="button"
                  onClick={() => openStory(nextStory)}
                  className="btn-emerald inline-flex flex-1 items-center justify-center gap-2 rounded-2xl py-3.5 text-sm"
                >
                  <span>Next: {nextStory.title}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== END-OF-STORY BONUS WORD MATCH ====================
  if (bonusRoundStory) {
    return (
      <StoryWordMatchBonus
        story={bonusRoundStory}
        soundEnabled={soundEnabled}
        onCompleteBonus={() =>
          finishStoryAndReward(bonusRoundStory, BONUS_ROUND_XP)
        }
        onSkip={() => finishStoryAndReward(bonusRoundStory, 0)}
      />
    );
  }

  // ==================== INTERACTIVE STORY PLAYER ====================
  if (activeStory) {
    const visibleSteps = activeStory.steps.slice(0, revealedCount);
    const latestStep = visibleSteps[visibleSteps.length - 1];
    const isFinalStep = revealedCount >= activeStory.steps.length;

    // Lock Continue while latest step is an unanswered/incorrect comprehension checkpoint
    const checkpointLocked =
      latestStep?.type === 'question' &&
      !answeredQuestions[latestStep.id]?.correct;

    const progressPct = Math.round(
      (revealedCount / Math.max(1, activeStory.steps.length)) * 100
    );

    const handleContinueStory = () => {
      if (checkpointLocked) return;
      if (isFinalStep) {
        cancelStorySpeech();
        setAutoPlay(false);
        const bonusPairs = extractBonusPairs(activeStory);
        if (bonusPairs.length >= 4) {
          playPopSound(soundEnabled);
          setBonusRoundStory(activeStory);
        } else {
          finishStoryAndReward(activeStory, 0);
        }
        return;
      }
      playPopSound(soundEnabled);
      setActiveGloss(null);
      setRevealedCount((n) => Math.min(activeStory.steps.length, n + 1));
    };

    const handleToggleAutoPlay = () => {
      playPopSound(soundEnabled);
      if (autoPlay) {
        setAutoPlay(false);
        cancelStorySpeech();
        return;
      }
      // If currently sitting on an answered checkpoint, step forward right away into Auto-Play
      if (latestStep?.type === 'question') {
        if (checkpointLocked) return;
        if (!isFinalStep) {
          setAutoPlay(true);
          setActiveGloss(null);
          setRevealedCount((n) => Math.min(activeStory.steps.length, n + 1));
        }
        return;
      }
      setAutoPlay(true);
      setCinemaKick((k) => k + 1);
    };

    const handleAnswerCheckpoint = (
      step: StoryQuestionStep,
      optionId: string
    ) => {
      const correct = optionId === step.correctOptionId;
      if (correct) {
        playCorrectSound(soundEnabled);
      } else {
        playWrongSound(soundEnabled);
      }
      setAnsweredQuestions((prev) => ({
        ...prev,
        [step.id]: { selectedId: optionId, correct },
      }));
    };

    const storyTheme = pickStorySceneTheme(activeStory.id, activeStory.title);
    const stageBadge = STAGE_BADGE_STYLES[activeStory.stageLabel];

    return (
      <div className="mx-auto flex max-w-2xl flex-col space-y-5 pb-6">
        {/* Sticky Frosted Glass Story Player Header */}
        <div className="glass-bar sticky top-2 z-20 flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 shadow-[0_6px_22px_-8px_rgba(15,35,66,0.10)] sm:gap-3 sm:px-4">
          <button
            type="button"
            onClick={handleExitToLibrary}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E4EDF7] bg-white text-[#5B6E87] transition hover:border-[#BAE6FD] hover:text-[#0F2744]"
            aria-label="Back to stories library"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="flex flex-1 flex-col gap-1">
            <div className="flex items-center justify-between text-[10px] font-extrabold text-[#5B6E87]">
              <span>
                Step {revealedCount} of {activeStory.steps.length}
              </span>
              <span className="text-[#7C3AED]">{progressPct}% read</span>
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#E8F1FA]">
              <div
                className={`${progressPct < 100 ? 'progress-shimmer' : ''} relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#A78BFA] to-[#7C3AED] transition-all duration-500 ease-out`}
                style={{ width: `${Math.max(8, progressPct)}%` }}
              />
            </div>
          </div>

          {/* Auto-Play Cinema Mode Toggle */}
          <button
            type="button"
            disabled={checkpointLocked && !autoPlay}
            onClick={handleToggleAutoPlay}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
              autoPlay
                ? 'border-[#C4B5FD] bg-[#F5F3FF] text-[#7C3AED]'
                : checkpointLocked
                  ? 'cursor-not-allowed border-[#E4EDF7] bg-[#F5F7FA] text-[#9BB0C5]'
                  : 'border-[#E4EDF7] bg-white text-[#5B6E87] hover:border-[#C4B5FD] hover:text-[#7C3AED]'
            }`}
            title={
              autoPlay
                ? 'Pause Auto-Play Cinema Mode'
                : 'Auto-Play story lines hands-free (pauses at questions)'
            }
          >
            {autoPlay ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span className="hidden sm:inline">
              {autoPlay ? 'Playing' : 'Auto-Play'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playPopSound(soundEnabled);
              setShowTranslations((v) => !v);
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
              showTranslations
                ? 'border-[#BAE6FD] bg-[#E8F6FF] text-[#0284C7]'
                : 'border-[#E4EDF7] bg-white text-[#5B6E87] hover:text-[#0F2744]'
            }`}
            title="Toggle English translations"
          >
            {showTranslations ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Translations</span>
          </button>
        </div>

        {/* Illustrated Story Title Banner Card */}
        <div className="card-tactile overflow-hidden bg-white">
          <div className="relative h-36 w-full overflow-hidden sm:h-40">
            <SceneIllustration theme={storyTheme} className="h-full w-full" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white via-white/25 to-transparent" />
            <div className="absolute left-3.5 top-3 flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold shadow-xs"
                style={{
                  backgroundColor: stageBadge.bg,
                  color: stageBadge.text,
                  borderColor: stageBadge.border,
                }}
              >
                {activeStory.stageLabel}
              </span>
              <span className="rounded-full bg-[#0F2744]/55 px-2.5 py-0.5 text-[11px] font-extrabold text-white backdrop-blur-sm">
                Unit {activeStory.unitNumber}
              </span>
            </div>
            {autoPlay && (
              <div className="absolute right-3.5 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#7C3AED] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#FFE169]" />
                Cinema Mode
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CountryFlag code={activeStory.language} size="sm" />
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5B6E87]">
                  <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
                  Tap any underlined word to hear it &amp; save a flashcard!
                </span>
              </div>
            </div>
            <h1 className="font-display mt-2.5 text-2xl font-black tracking-tight text-[#0F2744]">
              {activeStory.title}
            </h1>
            <p className="text-sm font-bold text-[#7C3AED]">
              {activeStory.nativeTitle}
            </p>
          </div>
        </div>

        {/* Progressive Transcript Feed */}
        <div className="space-y-4">
          {visibleSteps.map((step) => {
            if (step.type === 'question') {
              const answerState = answeredQuestions[step.id];
              return (
                <div
                  key={step.id}
                  className="card-tactile animate-spring-pop !border-[#DDD6FE] bg-white p-5 sm:p-6"
                >
                  <div className="flex items-center gap-3">
                    <Mascot
                      mood={
                        answerState?.correct
                          ? 'celebrating'
                          : answerState && !answerState.correct
                            ? 'oops'
                            : 'thinking'
                      }
                      accessory="glasses"
                      size={56}
                    />
                    <div>
                      <span className="rounded-full bg-[#F5F3FF] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                        Story Checkpoint
                      </span>
                      <h3 className="font-display mt-1 text-base font-black text-[#0F2744] sm:text-lg">
                        {step.question}
                      </h3>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-2.5">
                    {step.options.map((opt) => {
                      const isPicked = answerState?.selectedId === opt.id;
                      const isCorrectOpt = opt.id === step.correctOptionId;
                      const showRight = answerState?.correct && isCorrectOpt;
                      const showWrong = isPicked && !isCorrectOpt;

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(answerState?.correct)}
                          onClick={() => handleAnswerCheckpoint(step, opt.id)}
                          className={`flex items-center justify-between gap-3 rounded-2xl border-2 border-b-4 px-4 py-3 text-left text-sm font-extrabold transition active:translate-y-0.5 ${
                            showRight
                              ? 'border-[#22C55E] bg-[#ECFDF5] text-[#15803D]'
                              : showWrong
                                ? 'border-[#F03E3E] bg-[#FFF1F2] text-[#E11D48]'
                                : 'border-[#DCE8F5] bg-[#F7FAFE] text-[#0F2744] hover:border-[#C4B5FD] hover:bg-[#F5F3FF]/60'
                          }`}
                        >
                          <span>{opt.text}</span>
                          {showRight && (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#22C55E]" />
                          )}
                          {showWrong && (
                            <XCircle className="h-5 w-5 shrink-0 text-[#F03E3E]" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {answerState && (
                    <div
                      className={`mt-3 rounded-2xl border px-4 py-2.5 text-xs font-bold ${
                        answerState.correct
                          ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                          : 'border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]'
                      }`}
                    >
                      {answerState.correct
                        ? `Spot on! ${step.explanation}`
                        : 'Not quite—check the dialogue above and try another option!'}
                    </div>
                  )}
                </div>
              );
            }

            // Narration or Dialogue Line with distinct character voice pitch
            const linePitch = getPitchForLine(step);
            return (
              <StoryLineBubble
                key={step.id}
                line={step}
                storyLang={activeStory.language}
                voicePitch={linePitch}
                showTranslation={showTranslations}
                activeGloss={
                  activeGloss?.stepId === step.id ? activeGloss.gloss : null
                }
                savedGlossKeys={savedGlossKeys}
                onSelectGloss={(gloss) => {
                  playPopSound(soundEnabled);
                  speakStorySpeech({
                    text: gloss.word,
                    language: activeStory.language,
                    pitch: linePitch,
                    slow: false,
                  });
                  setActiveGloss((prev) =>
                    prev?.stepId === step.id && prev.gloss.word === gloss.word
                      ? null
                      : { stepId: step.id, gloss, example: step.text }
                  );
                }}
                onCloseGloss={() => setActiveGloss(null)}
                onSaveGloss={(gloss) => handleSaveGloss(gloss, step.text)}
              />
            );
          })}
          <div ref={feedEndRef} />
        </div>

        {/* Floating Frosted Glass Continue Bar */}
        <div className="sticky bottom-20 z-20 mt-4 lg:bottom-4">
          <div className="glass-bar rounded-[24px] border p-2.5 shadow-[0_12px_32px_-8px_rgba(15,35,66,0.14)]">
            <button
              type="button"
              disabled={checkpointLocked}
              onClick={handleContinueStory}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm uppercase tracking-wider sm:text-base ${
                checkpointLocked
                  ? 'font-display cursor-not-allowed border border-[#E4EDF7] bg-[#EEF4FB] font-black text-[#8699B0]'
                  : 'btn-emerald'
              }`}
            >
              <span>
                {checkpointLocked
                  ? 'Answer the Checkpoint Above to Continue'
                  : isFinalStep
                    ? `Finish Story & Bonus Match (+${activeStory.xpReward} XP)`
                    : 'Continue'}
              </span>
              {!checkpointLocked && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== ILLUSTRATED STORIES LIBRARY VIEW ====================
  const completedInLang = stories.filter((s) => completedSet.has(s.id)).length;
  const filteredStories =
    stageFilter === 'All'
      ? stories
      : stories.filter((s) => s.stageLabel === stageFilter);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Library Hero Banner */}
      <section className="card-tactile bg-hero-dots bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <div className="shrink-0">
              <CountryFlag code={language} size="lg" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-black tracking-tight text-[#15263E] sm:text-2xl">
                  {langMeta.name} Stories
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EEFF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#6D28D9] ring-1 ring-[#DDD6FE]">
                  <QuestsTrophyIcon size={14} />
                  {completedInLang}/{stories.length} Completed
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#52657E]">
                Illustrated mini-stories with distinct character voices,
                Auto-Play cinema mode, and tap-any-word flashcards.
              </p>
            </div>
          </div>
          <Mascot
            mood="happy"
            accessory="glasses"
            size={68}
            className="hidden shrink-0 sm:block"
          />
        </div>
      </section>

      {/* Apple-Style Segmented Stage Filter Bar */}
      <div
        className="segmented-track flex items-center gap-1 overflow-x-auto sm:inline-flex"
        role="tablist"
        aria-label="Filter stories by stage"
      >
        {STAGE_FILTERS.map((filter) => {
          const isActive = stageFilter === filter;
          const count =
            filter === 'All'
              ? stories.length
              : stories.filter((s) => s.stageLabel === filter).length;
          return (
            <button
              key={filter}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                playPopSound(soundEnabled);
                setStageFilter(filter);
              }}
              className={`font-display inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs transition-all duration-150 active:scale-[0.98] ${
                isActive
                  ? 'segmented-pill-active font-extrabold'
                  : 'font-bold text-[#5B6E87] hover:text-[#0F2744]'
              }`}
            >
              <span>{filter}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  isActive
                    ? 'bg-[#E8F6FF] text-[#0284C7]'
                    : 'bg-white/70 text-[#7C92AA]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Editorial Magazine-Grade Story Cards Grid */}
      <div className="grid gap-5 sm:grid-cols-2">
        {filteredStories.map((story) => {
          const isDone = completedSet.has(story.id);
          const theme = pickStorySceneTheme(story.id, story.title);
          const badge = STAGE_BADGE_STYLES[story.stageLabel];

          return (
            <article
              key={story.id}
              className="card-tactile-interactive flex flex-col justify-between overflow-hidden bg-white"
            >
              {/* Full-Bleed Scene Header Banner with Subtle Bottom Fade */}
              <div className="relative h-36 w-full overflow-hidden">
                <SceneIllustration theme={theme} className="h-full w-full" />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/25 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white via-white/30 to-transparent" />

                <div className="absolute left-3.5 top-3 flex items-center gap-1.5">
                  <span
                    className="rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold shadow-xs"
                    style={{
                      backgroundColor: badge.bg,
                      color: badge.text,
                      borderColor: badge.border,
                    }}
                  >
                    {story.stageLabel}
                  </span>
                  <span className="rounded-full bg-[#0F2744]/55 px-2.5 py-0.5 text-[11px] font-extrabold text-white backdrop-blur-sm">
                    Unit {story.unitNumber}
                  </span>
                </div>

                {isDone && (
                  <span className="absolute right-3.5 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-extrabold text-[#15803D] shadow-xs">
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                    Read
                  </span>
                )}
              </div>

              {/* Editorial Card Body */}
              <div className="flex flex-1 flex-col justify-between p-5 pt-2">
                <div>
                  <h2 className="font-display text-lg font-black tracking-tight text-[#0F2744]">
                    {story.title}
                  </h2>
                  <p className="text-xs font-bold text-[#7C3AED]">
                    {story.nativeTitle}
                  </p>
                  <p className="mt-2 text-xs font-medium leading-relaxed text-[#5B6E87]">
                    {story.subtitle}
                  </p>
                </div>

                <div className="mt-4 space-y-3.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#52657E]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F6FB] px-2.5 py-1">
                      <Clock className="h-3.5 w-3.5 text-[#14A8F0]" />
                      {story.estimatedMinutes} min
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8DC] px-2.5 py-1 text-[#9A5B00]">
                      <Zap className="h-3.5 w-3.5 fill-[#FFC800] text-[#FF9600]" />
                      +{story.xpReward} XP
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F6FF] px-2.5 py-1 text-[#0284C7]">
                      <GemIcon size={14} />+{story.gemsReward}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openStory(story)}
                    className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm ${
                      isDone ? 'btn-sky' : 'btn-emerald'
                    }`}
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>{isDone ? 'Read Again' : 'Start Story'}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function StoryWordMatchBonus({
  story,
  soundEnabled,
  onCompleteBonus,
  onSkip,
}: {
  story: InteractiveStory;
  soundEnabled: boolean;
  onCompleteBonus: () => void;
  onSkip: () => void;
}) {
  const pairs = useMemo(() => extractBonusPairs(story), [story]);
  const shuffledMeanings = useMemo(
    () => deterministicShuffle(pairs, `${story.id}-meanings`),
    [pairs, story.id]
  );

  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [selectedMeaningId, setSelectedMeaningId] = useState<string | null>(
    null
  );
  const [matchedIds, setMatchedIds] = useState<Record<string, boolean>>({});
  const [mismatchPair, setMismatchPair] = useState<{
    wordId: string;
    meaningId: string;
  } | null>(null);

  const matchedCount = Object.keys(matchedIds).length;
  const allMatched = matchedCount >= pairs.length && pairs.length > 0;

  useEffect(() => {
    if (!allMatched) return;
    const t = window.setTimeout(() => {
      onCompleteBonus();
    }, 750);
    return () => window.clearTimeout(t);
  }, [allMatched, onCompleteBonus]);

  const tryMatch = (wordId: string | null, meaningId: string | null) => {
    if (!wordId || !meaningId) return;
    if (wordId === meaningId) {
      playCorrectSound(soundEnabled);
      setMatchedIds((prev) => ({ ...prev, [wordId]: true }));
      setSelectedWordId(null);
      setSelectedMeaningId(null);
      setMismatchPair(null);
    } else {
      playWrongSound(soundEnabled);
      setMismatchPair({ wordId, meaningId });
      window.setTimeout(() => {
        setSelectedWordId(null);
        setSelectedMeaningId(null);
        setMismatchPair(null);
      }, 480);
    }
  };

  const handlePickWord = (pair: BonusPair) => {
    if (matchedIds[pair.id] || mismatchPair) return;
    playPopSound(soundEnabled);
    speakStorySpeech({
      text: pair.word,
      language: story.language,
      pitch: 1.02,
      slow: false,
    });
    if (selectedWordId === pair.id) {
      setSelectedWordId(null);
      return;
    }
    setSelectedWordId(pair.id);
    tryMatch(pair.id, selectedMeaningId);
  };

  const handlePickMeaning = (pair: BonusPair) => {
    if (matchedIds[pair.id] || mismatchPair) return;
    playPopSound(soundEnabled);
    if (selectedMeaningId === pair.id) {
      setSelectedMeaningId(null);
      return;
    }
    setSelectedMeaningId(pair.id);
    tryMatch(selectedWordId, pair.id);
  };

  return (
    <div className="mx-auto max-w-2xl py-2">
      <div className="animate-slide-in rounded-3xl border-2 border-[#CE82FF] border-b-4 bg-white p-5 sm:p-7">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Mascot
              mood={allMatched ? 'celebrating' : 'happy'}
              accessory="glasses"
              size={64}
            />
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7DC] px-2.5 py-0.5 text-[11px] font-black text-[#B78103]">
                <Zap className="h-3.5 w-3.5 fill-[#FFC800] text-[#FF9600]" />
                <span>Bonus Round · +{BONUS_ROUND_XP} Bonus XP</span>
              </div>
              <h2 className="font-display mt-1 text-xl font-black text-[#172B4D] sm:text-2xl">
                Match the Story Words
              </h2>
              <p className="text-xs font-bold text-[#566B82]">
                Pair 4 words from &ldquo;{story.title}&rdquo; to lock them in!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-[#DCE8F5] bg-[#F6FAFF] px-3.5 py-2 text-xs font-black text-[#566B82] transition hover:border-[#BFD7EF] hover:text-[#172B4D]"
          >
            <span>Skip to Reward</span>
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Progress Counter */}
        <div className="mt-4 flex items-center justify-between text-xs font-black text-[#8B35C9]">
          <span>
            {matchedCount} of {pairs.length} pairs matched
          </span>
          {allMatched && (
            <span className="inline-flex items-center gap-1 text-[#15803D]">
              <CheckCircle2 className="h-4 w-4" />+{BONUS_ROUND_XP} Bonus XP
              Unlocked!
            </span>
          )}
        </div>

        {/* 2-Column Interactive Matching Board */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          {/* Left Column: Target Language Words */}
          <div className="space-y-2.5">
            {pairs.map((pair) => {
              const isMatched = Boolean(matchedIds[pair.id]);
              const isSelected = selectedWordId === pair.id;
              const isWrong = mismatchPair?.wordId === pair.id;

              return (
                <button
                  key={pair.id}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handlePickWord(pair)}
                  className={`flex w-full flex-col items-start justify-center rounded-2xl border-2 border-b-4 px-3.5 py-3 text-left transition active:translate-y-0.5 ${
                    isMatched
                      ? 'border-[#86EFAC] bg-[#D9FBE8] text-[#15803D] opacity-75'
                      : isWrong
                        ? 'border-[#FF4B4B] bg-[#FFF0F0] text-[#B82525]'
                        : isSelected
                          ? 'border-[#1CB0F6] bg-[#EAF7FF] text-[#1493D1]'
                          : 'border-[#DCE8F5] bg-white text-[#172B4D] hover:border-[#CE82FF] hover:bg-[#FAF6FF]'
                  }`}
                >
                  <span className="font-display flex w-full items-center justify-between gap-1 text-sm font-black sm:text-base">
                    <span>{pair.word}</span>
                    {isMatched ? (
                      <Check className="h-4 w-4 shrink-0 text-[#22C55E]" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 shrink-0 opacity-50" />
                    )}
                  </span>
                  {pair.rom && (
                    <span className="mt-0.5 text-[11px] font-bold opacity-75">
                      /{pair.rom}/
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Column: English Meanings */}
          <div className="space-y-2.5">
            {shuffledMeanings.map((pair) => {
              const isMatched = Boolean(matchedIds[pair.id]);
              const isSelected = selectedMeaningId === pair.id;
              const isWrong = mismatchPair?.meaningId === pair.id;

              return (
                <button
                  key={pair.id}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handlePickMeaning(pair)}
                  className={`flex min-h-[58px] w-full items-center justify-between gap-2 rounded-2xl border-2 border-b-4 px-3.5 py-3 text-left text-xs font-extrabold transition active:translate-y-0.5 sm:text-sm ${
                    isMatched
                      ? 'border-[#86EFAC] bg-[#D9FBE8] text-[#15803D] opacity-75'
                      : isWrong
                        ? 'border-[#FF4B4B] bg-[#FFF0F0] text-[#B82525]'
                        : isSelected
                          ? 'border-[#1CB0F6] bg-[#EAF7FF] text-[#1493D1]'
                          : 'border-[#DCE8F5] bg-[#F6FAFF] text-[#172B4D] hover:border-[#CE82FF] hover:bg-[#FAF6FF]'
                  }`}
                >
                  <span>{pair.meaning}</span>
                  {isMatched && (
                    <Check className="h-4 w-4 shrink-0 text-[#22C55E]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function StoryLineBubble({
  line,
  storyLang,
  voicePitch,
  showTranslation,
  activeGloss,
  savedGlossKeys,
  onSelectGloss,
  onCloseGloss,
  onSaveGloss,
}: {
  line: StoryDialogueLine;
  storyLang: LanguageCode;
  voicePitch: number;
  showTranslation: boolean;
  activeGloss: StoryWordGloss | null;
  savedGlossKeys: Record<string, boolean>;
  onSelectGloss: (gloss: StoryWordGloss) => void;
  onCloseGloss: () => void;
  onSaveGloss: (gloss: StoryWordGloss) => void;
}) {
  const { segments, unmatchedGlosses } = useMemo(
    () => segmentLineWithGlosses(line.text, line.glosses),
    [line.text, line.glosses]
  );

  const isNarration = line.type === 'narration';

  return (
    <div className="animate-spring-pop space-y-2">
      <div
        className={`card-tactile p-4 sm:p-5 ${
          isNarration ? '!bg-[#F7FAFE]' : 'bg-white'
        }`}
      >
        <div className="flex items-start gap-3">
          {/* Speaker Avatar */}
          {!isNarration && (
            <div
              className="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-black text-white shadow-xs"
              style={{ backgroundColor: line.speakerAvatarBg || '#0EA5E9' }}
            >
              {line.speakerInitial ||
                line.speaker?.slice(0, 1).toUpperCase() ||
                'A'}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B6E87]">
                {isNarration ? 'Narrator' : line.speaker || 'Speaker'}
              </span>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    speakStorySpeech({
                      text: line.text,
                      language: storyLang,
                      pitch: voicePitch,
                      slow: false,
                    })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#BAE6FD] bg-[#E8F6FF] text-[#0284C7] transition hover:bg-[#D7F0FF] active:scale-95"
                  aria-label="Replay line"
                  title="Listen"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    speakStorySpeech({
                      text: line.text,
                      language: storyLang,
                      pitch: voicePitch,
                      slow: true,
                    })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E4EDF7] bg-white text-[#5B6E87] transition hover:border-[#BAE6FD] hover:text-[#0284C7] active:scale-95"
                  aria-label="Replay slowly"
                  title="Listen slowly"
                >
                  <Turtle className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Interactive Glossed Sentence */}
            <p
              className={`font-display text-base leading-relaxed sm:text-lg ${
                isNarration
                  ? 'font-bold italic text-[#3D526B]'
                  : 'font-extrabold text-[#0F2744]'
              }`}
            >
              {segments.map((seg, idx) =>
                seg.gloss ? (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSelectGloss(seg.gloss!)}
                    className={`inline rounded-md border-b-2 border-dashed px-0.5 font-black transition ${
                      activeGloss?.word === seg.gloss.word
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                        : 'border-[#C4B5FD] bg-[#F5F3FF]/50 text-[#0F2744] hover:bg-[#F5F3FF]'
                    }`}
                  >
                    {seg.text}
                  </button>
                ) : (
                  <span key={idx}>{seg.text}</span>
                )
              )}
            </p>

            {/* Romanization (for hi / ja / ko) */}
            {line.romanization && (
              <p className="text-xs font-bold text-[#0284C7]">
                /{line.romanization}/
              </p>
            )}

            {/* Toggleable Full English Translation */}
            {showTranslation && (
              <p className="rounded-xl bg-[#F4F9FE] px-3 py-1.5 text-xs font-medium text-[#5B6E87]">
                {line.translation}
              </p>
            )}

            {/* Fallback clickable chips for any gloss not directly matched inline */}
            {unmatchedGlosses.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#8699B0]">
                  Words:
                </span>
                {unmatchedGlosses.map((g, gIdx) => (
                  <button
                    key={gIdx}
                    type="button"
                    onClick={() => onSelectGloss(g)}
                    className={`rounded-xl border px-2 py-0.5 text-[11px] font-bold transition ${
                      activeGloss?.word === g.word
                        ? 'border-[#C4B5FD] bg-[#F5F3FF] text-[#6D28D9]'
                        : 'border-[#E4EDF7] bg-[#F7FAFE] text-[#5B6E87] hover:border-[#C4B5FD] hover:text-[#6D28D9]'
                    }`}
                  >
                    {g.word}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Inline Dictionary Gloss Tooltip with Hear Word + Save Flashcard */}
        {activeGloss &&
          (() => {
            const isSaved = Boolean(
              savedGlossKeys[activeGloss.word.trim().toLowerCase()]
            );
            return (
              <div className="animate-slide-in mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-display text-base font-black text-[#0F2744]">
                      {activeGloss.word}
                    </span>
                    {activeGloss.rom && (
                      <span className="text-xs font-bold text-[#7C3AED]">
                        /{activeGloss.rom}/
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-[#3D526B]">
                    {activeGloss.meaning}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      speakStorySpeech({
                        text: activeGloss.word,
                        language: storyLang,
                        pitch: voicePitch,
                        slow: false,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD6FE] bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#7C3AED] transition hover:bg-[#FAF8FF] active:scale-95"
                    aria-label={`Hear ${activeGloss.word}`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Hear Word</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSaved}
                    onClick={() => onSaveGloss(activeGloss)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                      isSaved
                        ? 'border border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                        : 'bg-[#0EA5E9] text-white shadow-xs hover:bg-[#0284C7] active:scale-95'
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                        <span>Saved!</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        <span>+ Save Flashcard</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onCloseGloss}
                    className="rounded-lg p-1 text-[#7C3AED] hover:bg-white/60"
                    aria-label="Close definition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })()}
      </div>
    </div>
  );
}
