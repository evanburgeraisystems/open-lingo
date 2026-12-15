'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Shield, Sparkles } from 'lucide-react';
import type { OpenLingoState } from '@/lib/contract';
import { isXpBoostActive, MAX_HEARTS, type ShopItemId } from '@/lib/storage';
import { playChestSound, playWrongSound } from '@/lib/sounds';
import { CrownIcon, GemIcon, HeartIcon } from './BrandIcons';
import { Mascot } from './Mascot';

interface ShopViewProps {
  state: OpenLingoState;
  onPurchaseItem: (itemId: ShopItemId) => { ok: boolean; message: string };
  onOpenQuickPracticeHeart: () => void;
}

export function ShopView({
  state,
  onPurchaseItem,
  onOpenQuickPracticeHeart,
}: ShopViewProps) {
  const [toast, setToast] = useState<{ ok: boolean; message: string } | null>(null);
  const [nowTs, setNowTs] = useState(() => Date.now());

  const boostActive = isXpBoostActive(state, nowTs);
  const boostRemainingSec = boostActive
    ? Math.max(0, Math.ceil(((state.xpBoostUntil ?? 0) - nowTs) / 1000))
    : 0;

  useEffect(() => {
    if (!state.xpBoostUntil || state.xpBoostUntil <= Date.now()) return;
    const t = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [state.xpBoostUntil]);

  const handleBuy = (itemId: ShopItemId) => {
    const res = onPurchaseItem(itemId);
    if (res.ok) {
      playChestSound(state.settings.soundEnabled);
    } else {
      playWrongSound(state.settings.soundEnabled);
    }
    setToast(res);
    window.setTimeout(() => setToast(null), 2600);
  };

  const boostLabel = `${Math.floor(boostRemainingSec / 60)}:${String(
    boostRemainingSec % 60
  ).padStart(2, '0')}`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Shopkeeper Hero */}
      <section className="card-tactile bg-hero-dots flex flex-col justify-between gap-4 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-center gap-3.5 sm:gap-4">
          <Mascot mood="happy" size={64} className="shrink-0 sm:h-[78px] sm:w-[78px]" />
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F6FF] px-3 py-0.5 text-[11px] font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD]">
              <Sparkles className="h-3.5 w-3.5" />
              100% Earned In-App · Zero Paywalls
            </div>
            <h1 className="font-display mt-1 text-xl font-black tracking-tight text-[#15263E] sm:text-2xl">
              OpenLingo Gem Shop
            </h1>
            <p className="text-xs font-medium text-[#52657E]">
              Spend Gems earned from path lessons, treasure chests, and daily quests!
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2.5 rounded-2xl border-2 border-[#BAE6FD] bg-[#F0F9FF] px-4 py-2.5 shadow-[0_2px_0_#BAE6FD] sm:justify-start sm:px-5 sm:py-3">
          <div className="flex items-center gap-2">
            <GemIcon size={26} />
            <span className="font-display text-xl font-black text-[#0284C7] sm:text-2xl">
              {state.gems}
            </span>
          </div>
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#52657E]">
            Your Gems
          </div>
        </div>
      </section>

      {/* Purchase Feedback Banner */}
      {toast && (
        <div
          className={`animate-slide-in flex items-center gap-2.5 rounded-2xl border-2 px-4 py-3 text-sm font-extrabold ${
            toast.ok
              ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
              : 'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]'
          }`}
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Power-Ups List */}
      <div className="space-y-4">
        {/* 1. Heart Refill */}
        <div className="card-tactile flex flex-col justify-between gap-4 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FECDD3] bg-[#FFF1F2]">
              <HeartIcon size={34} filled />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-black text-[#15263E]">Heart Refill</h2>
                <span className="rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-xs font-extrabold text-[#E11D48]">
                  {state.hearts} / {MAX_HEARTS} Hearts
                </span>
              </div>
              <p className="text-xs font-medium leading-relaxed text-[#52657E]">
                Instantly restore all 5 hearts so you can keep conquering lessons without interruption.
              </p>
              {state.hearts < MAX_HEARTS && (
                <button
                  type="button"
                  onClick={onOpenQuickPracticeHeart}
                  className="pt-1 text-xs font-extrabold text-[#0284C7] hover:underline"
                >
                  Or do a 10-second Free Quick Practice for +1 Heart →
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={state.hearts >= MAX_HEARTS || state.gems < 50}
            onClick={() => handleBuy('heart_refill')}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl px-5 py-3 text-sm ${
              state.hearts >= MAX_HEARTS
                ? 'cursor-default border-2 border-[#E5EDF5] bg-[#F7FAFE] font-display font-extrabold text-[#8699B0]'
                : 'btn-sky disabled:opacity-50'
            }`}
          >
            {state.hearts >= MAX_HEARTS ? (
              <span>Full</span>
            ) : (
              <>
                <GemIcon size={18} />
                <span>50 Gems</span>
              </>
            )}
          </button>
        </div>

        {/* 2. Streak Freeze */}
        <div className="card-tactile flex flex-col justify-between gap-4 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#BAE6FD] bg-[#E5F6FF]">
              <Shield className="h-8 w-8 fill-[#38BDF8]/30 text-[#0284C7]" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-black text-[#15263E]">Streak Freeze</h2>
                <span className="rounded-full bg-[#E5F6FF] px-2.5 py-0.5 text-xs font-extrabold text-[#0284C7]">
                  {state.streakFreezes} / 2 Equipped
                </span>
              </div>
              <p className="text-xs font-medium leading-relaxed text-[#52657E]">
                Protects your daily flame streak automatically if life gets busy and you miss a day.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={state.streakFreezes >= 2 || state.gems < 100}
            onClick={() => handleBuy('streak_freeze')}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl px-5 py-3 text-sm ${
              state.streakFreezes >= 2
                ? 'cursor-default border-2 border-[#E5EDF5] bg-[#F7FAFE] font-display font-extrabold text-[#8699B0]'
                : 'btn-sky disabled:opacity-50'
            }`}
          >
            {state.streakFreezes >= 2 ? (
              <span>Max Equipped</span>
            ) : (
              <>
                <GemIcon size={18} />
                <span>100 Gems</span>
              </>
            )}
          </button>
        </div>

        {/* 3. 2x XP Boost */}
        <div
          className={`card-tactile flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6 ${
            boostActive ? '!border-[#FDE68A] bg-gradient-to-r from-[#FFFDF5] to-[#FFF8DC]' : 'bg-white'
          }`}
        >
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FDE68A] bg-[#FFF8DC]">
              <CrownIcon size={34} />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-black text-[#15263E]">
                  2x XP Boost (15 min)
                </h2>
                {boostActive && (
                  <span className="rounded-full bg-[#FFC800] px-2.5 py-0.5 text-xs font-extrabold text-[#5A3800]">
                    Active · {boostLabel}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium leading-relaxed text-[#52657E]">
                Doubles ALL XP earned from Path Lessons, Flashcards, and Live Voice Roleplays for 15
                minutes. Stackable!
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={state.gems < 75}
            onClick={() => handleBuy('xp_boost')}
            className="btn-gold inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl px-5 py-3 text-sm disabled:opacity-50"
          >
            <GemIcon size={18} />
            <span>{boostActive ? '+15 min (75)' : '75 Gems'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
