'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookmarkPlus,
  Check,
  ChevronDown,
  Keyboard,
  Shield,
  Sparkles,
  Turtle,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  getLanguageMeta,
  getTutorName,
  LANGUAGES,
  type LanguageCode,
  type OpenLingoState,
} from '@/lib/contract';
import {
  ensureTodayQuests,
  getDailyQuestDefs,
  getLast7DaysMeta,
  getLeagueTier,
  isXpBoostActive,
  MAX_HEARTS,
} from '@/lib/storage';
import { getCourseStats, getWordOfTheDay } from '@/lib/curriculum';
import { playChestSound, playCorrectSound, playPopSound, speakPhrase } from '@/lib/sounds';
import {
  CrownIcon,
  GemIcon,
  HeartIcon,
  LearnHouseIcon,
  PracticeTargetIcon,
  ProfileCatIcon,
  QuestsTrophyIcon,
  SpeakMicIcon,
  StreakFlameIcon,
} from './BrandIcons';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';

export type AppTab = 'learn' | 'speak' | 'practice' | 'quests' | 'profile';

interface AppShellProps {
  activeTab: AppTab;
  state: OpenLingoState;
  configured: boolean;
  onSelectTab: (tab: AppTab) => void;
  onSelectLanguage: (lang: LanguageCode) => void;
  onClaimDailyQuest: (questId: string, gemsReward: number) => void;
  onOpenShop: () => void;
  onOpenProfileSetup: () => void;
  onOpenQuickPracticeHeart: () => void;
  onBuyHeartRefill: () => void;
  onToggleSound: () => void;
  onOpenShortcuts: () => void;
  onSaveWordOfTheDay?: (item: {
    word: string;
    translation: string;
    pronunciation: string;
    example: string;
    language: LanguageCode;
  }) => void;
  children: React.ReactNode;
}

const LEAGUE_RIVALS = [
  { name: 'Maya', baseXp: 340, avatarBg: '#FFE27A', initial: 'M' },
  { name: 'Kenzo', baseXp: 255, avatarBg: '#CBEBFF', initial: 'K' },
  { name: 'Priya', baseXp: 190, avatarBg: '#FFD4D4', initial: 'P' },
  { name: 'Mateo', baseXp: 120, avatarBg: '#D4F0BC', initial: 'M' },
  { name: 'Chloe', baseXp: 65, avatarBg: '#EDD9FF', initial: 'C' },
  { name: 'Liam', baseXp: 45, avatarBg: '#FFE5CC', initial: 'L' },
  { name: 'Hana', baseXp: 30, avatarBg: '#D8F3DC', initial: 'H' },
  { name: 'Lucas', baseXp: 15, avatarBg: '#E2E8F0', initial: 'L' },
];

export function AppShell({
  activeTab,
  state,
  configured,
  onSelectTab,
  onSelectLanguage,
  onClaimDailyQuest,
  onOpenShop,
  onOpenProfileSetup,
  onOpenQuickPracticeHeart,
  onBuyHeartRefill,
  onToggleSound,
  onOpenShortcuts,
  onSaveWordOfTheDay,
  children,
}: AppShellProps) {
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [streakOpen, setStreakOpen] = useState(false);
  const [heartsOpen, setHeartsOpen] = useState(false);
  const [nowTs, setNowTs] = useState(() => Date.now());

  const langMenuRef = useRef<HTMLDivElement>(null);
  const streakRef = useRef<HTMLDivElement>(null);
  const heartsRef = useRef<HTMLDivElement>(null);

  const boostActive = isXpBoostActive(state, nowTs);
  const boostRemainingSec = boostActive
    ? Math.max(0, Math.ceil(((state.xpBoostUntil ?? 0) - nowTs) / 1000))
    : 0;

  useEffect(() => {
    if (!state.xpBoostUntil || state.xpBoostUntil <= Date.now()) return;
    const interval = window.setInterval(() => {
      setNowTs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [state.xpBoostUntil]);

  // Close popovers on outside click & Escape
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (langMenuRef.current && !langMenuRef.current.contains(target)) {
        setLangMenuOpen(false);
      }
      if (streakRef.current && !streakRef.current.contains(target)) {
        setStreakOpen(false);
      }
      if (heartsRef.current && !heartsRef.current.contains(target)) {
        setHeartsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangMenuOpen(false);
        setStreakOpen(false);
        setHeartsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const activeLang = getLanguageMeta(state.settings.preferredLanguage);
  const quests = ensureTodayQuests(state.dailyQuests);
  const dailyQuestDefs = useMemo(
    () => getDailyQuestDefs(state.dailyXpGoal),
    [state.dailyXpGoal]
  );
  const last7Days = useMemo(() => getLast7DaysMeta(), []);
  const historySet = useMemo(() => new Set(state.streakHistory), [state.streakHistory]);

  const activeMistakesCount = useMemo(
    () => (state.mistakes ?? []).filter((m) => m.language === activeLang.code).length,
    [state.mistakes, activeLang.code]
  );

  const claimableQuestsCount = dailyQuestDefs.filter((q) => {
    const cur = q.getCurrent(quests);
    return cur >= q.target && !quests.claimedIds.includes(q.id);
  }).length;

  const courseProgressByLang = useMemo(() => {
    const map: Partial<Record<LanguageCode, { percent: number; completed: number; total: number }>> =
      {};
    for (const lang of LANGUAGES) {
      const s = getCourseStats(lang.code, state.completedNodes);
      map[lang.code] = {
        percent: s.percent,
        completed: s.completedLessons,
        total: s.totalLessons,
      };
    }
    return map;
  }, [state.completedNodes]);

  const leagueTier = getLeagueTier(state.leagueXp);

  const leagueBoard = useMemo(() => {
    const entries = [
      ...LEAGUE_RIVALS.map((r) => ({ ...r, xp: r.baseXp, isYou: false })),
      {
        name: state.settings.userName?.trim() || 'You',
        xp: state.leagueXp,
        avatarBg: '#14A8F0',
        initial: (state.settings.userName?.trim() || 'Y')[0].toUpperCase(),
        isYou: true,
      },
    ];
    entries.sort((a, b) => b.xp - a.xp);
    return entries;
  }, [state.leagueXp, state.settings.userName]);

  const yourRank = leagueBoard.findIndex((e) => e.isYou) + 1;

  const wordOfTheDay = useMemo(
    () => getWordOfTheDay(activeLang.code),
    [activeLang.code]
  );

  const isWotdSaved = useMemo(() => {
    const key = wordOfTheDay.word.trim().toLowerCase();
    return state.flashcards.some(
      (c) => c.language === wordOfTheDay.language && c.word.trim().toLowerCase() === key
    );
  }, [state.flashcards, wordOfTheDay.language, wordOfTheDay.word]);

  // 5 vivid consumer navigation destinations powered by bespoke BrandIcons
  const navItems: {
    id: AppTab;
    label: string;
    desktopIcon: React.ReactNode;
    mobileIcon: React.ReactNode;
    desktopBadge?: React.ReactNode;
    mobileBadge?: React.ReactNode;
  }[] = [
    {
      id: 'learn',
      label: 'Learn',
      desktopIcon: <LearnHouseIcon size={28} />,
      mobileIcon: <LearnHouseIcon size={26} />,
    },
    {
      id: 'speak',
      label: 'Speak',
      desktopIcon: <SpeakMicIcon size={28} />,
      mobileIcon: <SpeakMicIcon size={26} />,
      desktopBadge: (
        <span className="rounded-full bg-[#E5F6FF] px-2 py-0.5 text-[10px] font-extrabold leading-none text-[#0284C7] ring-1 ring-[#7DD3FC]">
          LIVE
        </span>
      ),
      mobileBadge: (
        <span className="absolute right-0.5 top-0.5 rounded-full bg-[#E5F6FF] px-1 py-[1px] text-[7.5px] font-black leading-none text-[#0284C7] ring-1 ring-[#7DD3FC]">
          LIVE
        </span>
      ),
    },
    {
      id: 'practice',
      label: 'Practice',
      desktopIcon: <PracticeTargetIcon size={28} />,
      mobileIcon: <PracticeTargetIcon size={26} />,
      desktopBadge:
        activeMistakesCount > 0 ? (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF4B4B] px-1.5 text-[10px] font-extrabold text-white shadow-xs">
            {activeMistakesCount}
          </span>
        ) : undefined,
      mobileBadge:
        activeMistakesCount > 0 ? (
          <span className="absolute right-2.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full border border-white bg-[#FF4B4B] px-1 text-[9px] font-black text-white">
            {activeMistakesCount}
          </span>
        ) : undefined,
    },
    {
      id: 'quests',
      label: 'Quests',
      desktopIcon: <QuestsTrophyIcon size={28} />,
      mobileIcon: <QuestsTrophyIcon size={26} />,
      desktopBadge:
        claimableQuestsCount > 0 ? (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF9600] px-1.5 text-[10px] font-extrabold text-white shadow-xs">
            {claimableQuestsCount}
          </span>
        ) : boostActive ? (
          <span className="rounded-full bg-[#FFF7DC] px-1.5 py-0.5 text-[10px] font-extrabold text-[#B78103]">
            2x
          </span>
        ) : undefined,
      mobileBadge:
        claimableQuestsCount > 0 ? (
          <span className="absolute right-2.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full border border-white bg-[#FF9600] px-1 text-[9px] font-black text-white">
            {claimableQuestsCount}
          </span>
        ) : undefined,
    },
    {
      id: 'profile',
      label: 'Profile',
      desktopIcon: <ProfileCatIcon size={28} />,
      mobileIcon: <ProfileCatIcon size={26} />,
      desktopBadge: !configured ? (
        <span
          className="h-2.5 w-2.5 rounded-full bg-[#FF9600] ring-2 ring-[#FFF4E0]"
          title="LiveKit Setup Needed"
        />
      ) : undefined,
      mobileBadge: !configured ? (
        <span className="absolute right-3.5 top-1.5 h-2 w-2 rounded-full border border-white bg-[#FF9600]" />
      ) : undefined,
    },
  ];

  const boostLabel = `${Math.floor(boostRemainingSec / 60)}:${String(
    boostRemainingSec % 60
  ).padStart(2, '0')}`;

  return (
    <div className="min-h-screen bg-white text-[#15263E]">
      {/* ==================== PURE WHITE CONSUMER LEFT SIDEBAR (DESKTOP lg+) ==================== */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[252px] flex-col justify-between border-r-2 border-[#EDF3F9] bg-white px-4 py-6 lg:flex">
        <div className="space-y-7">
          {/* Iconic OpenLingo Brand Wordmark + Pip Cat Mascot */}
          <button
            type="button"
            onClick={() => onSelectTab('learn')}
            className="group flex items-center gap-2.5 rounded-2xl px-2 py-1 text-left transition hover:opacity-95"
          >
            <Mascot
              mood="happy"
              size={44}
              className="transition-transform duration-200 group-hover:scale-105"
            />
            <div className="leading-none">
              <span className="font-display block text-[26px] font-bold tracking-tight text-[#0EA5E9]">
                OpenLingo
              </span>
              <span className="mt-0.5 block text-[11px] font-extrabold tracking-wide text-[#7A8FA8]">
                LEARN &amp; SPEAK LIVE
              </span>
            </div>
          </button>

          {/* 5 Unmistakable Consumer Nav Items */}
          <nav className="space-y-2" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`font-display flex w-full items-center justify-between rounded-2xl border-2 px-3.5 py-2.5 text-[15px] transition-all duration-150 active:scale-[0.985] ${
                    active
                      ? 'border-[#7DD3FC] bg-[#E5F6FF] font-extrabold tracking-wide text-[#0284C7]'
                      : 'border-transparent font-semibold text-[#52657E] hover:bg-[#F4F9FE] hover:text-[#15263E]'
                  }`}
                >
                  <span className="flex items-center gap-3.5">
                    <span className="flex items-center justify-center transition-transform duration-150 group-hover:scale-105">
                      {item.desktopIcon}
                    </span>
                    <span className="uppercase tracking-wider">{item.label}</span>
                  </span>
                  {item.desktopBadge}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Crisp Sidebar Footer */}
        <div className="space-y-2 border-t-2 border-[#EDF3F9] pt-4">
          <button
            type="button"
            onClick={onOpenProfileSetup}
            className="flex w-full items-center justify-between rounded-2xl border-2 border-[#E5EDF5] bg-white px-3 py-2 text-[11px] font-extrabold text-[#3D526B] transition hover:border-[#7DD3FC] hover:bg-[#F4FAFF]"
            title={
              configured
                ? 'LiveKit Cloud Connected — open Settings & Setup'
                : 'Connect LiveKit Cloud keys in Profile → Settings & Setup'
            }
          >
            <span className="flex items-center gap-1.5 truncate">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#0EA5E9]" />
              <span className="truncate">
                {configured ? 'Live Voice Ready' : 'Setup Live Voice'}
              </span>
            </span>
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                configured ? 'bg-[#22C55E]' : 'animate-pulse bg-[#FF9600]'
              }`}
            />
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleSound}
              className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#E5EDF5] bg-white py-2 text-xs font-extrabold text-[#52657E] transition hover:border-[#BAE6FD] hover:bg-[#F4FAFF] hover:text-[#15263E] active:scale-[0.98]"
              title={state.settings.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            >
              {state.settings.soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#0EA5E9]" />
                  <span>Sound</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-[#8599B2]" />
                  <span>Muted</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenShortcuts}
              className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#E5EDF5] bg-white py-2 text-xs font-extrabold text-[#52657E] transition hover:border-[#BAE6FD] hover:bg-[#F4FAFF] hover:text-[#0284C7] active:scale-[0.98]"
              title="Keyboard Shortcuts (?)"
              aria-label="Keyboard Shortcuts"
            >
              <Keyboard className="h-3.5 w-3.5" />
              <span>Keys</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ==================== CRISP MOBILE & TABLET HEADER (< xl) ==================== */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b-2 border-[#EDF3F9] bg-white/95 px-3.5 py-2 backdrop-blur-xl xl:hidden lg:ml-[252px]">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('learn')}
            className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl pr-0.5 lg:hidden"
            aria-label="OpenLingo Home"
          >
            <Mascot mood="happy" size={34} />
            <span className="font-display hidden text-[20px] font-bold tracking-tight text-[#0EA5E9] sm:inline">
              OpenLingo
            </span>
          </button>

          {/* Compact Language Switcher Pill */}
          <button
            type="button"
            onClick={() => {
              playPopSound(state.settings.soundEnabled);
              setLangMenuOpen((o) => !o);
            }}
            className="flex min-h-[36px] items-center gap-1.5 rounded-full border-2 border-[#E5EDF5] bg-white px-2.5 py-1 text-xs font-extrabold text-[#15263E] transition hover:border-[#7DD3FC] hover:bg-[#F4FAFF] active:scale-[0.98]"
            aria-label={`Switch course, currently ${activeLang.name}`}
          >
            <CountryFlag code={activeLang.code} size="xs" />
            <span className="truncate">{activeLang.name}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#6C819B]" />
          </button>
        </div>

        {/* Clean Uncluttered Stats Strip with BrandIcons */}
        <div className="flex shrink-0 items-center gap-1">
          {boostActive && (
            <span className="hidden items-center gap-1 rounded-full bg-[#FFF7DC] px-2.5 py-1 text-[11px] font-extrabold text-[#B78103] sm:inline-flex">
              <Zap className="h-3.5 w-3.5 fill-[#FFC800] text-[#FF9600]" />
              2x {boostLabel}
            </span>
          )}
          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className="flex min-h-[36px] items-center gap-1 rounded-xl px-2 py-1 transition hover:bg-[#FFF6E8] active:scale-95"
            aria-label={`${state.streak.count} day streak — view profile`}
          >
            <StreakFlameIcon size={20} active={state.streak.count > 0} />
            <span
              className={`font-display text-[15px] font-bold ${
                state.streak.count > 0 ? 'text-[#FF9600]' : 'text-[#8FA3BA]'
              }`}
            >
              {state.streak.count}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="flex min-h-[36px] items-center gap-1 rounded-xl px-2 py-1 transition hover:bg-[#EDF8FF] active:scale-95"
            aria-label={`${state.gems} gems — open Gem Shop`}
          >
            <GemIcon size={20} />
            <span className="font-display text-[15px] font-bold text-[#0EA5E9]">
              {state.gems}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="flex min-h-[36px] items-center gap-1 rounded-xl px-2 py-1 transition hover:bg-[#FFF1F2] active:scale-95"
            aria-label={`${state.hearts} hearts — refill in Shop`}
          >
            <HeartIcon size={20} filled={state.hearts > 0} />
            <span className="font-display text-[15px] font-bold text-[#FF4B4B]">
              {state.hearts}
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Bottom-Sheet Course Picker (< xl) */}
      {langMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-[#15263E]/35 backdrop-blur-[3px] sm:items-start sm:justify-start sm:bg-transparent sm:backdrop-blur-none xl:hidden"
          onClick={() => setLangMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Switch language course"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up safe-pb w-full rounded-t-[28px] border-t-2 border-[#E5EDF5] bg-white px-4 pt-3 shadow-[0_-12px_40px_rgba(15,35,66,0.12)] sm:ml-4 sm:mt-16 sm:w-[400px] sm:rounded-3xl sm:border-2 sm:pb-4 sm:shadow-[0_20px_50px_-14px_rgba(15,35,66,0.18)] lg:ml-[268px]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#DCE8F5] sm:hidden" />
            <div className="mb-3 flex items-center justify-between px-1">
              <div>
                <h2 className="font-display text-lg font-bold text-[#15263E]">
                  Your Courses (8)
                </h2>
                <p className="text-[11px] font-bold text-[#52657E]">
                  Tap any language to switch instantly · {state.totalXp} Total XP
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLangMenuOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F6FB] text-[#52657E] transition hover:text-[#15263E]"
                aria-label="Close course switcher"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid max-h-[65vh] grid-cols-2 gap-2.5 overflow-y-auto pb-2">
              {LANGUAGES.map((lang) => {
                const selected = lang.code === activeLang.code;
                const xp = state.courseXp[lang.code] ?? 0;
                const prog = courseProgressByLang[lang.code] ?? {
                  percent: 0,
                  completed: 0,
                  total: 72,
                };
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      onSelectLanguage(lang.code);
                      setLangMenuOpen(false);
                    }}
                    className={`flex flex-col justify-between rounded-2xl border-2 p-3 text-left transition-all active:scale-[0.98] ${
                      selected
                        ? 'border-[#0EA5E9] bg-[#E5F6FF] shadow-[0_2px_0_#7DD3FC]'
                        : 'border-[#E5EDF5] bg-white hover:border-[#7DD3FC] hover:bg-[#F7FCFF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <CountryFlag code={lang.code} size="sm" />
                      {selected ? (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0EA5E9] text-white">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold text-[#6C819B]">{xp} XP</span>
                      )}
                    </div>
                    <div className="mt-2 min-w-0">
                      <div className="font-display truncate text-sm font-bold text-[#15263E]">
                        {lang.name}
                      </div>
                      <div className="truncate text-[11px] font-bold text-[#52657E]">
                        {lang.nativeName} · {prog.percent}%
                      </div>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E5EDF5]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#33C4FF] to-[#0284C7] transition-all"
                        style={{
                          width: prog.percent === 0 ? '0%' : `${Math.max(4, prog.percent)}%`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MAIN + RIGHT RAIL LAYOUT ==================== */}
      <div className="lg:pl-[252px]">
        <div className="mx-auto flex max-w-[1140px] items-start justify-center gap-8 px-3.5 py-3.5 pb-24 sm:px-6 lg:py-6 lg:pb-12">
          {/* CENTER MAIN STAGE */}
          <main className="min-w-0 flex-1">{children}</main>

          {/* ==================== RIGHT STICKY RAIL (xl+) — CRISP PURE WHITE CONSUMER CARDS ==================== */}
          <aside className="sticky top-6 hidden w-[328px] shrink-0 space-y-5 xl:block">
            {/* Unboxed Clean Top Stat Bar with Multi-Color BrandIcons */}
            <div className="flex items-center justify-between gap-1 px-1 py-0.5">
              {/* Language Course Switcher */}
              <div className="relative" ref={langMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    playPopSound(state.settings.soundEnabled);
                    setLangMenuOpen((o) => !o);
                    setStreakOpen(false);
                    setHeartsOpen(false);
                  }}
                  className="flex items-center gap-1.5 rounded-2xl px-2.5 py-2 transition hover:bg-[#F4F9FE] active:scale-95"
                  title="Switch language course"
                >
                  <CountryFlag code={activeLang.code} size="sm" />
                  <ChevronDown className="h-3.5 w-3.5 text-[#6C819B]" />
                </button>

                {langMenuOpen && (
                  <div className="animate-slide-in absolute left-0 top-12 z-40 w-72 rounded-3xl border-2 border-[#E5EDF5] bg-white p-3 shadow-[0_20px_50px_-14px_rgba(15,35,66,0.18)]">
                    <div className="mb-2 flex items-center justify-between px-2">
                      <span className="font-display text-xs font-bold uppercase tracking-wider text-[#6C819B]">
                        Your Courses (8)
                      </span>
                      <span className="text-[11px] font-extrabold text-[#0284C7]">
                        {state.totalXp} Total XP
                      </span>
                    </div>
                    <div className="max-h-80 space-y-1 overflow-y-auto pr-0.5">
                      {LANGUAGES.map((lang) => {
                        const selected = lang.code === activeLang.code;
                        const courseXp = state.courseXp[lang.code] ?? 0;
                        return (
                          <button
                            key={lang.code}
                            type="button"
                            onClick={() => {
                              onSelectLanguage(lang.code);
                              setLangMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-2xl border-2 px-3 py-2 text-left transition ${
                              selected
                                ? 'border-[#7DD3FC] bg-[#E5F6FF]'
                                : 'border-transparent hover:bg-[#F4F9FE]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <CountryFlag code={lang.code} size="sm" />
                              <div>
                                <div className="font-display text-sm font-bold text-[#15263E]">
                                  {lang.name}
                                </div>
                                <div className="text-[11px] font-semibold text-[#52657E]">
                                  Tutor: {getTutorName(lang.code, state.settings.voiceGender)}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-extrabold text-[#52657E]">
                                {courseXp} XP
                              </span>
                              {selected && <Check className="h-4 w-4 text-[#0284C7]" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Flame Streak with 7-Day Calendar Popover */}
              <div className="relative" ref={streakRef}>
                <button
                  type="button"
                  onClick={() => {
                    playPopSound(state.settings.soundEnabled);
                    setStreakOpen((o) => !o);
                    setLangMenuOpen(false);
                    setHeartsOpen(false);
                  }}
                  className="flex items-center gap-1.5 rounded-2xl px-2.5 py-2 transition hover:bg-[#FFF6E8] active:scale-95"
                >
                  <StreakFlameIcon size={24} active={state.streak.count > 0} />
                  <span
                    className={`font-display text-[15px] font-bold ${
                      state.streak.count > 0 ? 'text-[#FF9600]' : 'text-[#8FA3BA]'
                    }`}
                  >
                    {state.streak.count}
                  </span>
                </button>

                {streakOpen && (
                  <div className="animate-slide-in absolute right-0 top-12 z-40 w-72 rounded-3xl border-2 border-[#FFD599] bg-white p-5 shadow-[0_20px_50px_-14px_rgba(15,35,66,0.18)]">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-display text-lg font-bold text-[#15263E]">
                          {state.streak.count} Day Streak
                        </div>
                        <div className="text-xs font-semibold text-[#52657E]">
                          {state.streak.count > 0
                            ? 'Keep your daily fire burning!'
                            : 'Complete a lesson today to ignite!'}
                        </div>
                      </div>
                      <StreakFlameIcon size={38} active={state.streak.count > 0} />
                    </div>

                    <div className="mt-4 grid grid-cols-7 gap-1.5 rounded-2xl border border-[#E5EDF5] bg-[#F8FBFE] p-2.5">
                      {last7Days.map((day) => {
                        const active = historySet.has(day.dateStr);
                        return (
                          <div key={day.dateStr} className="flex flex-col items-center gap-1">
                            <span
                              className={`text-[10px] font-extrabold ${
                                day.isToday ? 'text-[#FF9600]' : 'text-[#7C92AA]'
                              }`}
                            >
                              {day.dayShort[0]}
                            </span>
                            <span
                              className={`flex h-7 w-7 items-center justify-center rounded-full ${
                                active
                                  ? 'bg-[#FF9600] text-white shadow-xs'
                                  : day.isToday
                                    ? 'border-2 border-dashed border-[#FF9600] bg-white text-[#FF9600]'
                                    : 'border border-[#E5EDF5] bg-white text-[#C9DDF1]'
                              }`}
                            >
                              {active ? (
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                              ) : (
                                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#E5F6FF] px-3 py-2 text-xs font-extrabold text-[#0284C7]">
                      <span className="flex items-center gap-1.5">
                        <Shield className="h-4 w-4 text-[#0EA5E9]" />
                        Streak Freezes
                      </span>
                      <span>{state.streakFreezes} / 2</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setStreakOpen(false);
                        onSelectTab('profile');
                      }}
                      className="btn-white mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs text-[#15263E]"
                    >
                      <Award className="h-3.5 w-3.5 text-[#0EA5E9]" />
                      <span>View 7-Day XP &amp; Profile</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Gems Counter */}
              <button
                type="button"
                onClick={onOpenShop}
                className="flex items-center gap-1.5 rounded-2xl px-2.5 py-2 transition hover:bg-[#EDF8FF] active:scale-95"
                title="Open Gem Shop"
              >
                <GemIcon size={24} />
                <span className="font-display text-[15px] font-bold text-[#0EA5E9]">
                  {state.gems}
                </span>
              </button>

              {/* Hearts Counter with Quick Refill Popover */}
              <div className="relative" ref={heartsRef}>
                <button
                  type="button"
                  onClick={() => {
                    playPopSound(state.settings.soundEnabled);
                    setHeartsOpen((o) => !o);
                    setLangMenuOpen(false);
                    setStreakOpen(false);
                  }}
                  className="flex items-center gap-1.5 rounded-2xl px-2.5 py-2 transition hover:bg-[#FFF1F2] active:scale-95"
                >
                  <HeartIcon size={24} filled={state.hearts > 0} />
                  <span className="font-display text-[15px] font-bold text-[#FF4B4B]">
                    {state.hearts}
                  </span>
                </button>

                {heartsOpen && (
                  <div className="animate-slide-in absolute right-0 top-12 z-40 w-68 rounded-3xl border-2 border-[#FECDD3] bg-white p-5 shadow-[0_20px_50px_-14px_rgba(15,35,66,0.18)]">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-bold text-[#15263E]">
                        Hearts ({state.hearts}/{MAX_HEARTS})
                      </span>
                      <div className="flex gap-1">
                        {Array.from({ length: MAX_HEARTS }).map((_, idx) => (
                          <HeartIcon key={idx} size={18} filled={idx < state.hearts} />
                        ))}
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold text-[#52657E]">
                      {state.hearts >= MAX_HEARTS
                        ? 'Your hearts are full—ready for any lesson!'
                        : 'Refill with Gems or do a quick Free Practice to earn a heart!'}
                    </p>
                    {state.hearts < MAX_HEARTS && (
                      <div className="mt-3.5 space-y-2">
                        <button
                          type="button"
                          onClick={() => {
                            onBuyHeartRefill();
                            setHeartsOpen(false);
                          }}
                          disabled={state.gems < 50}
                          className="btn-sky flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs disabled:opacity-50"
                        >
                          <GemIcon size={16} />
                          <span>Refill to 5/5 (50 Gems)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setHeartsOpen(false);
                            onOpenQuickPracticeHeart();
                          }}
                          className="btn-emerald flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs"
                        >
                          <HeartIcon size={16} filled />
                          <span>Free Quick Practice (+1 Heart)</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Active 2x XP Boost Mini Banner */}
            {boostActive && (
              <div className="flex items-center justify-between rounded-3xl border-2 border-[#FCD34D] bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7] px-4 py-3 shadow-[0_2px_0_#FDE68A]">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
                  <span className="font-display text-sm font-bold text-[#92400E]">
                    2x XP Boost Active
                  </span>
                </div>
                <span className="font-display rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#D97706] shadow-xs">
                  {boostLabel}
                </span>
              </div>
            )}

            {/* Card 1: Daily Quests */}
            <div className="space-y-4 rounded-3xl border-2 border-[#E5EDF5] bg-white p-5 shadow-[0_2px_0_#E5EDF5]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QuestsTrophyIcon size={24} />
                  <h2 className="font-display text-[17px] font-bold text-[#15263E]">
                    Daily Quests
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTab('quests')}
                  className="font-display text-xs font-bold uppercase tracking-wide text-[#0EA5E9] transition hover:text-[#0284C7]"
                >
                  View all
                </button>
              </div>

              <div className="space-y-3.5">
                {dailyQuestDefs.map((quest) => {
                  const current = Math.min(quest.target, quest.getCurrent(quests));
                  const pct = Math.round((current / quest.target) * 100);
                  const done = current >= quest.target;
                  const claimed = quests.claimedIds.includes(quest.id);

                  return (
                    <div key={quest.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-extrabold text-[#15263E]">
                          {quest.title}
                        </span>
                        {done && !claimed ? (
                          <button
                            type="button"
                            onClick={() => {
                              playChestSound(state.settings.soundEnabled);
                              onClaimDailyQuest(quest.id, quest.gemsReward);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-b from-[#FFE047] to-[#FFC000] px-2.5 py-0.5 text-[11px] font-extrabold text-[#5A3800] shadow-xs transition hover:brightness-105 active:scale-95"
                          >
                            <GemIcon size={14} />
                            +{quest.gemsReward}
                          </button>
                        ) : claimed ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-extrabold text-[#16A34A]">
                            <Check className="h-3.5 w-3.5 stroke-[3]" /> Done
                          </span>
                        ) : (
                          <span className="shrink-0 text-[11px] font-extrabold text-[#6C819B]">
                            {current}/{quest.target}
                          </span>
                        )}
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EDF3F9]">
                        <div
                          className={`${pct > 0 && !done ? 'progress-shimmer' : ''} relative h-full overflow-hidden rounded-full transition-all duration-500`}
                          style={{
                            width: `${pct}%`,
                            background: done
                              ? 'linear-gradient(90deg, #FFD84D, #FF9600)'
                              : 'linear-gradient(90deg, #33C4FF, #0EA5E9)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Card 2: Weekly League */}
            <div className="space-y-4 rounded-3xl border-2 border-[#E5EDF5] bg-white p-5 shadow-[0_2px_0_#E5EDF5]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#FFF0B3]"
                    style={{ backgroundColor: leagueTier.bg }}
                  >
                    <QuestsTrophyIcon size={24} />
                  </span>
                  <div>
                    <h2 className="font-display text-[17px] font-bold leading-tight text-[#15263E]">
                      {leagueTier.name}
                    </h2>
                    <div className="text-[11px] font-bold text-[#52657E]">
                      Rank #{yourRank} · Top 3 advance
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTab('quests')}
                  className="font-display text-xs font-bold uppercase tracking-wide text-[#0EA5E9] transition hover:text-[#0284C7]"
                >
                  Board
                </button>
              </div>

              <div className="space-y-1.5">
                {leagueBoard.slice(0, 4).map((entry, idx) => (
                  <div
                    key={entry.name}
                    className={`flex items-center justify-between rounded-2xl border-2 px-3 py-2 text-xs transition ${
                      entry.isYou
                        ? 'border-[#7DD3FC] bg-[#E5F6FF] font-extrabold text-[#0284C7]'
                        : 'border-transparent bg-white font-bold text-[#3D526B] hover:bg-[#F7FAFE]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`font-display w-4 text-center text-sm font-bold ${
                          idx === 0
                            ? 'text-[#FF9600]'
                            : idx < 3
                              ? 'text-[#0EA5E9]'
                              : 'text-[#8599B2]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-extrabold"
                        style={{
                          backgroundColor: entry.avatarBg,
                          color: entry.isYou ? '#FFFFFF' : '#15263E',
                        }}
                      >
                        {entry.initial}
                      </span>
                      <span className="truncate">
                        {entry.isYou ? `${entry.name} (You)` : entry.name}
                      </span>
                    </div>
                    <span className="font-display font-bold">{entry.xp} XP</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Card 3: Word of the Day */}
            <div className="rounded-3xl border-2 border-[#E5EDF5] bg-white p-5 shadow-[0_2px_0_#E5EDF5]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7DC] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#B45309]">
                  <CrownIcon size={15} />
                  Word of the Day
                </span>
                <span className="text-[11px] font-extrabold text-[#6C819B]">
                  Unit {wordOfTheDay.unitNumber}
                </span>
              </div>

              <div className="mt-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-display truncate text-xl font-bold text-[#15263E]">
                    {wordOfTheDay.word}
                  </div>
                  <span className="shrink-0 text-xs font-extrabold text-[#0EA5E9]">
                    {wordOfTheDay.translation}
                  </span>
                </div>
                {wordOfTheDay.romanization && (
                  <div className="text-[11px] font-bold text-[#0EA5E9]">
                    /{wordOfTheDay.romanization}/
                  </div>
                )}
                <p className="mt-1.5 line-clamp-2 text-xs font-semibold leading-relaxed text-[#52657E]">
                  &ldquo;{wordOfTheDay.example}&rdquo;
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakPhrase(wordOfTheDay.word, wordOfTheDay.language, false)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E5F6FF] text-[#0284C7] transition hover:bg-[#CFEFFF] active:scale-95"
                    aria-label={`Listen to Word of the Day: ${wordOfTheDay.word}`}
                    title="Listen normal speed"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => speakPhrase(wordOfTheDay.word, wordOfTheDay.language, true)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#E5EDF5] bg-white text-[#52657E] transition hover:border-[#7DD3FC] hover:text-[#0284C7] active:scale-95"
                    aria-label={`Listen slowly to Word of the Day: ${wordOfTheDay.word}`}
                    title="Listen slowly (0.7x)"
                  >
                    <Turtle className="h-4 w-4" />
                  </button>
                </div>

                {onSaveWordOfTheDay && (
                  <button
                    type="button"
                    disabled={isWotdSaved}
                    onClick={() => {
                      playCorrectSound(state.settings.soundEnabled);
                      onSaveWordOfTheDay({
                        word: wordOfTheDay.word,
                        translation: wordOfTheDay.translation,
                        pronunciation: wordOfTheDay.romanization,
                        example: wordOfTheDay.example,
                        language: wordOfTheDay.language,
                      });
                    }}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-extrabold transition active:scale-95 ${
                      isWotdSaved
                        ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]'
                        : 'border-[#7DD3FC] bg-white text-[#0284C7] hover:bg-[#E5F6FF]'
                    }`}
                  >
                    {isWotdSaved ? (
                      <>
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        <span>Save Card</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* ==================== CRISP CONSUMER MOBILE BOTTOM DOCK (< lg) ==================== */}
      <nav
        aria-label="Mobile navigation"
        className="safe-pb fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 gap-1 border-t-2 border-[#EDF3F9] bg-white/96 px-2 pt-1.5 shadow-[0_-6px_24px_rgba(15,35,66,0.06)] backdrop-blur-xl lg:hidden"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setLangMenuOpen(false);
                onSelectTab(item.id);
              }}
              className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-2xl border-2 py-1 text-[11px] transition-all duration-150 active:scale-95 ${
                active
                  ? 'border-[#7DD3FC] bg-[#E5F6FF] font-extrabold text-[#0284C7]'
                  : 'border-transparent font-bold text-[#6C819B]'
              }`}
            >
              <span className="flex items-center justify-center">{item.mobileIcon}</span>
              <span className="font-display leading-none">{item.label}</span>
              {item.mobileBadge}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
