'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Lightbulb,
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
} from '@/lib/contract';
import type { CurriculumUnit, StageLabel } from '@/lib/course-types';
import { getCourseUnits } from '@/lib/curriculum';
import { playPopSound, speakPhrase } from '@/lib/sounds';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';

export interface GrammarAtlasModalProps {
  isOpen: boolean;
  language: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  onClose: () => void;
}

type StageFilter = 'all' | StageLabel;

const STAGE_FILTERS: { id: StageFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'Beginner', label: 'Beginner' },
  { id: 'Everyday', label: 'Everyday' },
  { id: 'Conversational', label: 'Conversational' },
  { id: 'Confident', label: 'Confident' },
];

const STAGE_BADGE_STYLES: Record<StageLabel, { bg: string; fg: string; border: string }> = {
  Beginner: { bg: '#E0F4FF', fg: '#0369A1', border: '#BAE6FD' },
  Everyday: { bg: '#EAF2FF', fg: '#1D4ED8', border: '#BFDBFE' },
  Conversational: { bg: '#E6FAFC', fg: '#0E7490', border: '#A5F3FC' },
  Confident: { bg: '#F3EEFF', fg: '#6D28D9', border: '#DDD6FE' },
};

function matchesSearch(unit: CurriculumUnit, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  if (
    unit.title.toLowerCase().includes(q) ||
    unit.subtitle.toLowerCase().includes(q) ||
    unit.stageLabel.toLowerCase().includes(q) ||
    `unit ${unit.unitNumber}`.includes(q) ||
    unit.grammarNote.title.toLowerCase().includes(q) ||
    unit.grammarNote.explanation.toLowerCase().includes(q) ||
    (unit.grammarNote.tip && unit.grammarNote.tip.toLowerCase().includes(q))
  ) {
    return true;
  }

  if (unit.grammarNote.table) {
    const inHeaders = unit.grammarNote.table.headers.some((h) =>
      h.toLowerCase().includes(q)
    );
    if (inHeaders) return true;
    const inRows = unit.grammarNote.table.rows.some((row) =>
      row.some((cell) => cell.toLowerCase().includes(q))
    );
    if (inRows) return true;
  }

  return unit.guidebookPhrases.some(
    (phrase) =>
      phrase.target.toLowerCase().includes(q) ||
      phrase.english.toLowerCase().includes(q) ||
      (phrase.romanization && phrase.romanization.toLowerCase().includes(q))
  );
}

export function GrammarAtlasModal({
  isOpen,
  language,
  onSelectLanguage,
  onClose,
}: GrammarAtlasModalProps): React.JSX.Element | null {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const units = useMemo(() => getCourseUnits(language), [language]);
  const langMeta = getLanguageMeta(language);

  // Expand Unit 1 cleanly whenever modal opens or language switches
  useEffect(() => {
    if (!isOpen) return;
    const firstUnit = units[0];
    if (firstUnit) {
      setExpandedUnits((prev) => {
        if (Object.keys(prev).some((k) => k.startsWith(`${language}-unit-`) && prev[k])) {
          return prev;
        }
        return { ...prev, [firstUnit.id]: true };
      });
    }
  }, [isOpen, language, units]);

  // Close modal on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredUnits = useMemo(() => {
    return units.filter((unit) => {
      if (stageFilter !== 'all' && unit.stageLabel !== stageFilter) return false;
      return matchesSearch(unit, query);
    });
  }, [units, stageFilter, query]);

  const hasActiveSearch = query.trim().length > 0;
  const allVisibleExpanded =
    filteredUnits.length > 0 &&
    filteredUnits.every((u) => hasActiveSearch || Boolean(expandedUnits[u.id]));

  if (!isOpen) return null;

  const toggleUnit = (unitId: string) => {
    playPopSound(true);
    setExpandedUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
  };

  const handleToggleAll = () => {
    playPopSound(true);
    const nextState = !allVisibleExpanded;
    setExpandedUnits((prev) => {
      const updated = { ...prev };
      for (const u of filteredUnits) {
        updated[u.id] = nextState;
      }
      return updated;
    });
  };

  const handleSpeak = (key: string, text: string, slow: boolean) => {
    setSpeakingKey(key);
    speakPhrase(text, language, slow);
    window.setTimeout(() => {
      setSpeakingKey((cur) => (cur === key ? null : cur));
    }, 950);
  };

  const totalGuidesAllLanguages = LANGUAGES.length * Math.max(24, units.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2744]/35 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Grammar Library"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[28px] border border-[#E4EDF7] bg-[#F7FAFE] shadow-[0_24px_64px_-16px_rgba(15,35,66,0.22)] sm:h-[88vh] sm:rounded-[28px]"
      >
        {/* ==================== HEADER ==================== */}
        <div className="border-b border-[#EBF2FA] bg-white px-4 pb-3.5 pt-4 sm:px-6 sm:pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5F3FF] ring-1 ring-[#DDD6FE]">
                <Mascot mood="happy" accessory="glasses" size={44} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-black tracking-tight text-[#0F2744] sm:text-xl">
                    Grammar Library
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F3FF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#7C3AED] ring-1 ring-[#DDD6FE]/80">
                    <Sparkles className="h-3 w-3" />
                    {totalGuidesAllLanguages} Guides · {LANGUAGES.length} Languages
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-[#5B6E87]">
                  Clear, plain-English guides for every unit — tap any example to hear it
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[#E4EDF7] bg-[#F7FAFE] text-[#5B6E87] transition hover:border-[#BAE6FD] hover:text-[#0F2744]"
              aria-label="Close Grammar Library"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 8-Language Switcher Strip */}
          <div className="mt-3.5 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0">
            {LANGUAGES.map((l) => {
              const active = l.code === language;
              return (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => {
                    playPopSound(true);
                    onSelectLanguage(l.code);
                  }}
                  className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition active:scale-[0.98] ${
                    active
                      ? 'border-[#C4B5FD] bg-[#F5F3FF] text-[#7C3AED] ring-1 ring-[#A78BFA]/40'
                      : 'border-[#E4EDF7] bg-[#F8FBFF] text-[#5B6E87] hover:border-[#BAE6FD] hover:bg-white hover:text-[#0F2744]'
                  }`}
                >
                  <CountryFlag code={l.code} size="xs" />
                  <span className="truncate">{l.name}</span>
                </button>
              );
            })}
          </div>

          {/* Search Input + Stage Filter Pills */}
          <div className="mt-3 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8699B0]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${langMeta.name} rules, tips, patterns, or examples...`}
                className="w-full rounded-2xl border border-[#D8E6F5] bg-[#F8FBFF] py-2.5 pl-10 pr-10 text-sm font-semibold text-[#0F2744] placeholder:font-medium placeholder:text-[#8699B0] focus:border-[#A78BFA] focus:bg-white focus:ring-2 focus:ring-[#A78BFA]/25 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#8699B0] hover:bg-[#E8F1FA] hover:text-[#0F2744]"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {STAGE_FILTERS.map((stage) => {
                  const active = stageFilter === stage.id;
                  const stageStyle =
                    stage.id === 'all' ? null : STAGE_BADGE_STYLES[stage.id];
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => {
                        playPopSound(true);
                        setStageFilter(stage.id);
                      }}
                      style={
                        active && stageStyle
                          ? {
                              backgroundColor: stageStyle.bg,
                              borderColor: stageStyle.border,
                              color: stageStyle.fg,
                            }
                          : undefined
                      }
                      className={`rounded-xl border px-2.5 py-1 text-xs font-extrabold transition active:scale-[0.98] ${
                        active
                          ? stageStyle
                            ? ''
                            : 'border-[#0F2744] bg-[#0F2744] text-white'
                          : 'border-[#E4EDF7] bg-white text-[#5B6E87] hover:border-[#BAE6FD] hover:text-[#0F2744]'
                      }`}
                    >
                      {stage.label}
                    </button>
                  );
                })}
              </div>

              {!hasActiveSearch && filteredUnits.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleAll}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E4EDF7] bg-white px-2.5 py-1 text-[11px] font-bold text-[#5B6E87] transition hover:border-[#BAE6FD] hover:text-[#0F2744]"
                >
                  <BookOpen className="h-3 w-3" />
                  <span>{allVisibleExpanded ? 'Collapse All' : 'Expand All'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ==================== GUIDE CARDS LIST ==================== */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between px-0.5 text-xs font-extrabold text-[#566B82]">
            <span>
              Showing {filteredUnits.length} of {units.length} {langMeta.name} guides
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8C8377]">
              <Volume2 className="h-3.5 w-3.5 text-[#1493D1]" />
              Tap any phrase for normal or 0.7× slow audio
            </span>
          </div>

          {filteredUnits.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#DFD8CA] bg-white px-6 py-12 text-center">
              <Mascot mood="thinking" accessory="glasses" size={76} />
              <h3 className="font-display mt-3 text-base font-black text-[#172B4D]">
                No matching grammar guides found
              </h3>
              <p className="mt-1 max-w-sm text-xs font-semibold text-[#566B82]">
                Try searching a broader topic (like &ldquo;greetings&rdquo;, &ldquo;past&rdquo;,
                &ldquo;questions&rdquo;, or a word in {langMeta.name}), or reset the stage filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStageFilter('all');
                }}
                className="mt-4 rounded-2xl border-2 border-[#84D8FF] border-b-4 bg-[#EAF7FF] px-4 py-2 text-xs font-black text-[#1493D1] transition hover:bg-[#DCF2FF] active:translate-y-0.5 active:border-b-2"
              >
                Show All {units.length} Guides
              </button>
            </div>
          ) : (
            filteredUnits.map((unit) => {
              const isExpanded = hasActiveSearch || Boolean(expandedUnits[unit.id]);
              const stageStyle = STAGE_BADGE_STYLES[unit.stageLabel];

              return (
                <article
                  key={unit.id}
                  className="overflow-hidden rounded-3xl border-2 border-[#DCE8F5] border-b-4 bg-white shadow-xs transition"
                >
                  {/* Colored Top Accent Stripe */}
                  <div className="h-1.5 w-full" style={{ backgroundColor: unit.color }} />

                  {/* Clickable Card Header */}
                  <button
                    type="button"
                    onClick={() => toggleUnit(unit.id)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#FBFDFF] sm:px-5 sm:py-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white"
                          style={{ backgroundColor: unit.color }}
                        >
                          Unit {unit.unitNumber}
                        </span>
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-black"
                          style={{
                            backgroundColor: stageStyle.bg,
                            borderColor: stageStyle.border,
                            color: stageStyle.fg,
                          }}
                        >
                          {unit.stageLabel}
                        </span>
                        <span className="truncate text-[11px] font-extrabold text-[#566B82]">
                          {unit.title}
                        </span>
                      </div>

                      <h3 className="font-display mt-1.5 text-base font-black leading-snug text-[#172B4D] sm:text-lg">
                        {unit.grammarNote.title}
                      </h3>

                      {!isExpanded && (
                        <p className="mt-1 line-clamp-2 text-xs font-semibold leading-relaxed text-[#566B82]">
                          {unit.grammarNote.explanation}
                        </p>
                      )}
                    </div>

                    <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#DCE8F5] bg-[#F6FAFF] text-[#566B82]">
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </button>

                  {/* Expanded Plain-English Guidebook Body */}
                  {isExpanded && (
                    <div className="space-y-4 border-t-2 border-[#E8F1FA] bg-[#F6FAFF]/65 px-4 py-4 sm:px-5">
                      {/* Full Plain-English Explanation */}
                      <p className="text-sm font-semibold leading-relaxed text-[#3E3830]">
                        {unit.grammarNote.explanation}
                      </p>

                      {/* Styled Conjugation / Pattern Table */}
                      {unit.grammarNote.table && unit.grammarNote.table.rows.length > 0 && (
                        <div className="overflow-x-auto rounded-2xl border-2 border-[#DCE8F5] bg-white">
                          <table className="w-full border-collapse text-left text-xs sm:text-sm">
                            <thead>
                              <tr style={{ backgroundColor: unit.softBg }}>
                                {unit.grammarNote.table.headers.map((header, hIdx) => (
                                  <th
                                    key={hIdx}
                                    className="font-display border-b-2 border-[#DCE8F5] px-3.5 py-2.5 font-black text-[#172B4D]"
                                  >
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {unit.grammarNote.table.rows.map((row, rIdx) => (
                                <tr
                                  key={rIdx}
                                  className={rIdx % 2 === 1 ? 'bg-[#F6FAFF]' : 'bg-white'}
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className={`border-b border-[#E8F1FA] px-3.5 py-2.5 ${
                                        cIdx === 0
                                          ? 'font-extrabold text-[#172B4D]'
                                          : 'font-semibold text-[#5E574E]'
                                      }`}
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Warm Golden Quick Tip Box */}
                      {unit.grammarNote.tip && (
                        <div className="flex items-start gap-2.5 rounded-2xl border-2 border-[#FFE27A] bg-[#FFF9DC] p-3.5">
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFC800]/30 text-[#B86200]">
                            <Lightbulb className="h-4 w-4" />
                          </span>
                          <p className="text-xs font-bold leading-relaxed text-[#6E4900] sm:text-[13px]">
                            <span className="font-black">Quick Tip: </span>
                            {unit.grammarNote.tip}
                          </p>
                        </div>
                      )}

                      {/* Tap-to-Hear Key Phrases (Normal + Slow 0.7×) */}
                      {unit.guidebookPhrases.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black uppercase tracking-wider text-[#566B82]">
                              Key Phrases · Unit {unit.unitNumber}
                            </span>
                            <span className="text-[11px] font-bold text-[#8C8377]">
                              {unit.guidebookPhrases.length} examples
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {unit.guidebookPhrases.map((phrase, pIdx) => {
                              const normalKey = `${unit.id}-p-${pIdx}-normal`;
                              const slowKey = `${unit.id}-p-${pIdx}-slow`;
                              const isSpeaking =
                                speakingKey === normalKey || speakingKey === slowKey;

                              return (
                                <div
                                  key={`${unit.id}-phrase-${pIdx}`}
                                  className={`flex items-center justify-between gap-2.5 rounded-2xl border-2 bg-white px-3.5 py-2.5 transition ${
                                    isSpeaking
                                      ? 'border-[#84D8FF] bg-[#F5FBFF]'
                                      : 'border-[#DCE8F5] hover:border-[#BFD7EF]'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSpeak(normalKey, phrase.target, false)
                                    }
                                    className="min-w-0 flex-1 text-left"
                                    aria-label={`Hear ${phrase.target}`}
                                  >
                                    <div className="font-display truncate text-sm font-black text-[#172B4D]">
                                      {phrase.target}
                                    </div>
                                    {phrase.romanization && (
                                      <div className="truncate text-[11px] font-bold text-[#1493D1]">
                                        /{phrase.romanization}/
                                      </div>
                                    )}
                                    <div className="truncate text-xs font-semibold text-[#566B82]">
                                      {phrase.english}
                                    </div>
                                  </button>

                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSpeak(normalKey, phrase.target, false)
                                      }
                                      className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 transition active:translate-y-0.5 ${
                                        speakingKey === normalKey
                                          ? 'border-[#1CB0F6] bg-[#1CB0F6] text-white'
                                          : 'border-[#84D8FF] bg-[#EAF7FF] text-[#1493D1] hover:bg-[#DCF2FF]'
                                      }`}
                                      title="Listen at normal speed"
                                      aria-label={`Listen to ${phrase.target} at normal speed`}
                                    >
                                      <Volume2 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSpeak(slowKey, phrase.target, true)
                                      }
                                      className={`inline-flex h-8 items-center gap-0.5 rounded-xl border-2 px-1.5 text-[10px] font-black transition active:translate-y-0.5 ${
                                        speakingKey === slowKey
                                          ? 'border-[#FF9600] bg-[#FF9600] text-white'
                                          : 'border-[#DCE8F5] bg-[#F6FAFF] text-[#566B82] hover:border-[#84D8FF] hover:text-[#1493D1]'
                                      }`}
                                      title="Listen slowly (0.7×)"
                                      aria-label={`Listen slowly to ${phrase.target}`}
                                    >
                                      <Turtle className="h-3.5 w-3.5" />
                                      <span>0.7×</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* ==================== FOOTER ==================== */}
        <div className="flex items-center justify-between gap-3 border-t-2 border-[#DCE8F5] bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2 text-xs font-bold text-[#566B82]">
            <CountryFlag code={langMeta.code} size="xs" />
            <span>
              {langMeta.name} · {units.length} Plain-English Unit Guides
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-emerald rounded-2xl px-5 py-2 text-xs font-black sm:text-sm"
          >
            Done Reading
          </button>
        </div>
      </div>
    </div>
  );
}
