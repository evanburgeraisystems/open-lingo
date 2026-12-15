'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cpu,
  Download,
  Flame,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AiMode, OpenLingoSettings, OpenLingoState } from '@/lib/contract';
import {
  DAILY_XP_GOAL_OPTIONS,
  exportStateJson,
  getTodayDateString,
  importStateJson,
} from '@/lib/storage';

interface SettingsDrawerProps {
  open: boolean;
  state: OpenLingoState;
  settings: OpenLingoSettings;
  dailyXpGoal: number;
  geminiKeyAvailable: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<OpenLingoSettings>) => void;
  onUpdateDailyXpGoal: (goal: number) => void;
  onReplayOnboarding: () => void;
  onImportState?: (nextState: OpenLingoState) => void;
  onResetProgress: () => void;
}

export function SettingsDrawer({
  open,
  state,
  settings,
  dailyXpGoal,
  geminiKeyAvailable,
  onClose,
  onUpdateSettings,
  onUpdateDailyXpGoal,
  onReplayOnboarding,
  onImportState,
  onResetProgress,
}: SettingsDrawerProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [backupToast, setBackupToast] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      setBackupToast(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectMode = (mode: AiMode) => {
    onUpdateSettings({ aiMode: mode });
  };

  const handleExportBackup = () => {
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

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#172B4D]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="OpenLingo Settings"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l-2 border-[#DCE8F5] bg-[#F6FAFF] shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b-2 border-[#DCE8F5] bg-white px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-black text-[#172B4D]">Tutor Settings</h2>
            <p className="text-xs font-semibold text-[#566B82]">
              Saved locally in your browser
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#DCE8F5] bg-white text-[#566B82] hover:text-[#172B4D]"
            aria-label="Close Settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Content */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* AI Mode Selection */}
          <section className="space-y-3">
            <label className="font-display block text-sm font-black uppercase tracking-wider text-[#566B82]">
              Voice & Vision Engine
            </label>

            <button
              type="button"
              onClick={() => selectMode('inference')}
              className={`w-full rounded-3xl border-2 border-b-4 p-4 text-left transition active:translate-y-0.5 ${
                settings.aiMode === 'inference'
                  ? 'border-[#18A4E8] bg-[#E0F4FF]'
                  : 'border-[#DCE8F5] bg-white hover:border-[#BFD7EF]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#18A4E8] text-white">
                    <Cpu className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-display flex flex-wrap items-center gap-2 text-base font-black text-[#172B4D]">
                      <span>LiveKit Inference</span>
                      <span className="rounded-full bg-[#18A4E8] px-2 py-0.5 text-[11px] font-extrabold text-white">
                        Free Default
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-[#566B82]">
                      Zero extra API keys — works out of the box with LiveKit Cloud free tier + turn-sampled camera vision.
                    </p>
                  </div>
                </div>
                {settings.aiMode === 'inference' && (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#18A4E8] text-white">
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => selectMode('gemini_live')}
              className={`w-full rounded-3xl border-2 border-b-4 p-4 text-left transition active:translate-y-0.5 ${
                settings.aiMode === 'gemini_live'
                  ? 'border-[#1CB0F6] bg-[#EAF7FF]'
                  : 'border-[#DCE8F5] bg-white hover:border-[#BFD7EF]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1CB0F6] text-white">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-display flex flex-wrap items-center gap-2 text-base font-black text-[#172B4D]">
                      <span>Gemini Live</span>
                      <span className="rounded-full bg-[#1CB0F6] px-2 py-0.5 text-[11px] font-extrabold text-white">
                        Native Audio + Vision
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-[#566B82]">
                      Continuous speech-to-speech + real-time camera stream via Google RealtimeModel.
                    </p>
                  </div>
                </div>
                {settings.aiMode === 'gemini_live' && (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1CB0F6] text-white">
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </div>
              <div className="mt-3 rounded-xl border border-[#D8EBF8] bg-white/80 px-3 py-2 text-[11px] font-semibold text-[#4B5B66]">
                {geminiKeyAvailable ? (
                  <span className="text-[#15803D]">
                    ✓ GOOGLE_API_KEY detected! Gemini Live is ready.
                  </span>
                ) : (
                  <span>
                    Requires free-tier <code className="font-bold">GOOGLE_API_KEY</code> in{' '}
                    <code className="font-bold">agent/.env.local</code>. If missing, the tutor falls back gracefully to LiveKit Inference.
                  </span>
                )}
              </div>
            </button>
          </section>

          {/* Learner Display Name */}
          <section className="space-y-2">
            <label
              htmlFor="openlingo-user-name"
              className="font-display block text-sm font-black uppercase tracking-wider text-[#566B82]"
            >
              Your Name (for the Tutor)
            </label>
            <input
              id="openlingo-user-name"
              type="text"
              maxLength={40}
              value={settings.userName ?? 'Learner'}
              onChange={(e) => onUpdateSettings({ userName: e.target.value })}
              placeholder="Learner"
              className="w-full rounded-2xl border-2 border-[#DCE8F5] bg-white px-4 py-3 text-sm font-bold text-[#172B4D] outline-none transition focus:border-[#1CB0F6]"
            />
          </section>

          {/* Daily XP Goal */}
          <section className="space-y-2.5">
            <label className="font-display block text-sm font-black uppercase tracking-wider text-[#566B82]">
              Daily XP Goal
            </label>
            <div className="grid grid-cols-4 gap-2">
              {DAILY_XP_GOAL_OPTIONS.map((goal) => {
                const selected = dailyXpGoal === goal;
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => onUpdateDailyXpGoal(goal)}
                    className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl border-2 px-2 py-2 text-center transition active:translate-y-0.5 ${
                      selected
                        ? 'border-[#18A4E8] bg-[#E0F4FF] text-[#0369A1] shadow-[0_3px_0_#0277BD]'
                        : 'border-[#DCE8F5] bg-white text-[#566B82] shadow-[0_3px_0_#DCE8F5] hover:border-[#B7D3EE]'
                    }`}
                  >
                    <Flame
                      className={`h-3.5 w-3.5 ${
                        selected ? 'fill-[#FF9600] text-[#FF9600]' : 'text-[#A3B8CE]'
                      }`}
                    />
                    <span className="font-display mt-0.5 text-xs font-black">{goal} XP</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Sound Toggle */}
          <section className="card-tactile flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7DC] text-[#CC6D00]">
                {settings.soundEnabled ? (
                  <Volume2 className="h-5 w-5" />
                ) : (
                  <VolumeX className="h-5 w-5 text-[#FF4B4B]" />
                )}
              </div>
              <div>
                <div className="font-display text-sm font-black text-[#172B4D]">
                  Sound Effects
                </div>
                <div className="text-xs font-semibold text-[#566B82]">
                  Chimes for XP, flips, and scorecards
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              className={`relative h-7 w-12 rounded-full transition ${
                settings.soundEnabled ? 'bg-[#18A4E8]' : 'bg-[#BFD7EF]'
              }`}
              aria-pressed={settings.soundEnabled}
            >
              <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                  settings.soundEnabled ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </button>
          </section>

          {/* Replay Onboarding Welcome Flow */}
          <section className="card-tactile flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF7FF] text-[#1493D1]">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-sm font-black text-[#172B4D]">
                  Replay Onboarding
                </div>
                <div className="text-xs font-semibold text-[#566B82]">
                  Revisit the guided language &amp; goal setup (keeps your XP)
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onReplayOnboarding();
              }}
              className="btn-sky shrink-0 rounded-xl px-3.5 py-2 text-xs"
            >
              Replay
            </button>
          </section>

          {/* Zero-Database Progress Backup (Export / Import JSON) */}
          <section className="card-tactile space-y-3 p-4">
            <div>
              <div className="font-display text-sm font-black text-[#172B4D]">
                Progress Backup (.json)
              </div>
              <p className="text-xs font-semibold text-[#566B82]">
                Export or restore your local XP, streak, flashcards, and crowns anytime.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl border-2 border-[#84D8FF] border-b-[3px] bg-[#EAF7FF] px-3 py-2 text-xs font-black text-[#1189C4] transition hover:bg-[#DCF2FF] active:translate-y-0.5 active:border-b-2"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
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
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl border-2 border-[#DCE8F5] border-b-[3px] bg-white px-3 py-2 text-xs font-black text-[#364B63] transition hover:border-[#B7D3EE] hover:bg-[#F6FAFF] active:translate-y-0.5 active:border-b-2"
                  >
                    <Upload className="h-3.5 w-3.5 shrink-0 text-[#0EA5E9]" />
                    <span>Import Backup</span>
                  </button>
                </>
              )}
            </div>
            {backupToast && (
              <div
                role="status"
                className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-xs font-extrabold ${
                  backupToast.kind === 'success'
                    ? 'border-[#86EFAC] bg-[#D9FBE8] text-[#15803D]'
                    : 'border-[#FFCACA] bg-[#FFF0F0] text-[#B83232]'
                }`}
              >
                {backupToast.kind === 'success' ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#FF4B4B]" />
                )}
                <span>{backupToast.text}</span>
              </div>
            )}
          </section>

          {/* Danger Zone: Reset Local Progress */}
          <section className="rounded-3xl border-2 border-[#F5D6D6] border-b-4 bg-[#FFF8F8] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-display text-sm font-black text-[#A62929]">
                  Reset Local Progress
                </div>
                <p className="text-xs font-semibold text-[#7A5959]">
                  Clears streak, XP, completed lessons, and flashcards in this browser.
                </p>
              </div>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#F5BDBD] bg-white px-3 py-2 text-xs font-extrabold text-[#D93535] hover:bg-[#FFF0F0]"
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
                    className="rounded-xl bg-[#FF4B4B] px-3 py-2 text-xs font-extrabold text-white"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-xl border border-[#DCE8F5] bg-white px-2.5 py-2 text-xs font-bold text-[#566B82]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="border-t-2 border-[#DCE8F5] bg-white p-4">
          <button
            type="button"
            onClick={onClose}
            className="btn-emerald w-full rounded-2xl py-3 text-base"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
