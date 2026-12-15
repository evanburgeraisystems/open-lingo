'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Check,
  Copy,
  Cpu,
  Crown,
  Download,
  Flame,
  Gem,
  Globe,
  GraduationCap,
  Mic,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  type AiMode,
  getLanguageMeta,
  getTutorName,
  LANGUAGES,
  type LanguageCode,
  type OpenLingoSettings,
  type OpenLingoState,
  type SetupStatusResponse,
  type VoiceGender,
} from '@/lib/contract';
import type { StageLabel } from '@/lib/course-types';
import { getCourseStats } from '@/lib/curriculum';
import {
  ACHIEVEMENTS,
  type AchievementDef,
  buildProgressSummaryText,
  DAILY_XP_GOAL_OPTIONS,
  ensureTodayQuests,
  exportStateJson,
  getLast7DaysMeta,
  getLeagueTier,
  getTodayDateString,
  getWordsLearnedCount,
  importStateJson,
} from '@/lib/storage';
import { playCorrectSound, playPopSound } from '@/lib/sounds';
import {
  type AvailableVoiceOption,
  clearConflictingVoiceOverride,
  getAvailableVoicesForLanguage,
  getPreferredVoiceName,
  setPreferredVoiceGender,
  setPreferredVoiceName,
  speakWithBestVoice,
} from '@/lib/voice-engine';
import {
  CrownIcon,
  GemIcon,
  PracticeTargetIcon,
  QuestsTrophyIcon,
  SpeakMicIcon,
  StreakFlameIcon,
} from './BrandIcons';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';
import { SetupWizard } from './SetupWizard';

export type ProfileSubTab = 'progress' | 'settings';

export interface ProfileHubViewProps {
  subTab: ProfileSubTab;
  onChangeSubTab: (tab: ProfileSubTab) => void;
  state: OpenLingoState;
  setupStatus: SetupStatusResponse | null;
  loadingStatus: boolean;
  onRefreshStatus: () => Promise<void>;
  onSelectLanguage: (lang: LanguageCode) => void;
  onUpdateSettings: (patch: Partial<OpenLingoSettings>) => void;
  onUpdateDailyXpGoal: (goal: number) => void;
  onReplayOnboarding: () => void;
  onImportState: (nextState: OpenLingoState) => void;
  onResetProgress: () => void;
  onStartPreview: () => void;
  onGoToLearn: () => void;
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
  if (completedLessons >= 180) return 'Confident';
  if (completedLessons >= 120) return 'Conversational';
  if (completedLessons >= 60) return 'Everyday';
  return 'Beginner';
}

const STAGE_PILL_STYLES: Record<StageLabel, { bg: string; border: string; fg: string }> = {
  Beginner: { bg: '#E0F4FF', border: '#BAE6FD', fg: '#0369A1' },
  Everyday: { bg: '#EAF2FF', border: '#BFDBFE', fg: '#1D4ED8' },
  Conversational: { bg: '#E6FAFC', border: '#A5F3FC', fg: '#0E7490' },
  Confident: { bg: '#F3EEFF', border: '#DDD6FE', fg: '#6D28D9' },
};

export function ProfileHubView({
  subTab,
  onChangeSubTab,
  state,
  setupStatus,
  loadingStatus,
  onRefreshStatus,
  onSelectLanguage,
  onUpdateSettings,
  onUpdateDailyXpGoal,
  onReplayOnboarding,
  onImportState,
  onResetProgress,
  onStartPreview,
  onGoToLearn,
}: ProfileHubViewProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [backupToast, setBackupToast] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeLanguage = state.settings.preferredLanguage;
  const activeVoiceGender: VoiceGender = state.settings.voiceGender ?? 'female';
  const activeLanguageMeta = getLanguageMeta(activeLanguage);
  const activeTutorName = getTutorName(activeLanguage, activeVoiceGender);
  const [availableVoices, setAvailableVoices] = useState<AvailableVoiceOption[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');
  const [testingVoice, setTestingVoice] = useState(false);

  useEffect(() => {
    const refreshVoices = () => {
      const list = getAvailableVoicesForLanguage(activeLanguage, activeVoiceGender);
      setAvailableVoices(list);
      const saved = getPreferredVoiceName(activeLanguage);
      if (saved && list.some((v) => v.name === saved)) {
        setSelectedVoiceName(saved);
      } else {
        setSelectedVoiceName('');
      }
    };

    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const synth = window.speechSynthesis;
      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', refreshVoices);
        return () => synth.removeEventListener('voiceschanged', refreshVoices);
      }
    }
    return undefined;
  }, [activeLanguage, activeVoiceGender]);

  const autoBestVoice = availableVoices[0] ?? null;
  const activeVoiceOption = selectedVoiceName
    ? availableVoices.find((v) => v.name === selectedVoiceName) ?? autoBestVoice
    : autoBestVoice;

  const handleSelectVoice = (voiceName: string) => {
    playPopSound(state.settings.soundEnabled);
    setSelectedVoiceName(voiceName);
    setPreferredVoiceName(activeLanguage, voiceName || null);
  };

  const handleSelectVoiceGender = (gender: VoiceGender) => {
    playPopSound(state.settings.soundEnabled);
    setPreferredVoiceGender(gender);
    if (clearConflictingVoiceOverride(activeLanguage, gender)) {
      setSelectedVoiceName('');
    }
    onUpdateSettings({ voiceGender: gender });
    const refreshed = getAvailableVoicesForLanguage(activeLanguage, gender);
    setAvailableVoices(refreshed);
  };

  const handleTestVoice = () => {
    setTestingVoice(true);
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      setTestingVoice(false);
    };
    const safetyTimer = window.setTimeout(finish, 6000);
    speakWithBestVoice(activeLanguageMeta.sampleGreeting, activeLanguage, {
      gender: activeVoiceGender,
      onEnd: () => {
        window.clearTimeout(safetyTimer);
        finish();
      },
    });
  };

  const configured = setupStatus?.configured ?? false;
  const geminiKeyAvailable = setupStatus?.geminiKeyAvailable ?? false;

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
  const displayName = state.settings.userName?.trim() || 'Learner';
  const motivationLine =
    state.streak.count >= 7
      ? 'Unstoppable rhythm! Your habit is locked in.'
      : state.streak.count >= 3
        ? 'Momentum is building — keep your streak glowing!'
        : state.streak.count >= 1
          ? 'Day 1 ignited! Come back tomorrow to grow your flame.'
          : 'Finish any quick lesson or warmup to light your streak!';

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
      onImportState(res.state);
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

  const selectMode = (mode: AiMode) => {
    playPopSound(state.settings.soundEnabled);
    onUpdateSettings({ aiMode: mode });
  };

  const statTiles = [
    {
      label: 'Total XP',
      value: state.totalXp.toLocaleString(),
      icon: <CrownIcon size={20} />,
      bg: '#FFF8DC',
      border: '#FDE68A',
      fg: '#9A5B00',
    },
    {
      label: 'Lessons Done',
      value: lessonsCompleted.toString(),
      icon: <GraduationCap className="h-4 w-4 text-[#0284C7]" />,
      bg: '#E5F6FF',
      border: '#BAE6FD',
      fg: '#0284C7',
    },
    {
      label: 'Stories Read',
      value: state.completedStories.length.toString(),
      icon: <BookOpen className="h-4 w-4 text-[#7C3AED]" />,
      bg: '#F3EEFF',
      border: '#DDD6FE',
      fg: '#6D28D9',
    },
    {
      label: 'Mistakes Crushed',
      value: (state.resolvedMistakesCount ?? 0).toString(),
      icon: <ShieldCheck className="h-4 w-4 text-[#E11D48]" />,
      bg: '#FFF1F2',
      border: '#FECDD3',
      fg: '#C81E1E',
    },
    {
      label: 'Match Blitz Best',
      value: state.matchBestScore.toLocaleString(),
      icon: <PracticeTargetIcon size={20} />,
      bg: '#FFF7ED',
      border: '#FED7AA',
      fg: '#C2410C',
    },
    {
      label: 'Live Voice Calls',
      value: state.completedScenarios.length.toString(),
      icon: <SpeakMicIcon size={20} />,
      bg: '#E5F6FF',
      border: '#BAE6FD',
      fg: '#0284C7',
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* ==================== APPLE-STYLE 2-PILL TOP SWITCHER ==================== */}
      <div
        role="tablist"
        aria-label="Profile sections"
        className="segmented-track grid grid-cols-2 gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'progress'}
          onClick={() => {
            playPopSound(state.settings.soundEnabled);
            onChangeSubTab('progress');
          }}
          className={`font-display flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs transition-all duration-150 active:scale-[0.98] sm:text-sm ${
            subTab === 'progress'
              ? 'segmented-pill-active font-extrabold'
              : 'font-bold text-[#5B6E87] hover:text-[#0F2744]'
          }`}
        >
          <Award className="h-4 w-4" />
          <span>My Progress</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'settings'}
          onClick={() => {
            playPopSound(state.settings.soundEnabled);
            onChangeSubTab('settings');
          }}
          className={`font-display flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs transition-all duration-150 active:scale-[0.98] sm:text-sm ${
            subTab === 'settings'
              ? 'segmented-pill-active font-extrabold'
              : 'font-bold text-[#5B6E87] hover:text-[#0F2744]'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">
            <span className="sm:hidden">Settings &amp; Setup</span>
            <span className="hidden sm:inline">Settings &amp; LiveKit Setup</span>
          </span>
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              configured ? 'bg-[#22C55E]' : 'animate-pulse bg-[#FF9600]'
            }`}
            title={configured ? 'LiveKit Connected' : 'Setup Needed'}
          />
        </button>
      </div>

      {/* ==================== TAB 1: MY PROGRESS ==================== */}
      {subTab === 'progress' && (
        <div className="space-y-5">
          {/* 1. HERO BANNER */}
          <section className="card-tactile bg-hero-dots bg-white p-5 sm:p-6">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-3xl border-2 border-[#BAE6FD] bg-[#F0F9FF]">
                  <Mascot
                    mood={state.streak.count > 0 ? 'celebrating' : 'happy'}
                    size={62}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl font-black tracking-tight text-[#15263E]">
                      {displayName}
                    </h1>
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold"
                      style={{
                        backgroundColor: leagueTier.bg,
                        borderColor: leagueTier.border,
                        color: leagueTier.color,
                      }}
                    >
                      <QuestsTrophyIcon size={14} />
                      {leagueTier.name}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#52657E]">
                    {motivationLine}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-extrabold text-[#C2410C] ring-1 ring-[#FED7AA]">
                      <StreakFlameIcon size={15} active={state.streak.count > 0} />
                      {state.streak.count} Day Streak
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F6FF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD]">
                      <Sparkles className="h-3 w-3" />
                      {wordsLearned} {wordsLearned === 1 ? 'Word' : 'Words'} Learned
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F9FF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD]">
                      <GemIcon size={15} />
                      {state.gems} Gems
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopySummary}
                className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border-2 px-4 py-2 text-xs font-extrabold transition active:scale-[0.98] ${
                  copiedSummary
                    ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                    : 'border-[#E5EDF5] bg-white text-[#15263E] hover:border-[#7DD3FC] hover:bg-[#F0F9FF] hover:text-[#0284C7]'
                }`}
              >
                {copiedSummary ? (
                  <>
                    <Check className="h-3.5 w-3.5 stroke-[3] text-[#16A34A]" />
                    <span>Copied! ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#14A8F0]" />
                    <span>Copy Progress Summary</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* 2. 7-DAY XP ACTIVITY BAR CHART */}
          <section className="card-tactile bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-black text-[#0F2744]">
                  7-Day XP Activity
                </h2>
                <p className="text-xs font-medium text-[#5B6E87]">
                  {weeklyTotalXp} XP earned in the last 7 days · Daily goal: {dailyXpGoal} XP
                </p>
              </div>
              <span className="rounded-full bg-[#E8F6FF] px-3 py-1 text-[11px] font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD]/80">
                Today: {weeklyBars[weeklyBars.length - 1]?.xp ?? 0}/{dailyXpGoal} XP
              </span>
            </div>

            <div className="relative mt-5 pt-2">
              <div className="mb-1.5 flex items-center justify-end">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[10px] font-extrabold text-[#C2410C]">
                  <span className="inline-block w-3 border-t-2 border-dashed border-[#FF9600]" />
                  Goal line: {dailyXpGoal} XP
                </span>
              </div>

              <div className="relative h-[156px] px-1">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-[#FF9600]/70"
                  style={{ bottom: `${28 + Math.round((goalLinePct / 100) * 112)}px` }}
                />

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
                          className={`text-[10px] font-extrabold ${
                            bar.xp > 0
                              ? bar.goalMet
                                ? 'text-[#0284C7]'
                                : 'text-[#0EA5E9]'
                              : 'text-[#A3B8CE]'
                          }`}
                        >
                          {bar.xp > 0 ? bar.xp : '—'}
                        </span>

                        <div className="relative flex h-[112px] w-full max-w-[44px] items-end rounded-2xl bg-[#F4F9FE] p-1">
                          {bar.xp > 0 ? (
                            <div
                              className="w-full rounded-xl transition-all duration-500"
                              style={{
                                height: `${heightPct}%`,
                                backgroundColor: bar.goalMet
                                  ? '#0284C7'
                                  : bar.isToday
                                    ? '#0EA5E9'
                                    : '#7DD3FC',
                              }}
                            />
                          ) : (
                            <div className="h-1.5 w-full rounded-full bg-[#E4EDF7]" />
                          )}
                        </div>

                        <span
                          className={`text-[11px] font-extrabold ${
                            bar.isToday
                              ? 'rounded-full bg-[#E8F6FF] px-2 py-0.5 text-[#0284C7]'
                              : 'text-[#5B6E87]'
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
            <h2 className="font-display px-1 text-xs font-extrabold uppercase tracking-wider text-[#5B6E87]">
              Lifetime Stats
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {statTiles.map((tile) => (
                <div key={tile.label} className="card-tactile bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#5B6E87]">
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
                    className="font-display mt-2 text-2xl font-black tracking-tight"
                    style={{ color: tile.fg }}
                  >
                    {tile.value}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. 8-LANGUAGE POLYGLOT COURSE PROGRESS */}
          <section className="card-tactile bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-black text-[#0F2744]">
                  Polyglot Course Progress
                </h2>
                <p className="text-xs font-medium text-[#5B6E87]">
                  Tap any course to switch immediately
                </p>
              </div>
              <span className="rounded-full bg-[#F4F9FE] px-3 py-1 text-[11px] font-extrabold text-[#5B6E87]">
                8 Languages
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {polyglotCourses.map(({ lang, stats, xp, milestone }) => {
                const isActive = lang.code === state.settings.preferredLanguage;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      playPopSound(state.settings.soundEnabled);
                      onSelectLanguage(lang.code);
                    }}
                    className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-left transition active:scale-[0.99] ${
                      isActive
                        ? 'border-[#7DD3FC] bg-[#F0F9FF] ring-2 ring-[#38BDF8]/40'
                        : 'border-[#E4EDF7] bg-[#F8FBFF] hover:border-[#BAE6FD] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <CountryFlag code={lang.code} size="sm" />
                        <div>
                          <div className="font-display text-sm font-black text-[#0F2744]">
                            {lang.name}
                          </div>
                          <div className="text-[11px] font-semibold text-[#5B6E87]">
                            {stats.completedLessons}/{stats.totalLessons} lessons · {xp} XP
                          </div>
                        </div>
                      </div>
                      <span
                        className="rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold"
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
                          className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#0284C7] transition-all duration-500"
                          style={{
                            width:
                              stats.percent === 0 ? '0%' : `${Math.max(4, stats.percent)}%`,
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-extrabold text-[#5B6E87]">
                        {stats.percent}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. ACHIEVEMENT TROPHY SHELF */}
          <section className="card-tactile bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-black text-[#0F2744]">
                  Achievement Trophy Shelf
                </h2>
                <p className="text-xs font-medium text-[#5B6E87]">
                  {unlockedCount} of {achievementRows.length} trophies unlocked
                </p>
              </div>
              <span className="rounded-full bg-[#FFF8E1] px-3 py-1 text-[11px] font-extrabold text-[#B45309] ring-1 ring-[#FDE68A]">
                {Math.round((unlockedCount / Math.max(1, achievementRows.length)) * 100)}%
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {achievementRows.map(({ ach, current, target, unlocked, pct }) => (
                <div
                  key={ach.id}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 ${
                    unlocked
                      ? 'border-[#FDE68A] bg-[#FFFDF4]'
                      : 'border-[#E4EDF7] bg-[#F8FBFF]'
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
                      <span className="font-display truncate text-sm font-black text-[#0F2744]">
                        {ach.title}
                      </span>
                      {unlocked ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-extrabold text-[#15803D]">
                          <Check className="h-3 w-3 stroke-[3]" />
                          Unlocked
                        </span>
                      ) : (
                        <span className="shrink-0 text-[10px] font-bold text-[#5B6E87]">
                          {current}/{target}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-[#5B6E87]">
                      {ach.description}
                    </p>
                    {!unlocked && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E4EDF7]">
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

          {/* 6. PROGRESS BACKUP (EXPORT / IMPORT JSON) */}
          <section className="card-tactile bg-white p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-base font-black text-[#0F2744]">
                  Progress Backup (.json)
                </h2>
                <p className="text-xs font-medium text-[#5B6E87]">
                  Move your streak, XP, flashcards &amp; Legendary crowns to any device — 100% local.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-[#BAE6FD] bg-[#E8F6FF] px-4 py-2 text-xs font-extrabold text-[#0284C7] transition hover:bg-[#D7F0FF] active:scale-[0.98]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Backup (.json)</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-[#E4EDF7] bg-white px-4 py-2 text-xs font-extrabold text-[#3D526B] shadow-2xs transition hover:border-[#BAE6FD] hover:bg-[#F7FAFE] active:scale-[0.98]"
                >
                  <Upload className="h-3.5 w-3.5 text-[#0EA5E9]" />
                  <span>Import Backup</span>
                </button>
              </div>
            </div>

            {backupToast && (
              <div
                role="status"
                className={`mt-3 flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-extrabold ${
                  backupToast.kind === 'success'
                    ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                    : 'border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]'
                }`}
              >
                {backupToast.kind === 'success' ? (
                  <Check className="h-4 w-4 shrink-0 text-[#16A34A]" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#F03E3E]" />
                )}
                <span>{backupToast.text}</span>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: SETTINGS & LIVEKIT SETUP ==================== */}
      {subTab === 'settings' && (
        <div className="space-y-6">
          {/* App & Tutor Preferences Card */}
          <section className="card-tactile space-y-5 bg-white p-5 sm:p-6">
            <div>
              <h1 className="font-display text-xl font-black tracking-tight text-[#0F2744]">
                App &amp; Tutor Settings
              </h1>
              <p className="text-xs font-medium text-[#5B6E87]">
                Saved automatically in your browser — zero account required.
              </p>
            </div>

            {/* Name + Daily Goal Row */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="profile-user-name"
                  className="font-display block text-xs font-extrabold uppercase tracking-wider text-[#5B6E87]"
                >
                  Your Name (for the Tutor)
                </label>
                <input
                  id="profile-user-name"
                  type="text"
                  maxLength={40}
                  value={state.settings.userName ?? 'Learner'}
                  onChange={(e) => onUpdateSettings({ userName: e.target.value })}
                  placeholder="Learner"
                  className="w-full rounded-2xl border border-[#D8E6F5] bg-[#F8FBFF] px-4 py-2.5 text-sm font-semibold text-[#0F2744] outline-none transition focus:border-[#38BDF8] focus:bg-white focus:ring-2 focus:ring-[#38BDF8]/25"
                />
              </div>

              <div className="space-y-2">
                <span className="font-display block text-xs font-extrabold uppercase tracking-wider text-[#5B6E87]">
                  Daily XP Goal
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {DAILY_XP_GOAL_OPTIONS.map((goal) => {
                    const selected = state.dailyXpGoal === goal;
                    return (
                      <button
                        key={goal}
                        type="button"
                        onClick={() => onUpdateDailyXpGoal(goal)}
                        className={`flex min-h-[44px] flex-col items-center justify-center rounded-2xl border px-1.5 py-1.5 text-center transition active:scale-[0.98] ${
                          selected
                            ? 'border-[#7DD3FC] bg-[#F0F9FF] text-[#0284C7] ring-2 ring-[#38BDF8]/40'
                            : 'border-[#E4EDF7] bg-[#F8FBFF] text-[#5B6E87] hover:border-[#BAE6FD] hover:bg-white'
                        }`}
                      >
                        <span className="font-display text-xs font-black">{goal}</span>
                        <span className="text-[9px] font-bold uppercase opacity-75">XP</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* AI Engine Toggle */}
            <div className="space-y-2.5">
              <span className="font-display block text-xs font-extrabold uppercase tracking-wider text-[#5B6E87]">
                Live Voice &amp; Camera Engine
              </span>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => selectMode('inference')}
                  className={`card-tactile-interactive !rounded-2xl p-4 text-left ${
                    state.settings.aiMode === 'inference'
                      ? '!border-[#7DD3FC] !bg-[#F0F9FF] ring-2 ring-[#38BDF8]'
                      : '!bg-[#F8FBFF]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0EA5E9] text-white">
                        <Cpu className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="font-display text-sm font-black text-[#0F2744]">
                          LiveKit Inference
                        </div>
                        <div className="text-[11px] font-bold text-[#0284C7]">
                          Free Default
                        </div>
                      </div>
                    </div>
                    {state.settings.aiMode === 'inference' && (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0EA5E9] text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-medium text-[#5B6E87]">
                    Works right out of the box with LiveKit Cloud&apos;s free tier and turn-sampled camera vision.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => selectMode('gemini_live')}
                  className={`card-tactile-interactive !rounded-2xl p-4 text-left ${
                    state.settings.aiMode === 'gemini_live'
                      ? '!border-[#7DD3FC] !bg-[#F0F9FF] ring-2 ring-[#38BDF8]'
                      : '!bg-[#F8FBFF]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0EA5E9] text-white">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="font-display text-sm font-black text-[#0F2744]">
                          Gemini Live
                        </div>
                        <div className="text-[11px] font-bold text-[#0284C7]">
                          {geminiKeyAvailable ? 'Key Detected ✓' : 'Continuous Audio + Video'}
                        </div>
                      </div>
                    </div>
                    {state.settings.aiMode === 'gemini_live' && (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0EA5E9] text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-medium text-[#5B6E87]">
                    Continuous speech-to-speech and live video stream (requires free GOOGLE_API_KEY in agent/.env.local).
                  </p>
                </button>
              </div>
            </div>

            {/* Sound Toggle + Replay Onboarding Row */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4EDF7] bg-[#F8FBFF] p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF8E1] text-[#D97706]">
                    {state.settings.soundEnabled ? (
                      <Volume2 className="h-4 w-4" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[#F03E3E]" />
                    )}
                  </span>
                  <div>
                    <div className="font-display text-sm font-black text-[#0F2744]">
                      Sound Effects
                    </div>
                    <div className="text-[11px] font-medium text-[#5B6E87]">
                      Lesson chimes &amp; celebrations
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ soundEnabled: !state.settings.soundEnabled })
                  }
                  className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                    state.settings.soundEnabled ? 'bg-[#0EA5E9]' : 'bg-[#CBDDF0]'
                  }`}
                  aria-pressed={state.settings.soundEnabled}
                  aria-label="Toggle sound effects"
                >
                  <span
                    className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                      state.settings.soundEnabled ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4EDF7] bg-[#F8FBFF] p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F6FF] text-[#0284C7]">
                    <RotateCcw className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="font-display text-sm font-black text-[#0F2744]">
                      Welcome Flow
                    </div>
                    <div className="text-[11px] font-medium text-[#5B6E87]">
                      Replay onboarding (keeps XP)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onReplayOnboarding}
                  className="btn-sky shrink-0 rounded-xl px-3.5 py-1.5 text-xs"
                >
                  Replay
                </button>
              </div>
            </div>

            {/* Danger Zone: Reset Local Progress */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECDD3] bg-[#FFF8F8] p-4">
              <div>
                <div className="font-display text-sm font-black text-[#B91C1C]">
                  Reset Local Progress
                </div>
                <p className="text-xs font-medium text-[#7A5959]">
                  Clears streak, XP, completed lessons, and flashcards in this browser.
                </p>
              </div>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-white px-3.5 py-2 text-xs font-extrabold text-[#E11D48] transition hover:bg-[#FFF1F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Reset
                </button>
              ) : (
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="rounded-xl bg-[#F03E3E] px-3.5 py-2 text-xs font-extrabold text-white"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-xl border border-[#E4EDF7] bg-white px-3 py-2 text-xs font-bold text-[#5B6E87]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Spoken Voice Quality (Offline Voice Picker) */}
          <section className="card-tactile space-y-4 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#BAE6FD] bg-[#E8F6FF]">
                  <CountryFlag code={activeLanguage} size="sm" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-black text-[#0F2744]">
                      Spoken Voice Quality
                    </h2>
                    <span className="rounded-full bg-[#E8F6FF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD]/80">
                      {activeLanguageMeta.name} · {activeTutorName}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-[#5B6E87]">
                    {activeVoiceOption ? (
                      <>
                        Active voice:{' '}
                        <span className="font-bold text-[#0F2744]">
                          {selectedVoiceName ? activeVoiceOption.name : `Auto · ${activeVoiceOption.name}`}
                        </span>
                      </>
                    ) : (
                      'Using your device default spoken voice for lessons and stories.'
                    )}
                  </p>
                </div>
              </div>

              {activeVoiceOption && (
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                    activeVoiceOption.quality === 'Natural'
                      ? 'bg-[#ECFDF5] text-[#15803D] ring-1 ring-[#BBF7D0]'
                      : 'bg-[#F4F9FE] text-[#5B6E87] ring-1 ring-[#E4EDF7]'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{activeVoiceOption.quality} Voice</span>
                </span>
              )}
            </div>

            {/* Crisp Female | Male Voice Style Toggle */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="font-display block text-xs font-extrabold uppercase tracking-wider text-[#5B6E87]">
                  Voice Style
                </span>
                <p className="text-[11px] font-medium text-[#5B6E87]">
                  Applies to lessons, stories, flashcards, audio mode &amp; Live Tutor ({activeTutorName})
                </p>
              </div>
              <div
                role="radiogroup"
                aria-label="Spoken voice style"
                className="segmented-track grid w-full grid-cols-2 gap-1 sm:w-[220px]"
              >
                {(['female', 'male'] as const).map((gender) => {
                  const isSelected = activeVoiceGender === gender;
                  return (
                    <button
                      key={gender}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleSelectVoiceGender(gender)}
                      className={`font-display min-h-[36px] rounded-xl px-3 py-1.5 text-xs transition-all duration-150 active:scale-[0.98] ${
                        isSelected
                          ? 'segmented-pill-active font-extrabold'
                          : 'font-bold text-[#5B6E87] hover:text-[#0F2744]'
                      }`}
                    >
                      {gender === 'female' ? 'Female' : 'Male'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <label htmlFor="spoken-voice-select" className="sr-only">
                  Choose spoken voice for {activeLanguageMeta.name}
                </label>
                <select
                  id="spoken-voice-select"
                  value={selectedVoiceName}
                  onChange={(e) => handleSelectVoice(e.target.value)}
                  className="w-full rounded-2xl border border-[#D8E6F5] bg-[#F8FBFF] px-3.5 py-2.5 text-xs font-bold text-[#0F2744] outline-none transition focus:border-[#38BDF8] focus:bg-white focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-sm"
                >
                  <option value="">
                    {autoBestVoice
                      ? `Auto (Best ${activeVoiceGender === 'male' ? 'Male' : 'Female'} Voice — ${autoBestVoice.name})`
                      : `Auto (Best ${activeVoiceGender === 'male' ? 'Male' : 'Female'} Voice)`}
                  </option>
                  {availableVoices.map((voice) => (
                    <option key={voice.name} value={voice.name}>
                      {voice.name} ({voice.quality}
                      {voice.gender !== 'neutral'
                        ? ` · ${voice.gender === 'female' ? 'Female' : 'Male'}`
                        : ''}{' '}
                      · {voice.lang})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleTestVoice}
                className="btn-sky inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-2xl px-4 py-2 text-xs"
              >
                <Volume2 className={`h-4 w-4 ${testingVoice ? 'animate-pulse' : ''}`} />
                <span>{testingVoice ? 'Speaking...' : 'Test Voice'}</span>
              </button>
            </div>

            <div className="rounded-2xl border border-[#E4EDF7] bg-[#F8FBFF] px-4 py-3 text-xs font-medium text-[#5B6E87]">
              <span className="font-bold text-[#0F2744]">Sample phrase: </span>
              <span>&ldquo;{activeLanguageMeta.sampleGreeting}&rdquo;</span>
              <span className="ml-1.5 text-[11px] text-[#8699B0]">
                ({activeLanguageMeta.sampleTranslation})
              </span>
            </div>
          </section>

          {/* Progress Backup (Export / Import JSON) */}
          <section className="card-tactile bg-white p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-base font-black text-[#0F2744]">
                  Progress Backup (.json)
                </h2>
                <p className="text-xs font-medium text-[#5B6E87]">
                  Export or restore your streak, XP, flashcards, and crowns anytime — 100% local.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-[#BAE6FD] bg-[#E8F6FF] px-4 py-2 text-xs font-extrabold text-[#0284C7] transition hover:bg-[#D7F0FF] active:scale-[0.98]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Backup (.json)</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-[#E4EDF7] bg-white px-4 py-2 text-xs font-extrabold text-[#3D526B] shadow-2xs transition hover:border-[#BAE6FD] hover:bg-[#F7FAFE] active:scale-[0.98]"
                >
                  <Upload className="h-3.5 w-3.5 text-[#0EA5E9]" />
                  <span>Import Backup</span>
                </button>
              </div>
            </div>

            {backupToast && (
              <div
                role="status"
                className={`mt-3 flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-extrabold ${
                  backupToast.kind === 'success'
                    ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                    : 'border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]'
                }`}
              >
                {backupToast.kind === 'success' ? (
                  <Check className="h-4 w-4 shrink-0 text-[#16A34A]" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#F03E3E]" />
                )}
                <span>{backupToast.text}</span>
              </div>
            )}
          </section>

          {/* 3-Step LiveKit Cloud Setup + Live Connection Tester */}
          <SetupWizard
            setupStatus={setupStatus}
            loadingStatus={loadingStatus}
            onRefreshStatus={onRefreshStatus}
            onStartPreview={onStartPreview}
            onGoToLearn={onGoToLearn}
          />
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportFile}
        className="hidden"
        aria-label="Import OpenLingo progress backup JSON"
      />
    </div>
  );
}
