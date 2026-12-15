'use client';

import React, { useMemo } from 'react';
import {
  BookOpen,
  Check,
  Crown,
  Flame,
  Gem,
  Globe,
  Mic,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import type { OpenLingoState } from '@/lib/contract';
import {
  ACHIEVEMENTS,
  type AchievementDef,
  ensureTodayQuests,
  getDailyQuestDefs,
  getLeagueTier,
  LEAGUE_TIERS,
} from '@/lib/storage';
import { playChestSound } from '@/lib/sounds';
import {
  ChestIcon,
  CrownIcon,
  GemIcon,
  QuestsTrophyIcon,
  StreakFlameIcon,
} from './BrandIcons';
import { Mascot } from './Mascot';

interface QuestsLeagueViewProps {
  state: OpenLingoState;
  onClaimDailyQuest: (questId: string, gemsReward: number) => void;
  onGoToLearn: () => void;
  onGoToTutor: () => void;
}

const WEEKLY_RIVALS = [
  { name: 'Maya', xp: 340, streak: 14, avatarBg: '#FFE27A', initial: 'M' },
  { name: 'Kenzo', xp: 255, streak: 9, avatarBg: '#CBEBFF', initial: 'K' },
  { name: 'Priya', xp: 190, streak: 11, avatarBg: '#FFD4D4', initial: 'P' },
  { name: 'Mateo', xp: 120, streak: 6, avatarBg: '#D4F0BC', initial: 'M' },
  { name: 'Chloe', xp: 65, streak: 4, avatarBg: '#EDD9FF', initial: 'C' },
  { name: 'Liam', xp: 45, streak: 3, avatarBg: '#FFE5CC', initial: 'L' },
  { name: 'Hana', xp: 30, streak: 2, avatarBg: '#D8F3DC', initial: 'H' },
  { name: 'Lucas', xp: 15, streak: 1, avatarBg: '#E2E8F0', initial: 'L' },
];

export function QuestsLeagueView({
  state,
  onClaimDailyQuest,
  onGoToLearn,
  onGoToTutor,
}: QuestsLeagueViewProps) {
  const quests = ensureTodayQuests(state.dailyQuests);
  const dailyQuestDefs = useMemo(
    () => getDailyQuestDefs(state.dailyXpGoal),
    [state.dailyXpGoal]
  );
  const activeTier = getLeagueTier(state.leagueXp);

  const leaderboard = useMemo(() => {
    const list = [
      ...WEEKLY_RIVALS.map((r) => ({ ...r, isYou: false })),
      {
        name: state.settings.userName?.trim() || 'You',
        xp: state.leagueXp,
        streak: state.streak.count,
        avatarBg: '#18A4E8',
        initial: (state.settings.userName?.trim() || 'Y')[0].toUpperCase(),
        isYou: true,
      },
    ];
    list.sort((a, b) => b.xp - a.xp);
    return list;
  }, [state.leagueXp, state.settings.userName, state.streak.count]);

  const yourRank = leaderboard.findIndex((entry) => entry.isYou) + 1;

  return (
    <div className="mx-auto max-w-3xl space-y-7">
      {/* ==================== DAILY QUESTS ==================== */}
      <section className="space-y-4">
        <div className="card-tactile bg-hero-dots flex flex-col justify-between gap-4 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <Mascot mood="happy" size={62} className="shrink-0 sm:h-[74px] sm:w-[74px]" />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7ED] px-3 py-0.5 text-[11px] font-extrabold text-[#C2410C] ring-1 ring-[#FED7AA]">
                <QuestsTrophyIcon size={15} />
                Resets Every Day
              </div>
              <h1 className="font-display mt-1 text-xl font-black tracking-tight text-[#15263E] sm:text-2xl">
                Daily Quests &amp; League
              </h1>
              <p className="text-xs font-medium text-[#52657E]">
                Complete daily quests to pop treasure chests and climb your weekly league!
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 rounded-2xl border-2 border-[#BAE6FD] bg-[#F0F9FF] px-4 py-2.5 shadow-[0_2px_0_#BAE6FD] sm:justify-start">
            <div className="flex items-center gap-2">
              <GemIcon size={24} />
              <span className="font-display text-lg font-black text-[#0284C7]">{state.gems}</span>
            </div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#52657E]">
              Gems
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {dailyQuestDefs.map((quest) => {
            const current = Math.min(quest.target, quest.getCurrent(quests));
            const pct = Math.round((current / quest.target) * 100);
            const completed = current >= quest.target;
            const claimed = quests.claimedIds.includes(quest.id);

            return (
              <div
                key={quest.id}
                className={`card-tactile flex flex-col gap-3.5 p-4.5 sm:flex-row sm:items-center sm:justify-between sm:p-5 ${
                  completed && !claimed ? '!border-[#FDE68A] !bg-[#FFFDF4]' : 'bg-white'
                }`}
              >
                <div className="flex flex-1 items-start gap-3.5">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 ${
                      completed && !claimed
                        ? 'animate-chest-wobble border-[#FDE68A] bg-[#FFF8DC]'
                        : claimed
                          ? 'border-[#BBF7D0] bg-[#ECFDF5]'
                          : 'border-[#E5EDF5] bg-[#F7FAFE]'
                    }`}
                  >
                    <ChestIcon size={30} opened={claimed} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-base font-black text-[#15263E]">
                          {quest.title}
                        </h2>
                        <p className="text-xs font-medium text-[#52657E]">{quest.subtitle}</p>
                      </div>
                      <span className="font-display shrink-0 text-xs font-extrabold text-[#52657E]">
                        {current} / {quest.target}
                      </span>
                    </div>

                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#E5EDF5]">
                      <div
                        className={`${pct > 0 && !completed ? 'progress-shimmer' : ''} relative h-full overflow-hidden rounded-full transition-all duration-500`}
                        style={{
                          width: `${pct}%`,
                          backgroundColor: completed ? '#FFC800' : '#14A8F0',
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {completed && !claimed ? (
                    <button
                      type="button"
                      onClick={() => {
                        playChestSound(state.settings.soundEnabled);
                        onClaimDailyQuest(quest.id, quest.gemsReward);
                      }}
                      className="btn-gold inline-flex w-full items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs sm:w-auto"
                    >
                      <GemIcon size={16} />
                      <span>Claim +{quest.gemsReward} Gems</span>
                    </button>
                  ) : claimed ? (
                    <span className="inline-flex items-center gap-1.5 rounded-2xl bg-[#ECFDF5] px-4 py-2 text-xs font-extrabold text-[#15803D] ring-1 ring-[#BBF7D0]">
                      <Check className="h-4 w-4" />
                      Claimed!
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={quest.id === 'daily_call' ? onGoToTutor : onGoToLearn}
                      className="btn-white inline-flex w-full items-center justify-center gap-1.5 rounded-2xl px-4 py-2 text-xs text-[#52657E] sm:w-auto"
                    >
                      <GemIcon size={16} />
                      <span>+{quest.gemsReward} Gems</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================== WEEKLY LEAGUE LEADERBOARD ==================== */}
      <section className="card-tactile space-y-5 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <QuestsTrophyIcon size={30} />
              <h2 className="font-display text-xl font-black tracking-tight text-[#15263E]">
                {activeTier.name}
              </h2>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#52657E]">
              You are currently ranked <strong className="font-extrabold text-[#15263E]">#{yourRank}</strong> · Top 3
              learners advance to the next tier!
            </p>
          </div>
          <span className="rounded-full bg-[#E5F6FF] px-3 py-1 text-xs font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD]">
            Top 3 Advance
          </span>
        </div>

        {/* 5 Tier Badges Strip */}
        <div className="grid grid-cols-5 gap-2">
          {LEAGUE_TIERS.map((tier) => {
            const isCurrent = tier.id === activeTier.id;
            const reached = state.leagueXp >= tier.minXp;
            return (
              <div
                key={tier.id}
                className={`flex flex-col items-center rounded-2xl border-2 px-2 py-2.5 text-center transition ${
                  isCurrent ? 'scale-[1.03] shadow-sm ring-2 ring-[#38BDF8]/40' : reached ? 'opacity-95' : 'opacity-45'
                }`}
                style={{
                  backgroundColor: reached ? tier.bg : '#F7FAFE',
                  borderColor: isCurrent ? tier.color : '#E5EDF5',
                }}
              >
                <Trophy
                  className="h-5 w-5"
                  style={{ color: reached ? tier.color : '#A3B8CE' }}
                />
                <span className="font-display mt-1 text-[11px] font-black text-[#15263E]">
                  {tier.name.replace(' League', '')}
                </span>
                <span className="text-[10px] font-semibold text-[#52657E]">{tier.minXp}+ XP</span>
              </div>
            );
          })}
        </div>

        {/* Ranked Rows */}
        <div className="space-y-2">
          {leaderboard.map((entry, idx) => {
            const rank = idx + 1;
            const isPromotion = rank <= 3;

            return (
              <div
                key={entry.name}
                className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 transition ${
                  entry.isYou
                    ? 'border-[#38BDF8] bg-[#F0F9FF]'
                    : isPromotion
                      ? 'border-[#E5EDF5] bg-[#FAFDFF]'
                      : 'border-[#E5EDF5] bg-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`font-display flex h-7 w-7 items-center justify-center rounded-xl text-xs font-black ${
                      rank === 1
                        ? 'bg-[#FFC800] text-[#5A3800]'
                        : rank === 2
                          ? 'bg-[#E2E8F0] text-[#475569]'
                          : rank === 3
                            ? 'bg-[#F5CBA7] text-[#7E3F0C]'
                            : 'bg-[#F4F9FE] text-[#7C92AA]'
                    }`}
                  >
                    {rank}
                  </span>

                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full font-display text-sm font-black shadow-2xs"
                    style={{
                      backgroundColor: entry.avatarBg,
                      color: entry.isYou ? '#FFFFFF' : '#15263E',
                    }}
                  >
                    {entry.initial}
                  </span>

                  <div>
                    <div className="font-display flex items-center gap-1.5 text-sm font-black text-[#15263E]">
                      <span>{entry.isYou ? `${entry.name} (You)` : entry.name}</span>
                      {rank <= 3 && (
                        <span className="rounded-full bg-[#E5F6FF] px-2 py-0.5 text-[10px] font-extrabold text-[#0284C7]">
                          ▲ Advancing
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-[#52657E]">
                      <StreakFlameIcon size={14} active={entry.streak > 0} />
                      <span>{entry.streak}d streak</span>
                    </div>
                  </div>
                </div>

                <span className="font-display text-sm font-black text-[#15263E]">
                  {entry.xp} XP
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================== ACHIEVEMENTS ==================== */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CrownIcon size={24} />
            <h2 className="font-display text-xl font-black tracking-tight text-[#15263E]">Achievements</h2>
          </div>
          <span className="rounded-full bg-[#FFF8DC] px-3 py-1 text-xs font-extrabold text-[#9A5B00] ring-1 ring-[#FDE68A]">
            {state.unlockedAchievements.length} / {ACHIEVEMENTS.length} Unlocked
          </span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          {ACHIEVEMENTS.map((ach) => {
            const { current, target } = ach.getProgress(state);
            const clamped = Math.min(target, current);
            const pct = Math.round((clamped / target) * 100);
            const unlocked = current >= target || state.unlockedAchievements.includes(ach.id);

            return (
              <div
                key={ach.id}
                className={`card-tactile flex items-center gap-3.5 p-4.5 ${
                  unlocked ? '!border-[#FDE68A] bg-gradient-to-br from-white to-[#FFFDF4]' : 'bg-white'
                }`}
              >
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
                  style={{
                    backgroundColor: unlocked ? ach.badgeColor : '#E5EDF5',
                    color: unlocked ? '#FFFFFF' : '#8AA0B8',
                  }}
                >
                  <AchievementIcon icon={ach.icon} />
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display truncate text-sm font-black text-[#15263E]">
                      {ach.title}
                    </h3>
                    {unlocked ? (
                      <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-extrabold text-[#15803D]">
                        Unlocked
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-[#8699B0]">
                        {clamped}/{target}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-medium text-[#52657E]">{ach.description}</p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5EDF5]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: unlocked ? '#FFC800' : ach.badgeColor,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function AchievementIcon({ icon }: { icon: AchievementDef['icon'] }) {
  switch (icon) {
    case 'flame':
      return <Flame className="h-6 w-6" />;
    case 'star':
      return <Star className="h-6 w-6" />;
    case 'mic':
      return <Mic className="h-6 w-6" />;
    case 'book':
      return <BookOpen className="h-6 w-6" />;
    case 'gem':
      return <Gem className="h-6 w-6" />;
    case 'globe':
      return <Globe className="h-6 w-6" />;
    case 'zap':
      return <Zap className="h-6 w-6" />;
    case 'crown':
      return <Crown className="h-6 w-6" />;
    default:
      return <Sparkles className="h-6 w-6" />;
  }
}
