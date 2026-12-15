'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Headphones,
  Keyboard,
  Layers,
  RotateCw,
  Shuffle,
  Sparkles,
  Star,
  ThumbsUp,
  Turtle,
  Volume2,
} from 'lucide-react';
import {
  type FlashcardItem,
  getLanguageMeta,
  LANGUAGES,
  type LanguageCode,
  type OpenLingoState,
} from '@/lib/contract';
import { getDueFlashcards } from '@/lib/storage';
import { playFlipSound, playPopSound, playXpSound, speakPhrase } from '@/lib/sounds';
import { CrownIcon, PracticeTargetIcon } from './BrandIcons';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';

interface FlashcardsViewProps {
  state: OpenLingoState;
  soundEnabled: boolean;
  onReviewCard: (cardId: string, gotIt: boolean) => void;
  onLoadStarterDeck: () => void;
  onGoToLearn: () => void;
  onOpenAudioMode?: () => void;
}

const SWIPE_THRESHOLD_PX = 95;

function formatMemoryDueStatus(
  card: FlashcardItem,
  now: number
): { isDue: boolean; label: string; tone: 'due' | 'soon' | 'scheduled' } {
  if (!card.nextReviewAt || card.nextReviewAt <= now) {
    return { isDue: true, label: 'Due now', tone: 'due' };
  }
  const diffMs = card.nextReviewAt - now;
  if (diffMs < 60 * 60 * 1000) {
    const mins = Math.max(1, Math.ceil(diffMs / 60000));
    return { isDue: false, label: `Next review in ${mins}m`, tone: 'soon' };
  }
  if (diffMs < 24 * 60 * 60 * 1000) {
    const hrs = Math.max(1, Math.round(diffMs / 3600000));
    return { isDue: false, label: `Next review in ${hrs}h`, tone: 'soon' };
  }
  const days = Math.max(1, Math.round(diffMs / 86400000));
  return { isDue: false, label: `Next review in ${days}d`, tone: 'scheduled' };
}

function getNextIntervalLabel(card: FlashcardItem): string {
  const reps = card.repetitions ?? card.mastery ?? 0;
  const ef = card.easeFactor ?? 2.5;
  const prevInterval = card.intervalDays ?? 1;
  if (reps <= 0) return '1d';
  if (reps === 1) return '6d';
  return `${Math.max(2, Math.round(prevInterval * ef))}d`;
}

const STRENGTH_STAGES = [
  { label: 'New', color: '#7C92AA', bg: '#F6FAFF', border: '#DCE8F5' },
  { label: 'Learning', color: '#CC6D00', bg: '#FFF4E0', border: '#FFD79A' },
  { label: 'Familiar', color: '#1189C4', bg: '#EAF7FF', border: '#BCE6FF' },
  { label: 'Mastered', color: '#15803D', bg: '#D9FBE8', border: '#86EFAC' },
] as const;

function getMemoryStrengthIndex(mastery: number): 0 | 1 | 2 | 3 {
  if (mastery >= 3) return 3;
  if (mastery === 2) return 2;
  if (mastery === 1) return 1;
  return 0;
}

export function FlashcardsView({
  state,
  soundEnabled,
  onReviewCard,
  onLoadStarterDeck,
  onGoToLearn,
  onOpenAudioMode,
}: FlashcardsViewProps) {
  const flashcards = state.flashcards;
  const [selectedLang, setSelectedLang] = useState<'all' | LanguageCode>('all');
  const [queueFilter, setQueueFilter] = useState<'all' | 'due'>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [xpFeedback, setXpFeedback] = useState<string | null>(null);

  // Smooth touch/pointer swipe state
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const movedDuringPointerRef = useRef(false);
  const ratingLockRef = useRef(false);

  const now = Date.now();

  const dueCardsForLang = useMemo(
    () => getDueFlashcards(state, selectedLang),
    [state, selectedLang]
  );

  const totalDueCount = useMemo(() => getDueFlashcards(state, 'all').length, [state]);

  const filteredCards = useMemo(() => {
    const base =
      queueFilter === 'due'
        ? [...dueCardsForLang]
        : selectedLang === 'all'
          ? [...flashcards]
          : flashcards.filter((c) => c.language === selectedLang);

    base.sort((a, b) => {
      if (shuffleSeed > 0) {
        const hashA = (a.id.charCodeAt(0) * 31 + shuffleSeed * 17) % 97;
        const hashB = (b.id.charCodeAt(0) * 31 + shuffleSeed * 17) % 97;
        return hashA - hashB;
      }
      const aDue = !a.nextReviewAt || a.nextReviewAt <= now ? 0 : 1;
      const bDue = !b.nextReviewAt || b.nextReviewAt <= now ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      if (a.nextReviewAt !== b.nextReviewAt) return a.nextReviewAt - b.nextReviewAt;
      return a.mastery - b.mastery;
    });
    return base;
  }, [flashcards, dueCardsForLang, queueFilter, selectedLang, shuffleSeed, now]);

  const safeIndex = filteredCards.length > 0 ? currentIndex % filteredCards.length : 0;
  const activeCard = filteredCards[safeIndex] ?? null;

  const masteredCount = useMemo(
    () => flashcards.filter((c) => c.mastery >= 3).length,
    [flashcards]
  );

  const handleFlip = useCallback(() => {
    if (ratingLockRef.current) return;
    playFlipSound(soundEnabled);
    setIsFlipped((prev) => !prev);
  }, [soundEnabled]);

  const handleAnswer = useCallback(
    (gotIt: boolean, withSwipeExit = false) => {
      if (!activeCard || ratingLockRef.current) return;

      const commitReview = () => {
        if (gotIt) {
          playXpSound(soundEnabled);
          const nextLabel = getNextIntervalLabel(activeCard);
          setXpFeedback(`+5 XP · Next review in ${nextLabel}`);
          window.setTimeout(() => setXpFeedback(null), 1800);
        } else {
          playPopSound(soundEnabled);
          setXpFeedback('Queued again in 10m');
          window.setTimeout(() => setXpFeedback(null), 1500);
        }

        onReviewCard(activeCard.id, gotIt);
        setIsFlipped(false);
        setDragX(0);
        setExitDirection(null);
        setCurrentIndex((prev) =>
          filteredCards.length > 1 ? (prev + 1) % filteredCards.length : 0
        );
        ratingLockRef.current = false;
      };

      if (withSwipeExit) {
        ratingLockRef.current = true;
        setExitDirection(gotIt ? 'right' : 'left');
        window.setTimeout(commitReview, 180);
      } else {
        commitReview();
      }
    },
    [activeCard, filteredCards.length, onReviewCard, soundEnabled]
  );

  // Global keyboard power-review shortcuts when Flashcards is active
  useEffect(() => {
    if (!activeCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        Boolean(target?.isContentEditable);
      if (isTypingTarget) return;

      // Ignore if a modal dialog is open above the view
      if (document.querySelector('[role="dialog"]')) return;

      if (e.key === ' ') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleAnswer(true, true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleAnswer(false, true);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        speakPhrase(activeCard.word, activeCard.language, false);
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        speakPhrase(activeCard.word, activeCard.language, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCard, handleAnswer, handleFlip]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (ratingLockRef.current) return;
    // Don't hijack clicks on nested buttons (Listen / Slow)
    if ((e.target as HTMLElement).closest('button')) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    movedDuringPointerRef.current = false;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      movedDuringPointerRef.current = true;
    }
    // Only engage horizontal swipe if movement is predominantly horizontal
    if (Math.abs(dx) > Math.abs(dy) * 0.75 || Math.abs(dragX) > 12) {
      setDragX(Math.max(-220, Math.min(220, dx)));
    }
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    pointerStartRef.current = null;
    setIsDragging(false);

    if (dragX >= SWIPE_THRESHOLD_PX) {
      handleAnswer(true, true);
    } else if (dragX <= -SWIPE_THRESHOLD_PX) {
      handleAnswer(false, true);
    } else {
      setDragX(0);
    }
  };

  const handleCardClick = () => {
    if (movedDuringPointerRef.current) {
      movedDuringPointerRef.current = false;
      return;
    }
    handleFlip();
  };

  const handleFilterChange = (lang: 'all' | LanguageCode) => {
    playPopSound(soundEnabled);
    setSelectedLang(lang);
    setCurrentIndex(0);
    setIsFlipped(false);
    setDragX(0);
  };

  const activeDueInfo = activeCard ? formatMemoryDueStatus(activeCard, now) : null;
  const activeStrengthIdx = activeCard ? getMemoryStrengthIndex(activeCard.mastery) : 0;
  const activeStrengthMeta = STRENGTH_STAGES[activeStrengthIdx];

  const rightStampOpacity =
    exitDirection === 'right' ? 1 : Math.min(1, Math.max(0, (dragX - 24) / 72));
  const leftStampOpacity =
    exitDirection === 'left' ? 1 : Math.min(1, Math.max(0, (-dragX - 24) / 72));

  const wrapperTransform =
    exitDirection === 'right'
      ? 'translateX(320px) rotate(14deg)'
      : exitDirection === 'left'
        ? 'translateX(-320px) rotate(-14deg)'
        : `translateX(${dragX}px) rotate(${(dragX * 0.045).toFixed(2)}deg)`;

  return (
    <div className="mx-auto max-w-3xl space-y-5 sm:space-y-6">
      {/* Unified Hero Header Banner (Compact on mobile so card + controls sit above the fold) */}
      <section className="card-tactile bg-hero-dots flex flex-col justify-between gap-3 bg-white p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <Mascot
            mood={totalDueCount === 0 && flashcards.length > 0 ? 'celebrating' : 'happy'}
            size={54}
            className="shrink-0 sm:h-[68px] sm:w-[68px]"
          />
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F6FF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD] sm:text-[11px]">
              <PracticeTargetIcon size={15} />
              Smart Memory Review
            </div>
            <h1 className="font-display mt-1 text-xl font-black tracking-tight text-[#15263E] sm:text-2xl">
              Vocab Flashcards
            </h1>
            <p className="hidden text-xs font-medium text-[#52657E] sm:block">
              Reviews come back right before you forget — collected automatically from lessons, stories, and live calls.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-end sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="rounded-xl border-2 border-[#E5EDF5] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0284C7] sm:rounded-2xl sm:px-3 sm:py-1.5 sm:text-xs">
              {totalDueCount} Due
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#FFF8DC] px-2.5 py-1 text-[11px] font-extrabold text-[#9A5B00] ring-1 ring-[#FDE68A] sm:rounded-2xl sm:px-3 sm:py-1.5 sm:text-xs">
              <CrownIcon size={14} />
              {masteredCount}/{flashcards.length} Mastered
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {onOpenAudioMode && (
              <button
                type="button"
                onClick={() => {
                  playPopSound(soundEnabled);
                  onOpenAudioMode();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-extrabold text-[#B45309] shadow-2xs transition hover:bg-[#FEF3C7] active:scale-[0.98]"
                title="Hands-free Audio Immersion playlist"
              >
                <Headphones className="h-3.5 w-3.5" />
                <span>Audio Mode</span>
              </button>
            )}
            {flashcards.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  playPopSound(soundEnabled);
                  setShuffleSeed((s) => s + 1);
                  setCurrentIndex(0);
                  setIsFlipped(false);
                }}
                className="btn-white inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs"
              >
                <Shuffle className="h-3.5 w-3.5 text-[#0EA5E9]" />
                <span>Shuffle</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Queue Mode + Language Filter Pills */}
      {flashcards.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => handleFilterChange('all')}
              className={`font-display shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition active:scale-[0.98] ${
                selectedLang === 'all'
                  ? 'border-[#7DD3FC] bg-[#E8F6FF] text-[#0284C7] shadow-2xs'
                  : 'border-[#E4EDF7] bg-white text-[#5B6E87] hover:border-[#BAE6FD] hover:text-[#0F2744]'
              }`}
            >
              All ({flashcards.length})
            </button>
            {LANGUAGES.map((lang) => {
              const count = flashcards.filter((c) => c.language === lang.code).length;
              if (count === 0) return null;
              const active = selectedLang === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleFilterChange(lang.code)}
                  className={`font-display inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold transition active:scale-[0.98] ${
                    active
                      ? 'border-[#7DD3FC] bg-[#E8F6FF] text-[#0284C7] shadow-2xs'
                      : 'border-[#E4EDF7] bg-white text-[#5B6E87] hover:border-[#BAE6FD] hover:text-[#0F2744]'
                  }`}
                >
                  <CountryFlag code={lang.code} size="xs" />
                  <span>{lang.name}</span>
                  <span className="opacity-70">({count})</span>
                </button>
              );
            })}
          </div>

          <div className="segmented-track inline-flex !rounded-xl !p-0.5 sm:!p-1">
            <button
              type="button"
              onClick={() => {
                playPopSound(soundEnabled);
                setQueueFilter('all');
                setCurrentIndex(0);
                setIsFlipped(false);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs transition sm:px-3 ${
                queueFilter === 'all'
                  ? 'segmented-pill-active font-extrabold'
                  : 'font-bold text-[#5B6E87] hover:text-[#0F2744]'
              }`}
            >
              All Cards
            </button>
            <button
              type="button"
              onClick={() => {
                playPopSound(soundEnabled);
                setQueueFilter('due');
                setCurrentIndex(0);
                setIsFlipped(false);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs transition sm:px-3 ${
                queueFilter === 'due'
                  ? 'segmented-pill-active font-extrabold'
                  : 'font-bold text-[#5B6E87] hover:text-[#0F2744]'
              }`}
            >
              Due Now ({dueCardsForLang.length})
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {flashcards.length === 0 ? (
        <div className="card-tactile flex flex-col items-center justify-center space-y-4 bg-white px-6 py-12 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E8F6FF] text-[#0EA5E9] ring-1 ring-[#BAE6FD]">
            <Layers className="h-8 w-8" />
          </div>
          <div className="max-w-md space-y-1.5">
            <h2 className="font-display text-xl font-black text-[#0F2744]">
              Your flashcard deck is empty
            </h2>
            <p className="text-sm font-medium text-[#5B6E87]">
              Complete any Path Lesson, Story, or Live Tutor call to auto-collect words here—or load
              our 8-language starter deck right now!
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                playXpSound(soundEnabled);
                onLoadStarterDeck();
              }}
              className="btn-emerald inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm"
            >
              <Sparkles className="h-4 w-4" />
              <span>Load 8-Language Starter Deck</span>
            </button>
            <button
              type="button"
              onClick={onGoToLearn}
              className="btn-white inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm"
            >
              <span>Start a Path Lesson</span>
            </button>
          </div>
        </div>
      ) : queueFilter === 'due' && filteredCards.length === 0 ? (
        <div className="card-tactile flex flex-col items-center justify-center space-y-4 bg-gradient-to-br from-white to-[#EEF8FF] px-6 py-10 text-center">
          <Mascot mood="celebrating" size={76} />
          <div className="max-w-md space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-extrabold text-[#15803D]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Memory Review Complete!
            </span>
            <h2 className="font-display text-xl font-black text-[#0F2744]">
              You&apos;re all caught up on due reviews!
            </h2>
            <p className="text-sm font-medium text-[#5B6E87]">
              Reviews come back right before you forget. Want extra practice right now?
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQueueFilter('all')}
            className="btn-sky inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm"
          >
            <span>Browse All Saved Cards</span>
          </button>
        </div>
      ) : activeCard ? (
        <div className="space-y-5 sm:space-y-6">
          {/* Deck Progress */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-extrabold text-[#5B6E87]">
              Card {safeIndex + 1} of {filteredCards.length}
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E8F1FA]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#0284C7] transition-all duration-300"
                style={{ width: `${((safeIndex + 1) / filteredCards.length) * 100}%` }}
              />
            </div>
            {xpFeedback && (
              <span className="animate-slide-in rounded-full bg-[#FFF8E1] px-3 py-1 text-xs font-extrabold text-[#B45309] ring-1 ring-[#FDE68A]">
                {xpFeedback}
              </span>
            )}
          </div>

          {/* Stacked Physical Card Deck + 3D Flip + Swipeable Stage */}
          <div className="perspective-1000 relative mx-auto max-w-2xl select-none pb-4">
            {/* Back-most peek card in physical stack */}
            {filteredCards.length > 2 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 bottom-0 top-5 rounded-[28px] border border-[#E4EDF7]/90 bg-[#F4F9FF] shadow-[0_6px_18px_-8px_rgba(15,35,66,0.08)]"
              />
            )}
            {/* Second peek card in physical stack */}
            {filteredCards.length > 1 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 bottom-2 top-2.5 rounded-[28px] border border-[#E4EDF7] bg-[#FAFDFF] shadow-[0_8px_22px_-8px_rgba(15,35,66,0.10)]"
              />
            )}

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishPointerDrag}
              onPointerCancel={finishPointerDrag}
              className="relative z-10 touch-pan-y"
              style={{
                transform: wrapperTransform,
                opacity: exitDirection ? 0 : 1,
                transition: isDragging
                  ? 'none'
                  : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out',
              }}
            >
              {/* Swipe Right Stamp: GOT IT! (+5 XP) */}
              {rightStampOpacity > 0.02 && (
                <div
                  className="pointer-events-none absolute left-5 top-5 z-30 -rotate-12 rounded-2xl border-[3px] border-[#22C55E] bg-[#ECFDF5]/95 px-3.5 py-1.5 font-display text-sm font-black tracking-wide text-[#15803D] shadow-md sm:text-base"
                  style={{ opacity: rightStampOpacity }}
                >
                  GOT IT! (+5 XP)
                </div>
              )}

              {/* Swipe Left Stamp: STILL LEARNING */}
              {leftStampOpacity > 0.02 && (
                <div
                  className="pointer-events-none absolute right-5 top-5 z-30 rotate-12 rounded-2xl border-[3px] border-[#F03E3E] bg-[#FFF1F2]/95 px-3.5 py-1.5 font-display text-sm font-black tracking-wide text-[#E11D48] shadow-md sm:text-base"
                  style={{ opacity: leftStampOpacity }}
                >
                  STILL LEARNING
                </div>
              )}

              <div
                role="button"
                tabIndex={0}
                onClick={handleCardClick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleFlip();
                  }
                }}
                className={`preserve-3d relative min-h-[268px] w-full cursor-grab transition-transform duration-500 active:cursor-grabbing sm:min-h-[332px] ${
                  isFlipped ? 'rotate-y-180' : ''
                }`}
                aria-label="Flip flashcard or swipe left/right to rate"
              >
                {/* Front Face */}
                <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-[28px] border-2 border-[#E5EDF5] bg-white p-5 shadow-[0_6px_0_#E5EDF5,0_14px_30px_-10px_rgba(21,38,62,0.1)] sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5EDF5] bg-[#F7FAFE] px-2.5 py-1 text-xs font-bold text-[#15263E] sm:px-3">
                        <CountryFlag code={activeCard.language} size="xs" />
                        <span>{getLanguageMeta(activeCard.language).name}</span>
                      </span>
                      {activeDueInfo && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                            activeDueInfo.tone === 'due'
                              ? 'bg-[#FFF7ED] text-[#C2410C]'
                              : activeDueInfo.tone === 'soon'
                                ? 'bg-[#E5F6FF] text-[#0284C7]'
                                : 'bg-[#ECFDF5] text-[#15803D]'
                          }`}
                        >
                          <Clock className="h-3 w-3" />
                          {activeDueInfo.label}
                        </span>
                      )}
                      {activeCard.fromVision && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F6FF] px-2.5 py-1 text-[11px] font-extrabold text-[#0284C7]">
                          <Camera className="h-3 w-3" />
                          Show Me Vision
                        </span>
                      )}
                    </div>

                    {/* Mastery Stars */}
                    <div
                      className="flex items-center gap-0.5"
                      title={`Mastery ${activeCard.mastery}/5`}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-4 w-4 ${
                            n <= activeCard.mastery
                              ? 'fill-[#FFC800] text-[#FF9600]'
                              : 'text-[#DCE8F5]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="my-auto py-3 text-center sm:py-4">
                    <div className="font-display text-2xl font-black tracking-tight text-[#15263E] sm:text-4xl">
                      {activeCard.word}
                    </div>
                    {activeCard.pronunciation && (
                      <div className="mt-1.5 text-xs font-bold text-[#0284C7] sm:mt-2 sm:text-sm">
                        /{activeCard.pronunciation}/
                      </div>
                    )}
                    <div className="mt-4 flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakPhrase(activeCard.word, activeCard.language, false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#BAE6FD] bg-[#E8F6FF] px-4 py-1.5 text-xs font-extrabold text-[#0284C7] transition hover:bg-[#D7F0FF] active:scale-95"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Listen</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakPhrase(activeCard.word, activeCard.language, true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E4EDF7] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#5B6E87] transition hover:border-[#BAE6FD] hover:bg-[#F7FAFE] hover:text-[#0F2744] active:scale-95"
                        title="Listen slowly"
                      >
                        <Turtle className="h-3.5 w-3.5 text-[#0EA5E9]" />
                        <span>Slow</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {/* Clean Strength Dots & Stage Labels: New -> Learning -> Familiar -> Mastered */}
                    <div className="mx-auto flex max-w-md items-center justify-center gap-4">
                      {STRENGTH_STAGES.map((stage, idx) => {
                        const filled = idx <= activeStrengthIdx;
                        const isCurrent = idx === activeStrengthIdx;
                        return (
                          <div key={stage.label} className="flex items-center gap-1.5">
                            <span
                              className={`h-2.5 w-2.5 rounded-full transition-all duration-300 ${
                                isCurrent ? 'scale-110 ring-4 ring-sky-100' : ''
                              }`}
                              style={{
                                backgroundColor: filled ? activeStrengthMeta.color : '#DCE8F5',
                              }}
                            />
                            <span
                              className={`text-[10px] font-extrabold ${
                                isCurrent ? '' : 'text-[#8699B0]'
                              }`}
                              style={isCurrent ? { color: activeStrengthMeta.color } : undefined}
                            >
                              {stage.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#8699B0] sm:text-xs">
                      <RotateCw className="h-3.5 w-3.5" />
                      <span>Tap to flip · Swipe left/right to rate</span>
                    </div>
                  </div>
                </div>

                {/* Back Face */}
                <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-[28px] border-2 border-[#7DD3FC] bg-gradient-to-b from-white via-[#F9FCFF] to-[#EAF6FF] p-5 shadow-[0_6px_0_#BAE6FD,0_14px_30px_-10px_rgba(2,132,199,0.16)] sm:p-8">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#E8F6FF] px-3 py-1 text-xs font-extrabold text-[#0284C7]">
                      Translation &amp; Example
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-bold text-[#5B6E87]">
                      <CountryFlag code={activeCard.language} size="xs" />
                      <span className="truncate">{activeCard.word}</span>
                    </span>
                  </div>

                  <div className="my-auto space-y-3 py-2 text-center sm:space-y-4 sm:py-3">
                    <div className="font-display text-2xl font-black text-[#0F2744] sm:text-3xl">
                      {activeCard.translation}
                    </div>
                    {activeCard.example && (
                      <div className="mx-auto max-w-lg rounded-2xl border border-[#DCEBFA] bg-white px-4 py-3 text-xs font-semibold text-[#3D526B] shadow-2xs sm:text-sm">
                        &ldquo;{activeCard.example}&rdquo;
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#5B6E87] sm:text-xs">
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Swipe right if you knew it, or left to review again</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Smart Memory Review Controls */}
          <div className="mx-auto grid max-w-2xl grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => handleAnswer(false, true)}
              className="btn-white flex flex-col items-center justify-center gap-0.5 rounded-2xl !border-[#FECDD3] !bg-[#FFF8F8] px-3 py-3 text-[#E11D48] hover:!bg-[#FFF1F2] sm:px-4 sm:py-3.5"
            >
              <span className="flex items-center gap-1.5 text-sm sm:gap-2 sm:text-base">
                <RotateCw className="h-4 w-4" />
                <span>Still Learning</span>
              </span>
              <span className="text-[10px] font-bold opacity-80">Review again in 10m</span>
            </button>
            <button
              type="button"
              onClick={() => handleAnswer(true, true)}
              className="btn-emerald flex flex-col items-center justify-center gap-0.5 rounded-2xl px-3 py-3 sm:px-4 sm:py-3.5"
            >
              <span className="flex items-center gap-1.5 text-sm sm:gap-2 sm:text-base">
                <ThumbsUp className="h-4 w-4" />
                <span>Got It! (+5 XP)</span>
              </span>
              <span className="text-[10px] font-bold text-white/90">
                Next review in {getNextIntervalLabel(activeCard)}
              </span>
            </button>
          </div>

          {/* Subtle Desktop Keyboard Power-Review Hint Strip */}
          <div className="mx-auto hidden max-w-2xl items-center justify-center gap-3 rounded-2xl border border-[#E4EDF7] bg-white/85 px-4 py-2 text-[11px] font-semibold text-[#5B6E87] sm:flex">
            <Keyboard className="h-3.5 w-3.5 shrink-0 text-[#8699B0]" />
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded-md border border-[#DCE8F5] bg-[#F7FAFE] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0F2744]">
                Space
              </kbd>
              Flip
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded-md border border-[#DCE8F5] bg-[#F7FAFE] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0F2744]">
                ←
              </kbd>
              Still Learning
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded-md border border-[#DCE8F5] bg-[#F7FAFE] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0F2744]">
                →
              </kbd>
              Got It
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded-md border border-[#DCE8F5] bg-[#F7FAFE] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0F2744]">
                R
              </kbd>
              Audio
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded-md border border-[#DCE8F5] bg-[#F7FAFE] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0F2744]">
                S
              </kbd>
              Slow
            </span>
          </div>

          {/* All Cards Grid Below */}
          <div className="space-y-3 pt-2 sm:pt-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-black text-[#0F2744]">
                {queueFilter === 'due' ? 'Due Cards' : 'All Saved Cards'} ({filteredCards.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  playPopSound(soundEnabled);
                  onLoadStarterDeck();
                }}
                className="text-xs font-extrabold text-[#0284C7] hover:underline"
              >
                + Add Starter Words
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCards.map((card, idx) => {
                const isCurrent = idx === safeIndex;
                const dueInfo = formatMemoryDueStatus(card, now);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setIsFlipped(false);
                      setDragX(0);
                    }}
                    className={`card-tactile-interactive !rounded-2xl p-4 text-left ${
                      isCurrent ? '!border-[#7DD3FC] !bg-[#F4FAFF] ring-2 ring-[#38BDF8]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display flex min-w-0 items-center gap-1.5 text-sm font-black text-[#0F2744]">
                        <CountryFlag code={card.language} size="xs" />
                        <span className="truncate">{card.word}</span>
                      </span>
                      {card.mastery >= 3 && (
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#22C55E] text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <div className="mt-1 truncate text-xs font-medium text-[#5B6E87]">
                      {card.translation}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          dueInfo.tone === 'due'
                            ? 'bg-[#FFF7ED] text-[#C2410C]'
                            : dueInfo.tone === 'soon'
                              ? 'bg-[#E8F6FF] text-[#0284C7]'
                              : 'bg-[#ECFDF5] text-[#15803D]'
                        }`}
                      >
                        {dueInfo.label}
                      </span>
                      <span className="text-[10px] font-bold text-[#8699B0]">
                        ★ {card.mastery}/5
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
