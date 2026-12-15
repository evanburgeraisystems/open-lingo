'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Check,
  Copy,
  Crown,
  Download,
  Flame,
  Gem,
  Globe,
  GraduationCap,
  Mic,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trophy,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  LANGUAGES,
  type LanguageCode,
  type OpenLingoState,
} from '@/lib/contract';
import type { StageLabel } from '@/lib/course-types';
import { getCourseStats } from '@/lib/curriculum';
import {
  ACHIEVEMENTS,
  type AchievementDef,
  buildProgressSummaryText,
  ensureTodayQuests,
  exportStateJson,
  getLast7DaysMeta,
  getLeagueTier,
  getTodayDateString,
  getWordsLearnedCount,
  importStateJson,
} from '@/lib/storage';
import { playCorrectSound, playPopSound } from '@/lib/sounds';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';

export interface ProfileModalProps {
  open: boolean;
  state: OpenLingoState;
  onClose: () => void;
  onSelectLanguage: (lang: LanguageCode) => void;
  onOpenSettings: () => void;
  onImportState?: (nextState: OpenLingoState) => void;
}

function renderAchievementIcon(icon: AchievementDef['icon']) {
  switch (icon) {
    case 'flame':
      return <Flame className="h-4 w-4" />;
    case 'star':
      return <Star className="h-4 w-4" />;
    case 'mic':
      return <Mic className="h-4 w-4" />;
    case 'book':
      return <BookOpen className="h-4 w-4" />;
    case 'gem':
      return <Gem className="h-4 w-4" />;
    case 'globe':
      return <Globe className="h-4 w-4" />;
    case 'zap':
      return <Zap className="h-4 w-4" />;
    case 'crown':
      return <Crown className="h-4 w-4" />;
  }
}

function getStageMilestone(completedLessons: number): StageLabel {
  if (completedLessons >= 54) return 'Confident';
  if (completedLessons >= 36) return 'Conversational';
  if (completedLessons >= 18) return 'Everyday';
  return 'Beginner';
}

const STAGE_PILL_STYLES: Record<StageLabel, { bg: string; border: string; fg: string }> = {
  Beginner: { bg: '#E0F4FF', border: '#BAE6FD', fg: '#0369A1' },
  Everyday: { bg: '#EAF2FF', border: '#BFDBFE', fg: '#1D4ED8' },
  Conversational: { bg: '#FFF4E0', border: '#FFD79A', fg: '#CC6D00' },
  Confident: { bg: '#F6ECFF', border: '#DFC2FF', fg: '#7A32B8' },
};

export function ProfileModal({
  open,
  state,
  onClose,
  onSelectLanguage,
  onOpenSettings,
  onImportState,
}: ProfileModalProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [backupToast, setBackupToast] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setBackupToast(null);
      setCopiedSummary(false);
    }
  }, [open]);

  const handleCopySummary = async () => {
    const summary = buildProgressSummaryText(state);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(summary);
      } else {
        const ta = document.createElement('textarea');
        ta.value = summary;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      playCorrectSound(state.settings.soundEnabled);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2200);
    }
  };

  const handleExportBackup = () => {
    playPopSound(state.settings.soundEnabled);
    const json = exportStateJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `openlingo-progress-${getTodayDateString()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupToast({
      kind: 'success',
      text: `Exported openlingo-progress-${getTodayDateString()}.json!`,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importStateJson(text);
      if (!res.ok) {
        setBackupToast({ kind: 'error', text: res.error });
        return;
      }
      onImportState?.(res.state);
      playCorrectSound(res.state.settings.soundEnabled);
      setBackupToast({
        kind: 'success',
        text: `Progress restored! ${res.state.totalXp} XP & ${res.state.streak.count}-day streak loaded.`,
      });
    } catch {
      setBackupToast({
        kind: 'error',
        text: 'Could not read that file. Please try another .json backup.',
      });
    }
  };
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const last7Days = useMemo(() => getLast7DaysMeta(), []);
  const todayQuests = useMemo(
    () => ensureTodayQuests(state.dailyQuests),
    [state.dailyQuests]
  );

  const dailyXpGoal = state.dailyXpGoal > 0 ? state.dailyXpGoal : 50;
  const weeklyBars = useMemo(() => {
    return last7Days.map((day) => {
      const recorded = state.dailyXpHistory?.[day.dateStr] ?? 0;
      const xp = day.isToday ? Math.max(recorded, todayQuests.xpEarnedToday) : recorded;
      return {
        ...day,
        xp,
        goalMet: xp >= dailyXpGoal,
      };
    });
  }, [last7Days, state.dailyXpHistory, todayQuests.xpEarnedToday, dailyXpGoal]);

  const weeklyTotalXp = useMemo(
    () => weeklyBars.reduce((sum, d) => sum + d.xp, 0),
    [weeklyBars]
  );

  const chartScaleMax = useMemo(() => {
    const highestBar = Math.max(...weeklyBars.map((b) => b.xp), 0);
    return Math.max(dailyXpGoal * 1.25, highestBar * 1.15, 60);
  }, [weeklyBars, dailyXpGoal]);

  const goalLinePct = Math.min(92, Math.round((dailyXpGoal / chartScaleMax) * 100));

  const leagueTier = getLeagueTier(state.leagueXp);
  const wordsLearned = useMemo(() => getWordsLearnedCount(state), [state]);
  const lessonsCompleted = useMemo(
    () => Object.keys(state.completedNodes).filter((id) => !id.startsWith('__')).length,
    [state.completedNodes]
  );

  const polyglotCourses = useMemo(() => {
    return LANGUAGES.map((lang) => {
      const stats = getCourseStats(lang.code, state.completedNodes);
      const xp = state.courseXp[lang.code] ?? 0;
      return {
        lang,
        stats,
        xp,
        milestone: getStageMilestone(stats.completedLessons),
      };
    }).sort((a, b) => {
      if (a.lang.code === state.settings.preferredLanguage) return -1;
      if (b.lang.code === state.settings.preferredLanguage) return 1;
      return b.xp - a.xp;
    });
  }, [state.completedNodes, state.courseXp, state.settings.preferredLanguage]);

  const achievementRows = useMemo(() => {
    return ACHIEVEMENTS.map((ach) => {
      const { current, target } = ach.getProgress(state);
      const unlocked = state.unlockedAchievements.includes(ach.id) || current >= target;
      const pct = Math.min(100, Math.round((Math.min(current, target) / Math.max(1, target)) * 100));
      return { ach, current: Math.min(current, target), target, unlocked, pct };
    });
  }, [state]);

  const unlockedCount = achievementRows.filter((r) => r.unlocked).length;

  if (!open) return null;

  const displayName = state.settings.userName?.trim() || 'Learner';
  const motivationLine =
    state.streak.count >= 7
      ? 'Unstoppable rhythm! Your habit is locked in.'
      : state.streak.count >= 3
        ? 'Momentum is building — keep your streak glowing!'
        : state.streak.count >= 1
          ? 'Day 1 ignited! Come back tomorrow to grow your flame.'
          : 'Finish any quick lesson or warmup to light your streak!';

  const statTiles = [
    {
      label: 'Total XP',
      value: state.totalXp.toLocaleString(),
      icon: <Zap className="h-4 w-4 fill-[#FFC800] text-[#FF9600]" />,
      bg: '#FFF9DC',
      border: '#FFE27A',
      fg: '#9C6900',
    },
    {
      label: 'Lessons Done',
      value: lessonsCompleted.toString(),
      icon: <GraduationCap className="h-4 w-4 text-[#0EA5E9]" />,
      bg: '#E0F4FF',
      border: '#BAE6FD',
      fg: '#0369A1',
    },
    {
      label: 'Stories Read',
      value: state.completedStories.length.toString(),
      icon: <BookOpen className="h-4 w-4 text-[#A450E0]" />,
      bg: '#F6ECFF',
      border: '#DFC2FF',
      fg: '#7A32B8',
    },
    {
      label: 'Mistakes Crushed',
      value: (state.resolvedMistakesCount ?? 0).toString(),
      icon: <ShieldCheck className="h-4 w-4 text-[#FF4B4B]" />,
      bg: '#FFF0F0',
      border: '#FFCACA',
      fg: '#C62828',
    },
    {
      label: 'Match Blitz Best',
      value: state.matchBestScore.toLocaleString(),
      icon: <Target className="h-4 w-4 text-[#FF9600]" />,
      bg: '#FFF4E0',
      border: '#FFD79A',
      fg: '#B85D00',
    },
    {
      label: 'Live Voice Calls',
      value: state.completedScenarios.length.toString(),
      icon: <Mic className="h-4 w-4 text-[#1CB0F6]" />,
      bg: '#EAF7FF',
      border: '#BCE6FF',
      fg: '#1189C4',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#172B4D]/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Learner Profile and Weekly Activity Stats"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border-2 border-[#DCE8F5] bg-[#F6FAFF] shadow-2xl sm:h-[88vh] sm:rounded-3xl sm:border-b-4"
      >
        {/* ==================== TOP BAR ==================== */}
        <div className="flex items-center justify-between border-b-2 border-[#DCE8F5] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#0EA5E9]" />
            <h2 className="font-display text-base font-black text-[#172B4D] sm:text-lg">
              My Profile &amp; Stats
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playPopSound(state.settings.soundEnabled);
                onClose();
                onOpenSettings();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-2xl border-2 border-[#DCE8F5] bg-[#F6FAFF] px-3 text-xs font-extrabold text-[#566B82] transition hover:border-[#B7D3EE] hover:text-[#172B4D]"
            >
              <Settings className="h-3.5 w-3.5 text-[#1CB0F6]" />
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-[#DCE8F5] bg-[#F6FAFF] text-[#566B82] transition hover:border-[#B7D3EE] hover:text-[#172B4D]"
              aria-label="Close profile"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ==================== SCROLLABLE BODY ==================== */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {/* 1. HERO BANNER */}
          <section className="rounded-3xl border-2 border-[#DCE8F5] bg-gradient-to-br from-white via-[#FBFDFF] to-[#E0F4FF] p-4 shadow-[0_4px_0_#DCE8F5] sm:p-5">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-3xl border-2 border-[#BAE6FD] bg-white shadow-sm">
                  <Mascot
                    mood={state.streak.count > 0 ? 'celebrating' : 'happy'}
                    size={64}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-2xl font-black tracking-tight text-[#172B4D]">
                      {displayName}
                    </h3>
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-black"
                      style={{
                        backgroundColor: leagueTier.bg,
                        borderColor: leagueTier.border,
                        color: leagueTier.color,
                      }}
                    >
                      <Trophy className="h-3 w-3" />
                      {leagueTier.name}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[#566B82]">
                    {motivationLine}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#FFD79A] bg-[#FFF4E0] px-2.5 py-0.5 text-[11px] font-black text-[#CC6D00]">
                      <Flame className="h-3.5 w-3.5 fill-[#FF9600] text-[#FF9600]" />
                      {state.streak.count} Day Streak
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#BAE6FD] bg-[#E0F4FF] px-2.5 py-0.5 text-[11px] font-black text-[#0369A1]">
                      <Sparkles className="h-3 w-3" />
                      {wordsLearned} {wordsLearned === 1 ? 'Word' : 'Words'} Learned
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#BCE6FF] bg-[#EAF7FF] px-2.5 py-0.5 text-[11px] font-black text-[#1189C4]">
                      <Gem className="h-3 w-3" />
                      {state.gems} Gems
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopySummary}
                className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-[3px] px-3.5 py-2 text-xs font-black transition active:translate-y-0.5 active:border-b-2 ${
                  copiedSummary
                    ? 'border-[#22C55E] bg-[#D9FBE8] text-[#15803D]'
                    : 'border-[#DCE8F5] bg-white text-[#364B63] hover:border-[#7DD3FC] hover:bg-[#E0F4FF] hover:text-[#0369A1]'
                }`}
              >
                {copiedSummary ? (
                  <>
                    <Check className="h-3.5 w-3.5 stroke-[3] text-[#16A34A]" />
                    <span>Copied! ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#1CB0F6]" />
                    <span>Copy Progress Summary</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* 2. 7-DAY XP ACTIVITY BAR CHART */}
          <section className="rounded-3xl border-2 border-[#DCE8F5] bg-white p-4 shadow-[0_4px_0_#DCE8F5] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-black text-[#172B4D]">
                  7-Day XP Activity
                </h3>
                <p className="text-xs font-semibold text-[#566B82]">
                  {weeklyTotalXp} XP earned in the last 7 days · Daily goal: {dailyXpGoal} XP
                </p>
              </div>
              <span className="rounded-full border border-[#BAE6FD] bg-[#E0F4FF] px-2.5 py-1 text-[11px] font-black text-[#0369A1]">
                Today: {weeklyBars[weeklyBars.length - 1]?.xp ?? 0}/{dailyXpGoal} XP
              </span>
            </div>

            {/* Tactile Bar Chart Stage with Dashed Goal Line */}
            <div className="relative mt-5 pt-2">
              <div className="mb-1.5 flex items-center justify-end">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4E0] px-2 py-0.5 text-[10px] font-black text-[#CC6D00]">
                  <span className="inline-block w-3 border-t-2 border-dashed border-[#FF9600]" />
                  Goal line: {dailyXpGoal} XP
                </span>
              </div>

              <div className="relative h-[156px] px-1">
                {/* Dashed Goal Reference Line aligned to the 112px bar track */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-[#FF9600]/70"
                  style={{ bottom: `${28 + Math.round((goalLinePct / 100) * 112)}px` }}
                />

                {/* 7 Columns */}
                <div className="relative z-20 grid h-full grid-cols-7 items-end gap-2 sm:gap-3">
                {weeklyBars.map((bar) => {
                  const heightPct =
                    bar.xp > 0
                      ? Math.max(10, Math.min(100, Math.round((bar.xp / chartScaleMax) * 100)))
                      : 0;
                  return (
                    <div
                      key={bar.dateStr}
                      className="flex h-full flex-col items-center justify-end gap-1.5"
                    >
                      <span
                        className={`text-[10px] font-black ${
                          bar.xp > 0
                            ? bar.goalMet
                              ? 'text-[#0284C7]'
                              : 'text-[#0EA5E9]'
                            : 'text-[#A3B8CE]'
                        }`}
                      >
                        {bar.xp > 0 ? bar.xp : '—'}
                      </span>

                      <div className="relative flex h-[112px] w-full max-w-[44px] items-end rounded-2xl bg-[#F6FAFF] p-1">
                        {bar.xp > 0 ? (
                          <div
                            className="w-full rounded-xl transition-all duration-500"
                            style={{
                              height: `${heightPct}%`,
                              backgroundColor: bar.goalMet
                                ? '#0EA5E9'
                                : bar.isToday
                                  ? '#29B6F6'
                                  : '#7DD3FC',
                              boxShadow: bar.goalMet
                                ? '0 3px 0 #0277BD'
                                : bar.isToday
                                  ? '0 3px 0 #0284C7'
                                  : 'none',
                            }}
                          />
                        ) : (
                          <div className="h-1.5 w-full rounded-full bg-[#DCE8F5]" />
                        )}
                      </div>

                      <span
                        className={`text-[11px] font-black ${
                          bar.isToday
                            ? 'rounded-full bg-[#E0F4FF] px-2 py-0.5 text-[#0369A1]'
                            : 'text-[#566B82]'
                        }`}
                      >
                        {bar.isToday ? 'Today' : bar.dayShort}
                      </span>
                    </div>
                  );
                })}
                </div>
              </div>
            </div>
          </section>

          {/* 3. 6 LIFETIME STAT TILES */}
          <section className="space-y-2.5">
            <h3 className="font-display px-1 text-sm font-black uppercase tracking-wider text-[#566B82]">
              Lifetime Stats
            </h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {statTiles.map((tile) => (
                <div
                  key={tile.label}
                  className="rounded-3xl border-2 border-[#DCE8F5] bg-white p-3.5 shadow-[0_4px_0_#DCE8F5]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-[#566B82]">
                      {tile.label}
                    </span>
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: tile.bg,
                        borderColor: tile.border,
                      }}
                    >
                      {tile.icon}
                    </span>
                  </div>
                  <div
                    className="font-display mt-1.5 text-2xl font-black tracking-tight"
                    style={{ color: tile.fg }}
                  >
                    {tile.value}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. POLYGLOT COURSE PROGRESS (ALL 8 LANGUAGES) */}
          <section className="rounded-3xl border-2 border-[#DCE8F5] bg-white p-4 shadow-[0_4px_0_#DCE8F5] sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-black text-[#172B4D]">
                  Polyglot Course Progress
                </h3>
                <p className="text-xs font-semibold text-[#566B82]">
                  Tap any course to switch immediately
                </p>
              </div>
              <span className="rounded-full bg-[#F6FAFF] px-2.5 py-1 text-[11px] font-black text-[#566B82]">
                8 Languages
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {polyglotCourses.map(({ lang, stats, xp, milestone }) => {
                const isActive = lang.code === state.settings.preferredLanguage;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      playPopSound(state.settings.soundEnabled);
                      onSelectLanguage(lang.code);
                      onClose();
                    }}
                    className={`flex flex-col gap-2 rounded-2xl border-2 p-3 text-left transition active:translate-y-0.5 ${
                      isActive
                        ? 'border-[#84D8FF] bg-[#EAF7FF]'
                        : 'border-[#DCE8F5] bg-[#F6FAFF] hover:border-[#B7D3EE] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CountryFlag code={lang.code} size="sm" />
                        <div>
                          <div className="font-display text-sm font-black text-[#172B4D]">
                            {lang.name}
                          </div>
                          <div className="text-[11px] font-bold text-[#566B82]">
                            {stats.completedLessons}/{stats.totalLessons} lessons · {xp} XP
                          </div>
                        </div>
                      </div>
                      <span
                        className="rounded-full border px-2.5 py-0.5 text-[10px] font-black"
                        style={{
                          backgroundColor: STAGE_PILL_STYLES[milestone].bg,
                          borderColor: STAGE_PILL_STYLES[milestone].border,
                          color: STAGE_PILL_STYLES[milestone].fg,
                        }}
                      >
                        {milestone}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white">
                        <div
                          className="h-full rounded-full bg-[#18A4E8] transition-all duration-500"
                          style={{
                            width:
                              stats.percent === 0 ? '0%' : `${Math.max(4, stats.percent)}%`,
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-black text-[#566B82]">
                        {stats.percent}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. ACHIEVEMENT TROPHY SHELF */}
          <section className="rounded-3xl border-2 border-[#DCE8F5] bg-white p-4 shadow-[0_4px_0_#DCE8F5] sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-black text-[#172B4D]">
                  Achievement Trophy Shelf
                </h3>
                <p className="text-xs font-semibold text-[#566B82]">
                  {unlockedCount} of {achievementRows.length} trophies unlocked
                </p>
              </div>
              <span className="rounded-full bg-[#FFF9DC] px-2.5 py-1 text-[11px] font-black text-[#A87600]">
                {Math.round((unlockedCount / Math.max(1, achievementRows.length)) * 100)}%
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {achievementRows.map(({ ach, current, target, unlocked, pct }) => (
                <div
                  key={ach.id}
                  className={`flex items-start gap-3 rounded-2xl border-2 p-3 ${
                    unlocked
                      ? 'border-[#FFE27A] bg-[#FFFDF2]'
                      : 'border-[#DCE8F5] bg-[#F6FAFF]'
                  }`}
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
                    style={{
                      backgroundColor: unlocked ? ach.badgeColor : '#B4CBE2',
                    }}
                  >
                    {renderAchievementIcon(ach.icon)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-display truncate text-sm font-black text-[#172B4D]">
                        {ach.title}
                      </span>
                      {unlocked ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#D9FBE8] px-2 py-0.5 text-[10px] font-black text-[#15803D]">
                          <Check className="h-3 w-3 stroke-[3]" />
                          Unlocked
                        </span>
                      ) : (
                        <span className="shrink-0 text-[10px] font-extrabold text-[#566B82]">
                          {current}/{target}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#566B82]">
                      {ach.description}
                    </p>
                    {!unlocked && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE8F5]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: pct === 0 ? '0%' : `${Math.max(6, pct)}%`,
                            backgroundColor: ach.badgeColor,
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 6. ZERO-DATABASE PROGRESS BACKUP (EXPORT / IMPORT JSON) */}
          <section className="rounded-3xl border-2 border-[#DCE8F5] bg-white p-4 shadow-[0_4px_0_#DCE8F5] sm:p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-base font-black text-[#172B4D]">
                  Progress Backup (.json)
                </h3>
                <p className="text-xs font-semibold text-[#566B82]">
                  Move your streak, XP, flashcards &amp; Legendary crowns to any device — 100% local, zero accounts.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border-2 border-[#84D8FF] border-b-[3px] bg-[#EAF7FF] px-3.5 py-2 text-xs font-black text-[#1189C4] transition hover:bg-[#DCF2FF] active:translate-y-0.5 active:border-b-2"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Backup (.json)</span>
                </button>

                {onImportState && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportFile}
                      className="hidden"
                      aria-label="Import OpenLingo progress backup JSON"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border-2 border-[#DCE8F5] border-b-[3px] bg-white px-3.5 py-2 text-xs font-black text-[#364B63] transition hover:border-[#B7D3EE] hover:bg-[#F6FAFF] active:translate-y-0.5 active:border-b-2"
                    >
                      <Upload className="h-3.5 w-3.5 text-[#0EA5E9]" />
                      <span>Import Backup</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {backupToast && (
              <div
                role="status"
                className={`mt-3 flex items-center gap-2 rounded-2xl border-2 px-3.5 py-2.5 text-xs font-extrabold ${
                  backupToast.kind === 'success'
                    ? 'border-[#86EFAC] bg-[#D9FBE8] text-[#15803D]'
                    : 'border-[#FFCACA] bg-[#FFF0F0] text-[#B83232]'
                }`}
              >
                {backupToast.kind === 'success' ? (
                  <Check className="h-4 w-4 shrink-0 text-[#16A34A]" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#FF4B4B]" />
                )}
                <span>{backupToast.text}</span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
