'use client';

import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

export interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: { keys: string[]; label: string; context: string }[] = [
  { keys: ['1', '–', '4'], label: 'Select answer choice', context: 'In Lessons' },
  { keys: ['Enter'], label: 'Check answer / Continue', context: 'In Lessons' },
  { keys: ['Space'], label: 'Flip flashcard', context: 'In Flashcards' },
  { keys: ['←', '→'], label: 'Still Learning / Got It (+5 XP)', context: 'In Flashcards' },
  { keys: ['R'], label: 'Replay phrase audio', context: 'Lessons & Flashcards' },
  { keys: ['S'], label: 'Play audio slowly (turtle)', context: 'Lessons & Flashcards' },
  { keys: ['Esc'], label: 'Close open modal or popover', context: 'Anywhere' },
  { keys: ['?'], label: 'Toggle this shortcuts sheet', context: 'Anywhere' },
];

export function KeyboardShortcutsModal({ open, onClose }: KeyboardShortcutsModalProps) {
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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2744]/35 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in w-full max-w-md overflow-hidden rounded-[28px] border border-[#E4EDF7] bg-white shadow-[0_24px_64px_-16px_rgba(15,35,66,0.22)]"
      >
        <div className="flex items-center justify-between border-b border-[#EBF2FA] bg-[#F8FBFF] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#E8F6FF] text-[#0284C7] ring-1 ring-[#BAE6FD]/80">
              <Keyboard className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-black text-[#0F2744]">
                Keyboard Shortcuts
              </h2>
              <p className="text-[11px] font-medium text-[#5B6E87]">
                Fly through lessons hands-on-keyboard
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E4EDF7] bg-white text-[#5B6E87] transition hover:border-[#BAE6FD] hover:text-[#0F2744]"
            aria-label="Close keyboard shortcuts"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 p-4">
          {SHORTCUTS.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#EBF2FA] bg-[#F8FBFF] px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#0F2744]">{item.label}</div>
                <div className="text-[10px] font-medium text-[#5B6E87]">{item.context}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {item.keys.map((k, idx) =>
                  k === '–' ? (
                    <span key={idx} className="text-xs font-bold text-[#8699B0]">
                      –
                    </span>
                  ) : (
                    <kbd
                      key={idx}
                      className="font-display inline-flex min-w-[28px] items-center justify-center rounded-lg border border-[#DCE8F5] bg-white px-2 py-1 text-xs font-extrabold text-[#0F2744] shadow-[0_1px_0_#DCE8F5]"
                    >
                      {k}
                    </kbd>
                  )
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-[#EBF2FA] bg-[#F8FBFF] px-4 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-emerald w-full rounded-2xl py-2.5 text-xs uppercase tracking-wider"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
