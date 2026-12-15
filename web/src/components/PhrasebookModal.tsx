'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  Sparkles,
  Turtle,
  Volume2,
  X,
} from 'lucide-react';
import {
  getLanguageMeta,
  LANGUAGES,
  type LanguageCode,
  type OpenLingoState,
} from '@/lib/contract';
import type { StageLabel } from '@/lib/course-types';
import { getCourseUnits } from '@/lib/curriculum';
import { playCorrectSound, playPopSound, speakPhrase } from '@/lib/sounds';
import { CountryFlag } from './CountryFlag';

export interface PhrasebookModalProps {
  open: boolean;
  initialLanguage: LanguageCode;
  state: OpenLingoState;
  onClose: () => void;
  onSaveFlashcard: (item: {
    word: string;
    translation: string;
    pronunciation: string;
    example: string;
    language: LanguageCode;
  }) => void;
}

type StageFilter = 'all' | StageLabel;
type EntryTypeFilter = 'all' | 'word' | 'sentence';

interface PhrasebookEntry {
  id: string;
  kind: 'word' | 'sentence';
  language: LanguageCode;
  stageLabel: StageLabel;
  unitNumber: number;
  unitTitle: string;
  unitColor: string;
  target: string;
  romanization: string;
  english: string;
  example: string;
  grammarHint?: string;
}

const STAGE_FILTERS: { id: StageFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'Beginner', label: 'Beginner' },
  { id: 'Everyday', label: 'Everyday' },
  { id: 'Conversational', label: 'Conversational' },
  { id: 'Confident', label: 'Confident' },
];

const STAGE_BADGE_STYLES: Record<StageLabel, { bg: string; fg: string }> = {
  Beginner: { bg: '#E0F4FF', fg: '#0369A1' },
  Everyday: { bg: '#EAF2FF', fg: '#1D4ED8' },
  Conversational: { bg: '#E6FAFC', fg: '#0E7490' },
  Confident: { bg: '#F3EEFF', fg: '#6D28D9' },
};

function buildEntriesForLanguage(lang: LanguageCode): PhrasebookEntry[] {
  const units = getCourseUnits(lang);
  const entries: PhrasebookEntry[] = [];
  const seenWords = new Set<string>();
  const seenSentences = new Set<string>();

  for (const unit of units) {
    for (const node of unit.nodes) {
      if (node.kind !== 'lesson') continue;

      for (const v of node.taughtVocab) {
        const key = v.word.trim().toLowerCase();
        if (!key || seenWords.has(key)) continue;
        seenWords.add(key);
        entries.push({
          id: `${lang}-u${unit.unitNumber}-w-${seenWords.size}`,
          kind: 'word',
          language: lang,
          stageLabel: unit.stageLabel,
          unitNumber: unit.unitNumber,
          unitTitle: unit.title,
          unitColor: unit.color,
          target: v.word,
          romanization: v.pronunciation || '',
          english: v.translation,
          example: v.example || '',
        });
      }

      for (const ex of node.exercises) {
        if (ex.kind === 'fill_blank') {
          const key = ex.displayAnswer.trim().toLowerCase();
          if (!key || seenSentences.has(key)) continue;
          seenSentences.add(key);
          entries.push({
            id: `${lang}-u${unit.unitNumber}-s-${seenSentences.size}`,
            kind: 'sentence',
            language: lang,
            stageLabel: unit.stageLabel,
            unitNumber: unit.unitNumber,
            unitTitle: unit.title,
            unitColor: unit.color,
            target: ex.displayAnswer,
            romanization: ex.romanization || '',
            english: ex.translationHint,
            example: ex.sentenceWithBlank,
            grammarHint: ex.grammarHint,
          });
        }
      }
    }
  }

  return entries;
}

export function PhrasebookModal({
  open,
  initialLanguage,
  state,
  onClose,
  onSaveFlashcard,
}: PhrasebookModalProps) {
  const [selectedLang, setSelectedLang] = useState<LanguageCode>(initialLanguage);
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [typeFilter, setTypeFilter] = useState<EntryTypeFilter>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedLang(initialLanguage);
    }
  }, [open, initialLanguage]);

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

  const langEntries = useMemo(
    () => buildEntriesForLanguage(selectedLang),
    [selectedLang]
  );

  const wordCount = useMemo(
    () => langEntries.filter((e) => e.kind === 'word').length,
    [langEntries]
  );
  const sentenceCount = useMemo(
    () => langEntries.filter((e) => e.kind === 'sentence').length,
    [langEntries]
  );

  const savedFlashcardKeys = useMemo(() => {
    const set = new Set<string>();
    for (const card of state.flashcards) {
      set.add(`${card.language}::${card.word.trim().toLowerCase()}`);
    }
    return set;
  }, [state.flashcards]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return langEntries.filter((entry) => {
      if (stageFilter !== 'all' && entry.stageLabel !== stageFilter) return false;
      if (typeFilter !== 'all' && entry.kind !== typeFilter) return false;
      if (!q) return true;
      return (
        entry.target.toLowerCase().includes(q) ||
        entry.romanization.toLowerCase().includes(q) ||
        entry.english.toLowerCase().includes(q) ||
        entry.unitTitle.toLowerCase().includes(q) ||
        entry.stageLabel.toLowerCase().includes(q) ||
        `unit ${entry.unitNumber}`.includes(q)
      );
    });
  }, [langEntries, query, stageFilter, typeFilter]);

  if (!open) return null;

  const langMeta = getLanguageMeta(selectedLang);

  const handleSpeak = (entry: PhrasebookEntry, slow: boolean) => {
    setSpeakingId(entry.id);
    speakPhrase(entry.target, entry.language, slow);
    window.setTimeout(() => {
      setSpeakingId((cur) => (cur === entry.id ? null : cur));
    }, 900);
  };

  const toggleExample = (id: string) => {
    playPopSound(state.settings.soundEnabled);
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSave = (entry: PhrasebookEntry) => {
    playCorrectSound(state.settings.soundEnabled);
    onSaveFlashcard({
      word: entry.target,
      translation: entry.english,
      pronunciation: entry.romanization,
      example: entry.kind === 'word' ? entry.example : entry.grammarHint || entry.target,
      language: entry.language,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2744]/35 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="8-Language Phrasebook and Dictionary"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[28px] border border-[#E4EDF7] bg-[#F7FAFE] shadow-[0_24px_64px_-16px_rgba(15,35,66,0.22)] sm:h-[86vh] sm:rounded-[28px]"
      >
        {/* ==================== HEADER ==================== */}
        <div className="border-b border-[#EBF2FA] bg-white px-4 pb-3.5 pt-4 sm:px-6 sm:pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E8F6FF] text-[#0284C7] ring-1 ring-[#BAE6FD]/80">
                <BookMarked className="h-5 w-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-black tracking-tight text-[#0F2744] sm:text-xl">
                    Phrasebook &amp; Dictionary
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F6FF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#0284C7]">
                    <Sparkles className="h-3 w-3" />
                    1,536 Words · 1,152 Sentences
                  </span>
                </div>
                <p className="text-xs font-medium text-[#5B6E87]">
                  {langMeta.name} ({langMeta.nativeName}) · {wordCount} words &amp; {sentenceCount}{' '}
                  grammar sentences · Offline audio
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[#E4EDF7] bg-[#F7FAFE] text-[#5B6E87] transition hover:border-[#BAE6FD] hover:text-[#0F2744]"
              aria-label="Close phrasebook"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 8-Language Switcher Strip */}
          <div className="mt-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0">
            {LANGUAGES.map((lang) => {
              const active = lang.code === selectedLang;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    playPopSound(state.settings.soundEnabled);
                    setSelectedLang(lang.code);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition active:scale-[0.98] sm:justify-start ${
                    active
                      ? 'border-[#7DD3FC] bg-[#F0F9FF] text-[#0284C7] ring-1 ring-[#38BDF8]/40'
                      : 'border-[#E4EDF7] bg-white text-[#5B6E87] hover:border-[#BAE6FD] hover:text-[#0F2744]'
                  }`}
                >
                  <CountryFlag code={lang.code} size="xs" />
                  <span className="truncate">{lang.name}</span>
                </button>
              );
            })}
          </div>

          {/* Instant Live Search + Filters */}
          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8699B0]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${langMeta.name} word, pronunciation, English, or unit...`}
                aria-label="Search phrasebook"
                className="w-full rounded-2xl border border-[#D8E6F5] bg-[#F8FBFF] py-2.5 pl-10 pr-9 text-sm font-semibold text-[#0F2744] placeholder-[#8699B0] outline-none transition focus:border-[#38BDF8] focus:bg-white focus:ring-2 focus:ring-[#38BDF8]/25"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#E4EDF7] text-[#5B6E87] hover:text-[#0F2744]"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Stage Filter Pills */}
            <div className="flex shrink-0 items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
              {STAGE_FILTERS.map((f) => {
                const active = stageFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      playPopSound(state.settings.soundEnabled);
                      setStageFilter(f.id);
                    }}
                    className={`shrink-0 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition ${
                      active
                        ? 'border-[#7DD3FC] bg-[#E8F6FF] text-[#0284C7]'
                        : 'border-[#E4EDF7] bg-white text-[#5B6E87] hover:border-[#BAE6FD]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Type Filter + Result Counter */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="segmented-track inline-flex !rounded-xl !p-0.5 text-[11px]">
              {(
                [
                  { id: 'all', label: `All (${langEntries.length})` },
                  { id: 'word', label: `Words (${wordCount})` },
                  { id: 'sentence', label: `Sentences (${sentenceCount})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playPopSound(state.settings.soundEnabled);
                    setTypeFilter(t.id);
                  }}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    typeFilter === t.id
                      ? 'segmented-pill-active font-extrabold'
                      : 'font-bold text-[#5B6E87] hover:text-[#0F2744]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-bold text-[#5B6E87]">
              Showing {filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>
        </div>

        {/* ==================== SCROLLABLE RESULTS LIST ==================== */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4 sm:p-5">
          {filteredEntries.length === 0 ? (
            <div className="rounded-3xl border-2 border-[#DCE8F5] bg-white px-6 py-12 text-center shadow-[0_4px_0_#DCE8F5]">
              <p className="font-display text-base font-black text-[#172B4D]">
                No matches for &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-xs font-semibold text-[#566B82]">
                Try clearing your stage filter or searching by English meaning or unit name.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStageFilter('all');
                  setTypeFilter('all');
                }}
                className="btn-sky mt-4 rounded-2xl px-5 py-2 text-xs"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const saved = savedFlashcardKeys.has(
                `${entry.language}::${entry.target.trim().toLowerCase()}`
              );
              const expanded = Boolean(expandedIds[entry.id]);
              const stageTone = STAGE_BADGE_STYLES[entry.stageLabel];
              const hasExampleDetail =
                entry.kind === 'word'
                  ? Boolean(entry.example)
                  : Boolean(entry.grammarHint || entry.example);

              return (
                <article
                  key={entry.id}
                  className="rounded-3xl border-2 border-[#DCE8F5] bg-white p-3.5 shadow-[0_4px_0_#DCE8F5] transition hover:border-[#BFD7EF] sm:p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-black tracking-wide"
                          style={{ backgroundColor: stageTone.bg, color: stageTone.fg }}
                        >
                          {entry.stageLabel}
                        </span>
                        <span className="rounded-full bg-[#F6FAFF] px-2 py-0.5 text-[10px] font-extrabold text-[#566B82]">
                          Unit {entry.unitNumber} · {entry.unitTitle}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                            entry.kind === 'sentence'
                              ? 'bg-[#F6ECFF] text-[#8B35C9]'
                              : 'bg-[#FFF9DC] text-[#A87600]'
                          }`}
                        >
                          {entry.kind === 'sentence' ? 'Grammar Sentence' : 'Core Word'}
                        </span>
                      </div>

                      <div className="font-display mt-1.5 text-base font-black leading-snug text-[#172B4D] sm:text-lg">
                        {entry.target}
                      </div>
                      {entry.romanization && (
                        <div className="text-xs font-extrabold text-[#1493D1]">
                          /{entry.romanization}/
                        </div>
                      )}
                      <div className="mt-0.5 text-sm font-semibold text-[#364B63]">
                        {entry.english}
                      </div>
                    </div>

                    {/* Action Controls: Normal Audio, Slow Turtle Audio, Save Flashcard */}
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSpeak(entry, false)}
                        className={`flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-b-[3px] transition active:translate-y-0.5 ${
                          speakingId === entry.id
                            ? 'border-[#1CB0F6] bg-[#1CB0F6] text-white'
                            : 'border-[#84D8FF] bg-[#EAF7FF] text-[#1493D1] hover:bg-[#DCF2FF]'
                        }`}
                        title="Play normal speed"
                        aria-label={`Play ${entry.target}`}
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSpeak(entry, true)}
                        className="flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-[#DCE8F5] border-b-[3px] bg-white text-[#1493D1] transition hover:border-[#84D8FF] hover:bg-[#EAF7FF] active:translate-y-0.5"
                        title="Play slowly"
                        aria-label={`Play ${entry.target} slowly`}
                      >
                        <Turtle className="h-4 w-4" />
                      </button>

                      {saved ? (
                        <span className="inline-flex h-9 items-center rounded-2xl border-2 border-[#86EFAC] bg-[#D9FBE8] px-3 text-xs font-black text-[#15803D]">
                          Saved ✓
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSave(entry)}
                          className="inline-flex h-9 items-center gap-1 rounded-2xl border-2 border-[#18A4E8] border-b-[3px] bg-white px-3 text-xs font-black text-[#0369A1] transition hover:bg-[#E0F4FF] active:translate-y-0.5 active:border-b-2"
                        >
                          <Plus className="h-3.5 w-3.5 stroke-[3]" />
                          <span>Save Flashcard</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Example Sentence / Grammar Note Toggle */}
                  {hasExampleDetail && (
                    <div className="mt-2.5 border-t border-[#E8F1FA] pt-2">
                      <button
                        type="button"
                        onClick={() => toggleExample(entry.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-black text-[#566B82] transition hover:text-[#1493D1]"
                      >
                        {expanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {entry.kind === 'word'
                            ? expanded
                              ? 'Hide example sentence'
                              : 'Show example sentence'
                            : expanded
                              ? 'Hide grammar note'
                              : 'Show grammar note'}
                        </span>
                      </button>

                      {expanded && (
                        <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl border border-[#DCE8F5] bg-[#F6FAFF] px-3 py-2 text-xs">
                          <div className="min-w-0">
                            {entry.kind === 'word' ? (
                              <p className="font-bold text-[#172B4D]">{entry.example}</p>
                            ) : (
                              <>
                                {entry.grammarHint && (
                                  <p className="font-bold text-[#364B63]">{entry.grammarHint}</p>
                                )}
                                <p className="mt-0.5 text-[11px] font-semibold text-[#566B82]">
                                  Fill-in-the-blank: {entry.example}
                                </p>
                              </>
                            )}
                          </div>
                          {entry.kind === 'word' && entry.example && (
                            <button
                              type="button"
                              onClick={() => speakPhrase(entry.example, entry.language, false)}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[#84D8FF] bg-white text-[#1493D1] hover:bg-[#EAF7FF]"
                              aria-label="Hear example sentence"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
