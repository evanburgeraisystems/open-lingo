'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Briefcase,
  Check,
  Clock,
  Compass,
  Film,
  GraduationCap,
  HeartHandshake,
  MessageCircle,
  Plane,
  Sparkles,
  Turtle,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  type DailyXpGoalOption,
  getLanguageMeta,
  LANGUAGES,
  type LanguageCode,
  type LearningGoalReason,
  type LevelId,
} from '@/lib/contract';
import type { CourseSectionId, StageLabel } from '@/lib/course-types';
import { getQuickPracticeQuestion } from '@/lib/curriculum';
import {
  playCorrectSound,
  playLessonCompleteSound,
  playPopSound,
  playWrongSound,
  playXpSound,
  speakPhrase,
} from '@/lib/sounds';
import {
  GemIcon,
  LearnHouseIcon,
  SpeakMicIcon,
  StreakFlameIcon,
} from './BrandIcons';
import { CountryFlag } from './CountryFlag';
import { Mascot, type MascotMood } from './Mascot';
import { PlacementQuizModal } from './PlacementQuizModal';

export interface OnboardingResult {
  language: LanguageCode;
  sectionId: CourseSectionId;
  level: LevelId;
  learningGoalReason: LearningGoalReason;
  dailyXpGoal: DailyXpGoalOption;
  completedWarmup: boolean;
}

interface OnboardingFlowProps {
  initialLanguage?: LanguageCode;
  initialDailyGoal?: number;
  soundEnabled: boolean;
  onComplete: (result: OnboardingResult) => void;
  onSkip: () => void;
}

const TOTAL_STEPS = 6;

const GOAL_REASONS: {
  id: LearningGoalReason;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  pipReply: string;
}[] = [
  {
    id: 'travel',
    title: 'Travel & Street Food',
    subtitle: 'Order like a local, ask directions, and breeze through airports',
    icon: <Plane className="h-5 w-5" />,
    iconBg: '#FFF4E0',
    iconColor: '#D97B00',
    pipReply: 'Street tacos & train tickets — my favorite way to learn!',
  },
  {
    id: 'career',
    title: 'Career & Interviews',
    subtitle: 'Level up for global teams, clients, and confident meetings',
    icon: <Briefcase className="h-5 w-5" />,
    iconBg: '#EAF7FF',
    iconColor: '#0284C7',
    pipReply: 'Smart move! Real speaking practice pays off fast.',
  },
  {
    id: 'family',
    title: 'Friends & Family',
    subtitle: 'Connect more deeply with loved ones in their home language',
    icon: <HeartHandshake className="h-5 w-5" />,
    iconBg: '#FFF1F2',
    iconColor: '#E11D48',
    pipReply: 'Aw, that is the best reason of all!',
  },
  {
    id: 'culture',
    title: 'Movies, Music & Culture',
    subtitle: 'Catch jokes, lyrics, anime, and stories without subtitles',
    icon: <Film className="h-5 w-5" />,
    iconBg: '#F5EEFF',
    iconColor: '#7C3AED',
    pipReply: 'Wait until you try our interactive audio stories!',
  },
  {
    id: 'fun',
    title: 'Brain Boost & Fun',
    subtitle: 'Keep your mind sharp with 5-minute daily streak challenges',
    icon: <Brain className="h-5 w-5" />,
    iconBg: '#E6F7FF',
    iconColor: '#0284C7',
    pipReply: 'A daily brain workout that actually feels like a game!',
  },
];

const PLACEMENT_OPTIONS: {
  id: CourseSectionId;
  level: LevelId;
  stageBadge: string;
  title: string;
  subtitle: string;
  preview: string;
  accentColor: string;
  softBg: string;
  icon: React.ReactNode;
  pipReply: string;
}[] = [
  {
    id: 'foundations',
    level: 'absolute_beginner',
    stageBadge: 'Part 1 · Beginner',
    title: 'Brand New — Start at Unit 1',
    subtitle: 'Start from hello, essential words, numbers, and polite café phrases.',
    preview: 'Units 1–6 · Gentle pace & full hints',
    accentColor: '#0EA5E9',
    softBg: '#F0F9FF',
    icon: <GraduationCap className="h-5 w-5" />,
    pipReply: 'Starting fresh is awesome — we will build your ear step by step!',
  },
  {
    id: 'everyday',
    level: 'travel',
    stageBadge: 'Part 2 · Everyday',
    title: 'Know Some Basics — Jump to Everyday Life — Unit 7',
    subtitle: 'Jump to Everyday Life (Unit 7) for directions, shopping, daily routines, and food ordering.',
    preview: 'Units 7–12 · Practical real-world sentences',
    accentColor: '#4F8FF7',
    softBg: '#EFF5FF',
    icon: <Compass className="h-5 w-5" />,
    pipReply: 'Nice! Let us turn those basics into effortless travel phrases.',
  },
  {
    id: 'conversation',
    level: 'conversational',
    stageBadge: 'Part 3 · Conversational',
    title: 'Ready to Chat — Jump to Real Conversations — Unit 13',
    subtitle: 'Jump to Real Conversations (Unit 13) for storytelling, opinions, past tense, and live speaking.',
    preview: 'Units 13–18 · Faster flow & rich dialogues',
    accentColor: '#06B6D4',
    softBg: '#ECFEFF',
    icon: <MessageCircle className="h-5 w-5" />,
    pipReply: 'Love the confidence! Part 3 is unlocked and waiting for you.',
  },
];

const DAILY_GOALS: {
  xp: DailyXpGoalOption;
  label: string;
  minutes: string;
  description: string;
  recommended?: boolean;
  flameCount: number;
  pipReply: string;
}[] = [
  {
    xp: 30,
    label: 'Casual',
    minutes: '5 min / day',
    description: '1 quick lesson or story a day',
    flameCount: 1,
    pipReply: '5 minutes a day beats 0 every single time!',
  },
  {
    xp: 50,
    label: 'Regular',
    minutes: '10 min / day',
    description: '2 lessons or 1 live AI voice call',
    recommended: true,
    flameCount: 2,
    pipReply: 'Our sweet spot — steady progress without burnout!',
  },
  {
    xp: 100,
    label: 'Serious',
    minutes: '15 min / day',
    description: 'Fast track to real conversational flow',
    flameCount: 3,
    pipReply: 'Now we are cooking! You will feel a difference in a week.',
  },
  {
    xp: 150,
    label: 'Intense',
    minutes: '20 min / day',
    description: 'Immersion pace for rapid fluency',
    flameCount: 4,
    pipReply: 'Whoa, polyglot mode activated! I will keep up with you!',
  },
];

const CONFETTI_PIECES = Array.from({ length: 28 }).map((_, i) => ({
  id: i,
  left: `${(i * 3.7) % 98}%`,
  delay: `${(i % 7) * 0.08}s`,
  color: ['#29B6F6', '#FFC800', '#06B6D4', '#FF9600', '#8B5CF6', '#F43F5E'][i % 6],
  size: i % 3 === 0 ? 11 : i % 2 === 0 ? 9 : 7,
}));

function normalizeGoalOption(value?: number): DailyXpGoalOption {
  if (value === 30 || value === 50 || value === 100 || value === 150) return value;
  return 50;
}

function sectionToLevel(sectionId: CourseSectionId): LevelId {
  if (sectionId === 'fluency') return 'fluent';
  if (sectionId === 'conversation') return 'conversational';
  if (sectionId === 'everyday') return 'travel';
  return 'absolute_beginner';
}

export function OnboardingFlow({
  initialLanguage = 'es',
  initialDailyGoal = 50,
  soundEnabled,
  onComplete,
  onSkip,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<number>(1);
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageCode>(initialLanguage);
  const [hasPickedLanguage, setHasPickedLanguage] = useState(false);
  const [goalReason, setGoalReason] = useState<LearningGoalReason>('travel');
  const [placement, setPlacement] = useState<CourseSectionId>('foundations');
  const [placementQuizOpen, setPlacementQuizOpen] = useState(false);
  const [placementQuizResult, setPlacementQuizResult] = useState<{
    stageLabel: StageLabel;
    correctCount: number;
    totalQuestions: number;
  } | null>(null);
  const [dailyGoal, setDailyGoal] = useState<DailyXpGoalOption>(() =>
    normalizeGoalOption(initialDailyGoal)
  );

  // Step 6 warmup state
  const [pickedOptionId, setPickedOptionId] = useState<string | null>(null);
  const [warmupStatus, setWarmupStatus] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const [wrongOptionIds, setWrongOptionIds] = useState<string[]>([]);

  const langMeta = getLanguageMeta(selectedLanguage);
  const placementMeta =
    PLACEMENT_OPTIONS.find((p) => p.id === placement) ?? PLACEMENT_OPTIONS[0];
  const reasonMeta = GOAL_REASONS.find((r) => r.id === goalReason) ?? GOAL_REASONS[0];
  const goalMeta = DAILY_GOALS.find((g) => g.xp === dailyGoal) ?? DAILY_GOALS[1];

  const warmupQuestion = useMemo(
    () => getQuickPracticeQuestion(selectedLanguage),
    [selectedLanguage]
  );

  const progressPct = Math.round((step / TOTAL_STEPS) * 100);

  const pipMood: MascotMood =
    step === 1
      ? 'happy'
      : step === 2
        ? hasPickedLanguage
          ? 'speaking'
          : 'happy'
        : step === 3
          ? 'thinking'
          : step === 4
            ? 'happy'
            : step === 5
              ? 'happy'
              : warmupStatus === 'correct'
                ? 'celebrating'
                : warmupStatus === 'wrong'
                  ? 'oops'
                  : 'speaking';

  const pipSpeech =
    step === 1
      ? "Hi, I'm Pip! Ready to start speaking?"
      : step === 2
        ? hasPickedLanguage
          ? `${langMeta.name}! Meet ${langMeta.tutorName}, your live AI tutor.`
          : 'Which language sparks your curiosity today?'
        : step === 3
          ? reasonMeta.pipReply
          : step === 4
            ? placement === 'fluency'
              ? 'Whoa, 5/5! Part 4 Confident Fluency is unlocked and ready for you!'
              : placementMeta.pipReply
            : step === 5
              ? goalMeta.pipReply
              : warmupStatus === 'correct'
                ? 'BOOM! Day 1 Streak ignited! You are a natural!'
                : warmupStatus === 'wrong'
                  ? 'Close! Tap the speaker and give another option a try.'
                  : `Quick 5-second warmup! What does this ${langMeta.name} phrase mean?`;

  const goNext = () => {
    playPopSound(soundEnabled);
    if (step === 5) {
      setPickedOptionId(null);
      setWarmupStatus('idle');
      setWrongOptionIds([]);
      setStep(6);
      if (warmupQuestion.speakText) {
        window.setTimeout(() => {
          speakPhrase(warmupQuestion.speakText!, selectedLanguage);
        }, 260);
      }
      return;
    }
    setStep((prev) => Math.min(TOTAL_STEPS, prev + 1));
  };

  const goBack = () => {
    playPopSound(soundEnabled);
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleSelectLanguage = (code: LanguageCode) => {
    setSelectedLanguage(code);
    setHasPickedLanguage(true);
    playXpSound(soundEnabled);
    const meta = getLanguageMeta(code);
    speakPhrase(meta.sampleGreeting, code);
  };

  const handleCheckWarmupOption = (optionId: string) => {
    if (warmupStatus === 'correct') return;
    setPickedOptionId(optionId);
    if (optionId === warmupQuestion.correctOptionId) {
      setWarmupStatus('correct');
      playLessonCompleteSound(soundEnabled);
    } else {
      setWarmupStatus('wrong');
      setWrongOptionIds((prev) => (prev.includes(optionId) ? prev : [...prev, optionId]));
      playWrongSound(soundEnabled);
    }
  };

  const finishOnboarding = (completedWarmup: boolean) => {
    if (completedWarmup) {
      playCorrectSound(soundEnabled);
    } else {
      playPopSound(soundEnabled);
    }
    onComplete({
      language: selectedLanguage,
      sectionId: placement,
      level: sectionToLevel(placement),
      learningGoalReason: goalReason,
      dailyXpGoal: dailyGoal,
      completedWarmup,
    });
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-hidden bg-white text-[#15263E]">
      {/* Pure crisp white + radiant soft sky-blue ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute inset-x-0 top-0 h-[560px] bg-gradient-to-b from-[#E5F6FF]/85 via-[#F4FAFF]/45 to-transparent" />
        <div className="absolute -left-24 top-16 h-80 w-80 rounded-full bg-[#7DD3FC]/25 blur-3xl" />
        <div className="absolute -right-24 top-32 h-84 w-84 rounded-full bg-[#38BDF8]/20 blur-3xl" />
        <div className="absolute bottom-10 left-1/3 h-64 w-64 rounded-full bg-[#BAE6FD]/20 blur-3xl" />
      </div>

      {/* Celebratory Confetti Burst on Warmup Win */}
      {step === 6 && warmupStatus === 'correct' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-50 h-72 overflow-hidden"
        >
          {CONFETTI_PIECES.map((piece) => (
            <span
              key={piece.id}
              className="animate-confetti absolute top-0 rounded-sm"
              style={{
                left: piece.left,
                width: piece.size,
                height: piece.size * 1.4,
                backgroundColor: piece.color,
                animationDelay: piece.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* ==================== FROSTED STICKY TOP PROGRESS BAR ==================== */}
      <header className="glass-bar sticky top-0 z-30 border-b px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center gap-3.5">
          {step > 1 ? (
            <button
              type="button"
              onClick={goBack}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E4EDF7] bg-white text-[#5B6E87] shadow-xs transition hover:border-[#CBE3F8] hover:text-[#0F2744] active:scale-95"
              aria-label="Previous step"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex shrink-0 items-center gap-2">
              <Mascot mood="happy" size={34} />
              <span className="font-display text-lg font-black tracking-tight text-[#0F2744]">
                Open
                <span className="bg-gradient-to-r from-[#29B6F6] to-[#0284C7] bg-clip-text text-transparent">
                  Lingo
                </span>
              </span>
            </div>
          )}

          {/* Sleek Luminous Progress Track */}
          <div className="flex flex-1 flex-col">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E5EFFA]">
              <div
                className="progress-shimmer relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#38BDF8] to-[#0284C7] transition-all duration-500 ease-out"
                style={{ width: `${Math.max(10, progressPct)}%` }}
              />
            </div>
          </div>

          <span className="hidden shrink-0 text-xs font-bold text-[#6C819B] sm:inline">
            {step} of {TOTAL_STEPS}
          </span>

          <button
            type="button"
            onClick={() => {
              playPopSound(soundEnabled);
              onSkip();
            }}
            className="shrink-0 rounded-full px-3 py-1.5 text-xs font-bold text-[#5B6E87] transition hover:bg-[#EAF3FC] hover:text-[#0F2744]"
          >
            Skip
          </button>
        </div>
      </header>

      {/* ==================== MAIN ONBOARDING STAGE ==================== */}
      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between px-4 py-6 sm:justify-center sm:py-10">
        <div key={step} className="animate-step-in w-full space-y-6">
          {/* STEP 1: UNFORGETTABLE WELCOME HERO */}
          {step === 1 && (
            <div className="relative overflow-hidden rounded-[32px] border-2 border-[#E2ECF5] border-b-[5px] bg-white px-6 py-8 text-center shadow-[0_20px_56px_-18px_rgba(14,70,130,0.14)] sm:px-12 sm:py-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-52 bg-gradient-to-b from-[#E8F6FF]/85 via-[#F6FBFF]/40 to-transparent"
              />
              <div className="relative mx-auto flex max-w-2xl flex-col items-center">
                {/* Pip Speech Pill */}
                <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border-2 border-[#CBE7FA] bg-white px-4 py-1.5 text-xs font-extrabold text-[#0284C7] shadow-[0_4px_14px_-4px_rgba(2,132,199,0.18)]">
                  <Sparkles className="h-3.5 w-3.5 text-[#14A8F0]" />
                  <span>{pipSpeech}</span>
                </div>

                {/* 132px Animated Breathing Pip Tabby Cat */}
                <div className="relative my-1 flex items-center justify-center">
                  <div
                    aria-hidden="true"
                    className="animate-orb-ring absolute h-36 w-36 rounded-full bg-[#38BDF8]/22"
                  />
                  <Mascot
                    mood="happy"
                    size={132}
                    className="animate-orb-float relative z-10"
                  />
                </div>

                <h1 className="font-display mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight text-[#15263E] sm:text-5xl">
                  Speak a new language for free —{' '}
                  <span className="bg-gradient-to-r from-[#2CC1FF] via-[#14A8F0] to-[#0284C7] bg-clip-text text-transparent">
                    for real.
                  </span>
                </h1>

                <p className="mt-4 max-w-lg text-sm font-semibold leading-relaxed text-[#52657E] sm:text-base">
                  Bite-sized daily lessons, tap-to-translate audio stories, and a live AI voice
                  tutor you can talk to anytime — zero paywalls.
                </p>

                {/* 3 Crisp Multi-Color BrandIcon Value Pills */}
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <span className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#E2ECF5] border-b-[3px] bg-white px-3.5 py-2 text-xs font-extrabold text-[#15263E]">
                    <LearnHouseIcon size={20} />
                    1,920 Offline Lessons
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#E2ECF5] border-b-[3px] bg-white px-3.5 py-2 text-xs font-extrabold text-[#15263E]">
                    <GemIcon size={19} />
                    64 Interactive Stories
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#E2ECF5] border-b-[3px] bg-white px-3.5 py-2 text-xs font-extrabold text-[#15263E]">
                    <SpeakMicIcon size={20} />
                    Free Live AI Voice Tutor
                  </span>
                </div>

                {/* Primary & Skip CTAs */}
                <div className="mt-8 flex w-full max-w-sm flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={goNext}
                    className="btn-emerald flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base tracking-wide"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="h-5 w-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playPopSound(soundEnabled);
                      onSkip();
                    }}
                    className="min-h-[38px] rounded-full px-4 py-1.5 text-xs font-bold text-[#52657E] transition hover:bg-[#F1F7FE] hover:text-[#15263E]"
                  >
                    Skip straight to app
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PIP SPEECH HEADER FOR STEPS 2–6 */}
          {step >= 2 && (
            <div className="flex items-center gap-3.5 sm:gap-4">
              <Mascot mood={pipMood} size={68} audioLevel={0.55} className="shrink-0" />
              <div className="relative flex-1 rounded-3xl border border-[#E4EDF7] bg-white px-4.5 py-3 shadow-[0_6px_20px_-6px_rgba(15,35,66,0.08)]">
                <span
                  aria-hidden="true"
                  className="absolute -left-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-b border-l border-[#E4EDF7] bg-white"
                />
                <p className="font-display text-sm font-extrabold leading-snug text-[#0F2744] sm:text-base">
                  {pipSpeech}
                </p>
              </div>
            </div>
          )}

          {/* STEP 2: CHOOSE YOUR LANGUAGE */}
          {step === 2 && (
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0F2744] sm:text-3xl">
                  Choose your language
                </h1>
                <p className="mt-1 text-xs font-medium text-[#5B6E87] sm:text-sm">
                  Tap any course to hear a live greeting — you can switch languages anytime!
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {LANGUAGES.map((lang) => {
                  const selected = lang.code === selectedLanguage;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleSelectLanguage(lang.code)}
                      className={`group relative flex min-h-[146px] flex-col items-start justify-between rounded-3xl border-2 border-b-[4px] p-4 text-left transition-all duration-150 active:translate-y-[2px] active:border-b-[2px] ${
                        selected
                          ? 'border-[#0EA5E9] bg-[#EEF8FF] shadow-[0_10px_24px_-10px_rgba(2,132,199,0.28)]'
                          : 'border-[#E2ECF5] bg-white hover:border-[#7DD3FC] hover:bg-[#F5FAFF]'
                      }`}
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <CountryFlag code={lang.code} size="md" />
                        {selected ? (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0EA5E9] text-white shadow-xs">
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </span>
                        ) : (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F1F7FE] text-[#7387A0] transition group-hover:bg-[#E0F4FF] group-hover:text-[#0284C7]">
                            <Volume2 className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 w-full">
                        <div className="font-display text-base font-extrabold leading-tight text-[#0F2744]">
                          {lang.name}
                        </div>
                        <div className="text-xs font-bold text-[#5B6E87]">{lang.nativeName}</div>
                        <div className="mt-1 text-[11px] font-semibold text-[#6C819B]">
                          Tutor: {lang.tutorName}
                        </div>
                      </div>

                      <span
                        className={`mt-2.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          selected
                            ? 'bg-white text-[#0284C7]'
                            : 'bg-[#F4F9FE] text-[#5B6E87]'
                        }`}
                      >
                        240 Lessons · Beginner → Confident
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Live Greeting Preview Pill */}
              <div className="card-tactile flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3.5">
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#6C819B]">
                    {langMeta.tutorName}&apos;s Greeting
                  </div>
                  <div className="font-display truncate text-sm font-extrabold text-[#0F2744]">
                    {langMeta.sampleGreeting}
                  </div>
                  <div className="text-xs font-medium text-[#5B6E87]">
                    {langMeta.sampleTranslation}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => speakPhrase(langMeta.sampleGreeting, langMeta.code)}
                  className="btn-sky inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2 text-xs"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Replay</span>
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: WHY ARE YOU LEARNING? */}
          {step === 3 && (
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0F2744] sm:text-3xl">
                  Why are you learning {langMeta.name}?
                </h1>
                <p className="mt-1 text-xs font-medium text-[#5B6E87] sm:text-sm">
                  We will tailor your welcome focus and motivation along the way.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {GOAL_REASONS.map((reason, idx) => {
                  const selected = goalReason === reason.id;
                  const isLastOdd = idx === GOAL_REASONS.length - 1;
                  return (
                    <button
                      key={reason.id}
                      type="button"
                      onClick={() => {
                        playPopSound(soundEnabled);
                        setGoalReason(reason.id);
                      }}
                      className={`flex min-h-[78px] items-center justify-between gap-3 rounded-3xl border-2 border-b-[4px] p-4 text-left transition-all duration-150 active:translate-y-[2px] active:border-b-[2px] ${
                        isLastOdd ? 'sm:col-span-2' : ''
                      } ${
                        selected
                          ? 'border-[#0EA5E9] bg-[#EEF8FF] shadow-[0_10px_24px_-10px_rgba(2,132,199,0.24)]'
                          : 'border-[#E2ECF5] bg-white hover:border-[#7DD3FC] hover:bg-[#F5FAFF]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <span
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
                          style={{
                            backgroundColor: reason.iconBg,
                            color: reason.iconColor,
                          }}
                        >
                          {reason.icon}
                        </span>
                        <div>
                          <div className="font-display text-base font-extrabold text-[#0F2744]">
                            {reason.title}
                          </div>
                          <div className="text-xs font-medium text-[#5B6E87]">
                            {reason.subtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                          selected
                            ? 'bg-[#0EA5E9] text-white'
                            : 'border border-[#D5E3F2] bg-[#F7FAFE]'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* STEP 4: PICK YOUR STARTING POINT */}
          {step === 4 && (
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0F2744] sm:text-3xl">
                  Pick your starting point
                </h1>
                <p className="mt-1 text-xs font-medium text-[#5B6E87] sm:text-sm">
                  All 4 course stages stay open — this sets where your {langMeta.name} path opens
                  first.
                </p>
              </div>

              <div className="space-y-3">
                {PLACEMENT_OPTIONS.map((option) => {
                  const selected = placement === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        playPopSound(soundEnabled);
                        setPlacement(option.id);
                      }}
                      style={
                        selected
                          ? {
                              borderColor: option.accentColor,
                              backgroundColor: option.softBg,
                            }
                          : undefined
                      }
                      className={`flex min-h-[96px] w-full items-center justify-between gap-4 rounded-3xl border-2 border-b-[4px] p-4.5 text-left transition-all duration-150 active:translate-y-[2px] active:border-b-[2px] sm:p-5 ${
                        selected
                          ? 'shadow-[0_10px_24px_-10px_rgba(2,132,199,0.22)]'
                          : 'border-[#E2ECF5] bg-white hover:border-[#7DD3FC] hover:bg-[#F5FAFF]'
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <span
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
                          style={{ backgroundColor: option.accentColor }}
                        >
                          {option.icon}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                              style={{ backgroundColor: option.accentColor }}
                            >
                              {option.stageBadge}
                            </span>
                            <span className="text-[11px] font-semibold text-[#6C819B]">
                              {option.preview}
                            </span>
                          </div>
                          <div className="font-display mt-1 text-base font-extrabold text-[#0F2744] sm:text-lg">
                            {option.title}
                          </div>
                          <div className="mt-0.5 text-xs font-medium text-[#5B6E87]">
                            {option.subtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                          selected
                            ? 'text-white'
                            : 'border border-[#D5E3F2] bg-[#F7FAFE]'
                        }`}
                        style={selected ? { backgroundColor: option.accentColor } : undefined}
                      >
                        {selected && <Check className="h-4 w-4 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}

                {/* 4th Highlighted Card: 1-Minute Adaptive Level Check */}
                <button
                  type="button"
                  onClick={() => {
                    playPopSound(soundEnabled);
                    setPlacementQuizOpen(true);
                  }}
                  className="flex min-h-[96px] w-full items-center justify-between gap-4 rounded-3xl border-2 border-[#7DD3FC] border-b-[4px] bg-gradient-to-r from-[#EBF7FF] via-[#F5FBFF] to-white p-4.5 text-left shadow-[0_8px_24px_-10px_rgba(2,132,199,0.2)] transition-all duration-150 hover:border-[#38BDF8] active:translate-y-[2px] active:border-b-[2px] sm:p-5"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white shadow-xs">
                      <Sparkles className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0EA5E9] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                          <Sparkles className="h-3 w-3" />
                          <span>1-Min Adaptive Check</span>
                        </span>
                        {placementQuizResult ? (
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-[#0284C7] shadow-xs">
                            Placed in {placementQuizResult.stageLabel} ({placementQuizResult.correctCount}/
                            {placementQuizResult.totalQuestions})
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold text-[#0284C7]">
                            5 quick questions · Beginner → Confident
                          </span>
                        )}
                      </div>
                      <div className="font-display mt-1 text-base font-extrabold text-[#0F2744] sm:text-lg">
                        Not sure? Take a 1-Minute Level Check
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-[#5B6E87]">
                        Pip checks your {langMeta.name} ear and places you in the exact right stage
                        automatically.
                      </div>
                    </div>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0EA5E9] text-white shadow-xs">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </button>
              </div>
            </section>
          )}

          {/* STEP 5: SET YOUR DAILY GOAL */}
          {step === 5 && (
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0F2744] sm:text-3xl">
                  Set your daily XP goal
                </h1>
                <p className="mt-1 text-xs font-medium text-[#5B6E87] sm:text-sm">
                  This powers your Daily XP ring and Quest bar. You can adjust it anytime in
                  Settings!
                </p>
              </div>

              <div className="space-y-2.5">
                {DAILY_GOALS.map((goal) => {
                  const selected = dailyGoal === goal.xp;
                  return (
                    <button
                      key={goal.xp}
                      type="button"
                      onClick={() => {
                        playPopSound(soundEnabled);
                        setDailyGoal(goal.xp);
                      }}
                      className={`flex min-h-[74px] w-full items-center justify-between gap-3 rounded-3xl border-2 border-b-[4px] px-4.5 py-3.5 text-left transition-all duration-150 active:translate-y-[2px] active:border-b-[2px] sm:px-5 ${
                        selected
                          ? 'border-[#0EA5E9] bg-[#EEF8FF] shadow-[0_10px_24px_-10px_rgba(2,132,199,0.22)]'
                          : 'border-[#E2ECF5] bg-white hover:border-[#7DD3FC] hover:bg-[#F5FAFF]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#FDE2B4] bg-[#FFF8EB]">
                          <StreakFlameIcon size={24} active />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-base font-extrabold text-[#0F2744]">
                              {goal.label}
                            </span>
                            {goal.recommended && (
                              <span className="rounded-full bg-[#0EA5E9] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                                Recommended
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-medium text-[#5B6E87]">
                            {goal.description}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <div className="text-right">
                          <div className="font-display text-sm font-extrabold text-[#0F2744]">
                            {goal.xp} XP
                          </div>
                          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6C819B]">
                            <Clock className="h-3 w-3" />
                            <span>{goal.minutes}</span>
                          </div>
                        </div>
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full ${
                            selected
                              ? 'bg-[#0EA5E9] text-white'
                              : 'border border-[#D5E3F2] bg-[#F7FAFE]'
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* STEP 6: INSTANT 1-QUESTION WARMUP & STREAK IGNITION */}
          {step === 6 && (
            <section className="space-y-4">
              <div className="rounded-[28px] border border-[#E4EDF7] bg-white p-5 shadow-[0_12px_36px_-12px_rgba(14,70,130,0.1)] sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F6FF] px-3 py-1 text-[11px] font-extrabold text-[#0284C7]">
                    <CountryFlag code={langMeta.code} size="xs" />
                    <span>First {langMeta.name} Warmup · +15 XP &amp; +25 Gems</span>
                  </span>
                  <span className="text-xs font-semibold text-[#6C819B]">
                    Zero hearts lost here!
                  </span>
                </div>

                {/* Phrase Prompt + Audio Controls */}
                <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#E4EDF7] bg-[#F7FAFE] p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6C819B]">
                      {warmupQuestion.instruction}
                    </div>
                    <div className="font-display mt-1 text-2xl font-extrabold tracking-tight text-[#0F2744] sm:text-3xl">
                      {warmupQuestion.prompt}
                    </div>
                    {warmupQuestion.promptRomanization && (
                      <div className="mt-0.5 text-sm font-bold text-[#0284C7]">
                        /{warmupQuestion.promptRomanization}/
                      </div>
                    )}
                  </div>

                  {warmupQuestion.speakText && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakPhrase(warmupQuestion.speakText!, selectedLanguage)}
                        className="btn-sky flex h-11 items-center gap-2 rounded-2xl px-4 text-sm"
                        aria-label="Listen to phrase"
                      >
                        <Volume2 className="h-4 w-4" />
                        <span>Listen</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          speakPhrase(warmupQuestion.speakText!, selectedLanguage, true)
                        }
                        className="btn-white flex h-11 w-11 items-center justify-center rounded-2xl text-[#0284C7]"
                        title="Listen slowly"
                        aria-label="Listen slowly"
                      >
                        <Turtle className="h-5 w-5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* 4 Sleek Options */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {warmupQuestion.options.map((opt, idx) => {
                    const isCorrectOption = opt.id === warmupQuestion.correctOptionId;
                    const isPicked = pickedOptionId === opt.id;
                    const wasWrong = wrongOptionIds.includes(opt.id);
                    const solved = warmupStatus === 'correct';

                    const cardStyle =
                      solved && isCorrectOption
                        ? 'border-2 border-[#22C55E] border-b-[4px] bg-[#ECFDF5] text-[#15803D]'
                        : wasWrong
                          ? 'border-2 border-[#FECDD3] border-b-[4px] bg-[#FFF5F5] text-[#BE123C] opacity-75'
                          : isPicked
                            ? 'border-2 border-[#0EA5E9] border-b-[4px] bg-[#EEF8FF]'
                            : 'border-2 border-[#E2ECF5] border-b-[4px] bg-white text-[#15263E] hover:border-[#7DD3FC] hover:bg-[#F5FAFF]';

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={solved}
                        onClick={() => handleCheckWarmupOption(opt.id)}
                        className={`flex min-h-[54px] items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-all duration-150 active:translate-y-[2px] active:border-b-[2px] sm:min-h-[62px] ${cardStyle}`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                              solved && isCorrectOption
                                ? 'bg-[#22C55E] text-white'
                                : 'bg-[#F1F7FE] text-[#5B6E87]'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div>
                            <div className="font-display text-sm font-extrabold sm:text-base">
                              {opt.text}
                            </div>
                            {opt.romanization && (
                              <div className="text-[11px] font-semibold text-[#5B6E87]">
                                /{opt.romanization}/
                              </div>
                            )}
                          </div>
                        </div>
                        {solved && isCorrectOption && (
                          <Check className="h-5 w-5 shrink-0 stroke-[3] text-[#16A34A]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Streak Ignition Celebration Panel */}
                {warmupStatus === 'correct' && (
                  <div className="animate-slide-in mt-5 rounded-2xl border border-[#86EFAC] bg-gradient-to-br from-[#ECFDF5] via-white to-[#FFFBEB] p-4 sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="font-display text-lg font-extrabold text-[#15803D] sm:text-xl">
                          Day 1 Streak Ignited!
                        </div>
                        {warmupQuestion.explanation && (
                          <p className="mt-0.5 text-xs font-medium text-[#3D526B]">
                            {warmupQuestion.explanation}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF5E6] px-3 py-1 text-xs font-extrabold text-[#CC6D00]">
                          <StreakFlameIcon size={16} active />
                          Day 1 Streak
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-extrabold text-[#B45309]">
                          <Zap className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                          +15 XP
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F6FF] px-3 py-1 text-xs font-extrabold text-[#0284C7]">
                          <GemIcon size={16} />
                          +25 Gems
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* ==================== BOTTOM ACTION BAR (STEPS 2–6) ==================== */}
        {step >= 2 && (
          <div className="glass-bar safe-pb sticky bottom-0 z-20 -mx-4 mt-4 border-t px-4 pb-3 pt-3 sm:static sm:mx-0 sm:mt-8 sm:border-t-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-0 sm:backdrop-blur-none">
            {step < 6 ? (
              <div className="flex items-center justify-between gap-3">
                <div className="hidden items-center gap-2 text-xs font-bold text-[#5B6E87] sm:flex">
                  <CountryFlag code={langMeta.code} size="xs" />
                  <span>
                    {langMeta.name} · {dailyGoal} XP/day
                  </span>
                </div>
                <button
                  type="button"
                  onClick={goNext}
                  className="btn-emerald flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-7 py-3 text-base sm:ml-auto sm:w-auto sm:min-w-[210px]"
                >
                  <span>Continue</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            ) : warmupStatus === 'correct' ? (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => finishOnboarding(true)}
                  className="btn-emerald flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-7 py-3 text-base sm:w-auto sm:min-w-[260px]"
                >
                  <span>Start My {langMeta.name} Path</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-between gap-2.5 sm:flex-row">
                <span className="text-center text-xs font-semibold text-[#5B6E87] sm:text-left">
                  Pick the right option above to earn +15 XP &amp; ignite Day 1!
                </span>

                <button
                  type="button"
                  onClick={() => finishOnboarding(false)}
                  className="btn-white flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-6 py-2.5 text-sm text-[#5B6E87] sm:w-auto"
                >
                  <span>Skip to {langMeta.name} Path</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      <PlacementQuizModal
        isOpen={placementQuizOpen}
        language={selectedLanguage}
        soundEnabled={soundEnabled}
        showRewardBadge={false}
        onApplyPlacement={({ sectionId, stageLabel, correctCount, totalQuestions }) => {
          setPlacement(sectionId);
          setPlacementQuizResult({ stageLabel, correctCount, totalQuestions });
          setPlacementQuizOpen(false);
          setStep(5);
        }}
        onClose={() => setPlacementQuizOpen(false)}
      />
    </div>
  );
}
