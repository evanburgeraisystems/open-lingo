'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Hammer,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer,
  Turtle,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  getLanguageMeta,
  type LanguageCode,
  type OpenLingoState,
} from '@/lib/contract';
import type { LessonNodeData, MatchPairItem, StageLabel } from '@/lib/course-types';
import {
  buildDailyLightningChallenge,
  buildGrammarForgeLesson,
  buildMistakeReviewLesson,
  getAllVocabPairsForLanguage,
  getCourseUnits,
} from '@/lib/curriculum';
import {
  playComboCorrect,
  playCorrectSound,
  playLegendaryFanfare,
  playLessonCompleteSound,
  playTileTap,
  playWrongSound,
  speakPhrase,
} from '@/lib/sounds';
import {
  gradeSpokenTranscript,
  levenshteinDistance,
  normalizeAnswerText,
  stripLatinDiacritics,
} from '@/lib/text-match';
import {
  CrownIcon,
  GemIcon,
  PracticeTargetIcon,
  QuestsTrophyIcon,
  SpeakMicIcon,
  StreakFlameIcon,
} from './BrandIcons';
import { ConfettiBurst } from './ConfettiBurst';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';

export interface PracticeHubViewProps {
  language: LanguageCode;
  state: OpenLingoState;
  onStartMistakeDrill: (lesson: LessonNodeData) => void;
  onResolveMistake: (mistakeId: string) => void;
  onCompleteMatchBlitz: (args: {
    language: LanguageCode;
    score: number;
    pairsMatched: number;
  }) => { xpAwarded: number; gemsAwarded: number; isNewBest: boolean };
  onStartDailyChallenge?: (lesson: LessonNodeData) => void;
  dailyChallengeDoneToday?: boolean;
  onStartGrammarForge?: (lesson: LessonNodeData) => void;
}

type GrammarForgeStage = StageLabel | 'All';

const GRAMMAR_FORGE_STAGES: GrammarForgeStage[] = [
  'All',
  'Beginner',
  'Everyday',
  'Conversational',
  'Confident',
];

const BLITZ_DURATION_SECONDS = 60;
const BLITZ_SLOTS = 5;

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface ShadowPhrase {
  id: string;
  target: string;
  english: string;
  romanization?: string;
  unitNumber: number;
  unitTitle: string;
  stageLabel: string;
  acceptedPhrases?: string[];
}

interface ShadowWordCheck {
  display: string;
  matched: boolean;
}

interface ShadowEvaluation {
  transcript: string;
  accuracyPct: number;
  passed: boolean;
  words: ShadowWordCheck[];
}

function segmentTargetForShadowing(target: string): string[] {
  const trimmed = target.trim();
  if (!trimmed) return [];
  const spaced = trimmed.split(/\s+/).filter(Boolean);
  if (spaced.length > 1) return spaced;

  // Handle non-spaced scripts (e.g., Japanese) by splitting on punctuation or compact chunks
  const clauses = trimmed
    .split(/([、。！？!?]+)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !/^[、。！？!?]+$/.test(s));

  const chunks: string[] = [];
  for (const clause of clauses) {
    const chars = Array.from(clause);
    if (chars.length <= 4) {
      chunks.push(clause);
    } else {
      const step = chars.length <= 8 ? 2 : 3;
      for (let i = 0; i < chars.length; i += step) {
        chunks.push(chars.slice(i, i + step).join(''));
      }
    }
  }
  return chunks.length > 0 ? chunks : [trimmed];
}

function evaluateShadowingPhrase(
  transcript: string,
  phrase: ShadowPhrase
): ShadowEvaluation {
  const displayTokens = segmentTargetForShadowing(phrase.target);
  const normTranscriptFull = stripLatinDiacritics(normalizeAnswerText(transcript));
  const compactTranscript = normTranscriptFull.replace(/\s+/g, '');
  const spokenTokens = normTranscriptFull.split(/\s+/).filter(Boolean);

  const words: ShadowWordCheck[] = displayTokens.map((display) => {
    const normWord = stripLatinDiacritics(normalizeAnswerText(display));
    if (!normWord) {
      return { display, matched: true };
    }

    // Direct containment match works cleanly for both spaced and non-spaced scripts
    if (
      normTranscriptFull.includes(normWord) ||
      (normWord.length >= 2 && compactTranscript.includes(normWord.replace(/\s+/g, '')))
    ) {
      return { display, matched: true };
    }

    // Fuzzy token similarity match for forgiving real-world browser mic transcripts
    let bestSim = 0;
    for (const sTok of spokenTokens) {
      if (sTok === normWord) {
        bestSim = 1;
        break;
      }
      const dist = levenshteinDistance(sTok, normWord);
      const sim = 1 - dist / Math.max(sTok.length, normWord.length, 1);
      if (sim > bestSim) bestSim = sim;
    }

    return {
      display,
      matched: bestSim >= 0.72,
    };
  });

  const matchedCount = words.filter((w) => w.matched).length;
  const wordRatio = words.length > 0 ? matchedCount / words.length : 0;
  const overall = gradeSpokenTranscript(
    transcript,
    phrase.target,
    phrase.acceptedPhrases
  );
  const combinedScore = Math.max(overall.similarity, wordRatio * 0.7 + overall.similarity * 0.3);
  const accuracyPct = Math.max(0, Math.min(100, Math.round(combinedScore * 100)));

  return {
    transcript,
    accuracyPct,
    passed: accuracyPct >= 70 || overall.passed,
    words,
  };
}

function buildShadowingPoolForLanguage(language: LanguageCode): ShadowPhrase[] {
  const units = getCourseUnits(language);
  const seen = new Set<string>();
  const phrases: ShadowPhrase[] = [];

  const pushPhrase = (item: Omit<ShadowPhrase, 'id'>) => {
    const key = normalizeAnswerText(item.target);
    if (!key || seen.has(key)) return;
    seen.add(key);
    phrases.push({
      ...item,
      id: `${language}-shadow-${phrases.length}`,
    });
  };

  for (const unit of units) {
    let unitCount = 0;
    for (const node of unit.nodes) {
      if (node.kind !== 'lesson') continue;
      for (const ex of node.exercises) {
        if (unitCount >= 4) break;
        if (ex.kind === 'speak_back') {
          pushPhrase({
            target: ex.targetText,
            english: ex.englishMeaning,
            romanization: ex.romanization,
            unitNumber: unit.unitNumber,
            unitTitle: unit.title,
            stageLabel: unit.stageLabel,
            acceptedPhrases: ex.acceptedPhrases,
          });
          unitCount += 1;
        } else if (ex.kind === 'word_bank') {
          pushPhrase({
            target: ex.speakText,
            english: ex.prompt,
            romanization: ex.promptRomanization,
            unitNumber: unit.unitNumber,
            unitTitle: unit.title,
            stageLabel: unit.stageLabel,
            acceptedPhrases: [ex.displayAnswer, ex.correctTokens.join(' ')],
          });
          unitCount += 1;
        } else if (ex.kind === 'fill_blank') {
          pushPhrase({
            target: ex.speakText,
            english: ex.translationHint,
            romanization: ex.romanization,
            unitNumber: unit.unitNumber,
            unitTitle: unit.title,
            stageLabel: unit.stageLabel,
          });
          unitCount += 1;
        }
      }
      if (unitCount >= 4) break;
    }

    if (unitCount === 0) {
      for (const gp of unit.guidebookPhrases.slice(0, 2)) {
        pushPhrase({
          target: gp.target,
          english: gp.english,
          romanization: gp.romanization,
          unitNumber: unit.unitNumber,
          unitTitle: unit.title,
          stageLabel: unit.stageLabel,
        });
      }
    }
  }

  return phrases;
}

function shufflePairs(items: MatchPairItem[]): MatchPairItem[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function getComboMultiplier(streak: number): number {
  if (streak >= 10) return 4;
  if (streak >= 6) return 3;
  if (streak >= 3) return 2;
  return 1;
}

interface BlitzSlot {
  slotIndex: number;
  pair: MatchPairItem;
}

export function PracticeHubView({
  language,
  state,
  onStartMistakeDrill,
  onResolveMistake,
  onCompleteMatchBlitz,
  onStartDailyChallenge,
  dailyChallengeDoneToday = false,
  onStartGrammarForge,
}: PracticeHubViewProps) {
  const soundEnabled = state.settings.soundEnabled;
  const langMeta = getLanguageMeta(language);

  // ==================== GRAMMAR & SENTENCE FORGE ====================
  const [forgeStage, setForgeStage] = useState<GrammarForgeStage>('All');

  // ==================== DAILY 2-MINUTE LIGHTNING CHALLENGE ====================
  const dailyChallengeLesson = useMemo(
    () => buildDailyLightningChallenge(language),
    [language]
  );

  // ==================== LIVE SHADOWING & PRONUNCIATION LAB ====================
  const shadowPhrases = useMemo(
    () => buildShadowingPoolForLanguage(language),
    [language]
  );
  const [shadowIndex, setShadowIndex] = useState(0);
  const [shadowSpeechSupported, setShadowSpeechSupported] = useState(true);
  const [shadowListening, setShadowListening] = useState(false);
  const [shadowLiveTranscript, setShadowLiveTranscript] = useState('');
  const [shadowResult, setShadowResult] = useState<ShadowEvaluation | null>(null);
  const [shadowError, setShadowError] = useState<string | null>(null);
  const [shadowStreak, setShadowStreak] = useState(0);
  const shadowRecRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  const currentShadowPhrase =
    shadowPhrases.length > 0
      ? shadowPhrases[shadowIndex % shadowPhrases.length]
      : null;

  const stopShadowListening = useCallback(() => {
    if (shadowRecRef.current) {
      try {
        shadowRecRef.current.stop();
      } catch {
        // Ignore cleanup errors
      }
      shadowRecRef.current = null;
    }
    setShadowListening(false);
  }, []);

  useEffect(() => {
    setShadowSpeechSupported(getSpeechRecognitionCtor() !== null);
  }, []);

  useEffect(() => {
    stopShadowListening();
    setShadowIndex(0);
    setShadowLiveTranscript('');
    setShadowResult(null);
    setShadowError(null);
    setShadowStreak(0);
  }, [language, stopShadowListening]);

  useEffect(() => {
    return () => {
      try {
        shadowRecRef.current?.abort();
      } catch {
        // Ignore unmount cleanup errors
      }
    };
  }, []);

  const stepShadowPhrase = useCallback(
    (nextIndex: number) => {
      if (shadowPhrases.length === 0) return;
      stopShadowListening();
      playTileTap(soundEnabled);
      const wrapped =
        ((nextIndex % shadowPhrases.length) + shadowPhrases.length) %
        shadowPhrases.length;
      setShadowIndex(wrapped);
      setShadowLiveTranscript('');
      setShadowResult(null);
      setShadowError(null);
    },
    [shadowPhrases.length, soundEnabled, stopShadowListening]
  );

  const handleShuffleShadowPhrase = useCallback(() => {
    if (shadowPhrases.length <= 1) return;
    let next = shadowIndex;
    for (let tries = 0; tries < 6 && next === shadowIndex; tries += 1) {
      next = Math.floor(Math.random() * shadowPhrases.length);
    }
    stepShadowPhrase(next);
  }, [shadowIndex, shadowPhrases.length, stepShadowPhrase]);

  const handleToggleShadowMic = useCallback(() => {
    if (!currentShadowPhrase) return;
    if (shadowListening) {
      stopShadowListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setShadowSpeechSupported(false);
      return;
    }

    setShadowError(null);
    setShadowResult(null);
    setShadowLiveTranscript('');
    playTileTap(soundEnabled);

    try {
      const recognition = new Ctor();
      recognition.lang = langMeta.speechLocale;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;
      recognition.continuous = false;

      let latestText = '';
      let evaluated = false;

      const finalize = (spoken: string) => {
        if (evaluated) return;
        evaluated = true;
        const evaluation = evaluateShadowingPhrase(spoken, currentShadowPhrase);
        setShadowResult(evaluation);
        if (evaluation.passed) {
          const nextStreak = shadowStreak + 1;
          setShadowStreak(nextStreak);
          playComboCorrect(nextStreak, soundEnabled);
        } else {
          setShadowStreak(0);
          playWrongSound(soundEnabled);
        }
      };

      recognition.onresult = (event) => {
        let combined = '';
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0].transcript;
          if (event.results[i].isFinal) hasFinal = true;
        }
        latestText = combined.trim();
        setShadowLiveTranscript(latestText);
        if (hasFinal && latestText) {
          finalize(latestText);
        }
      };

      recognition.onerror = (ev) => {
        setShadowListening(false);
        shadowRecRef.current = null;
        const code = ev.error || 'unknown';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setShadowError(
            'Microphone access was blocked. Allow mic permission in your browser bar and tap Speak & Check again.'
          );
        } else if (code === 'no-speech') {
          setShadowError(
            'No speech heard yet. Tap Speak & Check and say the phrase clearly.'
          );
        } else {
          setShadowError(
            'Could not capture audio right now. Try listening once more and tapping Speak & Check again.'
          );
        }
      };

      recognition.onend = () => {
        setShadowListening(false);
        shadowRecRef.current = null;
        if (!evaluated && latestText) {
          finalize(latestText);
        }
      };

      shadowRecRef.current = recognition;
      setShadowListening(true);
      recognition.start();
    } catch {
      setShadowListening(false);
      setShadowError(
        'Voice capture is unavailable in this browser session. You can still listen at normal or slow speed and shadow aloud!'
      );
    }
  }, [
    currentShadowPhrase,
    langMeta.speechLocale,
    shadowListening,
    shadowStreak,
    soundEnabled,
    stopShadowListening,
  ]);

  // ==================== MISTAKES INBOX STATE ====================
  const [mistakeScope, setMistakeScope] = useState<'active' | 'all'>('active');
  const allMistakes = useMemo(() => state.mistakes ?? [], [state.mistakes]);
  const langMistakes = useMemo(
    () => allMistakes.filter((m) => m.language === language),
    [allMistakes, language]
  );
  const visibleMistakes = mistakeScope === 'active' ? langMistakes : allMistakes;

  // ==================== MATCH MADNESS 60s BLITZ STATE ====================
  const vocabPool = useMemo(
    () => getAllVocabPairsForLanguage(language),
    [language]
  );

  const [blitzPhase, setBlitzPhase] = useState<'idle' | 'playing' | 'summary'>(
    'idle'
  );
  const [secondsLeft, setSecondsLeft] = useState(BLITZ_DURATION_SECONDS);
  const [score, setScore] = useState(0);
  const [pairsMatched, setPairsMatched] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);

  // Stationary 5-slot board (left slots & right slots hold pairs independently so right is shuffled)
  const [leftSlots, setLeftSlots] = useState<BlitzSlot[]>([]);
  const [rightSlots, setRightSlots] = useState<BlitzSlot[]>([]);
  const [pickedLeftPairId, setPickedLeftPairId] = useState<string | null>(null);
  const [pickedRightPairId, setPickedRightPairId] = useState<string | null>(null);
  const [matchedFlashId, setMatchedFlashId] = useState<string | null>(null);
  const [wrongFlash, setWrongFlash] = useState<{
    left: string;
    right: string;
  } | null>(null);

  const [blitzSummary, setBlitzSummary] = useState<{
    score: number;
    pairsMatched: number;
    bestStreak: number;
    xpAwarded: number;
    gemsAwarded: number;
    isNewBest: boolean;
  } | null>(null);

  // Refs for deck cursor and single-fire completion
  const deckQueueRef = useRef<MatchPairItem[]>([]);
  const deckCursorRef = useRef<number>(0);
  const blitzCompletedRef = useRef<boolean>(false);
  const scoreRef = useRef(0);
  const pairsMatchedRef = useRef(0);
  const bestStreakRef = useRef(0);
  const matchSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);
  useEffect(() => {
    pairsMatchedRef.current = pairsMatched;
  }, [pairsMatched]);
  useEffect(() => {
    bestStreakRef.current = bestStreak;
  }, [bestStreak]);

  // Reset blitz if language switches
  useEffect(() => {
    setBlitzPhase('idle');
    setBlitzSummary(null);
  }, [language]);

  const drawNextPair = useCallback(
    (excludeIds: Set<string>): MatchPairItem | null => {
      const queue = deckQueueRef.current;
      if (queue.length === 0) return null;

      for (let tries = 0; tries < queue.length; tries += 1) {
        if (deckCursorRef.current >= queue.length) {
          deckQueueRef.current = shufflePairs(vocabPool);
          deckCursorRef.current = 0;
        }
        const candidate = deckQueueRef.current[deckCursorRef.current];
        deckCursorRef.current += 1;
        if (candidate && !excludeIds.has(candidate.id)) {
          return candidate;
        }
      }
      return queue[0] ?? null;
    },
    [vocabPool]
  );

  const finishBlitz = useCallback(() => {
    if (blitzCompletedRef.current) return;
    blitzCompletedRef.current = true;
    const finalScore = scoreRef.current;
    const finalPairs = pairsMatchedRef.current;
    const reward = onCompleteMatchBlitz({
      language,
      score: finalScore,
      pairsMatched: finalPairs,
    });
    if (reward.isNewBest) {
      playLegendaryFanfare(soundEnabled);
    } else {
      playLessonCompleteSound(soundEnabled);
    }
    setBlitzSummary({
      score: finalScore,
      pairsMatched: finalPairs,
      bestStreak: bestStreakRef.current,
      xpAwarded: reward.xpAwarded,
      gemsAwarded: reward.gemsAwarded,
      isNewBest: reward.isNewBest,
    });
    setBlitzPhase('summary');
  }, [language, onCompleteMatchBlitz, soundEnabled]);

  const startBlitz = () => {
    if (vocabPool.length < 4) return;
    playTileTap(soundEnabled);
    blitzCompletedRef.current = false;
    const shuffled = shufflePairs(vocabPool);
    deckQueueRef.current = shuffled;
    const count = Math.min(BLITZ_SLOTS, shuffled.length);
    const initial = shuffled.slice(0, count);
    deckCursorRef.current = count;

    const left: BlitzSlot[] = initial.map((pair, idx) => ({
      slotIndex: idx,
      pair,
    }));
    const rightShuffled = shufflePairs(initial);
    const right: BlitzSlot[] = rightShuffled.map((pair, idx) => ({
      slotIndex: idx,
      pair,
    }));

    setLeftSlots(left);
    setRightSlots(right);
    setSecondsLeft(BLITZ_DURATION_SECONDS);
    setScore(0);
    setPairsMatched(0);
    setStreak(0);
    setBestStreak(0);
    scoreRef.current = 0;
    pairsMatchedRef.current = 0;
    bestStreakRef.current = 0;
    setPickedLeftPairId(null);
    setPickedRightPairId(null);
    setMatchedFlashId(null);
    setWrongFlash(null);
    setBlitzSummary(null);
    setBlitzPhase('playing');
    window.setTimeout(() => {
      matchSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  // 60-second countdown timer
  useEffect(() => {
    if (blitzPhase !== 'playing') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          window.setTimeout(() => finishBlitz(), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [blitzPhase, finishBlitz]);

  const handleBlitzPick = (side: 'left' | 'right', pair: MatchPairItem) => {
    if (blitzPhase !== 'playing' || wrongFlash) return;
    playTileTap(soundEnabled);

    const nextLeft = side === 'left' ? pair.id : pickedLeftPairId;
    const nextRight = side === 'right' ? pair.id : pickedRightPairId;

    if (side === 'left') {
      setPickedLeftPairId(pair.id);
    } else {
      setPickedRightPairId(pair.id);
    }

    if (nextLeft && nextRight) {
      if (nextLeft === nextRight) {
        // Matched!
        const nextStreak = streak + 1;
        playComboCorrect(nextStreak, soundEnabled);
        const mult = getComboMultiplier(nextStreak);
        const pointsGain = 10 * mult;

        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setScore((s) => s + pointsGain);
        setPairsMatched((p) => p + 1);
        setMatchedFlashId(nextLeft);
        setPickedLeftPairId(null);
        setPickedRightPairId(null);

        // Smoothly swap in a fresh pair after a short green flash
        const matchedId = nextLeft;
        window.setTimeout(() => {
          setMatchedFlashId((curr) => (curr === matchedId ? null : curr));
          setLeftSlots((prevLeft) => {
            const activeIds = new Set(prevLeft.map((s) => s.pair.id));
            const replacement = drawNextPair(activeIds);
            if (!replacement) return prevLeft;

            // Update right slots in lockstep with the same replacement
            setRightSlots((prevRight) =>
              prevRight.map((slot) =>
                slot.pair.id === matchedId ? { ...slot, pair: replacement } : slot
              )
            );

            return prevLeft.map((slot) =>
              slot.pair.id === matchedId ? { ...slot, pair: replacement } : slot
            );
          });
        }, 210);
      } else {
        // Mismatch!
        playWrongSound(soundEnabled);
        setStreak(0);
        setWrongFlash({ left: nextLeft, right: nextRight });
        window.setTimeout(() => {
          setWrongFlash(null);
          setPickedLeftPairId(null);
          setPickedRightPairId(null);
        }, 380);
      }
    }
  };

  const handleLaunchMistakeDrill = () => {
    const drillLesson = buildMistakeReviewLesson(language, langMistakes);
    if (!drillLesson) return;
    playTileTap(soundEnabled);
    onStartMistakeDrill(drillLesson);
  };

  const handleLaunchDailyChallenge = () => {
    if (!onStartDailyChallenge) return;
    playTileTap(soundEnabled);
    onStartDailyChallenge(dailyChallengeLesson);
  };

  const handleLaunchGrammarForge = () => {
    if (!onStartGrammarForge) return;
    playTileTap(soundEnabled);
    const forgeLesson = buildGrammarForgeLesson(language, forgeStage);
    onStartGrammarForge(forgeLesson);
  };

  const multiplier = getComboMultiplier(streak);
  const timerPct = Math.round((secondsLeft / BLITZ_DURATION_SECONDS) * 100);
  const showBlitzNewBestConfetti =
    blitzPhase === 'summary' && Boolean(blitzSummary?.isNewBest);

  return (
    <div className="space-y-5">
      <ConfettiBurst active={showBlitzNewBestConfetti} count={46} />

      {/* ==================== COMPACT STATUS HEADER ==================== */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2.5">
          <PracticeTargetIcon size={28} />
          <CountryFlag code={language} size="sm" />
          <h2 className="font-display text-lg font-black tracking-tight text-[#15263E]">
            {langMeta.name} Active Drills
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
              langMistakes.length === 0
                ? 'bg-[#ECFDF5] text-[#15803D] ring-1 ring-[#BBF7D0]'
                : 'bg-[#FFF1F2] text-[#E11D48] ring-1 ring-[#FECDD3]'
            }`}
          >
            {langMistakes.length === 0 ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" />
            )}
            {langMistakes.length}{' '}
            {langMistakes.length === 1 ? 'Mistake' : 'Mistakes'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF8DC] px-3 py-1 text-xs font-extrabold text-[#9A5B00] ring-1 ring-[#FDE68A]">
            <QuestsTrophyIcon size={15} />
            Best: {state.matchBestScore ?? 0}
          </span>
        </div>
      </div>

      {/* ==================== 2-COLUMN ACTIVE DRILLS GRID (1-COL ON MOBILE) ==================== */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. DAILY 2-MINUTE LIGHTNING CHALLENGE */}
        <section className="card-tactile flex flex-col justify-between gap-5 !border-[#FDE68A] bg-gradient-to-br from-white via-[#FFFDF4] to-[#FFF6D6] p-5 sm:p-6">
          <div className="space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FDE68A] bg-[#FFF8DC]">
                <CrownIcon size={28} />
              </div>
              {dailyChallengeDoneToday ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-extrabold text-[#15803D] ring-1 ring-[#BBF7D0]">
                  <Check className="h-3 w-3 stroke-[3]" />
                  Done Today ✓
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FF9600] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs">
                  <Sparkles className="h-3 w-3" />
                  Daily Bonus
                </span>
              )}
            </div>

            <div>
              <h3 className="font-display text-lg font-black text-[#15263E]">
                Daily 2-Minute Lightning Challenge
              </h3>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-[#8A5600]">
                {dailyChallengeLesson.exercises.length} mixed challenges · +
                {dailyChallengeLesson.xpReward} XP &amp; +{dailyChallengeLesson.gemsReward} Gems
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {['Listening', 'Grammar', 'Typing', 'Speaking'].map((tag) => (
                <span
                  key={tag}
                  className="rounded-xl border border-[#FDE68A] bg-white px-2.5 py-1 text-[11px] font-bold text-[#8A5600]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {dailyChallengeDoneToday ? (
            <button
              type="button"
              disabled={!onStartDailyChallenge}
              onClick={handleLaunchDailyChallenge}
              className="btn-white inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border-[#FDE68A] px-5 py-2.5 text-sm text-[#9A5B00] disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Replay for Fun</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!onStartDailyChallenge}
              onClick={handleLaunchDailyChallenge}
              className="btn-gold inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-sm uppercase tracking-wider disabled:opacity-50"
            >
              <Zap className="h-4 w-4 fill-current" />
              <span>Start Daily Challenge</span>
            </button>
          )}
        </section>

        {/* 2. MISTAKES INBOX */}
        <section className="card-tactile flex flex-col justify-between bg-white p-5 sm:p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#FECDD3] bg-[#FFF1F2] text-[#FF4B4B]">
                  <PracticeTargetIcon size={26} />
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-display text-lg font-black text-[#15263E]">
                      Mistakes Inbox
                    </h3>
                    {langMistakes.length > 0 && (
                      <span className="rounded-full bg-[#FF4B4B] px-2 py-0.5 text-[10px] font-extrabold text-white">
                        {langMistakes.length}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="segmented-track inline-flex !rounded-xl !p-0.5">
                <button
                  type="button"
                  onClick={() => setMistakeScope('active')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
                    mistakeScope === 'active'
                      ? 'segmented-pill-active font-extrabold'
                      : 'font-bold text-[#52657E] hover:text-[#15263E]'
                  }`}
                >
                  {langMeta.name} ({langMistakes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMistakeScope('all')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
                    mistakeScope === 'all'
                      ? 'segmented-pill-active font-extrabold'
                      : 'font-bold text-[#52657E] hover:text-[#15263E]'
                  }`}
                >
                  All ({allMistakes.length})
                </button>
              </div>
            </div>

            {visibleMistakes.length === 0 ? (
              <div className="mt-4 flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#BAE6FD] bg-[#F4FAFF] px-4 py-7 text-center">
                <Mascot mood="happy" size={64} />
                <div>
                  <h4 className="font-display text-sm font-black text-[#0284C7]">
                    Inbox Zero! No Mistakes Waiting
                  </h4>
                  <p className="mt-0.5 text-xs font-medium text-[#52657E]">
                    Slip-ups from lessons and live calls show up here for focused review.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-3.5 max-h-60 space-y-2.5 overflow-y-auto pr-0.5">
                {visibleMistakes.slice(0, 12).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border-2 border-[#E5EDF5] bg-white p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <CountryFlag code={m.language} size="xs" />
                          <span className="truncate font-bold text-[#52657E]">
                            {m.userAnswer &&
                            m.prompt.trim().toLowerCase() ===
                              m.userAnswer.trim().toLowerCase()
                              ? m.explanation || 'Live Speaking Tip'
                              : m.prompt}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          {m.userAnswer && (
                            <>
                              <span className="rounded-lg bg-[#FFF1F2] px-2 py-0.5 font-bold text-[#E11D48] line-through ring-1 ring-[#FECDD3]/80">
                                {m.userAnswer}
                              </span>
                              <ArrowRight className="h-3 w-3 text-[#52657E]" />
                            </>
                          )}
                          {m.correctAnswer && (
                            <span className="rounded-lg bg-[#ECFDF5] px-2 py-0.5 font-display font-extrabold text-[#15803D] ring-1 ring-[#BBF7D0]/80">
                              {m.correctAnswer}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakPhrase(m.correctAnswer, m.language, false)}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#BAE6FD] bg-[#E5F6FF] text-[#0284C7] transition hover:bg-[#D2EEFF]"
                          aria-label={`Listen to ${m.correctAnswer}`}
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playCorrectSound(soundEnabled);
                            onResolveMistake(m.id);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#BBF7D0] bg-white text-[#15803D] transition hover:bg-[#ECFDF5]"
                          title="Mark Mastered"
                          aria-label="Mark Mastered"
                        >
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {langMistakes.length > 0 && (
            <button
              type="button"
              onClick={handleLaunchMistakeDrill}
              className="btn-sky mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm"
            >
              <Play className="h-4 w-4 shrink-0 fill-current" />
              <span>
                Review {langMistakes.length} Mistake{langMistakes.length === 1 ? '' : 's'}
              </span>
            </button>
          )}
        </section>

        {/* 3. 60-SECOND MATCH MADNESS SPEED BLITZ */}
        <section
          ref={matchSectionRef}
          className={`card-tactile flex flex-col justify-between bg-white p-5 sm:p-6 ${
            blitzPhase !== 'idle' ? 'lg:col-span-2' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FDE68A] bg-[#FFF8DC]">
                <QuestsTrophyIcon size={26} />
              </span>
              <div>
                <h3 className="font-display text-lg font-black text-[#15263E]">
                  60-Second Match Madness
                </h3>
                <p className="text-xs font-medium text-[#52657E]">
                  Stack 2x → 3x → 4x vocab combos
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8DC] px-2.5 py-1 text-[11px] font-extrabold text-[#9A5B00] ring-1 ring-[#FDE68A]">
              <CrownIcon size={15} />
              {state.matchBestScore ?? 0}
            </span>
          </div>

          {/* LOBBY STATE */}
          {blitzPhase === 'idle' && (
            <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
              <div className="flex items-center gap-3.5 rounded-2xl border-2 border-[#E5EDF5] bg-[#F8FBFF] p-4">
                <Mascot mood="happy" size={56} className="shrink-0" />
                <div>
                  <div className="font-display text-sm font-black text-[#15263E]">
                    {vocabPool.length} {langMeta.name} pairs ready!
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-[#52657E]">
                    Match pairs fast to refill slots and beat your personal best.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={vocabPool.length < 4}
                onClick={startBlitz}
                className="btn-gold inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-sm uppercase tracking-wider disabled:opacity-50"
              >
                <Timer className="h-4 w-4" />
                <span>Start 60s Blitz</span>
              </button>
            </div>
          )}

          {/* ACTIVE 60s GAMEPLAY */}
          {blitzPhase === 'playing' && (
            <div className="mt-4 space-y-4">
              <div className="space-y-2.5 rounded-2xl border-2 border-[#E5EDF5] bg-[#F8FBFF] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-display inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-base font-black ${
                        secondsLeft <= 8
                          ? 'animate-heart-shake bg-[#FFF1F2] text-[#E11D48]'
                          : secondsLeft <= 15
                            ? 'bg-[#FFF7ED] text-[#C2410C]'
                            : 'bg-[#E5F6FF] text-[#0284C7]'
                      }`}
                    >
                      <Timer className="h-4 w-4" />
                      {secondsLeft}s
                    </span>
                    <span className="font-display rounded-xl border border-[#E5EDF5] bg-white px-3 py-1 text-base font-black text-[#15263E]">
                      Score: {score}
                    </span>
                    <span className="rounded-xl bg-[#E5F6FF] px-2.5 py-1 text-xs font-extrabold text-[#0284C7]">
                      {pairsMatched} pairs
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold transition ${
                        multiplier >= 4
                          ? 'bg-[#8B5CF6] text-white'
                          : multiplier >= 3
                            ? 'bg-[#FF9600] text-white'
                            : multiplier >= 2
                              ? 'bg-[#FFC800] text-[#5A3800]'
                              : 'bg-[#E5EDF5] text-[#52657E]'
                      }`}
                    >
                      <StreakFlameIcon size={14} active={multiplier >= 2} />
                      {multiplier}x Combo
                    </span>
                    <button
                      type="button"
                      onClick={finishBlitz}
                      className="rounded-xl border border-[#E5EDF5] bg-white px-2.5 py-1 text-[11px] font-bold text-[#52657E] transition hover:text-[#15263E]"
                    >
                      End Early
                    </button>
                  </div>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#E5EDF5]">
                  <div
                    className="h-full rounded-full transition-all duration-1000 ease-linear"
                    style={{
                      width: `${timerPct}%`,
                      backgroundColor:
                        secondsLeft <= 8
                          ? '#FF4B4B'
                          : secondsLeft <= 15
                            ? '#FF9600'
                            : '#14A8F0',
                    }}
                  />
                </div>
              </div>

              {/* Tactile Interactive Game Tiles */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div className="space-y-2.5">
                  {leftSlots.map(({ slotIndex, pair }) => {
                    const picked = pickedLeftPairId === pair.id;
                    const matched = matchedFlashId === pair.id;
                    const wrong = wrongFlash?.left === pair.id;
                    return (
                      <button
                        key={`bl-${slotIndex}`}
                        type="button"
                        onClick={() => handleBlitzPick('left', pair)}
                        className={`flex min-h-[60px] w-full flex-col items-center justify-center rounded-2xl border-2 border-b-4 px-3 py-2 text-center transition active:translate-y-0.5 ${
                          matched
                            ? 'scale-95 border-[#22C55E] bg-[#ECFDF5] text-[#15803D]'
                            : wrong
                              ? 'animate-heart-shake border-[#FF4B4B] bg-[#FFF1F2] text-[#E11D48]'
                              : picked
                                ? 'border-[#14A8F0] bg-[#E5F6FF] text-[#0284C7]'
                                : 'border-[#E5EDF5] bg-white text-[#15263E] hover:border-[#7DD3FC]'
                        }`}
                      >
                        <span className="font-display text-sm font-black sm:text-base">
                          {pair.target}
                        </span>
                        {pair.romanization && (
                          <span className="text-[11px] font-bold opacity-75">
                            /{pair.romanization}/
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  {rightSlots.map(({ slotIndex, pair }) => {
                    const picked = pickedRightPairId === pair.id;
                    const matched = matchedFlashId === pair.id;
                    const wrong = wrongFlash?.right === pair.id;
                    return (
                      <button
                        key={`br-${slotIndex}`}
                        type="button"
                        onClick={() => handleBlitzPick('right', pair)}
                        className={`flex min-h-[60px] w-full items-center justify-center rounded-2xl border-2 border-b-4 px-3 py-2 text-center transition active:translate-y-0.5 ${
                          matched
                            ? 'scale-95 border-[#22C55E] bg-[#ECFDF5] text-[#15803D]'
                            : wrong
                              ? 'animate-heart-shake border-[#FF4B4B] bg-[#FFF1F2] text-[#E11D48]'
                              : picked
                                ? 'border-[#14A8F0] bg-[#E5F6FF] text-[#0284C7]'
                                : 'border-[#E5EDF5] bg-white text-[#15263E] hover:border-[#7DD3FC]'
                        }`}
                      >
                        <span className="font-display text-sm font-extrabold sm:text-base">
                          {pair.english}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* BLITZ SUMMARY SCREEN */}
          {blitzPhase === 'summary' && blitzSummary && (
            <div className="animate-slide-in mt-4 rounded-2xl border-2 border-[#FDE68A] bg-gradient-to-b from-[#FFFDF5] to-white p-5 text-center">
              <div className="flex justify-center">
                <Mascot mood="celebrating" size={86} className="animate-orb-float" />
              </div>
              {blitzSummary.isNewBest && (
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#FFC800] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#5A3800]">
                  <CrownIcon size={15} />
                  New Personal Best!
                </span>
              )}
              <h4 className="font-display mt-2 text-2xl font-black text-[#15263E]">
                Blitz Complete — {blitzSummary.score} Points!
              </h4>
              <p className="text-xs font-semibold text-[#52657E]">
                {blitzSummary.pairsMatched} pairs matched · Best streak:{' '}
                {blitzSummary.bestStreak} in a row
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border-2 border-[#FDE68A] bg-[#FFFDF2] p-3">
                  <div className="text-[10px] font-extrabold uppercase text-[#8A5600]">XP Won</div>
                  <div className="font-display mt-0.5 flex items-center justify-center gap-1 text-lg font-black text-[#9A5B00]">
                    <Zap className="h-4 w-4 fill-[#FFC800] text-[#FF9600]" />+
                    {blitzSummary.xpAwarded}
                  </div>
                </div>
                <div className="rounded-2xl border-2 border-[#BAE6FD] bg-[#F0F9FF] p-3">
                  <div className="text-[10px] font-extrabold uppercase text-[#0284C7]">Gems Won</div>
                  <div className="font-display mt-0.5 flex items-center justify-center gap-1 text-lg font-black text-[#0284C7]">
                    <GemIcon size={18} />+{blitzSummary.gemsAwarded}
                  </div>
                </div>
                <div className="rounded-2xl border-2 border-[#BBF7D0] bg-[#ECFDF5] p-3">
                  <div className="text-[10px] font-extrabold uppercase text-[#15803D]">Pairs</div>
                  <div className="font-display mt-0.5 flex items-center justify-center gap-1 text-lg font-black text-[#15803D]">
                    <CheckCircle2 className="h-4 w-4" />
                    {blitzSummary.pairsMatched}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={startBlitz}
                  className="btn-sky inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl py-2.5 text-sm"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBlitzPhase('idle')}
                  className="btn-white min-h-[46px] flex-1 rounded-2xl py-2.5 text-sm"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 4. SHADOWING & PRONUNCIATION LAB */}
        <section className="card-tactile flex flex-col justify-between bg-white p-5 sm:p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#BAE6FD] bg-[#E5F6FF]">
                  <SpeakMicIcon size={26} />
                </span>
                <div>
                  <h3 className="font-display text-lg font-black text-[#15263E]">
                    Shadowing Lab
                  </h3>
                  <p className="text-xs font-medium text-[#52657E]">
                    Listen &amp; speak word-by-word
                  </p>
                </div>
              </div>

              {shadowPhrases.length > 0 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => stepShadowPhrase(shadowIndex - 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5EDF5] bg-white text-[#52657E] transition hover:border-[#7DD3FC] hover:text-[#0284C7]"
                    aria-label="Previous phrase"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepShadowPhrase(shadowIndex + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5EDF5] bg-white text-[#52657E] transition hover:border-[#7DD3FC] hover:text-[#0284C7]"
                    aria-label="Next phrase"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleShuffleShadowPhrase}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5EDF5] bg-white text-[#52657E] transition hover:border-[#7DD3FC] hover:text-[#0284C7]"
                    aria-label="Random phrase"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {currentShadowPhrase && (
              <div className="mt-4 space-y-3">
                <div className="rounded-2xl border-2 border-[#E5EDF5] bg-[#F8FBFF] p-4">
                  <div className="font-display text-base font-black text-[#15263E] sm:text-lg">
                    {currentShadowPhrase.target}
                  </div>
                  {currentShadowPhrase.romanization && (
                    <div className="text-xs font-bold text-[#0284C7]">
                      /{currentShadowPhrase.romanization}/
                    </div>
                  )}
                  <p className="mt-0.5 text-xs font-medium text-[#52657E]">
                    &ldquo;{currentShadowPhrase.english}&rdquo;
                  </p>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speakPhrase(currentShadowPhrase.target, language, false)
                      }
                      className="btn-sky inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs"
                      aria-label="Listen at normal speed"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Listen</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        speakPhrase(currentShadowPhrase.target, language, true)
                      }
                      className="btn-white inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs text-[#0284C7]"
                      title="Listen slowly (0.7× speed)"
                      aria-label="Listen slowly"
                    >
                      <Turtle className="h-3.5 w-3.5" />
                      <span>0.7×</span>
                    </button>
                  </div>

                  {shadowResult && (
                    <div className="animate-slide-in mt-3 space-y-2 border-t border-[#E5EDF5] pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                            shadowResult.accuracyPct >= 85
                              ? 'bg-[#ECFDF5] text-[#15803D]'
                              : shadowResult.accuracyPct >= 70
                                ? 'bg-[#E5F6FF] text-[#0284C7]'
                                : 'bg-[#FFF1F2] text-[#E11D48]'
                          }`}
                        >
                          {shadowResult.passed ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5" />
                          )}
                          {shadowResult.accuracyPct}% Match
                        </span>
                        {shadowStreak >= 2 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] px-2 py-0.5 text-[10px] font-extrabold text-[#C2410C]">
                            <StreakFlameIcon size={13} active />
                            {shadowStreak} takes!
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {shadowResult.words.map((w, idx) =>
                          w.matched ? (
                            <span
                              key={`${w.display}-${idx}`}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] px-2.5 py-1 text-xs font-extrabold text-[#15803D]"
                            >
                              <Check className="h-3 w-3 stroke-[3]" />
                              {w.display}
                            </span>
                          ) : (
                            <button
                              key={`${w.display}-${idx}`}
                              type="button"
                              onClick={() => speakPhrase(w.display, language, true)}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1 text-xs font-extrabold text-[#E11D48]"
                            >
                              <Volume2 className="h-3 w-3" />
                              {w.display}
                            </button>
                          )
                        )}
                      </div>

                      <p className="text-[11px] font-medium text-[#52657E]">
                        Heard: &ldquo;{shadowResult.transcript}&rdquo;
                      </p>
                    </div>
                  )}
                </div>

                {shadowError && (
                  <div className="flex items-center gap-2 rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-bold text-[#E11D48]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{shadowError}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {currentShadowPhrase && (
            <div className="mt-4">
              {shadowSpeechSupported ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleShadowMic}
                    className={`inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm ${
                      shadowListening ? 'btn-coral' : 'btn-sky'
                    }`}
                  >
                    <Mic
                      className={`h-4 w-4 ${shadowListening ? 'animate-pulse' : ''}`}
                    />
                    <span>
                      {shadowListening
                        ? shadowLiveTranscript
                          ? `"${shadowLiveTranscript}"`
                          : 'Listening... Tap Stop'
                        : shadowResult
                          ? 'Speak Again'
                          : 'Speak & Check'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepShadowPhrase(shadowIndex + 1)}
                    className="btn-white inline-flex min-h-[46px] items-center justify-center rounded-2xl px-3.5 py-2.5 text-xs text-[#52657E]"
                    aria-label="Next phrase"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5EDF5] bg-[#F8FBFF] px-3.5 py-2.5 text-xs font-medium text-[#52657E]">
                  <span className="flex items-center gap-2">
                    <MicOff className="h-4 w-4 shrink-0" />
                    <span>Use Listen &amp; 0.7× to shadow aloud!</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => stepShadowPhrase(shadowIndex + 1)}
                    className="btn-sky shrink-0 rounded-xl px-3 py-1.5 text-xs"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* ==================== 5. GRAMMAR & SENTENCE FORGE (FULL-WIDTH BAR BELOW 2x2) ==================== */}
      <section className="card-tactile bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#33C4FF] to-[#0284C7] text-white shadow-[0_6px_14px_-4px_rgba(2,132,199,0.4)]">
                <Hammer className="h-5 w-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-black text-[#15263E]">
                    Grammar &amp; Sentence Forge
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F6FF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD]">
                    <Sparkles className="h-3 w-3 text-[#14A8F0]" />
                    8 Targeted Drills
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-[#52657E]">
                  Pick a stage to sharpen {langMeta.name} sentence building, fill-in-the-blanks, and grammar patterns.
                </p>
              </div>
            </div>

            {/* Stage Selector Segmented Track */}
            <div
              role="group"
              aria-label="Choose Grammar Forge stage"
              className="segmented-track inline-flex flex-wrap items-center gap-1"
            >
              {GRAMMAR_FORGE_STAGES.map((stage) => {
                const selected = forgeStage === stage;
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => {
                      playTileTap(soundEnabled);
                      setForgeStage(stage);
                    }}
                    aria-pressed={selected}
                    className={`font-display rounded-xl px-3 py-1.5 text-xs transition-all duration-150 active:scale-[0.98] ${
                      selected
                        ? 'segmented-pill-active font-extrabold'
                        : 'font-bold text-[#52657E] hover:text-[#15263E]'
                    }`}
                  >
                    {stage}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={!onStartGrammarForge}
            onClick={handleLaunchGrammarForge}
            className="btn-sky inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm disabled:opacity-50 lg:min-w-[220px]"
          >
            <Hammer className="h-4 w-4" />
            <span>
              {forgeStage === 'All'
                ? 'Launch All-Stages Forge'
                : `Forge ${forgeStage} Drills`}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
