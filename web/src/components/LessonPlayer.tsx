'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Keyboard,
  Lightbulb,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Turtle,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { getLanguageMeta, type LanguageCode } from '@/lib/contract';
import type {
  LessonExercise,
  LessonNodeData,
  MatchPairsExercise,
  TaughtVocabItem,
} from '@/lib/course-types';
import { getLast7DaysMeta, MAX_HEARTS } from '@/lib/storage';
import {
  playComboCorrect,
  playLegendaryFanfare,
  playPopSound,
  playTileTap,
  playWrongSound,
  setSoundEnabled as setGlobalSoundEnabled,
  speakPhrase,
} from '@/lib/sounds';
import { gradeSpokenTranscript, gradeTypedAnswer } from '@/lib/text-match';
import {
  CrownIcon,
  GemIcon,
  HeartIcon,
  StreakFlameIcon,
} from './BrandIcons';
import { ConfettiBurst } from './ConfettiBurst';
import { CountryFlag } from './CountryFlag';
import { Mascot, type MascotMood } from './Mascot';

export interface LessonPlayerProps {
  language: LanguageCode;
  unitTitle: string;
  unitColor: string;
  lesson: LessonNodeData;
  hearts: number;
  gems: number;
  xpBoostActive: boolean;
  streakCount: number;
  streakHistory: string[];
  isHeartPractice?: boolean;
  isMistakeReview?: boolean;
  isLegendaryExam?: boolean;
  isDailyChallenge?: boolean;
  onLoseHeart: () => void;
  onRecordMistake: (mistake: {
    prompt: string;
    userAnswer?: string;
    correctAnswer: string;
    explanation: string;
    romanization?: string;
  }) => void;
  onRefillHeartsWithGems: () => void;
  onStartQuickPractice: () => void;
  onComplete: (result: {
    xpEarned: number;
    gemsEarned: number;
    accuracy: number;
    taughtVocab: TaughtVocabItem[];
  }) => void;
  onExit: () => void;
}

type FeedbackState =
  | null
  | {
      status: 'correct';
      message: string;
      detail?: string;
      comboMilestone?: string;
      bonusBadge?: string;
    }
  | {
      status: 'typo_accent';
      message: string;
      detail: string;
      comboMilestone?: string;
      bonusBadge?: string;
    }
  | { status: 'wrong'; correctAnswer: string; detail?: string; whyTip: string };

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

const ENCOURAGING_MESSAGES = [
  'Nicely done!',
  'Spot on!',
  'Awesome work!',
  'You nailed it!',
  'Brilliant!',
  'Great ear!',
];

function getComboMilestoneText(nextCombo: number): string | undefined {
  if (nextCombo >= 5) return `${nextCombo} in a row — Unstoppable!`;
  if (nextCombo === 3) return '3 in a row!';
  if (nextCombo === 4) return '4 in a row!';
  return undefined;
}

function buildFriendlyWhyTip(
  exercise: LessonExercise,
  correctAnswer: string,
  detail?: string
): string {
  if (detail && detail.trim().length > 0) {
    return detail.replace(/^Grammar note:\s*/i, '').trim();
  }
  switch (exercise.kind) {
    case 'multiple_choice':
      return `"${exercise.prompt}" means "${correctAnswer}". Remember this pairing — you'll see it again at the end of this lesson!`;
    case 'listen_choose':
      return `The spoken phrase "${exercise.speakText}" translates to "${correctAnswer}". Tap the slow turtle speaker anytime to hear every syllable clearly.`;
    case 'fill_blank':
      return `"${correctAnswer}" completes the sentence to mean "${exercise.translationHint}".`;
    case 'word_bank':
      return `Putting the words in this order gives "${correctAnswer}" for "${exercise.prompt}". Notice how the word order fits naturally!`;
    case 'type_translation':
      return exercise.romanizationAnswer
        ? `"${exercise.prompt}" is written "${correctAnswer}" (pronounced /${exercise.romanizationAnswer}/).`
        : `"${exercise.prompt}" translates cleanly to "${correctAnswer}".`;
    case 'speak_back':
      return `Listen once more to "${exercise.targetText}" (${exercise.englishMeaning}) and echo the rhythm slowly.`;
    case 'match_pairs':
      return 'Match each phrase with its plain-English meaning — listening to the audio helps lock in each pair.';
  }
}

const ACCENT_CHIPS: Partial<Record<LanguageCode, string[]>> = {
  es: ['á', 'é', 'í', 'ó', 'ú', 'ñ', '¿', '¡'],
  fr: ['é', 'è', 'ê', 'ë', 'à', 'â', 'ç', 'ù', 'ô', 'œ'],
  de: ['ä', 'ö', 'ü', 'ß'],
  it: ['à', 'è', 'é', 'ì', 'ò', 'ù'],
};

function hasSpeakableContent(token: string): boolean {
  return /[\p{L}\p{N}]/u.test(token);
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function LessonPlayer({
  language,
  unitTitle,
  unitColor,
  lesson,
  hearts,
  gems,
  xpBoostActive,
  streakCount,
  streakHistory,
  isHeartPractice = false,
  isMistakeReview = false,
  isLegendaryExam = false,
  isDailyChallenge = false,
  onLoseHeart,
  onRecordMistake,
  onRefillHeartsWithGems,
  onStartQuickPractice,
  onComplete,
  onExit,
}: LessonPlayerProps) {
  const langMeta = getLanguageMeta(language);
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    setGlobalSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  // Queue supports re-queuing missed questions at the end, just like real Duolingo
  const [queue, setQueue] = useState<LessonExercise[]>(() => [...lesson.exercises]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [completedUniqueCount, setCompletedUniqueCount] = useState(0);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [correctAttempts, setCorrectAttempts] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [heartShake, setHeartShake] = useState(false);

  // Per-question interaction states
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [selectedWordIndices, setSelectedWordIndices] = useState<number[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [pickedLeftId, setPickedLeftId] = useState<string | null>(null);
  const [pickedRightId, setPickedRightId] = useState<string | null>(null);
  const [wrongPairFlash, setWrongPairFlash] = useState<{
    left: string;
    right: string;
  } | null>(null);

  // Type translation & Word Bank keyboard-bonus state
  const [typedAnswer, setTypedAnswer] = useState('');
  const [wordBankKeyboardMode, setWordBankKeyboardMode] = useState(false);
  const [keyboardBonusXp, setKeyboardBonusXp] = useState(0);
  const typeInputRef = useRef<HTMLInputElement | null>(null);
  const wordBankInputRef = useRef<HTMLInputElement | null>(null);

  // Speak back state
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [speakResultNote, setSpeakResultNote] = useState<{
    passed: boolean;
    similarity: number;
    transcript: string;
  } | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [isRequeueReview, setIsRequeueReview] = useState(false);

  // Completion celebration state
  const [completionSummary, setCompletionSummary] = useState<{
    xpEarned: number;
    boosted: boolean;
    accuracy: number;
    comboBonusXp: number;
    keyboardBonusXp: number;
    gemsEarned: number;
  } | null>(null);
  const [animatedXp, setAnimatedXp] = useState(0);

  // Smooth ~600ms XP counter roll-up on the Celebration Screen
  useEffect(() => {
    if (!completionSummary) return;
    const target = completionSummary.xpEarned;
    const durationMs = 600;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedXp(Math.round(target * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [completionSummary]);

  useEffect(() => {
    setSpeechSupported(getSpeechRecognitionCtor() !== null);
  }, []);

  // Stop speech recognition cleanly on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const currentExercise = queue[queueIndex];
  const totalUnique = Math.max(1, lesson.exercises.length);
  const progressPct = Math.min(
    100,
    Math.round((completedUniqueCount / totalUnique) * 100)
  );
  const isProtectedMode = isHeartPractice || isMistakeReview;

  // Deterministic right-column shuffle for match_pairs
  const shuffledRightPairs = useMemo(() => {
    if (!currentExercise || currentExercise.kind !== 'match_pairs') return [];
    const copy = [...currentExercise.pairs];
    copy.sort((a, b) => a.english.localeCompare(b.english));
    if (
      copy.length > 1 &&
      copy.every((item, idx) => item.id === currentExercise.pairs[idx].id)
    ) {
      copy.reverse();
    }
    return copy;
  }, [currentExercise]);

  // Auto-speak audio on listen_choose exercises
  useEffect(() => {
    if (!currentExercise || completionSummary) return;
    if (currentExercise.kind === 'listen_choose') {
      const t = window.setTimeout(() => {
        speakPhrase(currentExercise.speakText, currentExercise.speakLang, false);
      }, 260);
      return () => window.clearTimeout(t);
    }
  }, [currentExercise, queueIndex, completionSummary]);

  // Focus text input when entering type_translation or toggling Word Bank keyboard mode
  useEffect(() => {
    if (!currentExercise || completionSummary) return;
    if (currentExercise.kind === 'type_translation') {
      const t = window.setTimeout(() => {
        typeInputRef.current?.focus();
      }, 100);
      return () => window.clearTimeout(t);
    }
    if (currentExercise.kind === 'word_bank' && wordBankKeyboardMode) {
      const t = window.setTimeout(() => {
        wordBankInputRef.current?.focus();
      }, 80);
      return () => window.clearTimeout(t);
    }
  }, [currentExercise, queueIndex, completionSummary, wordBankKeyboardMode]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const triggerHeartLoss = useCallback(() => {
    if (isProtectedMode) return;
    onLoseHeart();
    setHeartShake(true);
    window.setTimeout(() => setHeartShake(false), 500);
  }, [isProtectedMode, onLoseHeart]);

  const resetQuestionInputs = useCallback(() => {
    stopListening();
    setSelectedOptionId(null);
    setSelectedWordIndices([]);
    setMatchedPairIds([]);
    setPickedLeftId(null);
    setPickedRightId(null);
    setWrongPairFlash(null);
    setTypedAnswer('');
    setWordBankKeyboardMode(false);
    setLiveTranscript('');
    setSpeakResultNote(null);
    setSpeechError(null);
    setFeedback(null);
  }, [stopListening]);

  // Helper to record a mistake safely (skips if already in Mistake Review mode)
  const reportMistakeIfEligible = useCallback(
    (ex: LessonExercise, userAnswer: string | undefined, correctAnswer: string, explanation: string) => {
      if (isMistakeReview) return;
      let prompt = ex.instruction;
      let romanization: string | undefined;

      if (ex.kind === 'multiple_choice') {
        prompt = ex.prompt;
        romanization = ex.promptRomanization;
      } else if (ex.kind === 'listen_choose') {
        prompt = ex.speakText;
        romanization = ex.hintRomanization;
      } else if (ex.kind === 'word_bank') {
        prompt = ex.prompt;
        romanization = ex.promptRomanization;
      } else if (ex.kind === 'fill_blank') {
        prompt = ex.sentenceWithBlank;
        romanization = ex.romanization;
      } else if (ex.kind === 'type_translation') {
        prompt = ex.prompt;
        romanization = ex.romanizationAnswer ?? ex.promptRomanization;
      } else if (ex.kind === 'speak_back') {
        prompt = ex.targetText;
        romanization = ex.romanization;
      }

      onRecordMistake({
        prompt,
        userAnswer,
        correctAnswer,
        explanation,
        romanization,
      });
    },
    [isMistakeReview, onRecordMistake]
  );

  // Match Pairs tap logic
  const handlePickPairSide = (
    side: 'left' | 'right',
    pairId: string,
    exercise: MatchPairsExercise
  ) => {
    if (feedback || matchedPairIds.includes(pairId)) return;
    playTileTap(soundEnabled);

    const nextLeft = side === 'left' ? pairId : pickedLeftId;
    const nextRight = side === 'right' ? pairId : pickedRightId;

    if (side === 'left') {
      const targetItem = exercise.pairs.find((p) => p.id === pairId);
      if (targetItem) speakPhrase(targetItem.target, language, false);
      setPickedLeftId(pairId);
    } else {
      setPickedRightId(pairId);
    }

    if (nextLeft && nextRight) {
      if (nextLeft === nextRight) {
        const nextMatched = [...matchedPairIds, nextLeft];
        setMatchedPairIds(nextMatched);
        setPickedLeftId(null);
        setPickedRightId(null);

        if (nextMatched.length === exercise.pairs.length) {
          setTotalAttempts((a) => a + 1);
          setCorrectAttempts((c) => c + 1);
          const nextCombo = combo + 1;
          playComboCorrect(nextCombo, soundEnabled);
          setCombo(nextCombo);
          setMaxCombo((m) => Math.max(m, nextCombo));
          setCompletedUniqueCount((n) => Math.min(totalUnique, n + 1));
          setFeedback({
            status: 'correct',
            message: 'All pairs matched!',
            comboMilestone: getComboMilestoneText(nextCombo),
          });
        } else {
          playComboCorrect(nextMatched.length, soundEnabled);
        }
      } else {
        playWrongSound(soundEnabled);
        setWrongPairFlash({ left: nextLeft, right: nextRight });
        setCombo(0);
        triggerHeartLoss();
        const leftItem = exercise.pairs.find((p) => p.id === nextLeft);
        const rightItem = exercise.pairs.find((p) => p.id === nextRight);
        if (leftItem && !isMistakeReview) {
          onRecordMistake({
            prompt: leftItem.target,
            userAnswer: rightItem?.english,
            correctAnswer: leftItem.english,
            explanation: `"${leftItem.target}" means "${leftItem.english}".`,
            romanization: leftItem.romanization,
          });
        }
        window.setTimeout(() => {
          setWrongPairFlash(null);
          setPickedLeftId(null);
          setPickedRightId(null);
        }, 480);
      }
    }
  };

  // Start browser speech recognition for speak_back exercise
  const handleToggleSpeakListening = useCallback(() => {
    if (!currentExercise || currentExercise.kind !== 'speak_back' || feedback) return;

    if (isListening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechSupported(false);
      return;
    }

    setSpeechError(null);
    setSpeakResultNote(null);
    setLiveTranscript('');

    try {
      const recognition = new Ctor();
      recognition.lang = getLanguageMeta(currentExercise.speakLang).speechLocale;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;
      recognition.continuous = false;

      let latestText = '';
      let evaluated = false;

      const evaluateTranscript = (spoken: string) => {
        if (evaluated) return;
        evaluated = true;
        const result = gradeSpokenTranscript(
          spoken,
          currentExercise.targetText,
          currentExercise.acceptedPhrases
        );
        setSpeakResultNote({
          passed: result.passed,
          similarity: result.similarity,
          transcript: spoken,
        });
        setTotalAttempts((a) => a + 1);

        if (result.passed) {
          const nextCombo = combo + 1;
          playComboCorrect(nextCombo, soundEnabled);
          setCorrectAttempts((c) => c + 1);
          setCombo(nextCombo);
          setMaxCombo((m) => Math.max(m, nextCombo));
          setCompletedUniqueCount((n) => Math.min(totalUnique, n + 1));
          setFeedback({
            status: 'correct',
            message: 'Great pronunciation!',
            detail: `Heard: "${spoken}" (${Math.round(result.similarity * 100)}% match)`,
            comboMilestone: getComboMilestoneText(nextCombo),
          });
        } else {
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
        setLiveTranscript(latestText);
        if (hasFinal && latestText) {
          evaluateTranscript(latestText);
        }
      };

      recognition.onerror = (ev) => {
        setIsListening(false);
        recognitionRef.current = null;
        const code = ev.error || 'unknown';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setSpeechError(
            'Microphone access was blocked. Allow mic permission or tap "Can\'t speak now (Skip)" below.'
          );
        } else if (code === 'no-speech') {
          setSpeechError('No speech detected. Tap the mic and try speaking closer, or skip.');
        } else {
          setSpeechError(
            'Could not capture voice right now. Try again or tap "Can\'t speak now (Skip)".'
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        if (!evaluated && latestText) {
          evaluateTranscript(latestText);
        }
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setSpeechError(
        'Voice capture is unavailable in this browser session. Tap "Can\'t speak now (Skip)" to keep going!'
      );
    }
  }, [combo, currentExercise, feedback, isListening, soundEnabled, stopListening, totalUnique]);

  // Non-penalizing skip specifically for speak_back ("Can't speak now")
  const handleCantSpeakNow = useCallback(() => {
    if (!currentExercise || currentExercise.kind !== 'speak_back' || feedback) return;
    stopListening();
    playPopSound(soundEnabled);
    setCompletedUniqueCount((n) => Math.min(totalUnique, n + 1));
    setFeedback({
      status: 'correct',
      message: 'Speaking exercise skipped for now',
      detail: 'No hearts lost! You can practice speaking anytime in Live Tutor.',
    });
  }, [currentExercise, feedback, soundEnabled, stopListening, totalUnique]);

  const canCheck = useMemo(() => {
    if (!currentExercise || feedback) return false;
    if (
      currentExercise.kind === 'multiple_choice' ||
      currentExercise.kind === 'listen_choose' ||
      currentExercise.kind === 'fill_blank'
    ) {
      return selectedOptionId !== null;
    }
    if (currentExercise.kind === 'word_bank') {
      return wordBankKeyboardMode
        ? typedAnswer.trim().length > 0
        : selectedWordIndices.length > 0;
    }
    if (currentExercise.kind === 'type_translation') {
      return typedAnswer.trim().length > 0;
    }
    return false;
  }, [
    currentExercise,
    feedback,
    selectedOptionId,
    selectedWordIndices,
    typedAnswer,
    wordBankKeyboardMode,
  ]);

  const handleCheck = useCallback(() => {
    if (!currentExercise || feedback) return;

    // Special grading for type_translation using gradeTypedAnswer
    if (currentExercise.kind === 'type_translation') {
      const result = gradeTypedAnswer(
        typedAnswer,
        currentExercise.expectedAnswer,
        currentExercise.acceptedAnswers,
        currentExercise.romanizationAnswer
      );
      setTotalAttempts((a) => a + 1);

      if (result.grade === 'exact') {
        const nextCombo = combo + 1;
        playComboCorrect(nextCombo, soundEnabled);
        setCorrectAttempts((c) => c + 1);
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));
        setCompletedUniqueCount((n) => Math.min(totalUnique, n + 1));
        setFeedback({
          status: 'correct',
          message: result.feedback || 'Spot on!',
          detail:
            currentExercise.romanizationAnswer &&
            currentExercise.direction === 'to_target'
              ? `Standard script: ${currentExercise.expectedAnswer} (/${currentExercise.romanizationAnswer}/)`
              : undefined,
          comboMilestone: getComboMilestoneText(nextCombo),
        });
      } else if (result.grade === 'typo_accent') {
        const nextCombo = combo + 1;
        playComboCorrect(nextCombo, soundEnabled);
        setCorrectAttempts((c) => c + 1);
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));
        setCompletedUniqueCount((n) => Math.min(totalUnique, n + 1));
        setFeedback({
          status: 'typo_accent',
          message: 'Correct! Watch the accent / spelling',
          detail: result.feedback,
          comboMilestone: getComboMilestoneText(nextCombo),
        });
      } else {
        playWrongSound(soundEnabled);
        setCombo(0);
        triggerHeartLoss();
        const explanation = `Expected "${currentExercise.expectedAnswer}" for "${currentExercise.prompt}".`;
        reportMistakeIfEligible(
          currentExercise,
          typedAnswer.trim(),
          currentExercise.expectedAnswer,
          explanation
        );
        setQueue((prev) => [
          ...prev,
          { ...currentExercise, id: `${currentExercise.id}-retry-${prev.length}` },
        ]);
        const detailText = currentExercise.romanizationAnswer
          ? `Pronunciation: /${currentExercise.romanizationAnswer}/`
          : undefined;
        setFeedback({
          status: 'wrong',
          correctAnswer: currentExercise.expectedAnswer,
          detail: detailText,
          whyTip: buildFriendlyWhyTip(
            currentExercise,
            currentExercise.expectedAnswer,
            detailText
          ),
        });
      }
      return;
    }

    // Keyboard Challenge grading on word_bank exercises (+5 Bonus XP!)
    if (currentExercise.kind === 'word_bank' && wordBankKeyboardMode) {
      const joinedTokens = currentExercise.correctTokens.join(' ');
      const result = gradeTypedAnswer(
        typedAnswer,
        currentExercise.displayAnswer,
        [joinedTokens, currentExercise.speakText],
        currentExercise.promptRomanization
      );
      setTotalAttempts((a) => a + 1);

      if (result.grade === 'exact' || result.grade === 'typo_accent') {
        const nextCombo = combo + 1;
        playComboCorrect(nextCombo, soundEnabled);
        setCorrectAttempts((c) => c + 1);
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));
        setCompletedUniqueCount((n) => Math.min(totalUnique, n + 1));
        setKeyboardBonusXp((prev) => prev + 5);

        if (result.grade === 'exact') {
          setFeedback({
            status: 'correct',
            message:
              ENCOURAGING_MESSAGES[(queueIndex + nextCombo) % ENCOURAGING_MESSAGES.length],
            detail: `Keyboard mastery! Answer: ${currentExercise.displayAnswer}`,
            comboMilestone: getComboMilestoneText(nextCombo),
            bonusBadge: '+5 Bonus XP',
          });
        } else {
          setFeedback({
            status: 'typo_accent',
            message: 'Correct! Watch the accent / spelling',
            detail: result.feedback,
            comboMilestone: getComboMilestoneText(nextCombo),
            bonusBadge: '+5 Bonus XP',
          });
        }
      } else {
        playWrongSound(soundEnabled);
        setCombo(0);
        triggerHeartLoss();
        const whyTip = buildFriendlyWhyTip(currentExercise, currentExercise.displayAnswer);
        reportMistakeIfEligible(
          currentExercise,
          typedAnswer.trim(),
          currentExercise.displayAnswer,
          whyTip
        );
        setQueue((prev) => [
          ...prev,
          { ...currentExercise, id: `${currentExercise.id}-retry-${prev.length}` },
        ]);
        setFeedback({
          status: 'wrong',
          correctAnswer: currentExercise.displayAnswer,
          detail: currentExercise.promptRomanization
            ? `Pronunciation: /${currentExercise.promptRomanization}/`
            : undefined,
          whyTip,
        });
      }
      return;
    }

    let isCorrect = false;
    let correctAnswer = '';
    let userAnswerText: string | undefined;
    let detail: string | undefined;

    if (currentExercise.kind === 'multiple_choice') {
      isCorrect = selectedOptionId === currentExercise.correctOptionId;
      const opt = currentExercise.options.find(
        (o) => o.id === currentExercise.correctOptionId
      );
      const chosen = currentExercise.options.find((o) => o.id === selectedOptionId);
      correctAnswer = opt?.text ?? '';
      userAnswerText = chosen?.text;
      detail = currentExercise.explanation;
    } else if (currentExercise.kind === 'listen_choose') {
      isCorrect = selectedOptionId === currentExercise.correctOptionId;
      const chosen = currentExercise.options.find((o) => o.id === selectedOptionId);
      correctAnswer = currentExercise.displayAnswer;
      userAnswerText = chosen?.text;
    } else if (currentExercise.kind === 'fill_blank') {
      isCorrect = selectedOptionId === currentExercise.correctOptionId;
      const chosen = currentExercise.options.find((o) => o.id === selectedOptionId);
      correctAnswer = currentExercise.displayAnswer;
      userAnswerText = chosen?.text;
      detail = currentExercise.grammarHint
        ? `Grammar note: ${currentExercise.grammarHint}`
        : `Meaning: ${currentExercise.translationHint}`;
    } else if (currentExercise.kind === 'word_bank') {
      const built = selectedWordIndices.map((i) => currentExercise.bankTokens[i]);
      isCorrect =
        built.length === currentExercise.correctTokens.length &&
        built.every((tok, idx) => tok === currentExercise.correctTokens[idx]);
      correctAnswer = currentExercise.displayAnswer;
      userAnswerText = built.join(' ');
    }

    setTotalAttempts((a) => a + 1);

    if (isCorrect) {
      const nextCombo = combo + 1;
      playComboCorrect(nextCombo, soundEnabled);
      setCorrectAttempts((c) => c + 1);
      setCombo(nextCombo);
      setMaxCombo((m) => Math.max(m, nextCombo));
      setCompletedUniqueCount((n) => Math.min(totalUnique, n + 1));
      setFeedback({
        status: 'correct',
        message:
          ENCOURAGING_MESSAGES[(queueIndex + nextCombo) % ENCOURAGING_MESSAGES.length],
        detail,
        comboMilestone: getComboMilestoneText(nextCombo),
      });
    } else {
      playWrongSound(soundEnabled);
      setCombo(0);
      triggerHeartLoss();
      const whyTip = buildFriendlyWhyTip(currentExercise, correctAnswer, detail);
      reportMistakeIfEligible(
        currentExercise,
        userAnswerText,
        correctAnswer,
        whyTip
      );
      setQueue((prev) => [
        ...prev,
        { ...currentExercise, id: `${currentExercise.id}-retry-${prev.length}` },
      ]);
      setFeedback({
        status: 'wrong',
        correctAnswer,
        detail,
        whyTip,
      });
    }
  }, [
    combo,
    currentExercise,
    feedback,
    queueIndex,
    reportMistakeIfEligible,
    selectedOptionId,
    selectedWordIndices,
    soundEnabled,
    totalUnique,
    triggerHeartLoss,
    typedAnswer,
    wordBankKeyboardMode,
  ]);

  const handleSkip = useCallback(() => {
    if (!currentExercise || feedback) return;
    if (currentExercise.kind === 'speak_back') {
      handleCantSpeakNow();
      return;
    }

    playWrongSound(soundEnabled);
    setCombo(0);
    setTotalAttempts((a) => a + 1);
    triggerHeartLoss();
    setQueue((prev) => [
      ...prev,
      { ...currentExercise, id: `${currentExercise.id}-skip-${prev.length}` },
    ]);

    let correctAnswer = '';
    if (currentExercise.kind === 'multiple_choice') {
      correctAnswer =
        currentExercise.options.find((o) => o.id === currentExercise.correctOptionId)
          ?.text ?? '';
    } else if (
      currentExercise.kind === 'listen_choose' ||
      currentExercise.kind === 'word_bank' ||
      currentExercise.kind === 'fill_blank'
    ) {
      correctAnswer = currentExercise.displayAnswer;
    } else if (currentExercise.kind === 'type_translation') {
      correctAnswer = currentExercise.expectedAnswer;
    } else {
      correctAnswer = currentExercise.pairs
        .map((p) => `${p.target} = ${p.english}`)
        .join(' · ');
    }

    reportMistakeIfEligible(
      currentExercise,
      '(Skipped)',
      correctAnswer,
      `Skipped during lesson — correct solution: ${correctAnswer}`
    );

    setFeedback({
      status: 'wrong',
      correctAnswer,
      detail: 'No worries — we will bring this one back at the end!',
      whyTip: buildFriendlyWhyTip(
        currentExercise,
        correctAnswer,
        currentExercise.kind === 'fill_blank'
          ? currentExercise.grammarHint
          : currentExercise.kind === 'multiple_choice'
            ? currentExercise.explanation
            : undefined
      ),
    });
  }, [
    currentExercise,
    feedback,
    handleCantSpeakNow,
    reportMistakeIfEligible,
    soundEnabled,
    triggerHeartLoss,
  ]);

  const handleContinue = useCallback(() => {
    const nextIdx = queueIndex + 1;
    if (nextIdx >= queue.length) {
      const accuracy =
        totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 100;
      const comboBonusXp = Math.min(15, maxCombo * 2 + (accuracy === 100 ? 5 : 0));
      const rawXp = lesson.xpReward + comboBonusXp + keyboardBonusXp;
      const xpEarned = xpBoostActive ? rawXp * 2 : rawXp;

      playLegendaryFanfare(soundEnabled);
      onComplete({
        xpEarned,
        gemsEarned: lesson.gemsReward,
        accuracy,
        taughtVocab: lesson.taughtVocab,
      });

      setCompletionSummary({
        xpEarned,
        boosted: xpBoostActive,
        accuracy,
        comboBonusXp,
        keyboardBonusXp,
        gemsEarned: lesson.gemsReward,
      });
      return;
    }

    if (nextIdx >= lesson.exercises.length) {
      setIsRequeueReview(true);
    }
    setQueueIndex(nextIdx);
    resetQuestionInputs();
  }, [
    correctAttempts,
    keyboardBonusXp,
    lesson,
    maxCombo,
    onComplete,
    queue.length,
    queueIndex,
    resetQuestionInputs,
    soundEnabled,
    totalAttempts,
    xpBoostActive,
  ]);

  // Keyboard shortcuts (1-4 for choice exercises, Enter to check/continue, R replay audio, S slow audio)
  useEffect(() => {
    if (completionSummary || (!isProtectedMode && hearts === 0)) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!currentExercise) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        Boolean(target?.isContentEditable);

      const isChoiceKind =
        currentExercise.kind === 'multiple_choice' ||
        currentExercise.kind === 'listen_choose' ||
        currentExercise.kind === 'fill_blank';

      if (!isTypingTarget && !feedback && isChoiceKind) {
        const num = Number(e.key);
        if (num >= 1 && num <= currentExercise.options.length) {
          playPopSound(soundEnabled);
          setSelectedOptionId(currentExercise.options[num - 1].id);
        }
      }

      if (!isTypingTarget && (e.key === 'r' || e.key === 'R' || e.key === 's' || e.key === 'S')) {
        const slow = e.key === 's' || e.key === 'S';
        let audioText: string | undefined;
        let audioLang: LanguageCode = language;
        if (currentExercise.kind === 'multiple_choice' && currentExercise.speakText) {
          audioText = currentExercise.speakText;
          audioLang = currentExercise.speakLang ?? language;
        } else if (
          currentExercise.kind === 'listen_choose' ||
          currentExercise.kind === 'word_bank' ||
          currentExercise.kind === 'fill_blank' ||
          currentExercise.kind === 'type_translation'
        ) {
          audioText = currentExercise.speakText;
          audioLang = currentExercise.speakLang;
        } else if (currentExercise.kind === 'speak_back') {
          audioText = currentExercise.targetText;
          audioLang = currentExercise.speakLang;
        }
        if (audioText) {
          e.preventDefault();
          speakPhrase(audioText, audioLang, slow);
        }
      }

      if (e.key === 'Enter') {
        if (feedback) {
          e.preventDefault();
          handleContinue();
        } else if (canCheck) {
          e.preventDefault();
          handleCheck();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canCheck,
    completionSummary,
    currentExercise,
    feedback,
    handleCheck,
    handleContinue,
    hearts,
    isProtectedMode,
    language,
    soundEnabled,
  ]);

  const insertAccentChar = (ch: string) => {
    playTileTap(soundEnabled);
    setTypedAnswer((prev) => prev + ch);
    if (currentExercise?.kind === 'word_bank' && wordBankKeyboardMode) {
      wordBankInputRef.current?.focus();
    } else {
      typeInputRef.current?.focus();
    }
  };

  const last7Days = useMemo(() => getLast7DaysMeta(), []);
  const historySet = useMemo(() => new Set(streakHistory), [streakHistory]);

  // ==================== LESSON COMPLETE CELEBRATION SCREEN ====================
  if (completionSummary) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-white px-4 py-10">
        {/* Subtle radiant ambient wash on pure crisp white */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-[420px] ${
            isLegendaryExam || isDailyChallenge
              ? 'bg-gradient-to-b from-[#FFF8DC]/75 via-[#FFFDF5]/40 to-transparent'
              : 'bg-gradient-to-b from-[#E5F6FF]/80 via-[#F5FBFF]/40 to-transparent'
          }`}
        />

        {/* Confetti Burst */}
        <ConfettiBurst
          active={Boolean(completionSummary)}
          count={isLegendaryExam || isDailyChallenge ? 52 : 42}
        />

        <div className="animate-slide-in relative z-20 w-full max-w-xl space-y-6 text-center">
          <div className="flex flex-col items-center">
            <div className="relative flex flex-col items-center">
              <div
                aria-hidden="true"
                className={`animate-orb-ring absolute top-1 h-28 w-28 rounded-full ${
                  isLegendaryExam || isDailyChallenge
                    ? 'bg-[#FFC800]/25'
                    : 'bg-[#38BDF8]/22'
                }`}
              />
              <Mascot
                mood="celebrating"
                accessory={isLegendaryExam ? 'crown' : 'none'}
                size={116}
                className="animate-orb-float relative z-10"
              />
              {isLegendaryExam && (
                <span className="mt-1 inline-flex items-center gap-1.5 rounded-full border-2 border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-1 text-xs font-black uppercase tracking-wider text-[#9A5B00]">
                  <CrownIcon size={16} />
                  Legendary Gold Crown Unlocked!
                </span>
              )}
              {!isLegendaryExam && isDailyChallenge && (
                <span className="mt-1 inline-flex items-center gap-1.5 rounded-full border-2 border-[#FFE27A] bg-[#FFF9DC] px-3.5 py-1 text-xs font-black uppercase tracking-wider text-[#9A5B00]">
                  <CrownIcon size={16} />
                  Daily Lightning Complete!
                </span>
              )}
            </div>

            <div
              className={`mt-2.5 inline-flex items-center gap-2 rounded-full border-2 bg-white px-3.5 py-1 text-xs font-black ${
                isLegendaryExam || isDailyChallenge
                  ? 'border-[#FFE27A] text-[#9A5B00]'
                  : 'border-[#BAE6FD] text-[#0369A1]'
              }`}
            >
              <CountryFlag code={language} size="xs" />
              <span>
                {unitTitle} · {lesson.title}
              </span>
            </div>

            <h1 className="font-display mt-3 text-3xl font-black text-[#15263E] sm:text-4xl">
              {isLegendaryExam
                ? 'Unit Conquered — Legendary!'
                : isDailyChallenge
                  ? 'Daily Challenge Crushed!'
                  : isHeartPractice
                    ? 'Heart Restored!'
                    : isMistakeReview
                      ? 'Mistakes Crushed!'
                      : 'Lesson Complete!'}
            </h1>
            <p className="mt-1 text-sm font-bold text-[#52657E]">
              {isLegendaryExam
                ? 'Royal mastery achieved! Your unit banner now shines in Legendary Gold and all unit words are in your Flashcards.'
                : isDailyChallenge
                  ? `Lightning fast! You powered through today's ${langMeta.name} mixed challenge and banked your daily bonus.`
                  : isHeartPractice
                    ? 'You earned +1 free heart—ready to keep learning!'
                    : isMistakeReview
                      ? `Awesome focus! Your ${langMeta.name} weak spots just got stronger.`
                      : `Awesome job! Your new ${langMeta.name} words were automatically added to Flashcards.`}
            </p>
          </div>

          {/* 3 Tactile Metric Cards with Smooth Animated XP Roll-Up */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-3xl border-2 border-[#F59E0B] border-b-[4px] bg-gradient-to-b from-[#FFE047] to-[#FFC000] p-1">
              <div className="font-display py-1 text-[11px] font-black uppercase tracking-wider text-[#5A3800]">
                {completionSummary.boosted ? '2x Boost XP' : 'Total XP'}
              </div>
              <div className="flex items-center justify-center gap-1.5 rounded-2xl bg-white py-3.5">
                <CrownIcon size={22} />
                <span className="font-display text-2xl font-black tabular-nums text-[#B45309]">
                  +{animatedXp}
                </span>
              </div>
            </div>

            <div className="rounded-3xl border-2 border-[#16A34A] border-b-[4px] bg-gradient-to-b from-[#4ADE80] to-[#22C55E] p-1">
              <div className="font-display py-1 text-[11px] font-black uppercase tracking-wider text-white">
                Accuracy
              </div>
              <div className="flex items-center justify-center gap-1 rounded-2xl bg-white py-3.5">
                <CheckCircle2 className="h-5 w-5 text-[#22C55E]" />
                <span className="font-display text-2xl font-black text-[#15803D]">
                  {completionSummary.accuracy}%
                </span>
              </div>
            </div>

            <div className="rounded-3xl border-2 border-[#0284C7] border-b-[4px] bg-gradient-to-b from-[#38BDF8] to-[#0EA5E9] p-1">
              <div className="font-display py-1 text-[11px] font-black uppercase tracking-wider text-white">
                Gems Won
              </div>
              <div className="flex items-center justify-center gap-1.5 rounded-2xl bg-white py-3.5">
                <GemIcon size={22} />
                <span className="font-display text-2xl font-black text-[#0284C7]">
                  +{completionSummary.gemsEarned}
                </span>
              </div>
            </div>
          </div>

          {/* 7-Day Flame Streak Calendar Card */}
          <div className="rounded-3xl border-2 border-[#FDE2B4] border-b-[4px] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StreakFlameIcon size={26} active />
                <span className="font-display text-base font-black text-[#15263E]">
                  {Math.max(1, streakCount)} Day Streak!
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {completionSummary.keyboardBonusXp > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F6FF] px-2.5 py-0.5 text-xs font-black text-[#0284C7]">
                    <Keyboard className="h-3 w-3" />
                    Keyboard +{completionSummary.keyboardBonusXp} XP
                  </span>
                )}
                {completionSummary.comboBonusXp > 0 && (
                  <span className="rounded-full bg-[#FFF4E0] px-2.5 py-0.5 text-xs font-black text-[#CC6D00]">
                    Combo Bonus +{completionSummary.comboBonusXp} XP
                  </span>
                )}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-7 gap-2">
              {last7Days.map((day) => {
                const active = historySet.has(day.dateStr) || day.isToday;
                return (
                  <div key={day.dateStr} className="flex flex-col items-center gap-1">
                    <span className="text-[11px] font-extrabold text-[#52657E]">
                      {day.dayShort}
                    </span>
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${
                        active
                          ? 'border-[#FFD08A] bg-[#FFF7E6]'
                          : 'border-[#E5EDF5] bg-[#F8FAFC]'
                      }`}
                    >
                      <StreakFlameIcon size={20} active={active} />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Learned Vocab Chips — Words Mastered in This Lesson */}
          {lesson.taughtVocab.length > 0 && (
            <div className="rounded-3xl border-2 border-[#E2ECF5] border-b-[4px] bg-white p-4 text-left">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="font-display block text-xs font-black uppercase tracking-wider text-[#0284C7]">
                    Words Mastered ({lesson.taughtVocab.length})
                  </span>
                  <span className="text-[11px] font-semibold text-[#52657E]">
                    Saved automatically to your Smart Memory Review deck · Tap any word to hear it
                  </span>
                </div>
                <Sparkles className="h-4 w-4 shrink-0 text-[#14A8F0]" />
              </div>
              <div className="flex flex-wrap gap-2">
                {lesson.taughtVocab.map((v) => (
                  <button
                    key={v.word}
                    type="button"
                    onClick={() => speakPhrase(v.word, language, false)}
                    className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-[#CBE7FA] border-b-[4px] bg-white px-3 py-1.5 text-left text-xs font-extrabold text-[#0369A1] transition hover:border-[#7DD3FC] hover:bg-[#F5FAFF] active:translate-y-[2px] active:border-b-[2px]"
                    title={`Listen to ${v.word}`}
                  >
                    <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#14A8F0]" />
                    <span>{v.word}</span>
                    {v.pronunciation && (
                      <span className="font-bold text-[#0284C7]">
                        /{v.pronunciation}/
                      </span>
                    )}
                    <span className="font-semibold text-[#52657E]">
                      — {v.translation}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Continue Button */}
          <button
            type="button"
            onClick={onExit}
            className="btn-emerald inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base"
          >
            <span>Continue</span>
          </button>
        </div>
      </div>
    );
  }

  const mascotMood: MascotMood =
    feedback?.status === 'correct' || feedback?.status === 'typo_accent'
      ? 'celebrating'
      : feedback?.status === 'wrong'
        ? 'oops'
        : currentExercise?.kind === 'listen_choose' ||
            currentExercise?.kind === 'speak_back'
          ? 'speaking'
          : 'thinking';

  const accentChips = ACCENT_CHIPS[language];

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* ==================== TOP BAR: CLOSE + GLOSSY 16PX PROGRESS + COMBO + HEARTS ==================== */}
      {isLegendaryExam && (
        <div className="bg-gradient-to-r from-[#FFB800] via-[#FF9600] to-[#9333EA] px-4 py-2 text-center text-xs font-extrabold tracking-wide text-white shadow-xs">
          <span className="inline-flex items-center gap-1.5">
            <CrownIcon size={18} />
            <span>LEGENDARY MASTERY EXAM · {unitTitle} · +100 XP &amp; +30 GEMS</span>
          </span>
        </div>
      )}
      {!isLegendaryExam && isDailyChallenge && (
        <div className="bg-gradient-to-r from-[#FFC800] via-[#FF9600] to-[#F57C00] px-4 py-2 text-center text-xs font-extrabold tracking-wide text-[#4A2D00] shadow-xs">
          <span className="inline-flex items-center gap-1.5">
            <Zap className="h-4 w-4 fill-[#4A2D00]" />
            <span>
              DAILY LIGHTNING CHALLENGE · +{lesson.xpReward} XP &amp; +{lesson.gemsReward} GEMS
            </span>
          </span>
        </div>
      )}
      <header className="glass-bar sticky top-0 z-20 w-full border-b">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-2.5 px-4 py-3.5 sm:gap-4 sm:px-6">
          <button
            type="button"
            onClick={onExit}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#E2ECF5] bg-white text-[#52657E] transition hover:border-[#7DD3FC] hover:text-[#15263E] active:scale-95"
            aria-label="Exit lesson"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Thicker Glossy 16px Progress Bar with Specular Shine & Sparkle Pulse */}
          <div
            className={`relative h-4 flex-1 overflow-hidden rounded-full bg-[#EAF2FA] p-0.5 ${
              isLegendaryExam || isDailyChallenge ? 'ring-1 ring-[#FDE68A]' : ''
            }`}
          >
            <div
              className="progress-shimmer relative h-full overflow-hidden rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${Math.max(8, progressPct)}%`,
                background: isLegendaryExam
                  ? 'linear-gradient(90deg, #FFB800 0%, #FF9600 50%, #9333EA 100%)'
                  : isDailyChallenge
                    ? 'linear-gradient(90deg, #FFC800 0%, #FF9600 55%, #F57C00 100%)'
                    : isMistakeReview
                      ? 'linear-gradient(90deg, #FF6B6B 0%, #E11D48 100%)'
                      : isHeartPractice
                        ? 'linear-gradient(90deg, #38BDF8 0%, #0284C7 100%)'
                        : `linear-gradient(90deg, #38BDF8 0%, ${unitColor || '#14A8F0'} 100%)`,
              }}
            >
              {/* Glossy inner specular shine */}
              <span className="pointer-events-none absolute inset-x-2 top-[2px] h-1.5 rounded-full bg-white/45" />
              {/* Sparkle pulse right at the advancing tip */}
              {completedUniqueCount > 0 && (
                <span
                  key={`pulse-${completedUniqueCount}`}
                  aria-hidden="true"
                  className="animate-combo-pop pointer-events-none absolute right-1 top-1/2 flex h-3 w-3 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-[0_0_8px_rgba(255,255,255,0.95)]"
                />
              )}
            </div>
          </div>

          {/* Mode, Lesson Focus, or Combo Badge */}
          <div className="hidden items-center gap-1.5 sm:flex">
            {isLegendaryExam ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-gradient-to-r from-[#FFFBEB] to-[#F5F3FF] px-3 py-1 text-xs font-extrabold text-[#7E22CE]">
                <CrownIcon size={16} />
                Legendary
              </span>
            ) : isDailyChallenge ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1 text-xs font-extrabold text-[#9A5B00]">
                <Zap className="h-3.5 w-3.5 fill-[#FFC800] text-[#FF9600]" />
                Daily Challenge
              </span>
            ) : isHeartPractice ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-3 py-1 text-xs font-extrabold text-[#E11D48]">
                <HeartIcon size={16} filled />
                Heart Practice
              </span>
            ) : isMistakeReview ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-3 py-1 text-xs font-extrabold text-[#E11D48]">
                <RotateCcw className="h-3.5 w-3.5" />
                Mistake Review
              </span>
            ) : (
              lesson.focusLabel && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-extrabold"
                  style={{
                    borderColor: `${unitColor || '#14A8F0'}44`,
                    backgroundColor: `${unitColor || '#14A8F0'}14`,
                    color: unitColor || '#0284C7',
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  {lesson.focusLabel}
                </span>
              )
            )}
            {combo >= 2 && (
              <span
                key={`combo-${combo}`}
                className={`animate-combo-pop inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${
                  combo >= 5
                    ? 'border border-[#FED7AA] bg-gradient-to-r from-[#FFF7ED] to-[#FEF3C7] text-[#C2410C]'
                    : 'bg-[#FFF7ED] text-[#C2410C]'
                }`}
              >
                <StreakFlameIcon size={18} active />
                {combo >= 5 ? `${combo} in a row — Unstoppable!` : `${combo} in a row!`}
              </span>
            )}
          </div>

          {/* Sound toggle */}
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#E2ECF5] bg-white text-[#52657E] transition hover:border-[#7DD3FC] hover:text-[#15263E] active:scale-95"
            aria-label={soundEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
            title={soundEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          {/* Hearts Display with Multi-Color 3D HeartIcon */}
          <div
            className={`flex shrink-0 items-center gap-1.5 rounded-2xl border-2 border-[#FECDD3] bg-[#FFF1F2]/80 px-3 py-1.5 ${
              heartShake ? 'animate-heart-shake' : ''
            }`}
          >
            <HeartIcon size={20} filled={isProtectedMode || hearts > 0} />
            <span className="font-display text-sm font-black text-[#E11D48]">
              {isProtectedMode ? '∞' : hearts}
            </span>
          </div>
        </div>
      </header>

      {/* ==================== MAIN QUESTION STAGE ==================== */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-8">
        {currentExercise && (
          <div key={currentExercise.id} className="animate-slide-in space-y-6">
            {/* Context Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5EDF5] bg-white px-3 py-1 text-[11px] font-extrabold text-[#52657E] shadow-2xs">
                <CountryFlag code={language} size="xs" />
                <span>{lesson.title}</span>
              </span>
              {lesson.focusLabel && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold sm:hidden"
                  style={{
                    backgroundColor: `${unitColor || '#14A8F0'}18`,
                    color: unitColor || '#0284C7',
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  {lesson.focusLabel}
                </span>
              )}
              {combo >= 2 && (
                <span
                  key={`m-combo-${combo}`}
                  className="animate-combo-pop inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] px-2.5 py-1 text-[11px] font-extrabold text-[#C2410C] sm:hidden"
                >
                  <StreakFlameIcon size={16} active />
                  {combo >= 5 ? `${combo} in a row — Unstoppable!` : `${combo} in a row!`}
                </span>
              )}
              {isRequeueReview && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-extrabold text-[#C2410C]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Let&apos;s review a tricky one!
                </span>
              )}
            </div>

            {/* Bold Font-Display Exercise Prompt */}
            <h1 className="font-display text-2xl font-black tracking-tight text-[#15263E] sm:text-[28px] sm:leading-tight">
              {currentExercise.instruction}
            </h1>

            {/* -------- EXERCISE 1: MULTIPLE CHOICE -------- */}
            {currentExercise.kind === 'multiple_choice' && (
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <Mascot mood={mascotMood} size={82} className="shrink-0" />
                  <div className="card-tactile relative flex-1 bg-white px-5 py-4.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-display text-xl font-black text-[#15263E] sm:text-2xl">
                          {currentExercise.prompt}
                        </div>
                        {currentExercise.promptRomanization && (
                          <div className="mt-0.5 text-xs font-bold text-[#0284C7]">
                            /{currentExercise.promptRomanization}/
                          </div>
                        )}
                      </div>
                      {currentExercise.speakText && currentExercise.speakLang && (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              speakPhrase(
                                currentExercise.speakText!,
                                currentExercise.speakLang!,
                                false
                              )
                            }
                            className="btn-sky flex h-10 w-10 items-center justify-center rounded-2xl"
                            aria-label="Listen"
                          >
                            <Volume2 className="h-5 w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              speakPhrase(
                                currentExercise.speakText!,
                                currentExercise.speakLang!,
                                true
                              )
                            }
                            className="btn-white flex h-10 w-10 items-center justify-center rounded-2xl text-[#0EA5E9]"
                            title="Listen slowly"
                            aria-label="Listen slowly"
                          >
                            <Turtle className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {currentExercise.options.map((opt, idx) => {
                    const selected = selectedOptionId === opt.id;
                    const revealCorrect =
                      feedback && opt.id === currentExercise.correctOptionId;
                    const revealWrong =
                      feedback?.status === 'wrong' && selected && !revealCorrect;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => {
                          playPopSound(soundEnabled);
                          setSelectedOptionId(opt.id);
                        }}
                        className={`flex items-center gap-3 rounded-2xl border-2 border-b-[4px] px-4 py-4 text-left transition active:translate-y-[2px] active:border-b-[2px] ${
                          revealCorrect
                            ? 'border-[#22C55E] bg-[#ECFDF5] text-[#15803D]'
                            : revealWrong
                              ? 'border-[#FF4B4B] bg-[#FFF1F2] text-[#C81E1E]'
                              : selected
                                ? 'border-[#0EA5E9] bg-[#E8F6FF] text-[#0284C7]'
                                : 'border-[#E2ECF5] bg-white text-[#15263E] hover:border-[#7DD3FC] hover:bg-[#F5FAFF]'
                        }`}
                      >
                        <span
                          className={`font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold ${
                            selected
                              ? 'border-[#7DD3FC] bg-white text-[#0284C7]'
                              : 'border-[#E2ECF5] bg-[#F7FAFE] text-[#52657E]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display text-base font-black">
                            {opt.text}
                          </div>
                          {opt.romanization && (
                            <div className="text-xs font-bold opacity-75">
                              /{opt.romanization}/
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* -------- EXERCISE 2: LISTEN & CHOOSE -------- */}
            {currentExercise.kind === 'listen_choose' && (
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <Mascot mood={mascotMood} size={82} audioLevel={0.6} className="shrink-0" />
                  <div className="card-tactile flex flex-1 flex-col items-center justify-center gap-3.5 bg-white p-6">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() =>
                          speakPhrase(
                            currentExercise.speakText,
                            currentExercise.speakLang,
                            false
                          )
                        }
                        className="btn-sky flex h-20 w-20 items-center justify-center rounded-3xl shadow-md"
                        aria-label="Play audio"
                      >
                        <Volume2 className="h-9 w-9" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          speakPhrase(
                            currentExercise.speakText,
                            currentExercise.speakLang,
                            true
                          )
                        }
                        className="btn-white flex h-14 w-14 flex-col items-center justify-center rounded-2xl text-[#0EA5E9]"
                        title="Play slowly"
                        aria-label="Play slowly"
                      >
                        <Turtle className="h-6 w-6" />
                        <span className="text-[9px] font-black uppercase">Slow</span>
                      </button>
                    </div>
                    <p className="text-xs font-semibold text-[#52657E]">
                      Tap speaker to listen again · Tap turtle for slow speed
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {currentExercise.options.map((opt, idx) => {
                    const selected = selectedOptionId === opt.id;
                    const revealCorrect =
                      feedback && opt.id === currentExercise.correctOptionId;
                    const revealWrong =
                      feedback?.status === 'wrong' && selected && !revealCorrect;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => {
                          playPopSound(soundEnabled);
                          setSelectedOptionId(opt.id);
                        }}
                        className={`flex items-center gap-3 rounded-2xl border-2 border-b-[4px] px-4 py-4 text-left transition active:translate-y-[2px] active:border-b-[2px] ${
                          revealCorrect
                            ? 'border-[#22C55E] bg-[#ECFDF5] text-[#15803D]'
                            : revealWrong
                              ? 'border-[#FF4B4B] bg-[#FFF1F2] text-[#C81E1E]'
                              : selected
                                ? 'border-[#0EA5E9] bg-[#E8F6FF] text-[#0284C7]'
                                : 'border-[#E2ECF5] bg-white text-[#15263E] hover:border-[#7DD3FC] hover:bg-[#F5FAFF]'
                        }`}
                      >
                        <span
                          className={`font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold ${
                            selected
                              ? 'border-[#7DD3FC] bg-white text-[#0284C7]'
                              : 'border-[#E2ECF5] bg-[#F7FAFE] text-[#52657E]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display text-base font-black">
                            {opt.text}
                          </div>
                          {opt.romanization && (
                            <div className="text-xs font-bold text-[#52657E]">
                              /{opt.romanization}/
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* -------- EXERCISE 3: TAP THE WORD BANK (WITH KEYBOARD +5 XP TOGGLE) -------- */}
            {currentExercise.kind === 'word_bank' && (
              <div className="space-y-5">
                <div className="flex items-center gap-3.5 sm:gap-4">
                  <Mascot mood={mascotMood} size={76} />
                  <div className="flex-1 rounded-3xl border-2 border-[#DCE8F5] border-b-4 bg-white px-4 py-4 sm:px-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display text-lg font-black text-[#172B4D] sm:text-xl">
                          {currentExercise.prompt}
                        </div>
                        {currentExercise.promptRomanization && (
                          <div className="mt-1 text-xs font-bold text-[#1493D1]">
                            Hint: /{currentExercise.promptRomanization}/
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speakPhrase(
                            currentExercise.speakText,
                            currentExercise.speakLang,
                            true
                          )
                        }
                        className="btn-white flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#1CB0F6]"
                        title="Hear target phrase slowly"
                        aria-label="Hear target phrase slowly"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Mode Header + "Use Keyboard (+5 XP)" Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {wordBankKeyboardMode ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFE27A] bg-[#FFF9DC] px-3 py-1 text-xs font-black text-[#9A5B00]">
                      <Zap className="h-3.5 w-3.5 fill-[#FFC800] text-[#FF9600]" />
                      Keyboard Challenge · +5 Bonus XP
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-[#566B82]">
                      Tap any tile to hear it &amp; build the phrase
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => {
                      playTileTap(soundEnabled);
                      setWordBankKeyboardMode((prev) => !prev);
                    }}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border-2 border-b-[3px] px-3.5 py-1.5 text-xs font-black transition active:translate-y-0.5 disabled:opacity-50 ${
                      wordBankKeyboardMode
                        ? 'border-[#DCE8F5] bg-white text-[#566B82] hover:border-[#BFD7EF] hover:text-[#172B4D]'
                        : 'border-[#FFE27A] bg-[#FFF9DC] text-[#9A5B00] hover:bg-[#FFF2BE]'
                    }`}
                  >
                    <Keyboard className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {wordBankKeyboardMode
                        ? 'Switch to Word Tiles'
                        : 'Use Keyboard (+5 XP)'}
                    </span>
                  </button>
                </div>

                {wordBankKeyboardMode ? (
                  /* Free-Text Keyboard Challenge Input */
                  <div className="space-y-3">
                    <input
                      ref={wordBankInputRef}
                      type="text"
                      value={typedAnswer}
                      disabled={Boolean(feedback)}
                      onChange={(e) => setTypedAnswer(e.target.value)}
                      placeholder={
                        language === 'en'
                          ? 'Type the full natural English phrase...'
                          : language === 'hi' || language === 'ja' || language === 'ko'
                            ? `Type in ${langMeta.name} or phonetic English letters...`
                            : `Type the full phrase in ${langMeta.name}...`
                      }
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      className={`font-display w-full rounded-3xl border-2 border-b-4 bg-white px-5 py-4 text-lg font-extrabold text-[#172B4D] placeholder:font-bold placeholder:text-[#8AA0B8] focus:outline-none ${
                        feedback?.status === 'correct'
                          ? 'border-[#22C55E] bg-[#D9FBE8]'
                          : feedback?.status === 'typo_accent'
                            ? 'border-[#FFC800] bg-[#FFF9DC]'
                            : feedback?.status === 'wrong'
                              ? 'border-[#FF4B4B] bg-[#FFF0F0]'
                              : 'border-[#FFE27A] focus:border-[#1CB0F6]'
                      }`}
                    />

                    {/* Quick Accent Helper Chips */}
                    {accentChips && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-[11px] font-extrabold text-[#566B82]">
                          Accents:
                        </span>
                        {accentChips.map((ch) => (
                          <button
                            key={ch}
                            type="button"
                            disabled={Boolean(feedback)}
                            onClick={() => insertAccentChar(ch)}
                            className="font-display flex h-10 min-w-[40px] items-center justify-center rounded-xl border-2 border-[#DCE8F5] border-b-[3px] bg-white px-2.5 text-sm font-black text-[#172B4D] transition hover:border-[#84D8FF] hover:bg-[#EAF7FF] active:translate-y-0.5 disabled:opacity-50"
                          >
                            {ch}
                          </button>
                        ))}
                      </div>
                    )}

                    {(language === 'hi' || language === 'ja' || language === 'ko') && (
                      <p className="text-xs font-bold text-[#566B82]">
                        No native keyboard? Type how it sounds in{' '}
                        <span className="text-[#1493D1]">English letters</span> and
                        OpenLingo will accept it for +5 Bonus XP!
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                      {/* Answer Tray */}
                    <div className="min-h-[86px] rounded-3xl border-2 border-dashed border-[#CBE0F5] bg-[#FBFDFF] p-3.5">
                      {selectedWordIndices.length === 0 ? (
                        <div className="flex h-12 items-center justify-center text-xs font-bold text-[#52657E]">
                          Tap words below to build the sentence...
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {selectedWordIndices.map((bankIdx) => (
                            <button
                              key={`tray-${bankIdx}`}
                              type="button"
                              disabled={Boolean(feedback)}
                              onClick={() => {
                                playTileTap(soundEnabled);
                                setSelectedWordIndices((prev) =>
                                  prev.filter((i) => i !== bankIdx)
                                );
                              }}
                              className="font-display min-h-[44px] rounded-2xl border-2 border-[#7DD3FC] border-b-[4px] bg-[#E8F6FF] px-4 py-2 text-sm font-extrabold text-[#0284C7] transition hover:bg-[#DCF2FF] active:translate-y-[2px] active:border-b-[2px]"
                            >
                              {currentExercise.bankTokens[bankIdx]}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Word Bank Tiles (Chunky Physical 3D Tiles — Tap-to-Hear!) */}
                    <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                      {currentExercise.bankTokens.map((token, idx) => {
                        const used = selectedWordIndices.includes(idx);
                        return (
                          <button
                            key={`bank-${idx}`}
                            type="button"
                            disabled={used || Boolean(feedback)}
                            onClick={() => {
                              playTileTap(soundEnabled);
                              if (hasSpeakableContent(token)) {
                                speakPhrase(token, currentExercise.speakLang, false);
                              }
                              setSelectedWordIndices((prev) => [...prev, idx]);
                            }}
                            className={`font-display min-h-[46px] rounded-2xl border-2 border-b-[4px] px-4 py-2.5 text-sm font-extrabold transition ${
                              used
                                ? 'select-none border-[#EAF1F8] bg-[#EFF5FB] text-transparent'
                                : 'border-[#E2ECF5] bg-white text-[#15263E] hover:border-[#7DD3FC] hover:bg-[#F5FAFF] active:translate-y-[2px] active:border-b-[2px]'
                            }`}
                          >
                            {token}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* -------- EXERCISE 4: MATCH THE PAIRS -------- */}
            {currentExercise.kind === 'match_pairs' && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Mascot mood={mascotMood} size={64} className="shrink-0" />
                  <div className="rounded-2xl border-2 border-[#E2ECF5] bg-white px-4 py-2.5 text-xs font-bold text-[#52657E]">
                    Tap a word on the left to hear it, then tap its matching meaning on the right!
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
                  {/* Left Column: Target Language */}
                  <div className="space-y-3">
                    {currentExercise.pairs.map((pair) => {
                      const matched = matchedPairIds.includes(pair.id);
                      const picked = pickedLeftId === pair.id;
                      const wrong = wrongPairFlash?.left === pair.id;

                      return (
                        <button
                          key={`l-${pair.id}`}
                          type="button"
                          disabled={matched}
                          onClick={() =>
                            handlePickPairSide('left', pair.id, currentExercise)
                          }
                          className={`flex min-h-[68px] w-full flex-col items-center justify-center rounded-2xl border-2 border-b-[4px] px-3 py-2.5 text-center transition active:translate-y-[2px] active:border-b-[2px] ${
                            matched
                              ? 'border-[#86EFAC] bg-[#ECFDF5] text-[#16A34A] opacity-60'
                              : wrong
                                ? 'animate-heart-shake border-[#FF4B4B] bg-[#FFF1F2] text-[#C81E1E]'
                                : picked
                                  ? 'border-[#0EA5E9] bg-[#E8F6FF] text-[#0284C7]'
                                  : 'border-[#E2ECF5] bg-white text-[#15263E] hover:border-[#7DD3FC] hover:bg-[#F5FAFF]'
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

                  {/* Right Column: English Meaning */}
                  <div className="space-y-3">
                    {shuffledRightPairs.map((pair) => {
                      const matched = matchedPairIds.includes(pair.id);
                      const picked = pickedRightId === pair.id;
                      const wrong = wrongPairFlash?.right === pair.id;

                      return (
                        <button
                          key={`r-${pair.id}`}
                          type="button"
                          disabled={matched}
                          onClick={() =>
                            handlePickPairSide('right', pair.id, currentExercise)
                          }
                          className={`flex min-h-[68px] w-full items-center justify-center rounded-2xl border-2 border-b-[4px] px-3 py-2.5 text-center transition active:translate-y-[2px] active:border-b-[2px] ${
                            matched
                              ? 'border-[#86EFAC] bg-[#ECFDF5] text-[#16A34A] opacity-60'
                              : wrong
                                ? 'animate-heart-shake border-[#FF4B4B] bg-[#FFF1F2] text-[#C81E1E]'
                                : picked
                                  ? 'border-[#0EA5E9] bg-[#E8F6FF] text-[#0284C7]'
                                  : 'border-[#E2ECF5] bg-white text-[#15263E] hover:border-[#7DD3FC] hover:bg-[#F5FAFF]'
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

            {/* -------- EXERCISE 5: FILL IN THE BLANK -------- */}
            {currentExercise.kind === 'fill_blank' && (() => {
              const parts = currentExercise.sentenceWithBlank.split('___');
              const selectedOpt = currentExercise.options.find(
                (o) => o.id === selectedOptionId
              );
              const correctOpt = currentExercise.options.find(
                (o) => o.id === currentExercise.correctOptionId
              );
              const blankDisplay = feedback
                ? correctOpt?.text ?? selectedOpt?.text ?? '_____'
                : selectedOpt?.text ?? '_____';

              return (
                <div className="space-y-6">
                  <div className="flex items-center gap-3.5 sm:gap-4">
                    <Mascot mood={mascotMood} size={78} className="hidden shrink-0 sm:block" />
                    <div className="flex-1 rounded-3xl border-2 border-[#E2ECF5] border-b-[4px] bg-white p-5 sm:p-6">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-2.5">
                          <div className="font-display flex flex-wrap items-center gap-x-1.5 gap-y-2 text-xl font-black leading-relaxed text-[#15263E] sm:text-2xl">
                            <span>{parts[0]}</span>
                            <span
                              className={`inline-flex min-w-[78px] items-center justify-center rounded-2xl border-2 px-3.5 py-0.5 text-center transition ${
                                feedback?.status === 'correct'
                                  ? 'border-[#22C55E] bg-[#ECFDF5] text-[#15803D]'
                                  : feedback?.status === 'wrong'
                                    ? 'border-[#FF4B4B] bg-[#FFF1F2] text-[#C81E1E]'
                                    : selectedOpt
                                      ? 'border-[#0EA5E9] bg-[#E8F6FF] text-[#0284C7]'
                                      : 'border-dashed border-[#7DD3FC] bg-[#F2FAFF] text-[#0284C7]'
                              }`}
                            >
                              {blankDisplay}
                            </span>
                            {parts.slice(1).join('___')}
                          </div>

                          {currentExercise.romanization && (
                            <div className="text-xs font-bold text-[#0284C7]">
                              /{currentExercise.romanization}/
                            </div>
                          )}

                          <p className="text-sm font-bold text-[#52657E]">
                            Meaning: &ldquo;{currentExercise.translationHint}&rdquo;
                          </p>

                          {currentExercise.grammarHint && (
                            <div className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#FFE27A] bg-[#FFF9DC] px-3 py-1 text-xs font-extrabold text-[#7A4E00]">
                              <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#D97B00]" />
                              <span>{currentExercise.grammarHint}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                          <button
                            type="button"
                            onClick={() =>
                              speakPhrase(
                                currentExercise.speakText,
                                currentExercise.speakLang,
                                false
                              )
                            }
                            className="btn-sky flex h-10 w-10 items-center justify-center rounded-2xl"
                            aria-label="Listen to full sentence"
                          >
                            <Volume2 className="h-5 w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              speakPhrase(
                                currentExercise.speakText,
                                currentExercise.speakLang,
                                true
                              )
                            }
                            className="btn-white flex h-10 w-10 items-center justify-center rounded-2xl text-[#0EA5E9]"
                            title="Listen slowly"
                            aria-label="Listen slowly"
                          >
                            <Turtle className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4 Chunky Tactile 3D Choice Cards */}
                  <div className="grid grid-cols-2 gap-3">
                    {currentExercise.options.map((opt, idx) => {
                      const selected = selectedOptionId === opt.id;
                      const revealCorrect =
                        feedback && opt.id === currentExercise.correctOptionId;
                      const revealWrong =
                        feedback?.status === 'wrong' && selected && !revealCorrect;

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={() => {
                            playPopSound(soundEnabled);
                            setSelectedOptionId(opt.id);
                          }}
                          className={`flex items-center gap-3 rounded-2xl border-2 border-b-[4px] px-4 py-4 text-left transition active:translate-y-[2px] active:border-b-[2px] ${
                            revealCorrect
                              ? 'border-[#22C55E] bg-[#ECFDF5] text-[#15803D]'
                              : revealWrong
                                ? 'border-[#FF4B4B] bg-[#FFF1F2] text-[#C81E1E]'
                                : selected
                                  ? 'border-[#0EA5E9] bg-[#E8F6FF] text-[#0284C7]'
                                  : 'border-[#E2ECF5] bg-white text-[#15263E] hover:border-[#7DD3FC] hover:bg-[#F5FAFF]'
                          }`}
                        >
                          <span
                            className={`font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold ${
                              selected
                                ? 'border-[#7DD3FC] bg-white text-[#0284C7]'
                                : 'border-[#E2ECF5] bg-[#F7FAFE] text-[#52657E]'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="font-display text-base font-black">
                            {opt.text}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* -------- EXERCISE 6: TYPE THE TRANSLATION -------- */}
            {currentExercise.kind === 'type_translation' && (
              <div className="space-y-5">
                <div className="flex items-center gap-4">
                  <Mascot mood={mascotMood} size={76} />
                  <div className="flex-1 rounded-3xl border-2 border-[#DCE8F5] border-b-4 bg-white px-5 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF7FF] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#1493D1]">
                          <Keyboard className="h-3 w-3" />
                          {currentExercise.direction === 'to_target'
                            ? `Write in ${langMeta.name}`
                            : 'Write in English'}
                        </span>
                        <div className="font-display mt-1 text-xl font-black text-[#172B4D] sm:text-2xl">
                          {currentExercise.prompt}
                        </div>
                        {currentExercise.promptRomanization && (
                          <div className="mt-0.5 text-xs font-bold text-[#1493D1]">
                            /{currentExercise.promptRomanization}/
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            speakPhrase(
                              currentExercise.speakText,
                              currentExercise.speakLang,
                              false
                            )
                          }
                          className="btn-sky flex h-10 w-10 items-center justify-center rounded-2xl"
                          aria-label="Listen"
                        >
                          <Volume2 className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            speakPhrase(
                              currentExercise.speakText,
                              currentExercise.speakLang,
                              true
                            )
                          }
                          className="btn-white flex h-10 w-10 items-center justify-center rounded-2xl text-[#1CB0F6]"
                          title="Listen slowly"
                          aria-label="Listen slowly"
                        >
                          <Turtle className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Clean Large Rounded Input Box */}
                <div className="space-y-3">
                  <input
                    ref={typeInputRef}
                    type="text"
                    value={typedAnswer}
                    disabled={Boolean(feedback)}
                    onChange={(e) => setTypedAnswer(e.target.value)}
                    placeholder={currentExercise.placeholder}
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    className={`font-display w-full rounded-3xl border-2 border-b-4 bg-white px-5 py-4 text-lg font-extrabold text-[#172B4D] placeholder:font-bold placeholder:text-[#8AA0B8] focus:outline-none ${
                      feedback?.status === 'correct'
                        ? 'border-[#22C55E] bg-[#D9FBE8]'
                        : feedback?.status === 'typo_accent'
                          ? 'border-[#FFC800] bg-[#FFF9DC]'
                          : feedback?.status === 'wrong'
                            ? 'border-[#FF4B4B] bg-[#FFF0F0]'
                            : 'border-[#DCE8F5] focus:border-[#1CB0F6]'
                    }`}
                  />

                  {/* Quick Accent Helper Chips for es / fr / de / it */}
                  {currentExercise.direction === 'to_target' && accentChips && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[11px] font-extrabold text-[#566B82]">
                        Accents:
                      </span>
                      {accentChips.map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={() => insertAccentChar(ch)}
                          className="font-display flex h-10 min-w-[40px] items-center justify-center rounded-xl border-2 border-[#DCE8F5] border-b-[3px] bg-white px-2.5 text-sm font-black text-[#172B4D] transition hover:border-[#84D8FF] hover:bg-[#EAF7FF] active:translate-y-0.5 disabled:opacity-50"
                        >
                          {ch}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Friendly Romanization Hint for Non-Latin Scripts */}
                  {currentExercise.direction === 'to_target' &&
                    (language === 'hi' || language === 'ja' || language === 'ko') && (
                      <p className="text-xs font-bold text-[#566B82]">
                        No native keyboard? Type how it sounds in{' '}
                        <span className="text-[#1493D1]">English letters</span> and
                        OpenLingo will accept it!
                      </p>
                    )}
                </div>
              </div>
            )}

            {/* -------- EXERCISE 7: SPEAK BACK -------- */}
            {currentExercise.kind === 'speak_back' && (
              <div className="space-y-5">
                <div className="rounded-3xl border-2 border-[#DCE8F5] border-b-4 bg-white p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <Mascot mood={mascotMood} size={70} />
                      <div>
                        <span className="rounded-full bg-[#F6ECFF] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#A450E0]">
                          Speak Aloud · {langMeta.name}
                        </span>
                        <div className="font-display mt-1 text-2xl font-black text-[#172B4D]">
                          {currentExercise.targetText}
                        </div>
                        {currentExercise.romanization && (
                          <div className="text-xs font-bold text-[#1493D1]">
                            /{currentExercise.romanization}/
                          </div>
                        )}
                        <div className="mt-1 text-sm font-bold text-[#566B82]">
                          &ldquo;{currentExercise.englishMeaning}&rdquo;
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          speakPhrase(
                            currentExercise.targetText,
                            currentExercise.speakLang,
                            false
                          )
                        }
                        className="btn-sky flex h-10 w-10 items-center justify-center rounded-2xl"
                        aria-label="Hear model pronunciation"
                      >
                        <Volume2 className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          speakPhrase(
                            currentExercise.targetText,
                            currentExercise.speakLang,
                            true
                          )
                        }
                        className="btn-white flex h-10 w-10 items-center justify-center rounded-2xl text-[#1CB0F6]"
                        title="Hear slowly"
                        aria-label="Hear slowly"
                      >
                        <Turtle className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Speech Capture Box */}
                <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-[#DCE8F5] border-b-4 bg-white p-6 text-center">
                  {speechSupported ? (
                    <>
                      <div className="relative flex items-center justify-center">
                        {isListening && (
                          <span
                            aria-hidden="true"
                            className="animate-orb-ring absolute -inset-3 rounded-full bg-[#1CB0F6]/25"
                          />
                        )}
                        <button
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={handleToggleSpeakListening}
                          className={`relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-b-4 text-white transition active:translate-y-0.5 disabled:opacity-50 ${
                            isListening
                              ? 'border-[#D93535] bg-[#FF4B4B]'
                              : 'border-[#1493D1] bg-[#1CB0F6] hover:brightness-105'
                          }`}
                          aria-label={isListening ? 'Stop listening' : 'Tap to speak'}
                        >
                          <Mic className="h-9 w-9" />
                        </button>
                      </div>

                      <div>
                        <div className="font-display text-base font-black text-[#172B4D]">
                          {isListening
                            ? 'Listening... say the phrase aloud!'
                            : 'Tap the mic and say the phrase'}
                        </div>
                        {liveTranscript && (
                          <div className="mt-2 inline-block rounded-2xl border-2 border-[#84D8FF] bg-[#EAF7FF] px-4 py-1.5 text-sm font-extrabold text-[#1493D1]">
                            &ldquo;{liveTranscript}&rdquo;
                          </div>
                        )}
                      </div>

                      {speakResultNote && !speakResultNote.passed && (
                        <div className="w-full max-w-md rounded-2xl border-2 border-[#FFE27A] bg-[#FFF9DC] px-4 py-3 text-xs font-bold text-[#7A4E00]">
                          Heard &ldquo;{speakResultNote.transcript}&rdquo; (
                          {Math.round(speakResultNote.similarity * 100)}% match). Tap the
                          speaker to hear it again, then retry or skip!
                        </div>
                      )}

                      {speechError && (
                        <div className="flex w-full max-w-md items-center gap-2 rounded-2xl border-2 border-[#FFCACA] bg-[#FFF0F0] px-4 py-2.5 text-left text-xs font-bold text-[#B82525]">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          <span>{speechError}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3 py-2">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F6FAFF] text-[#566B82]">
                        <MicOff className="h-7 w-7" />
                      </div>
                      <div className="font-display text-base font-black text-[#172B4D]">
                        Browser speech recognition isn&apos;t available here
                      </div>
                      <p className="mx-auto max-w-md text-xs font-semibold text-[#566B82]">
                        Tap the speaker above to practice saying it aloud, then continue
                        right away—no hearts lost!
                      </p>
                    </div>
                  )}

                  {/* Always-visible non-blocking Skip button */}
                  {!feedback && (
                    <button
                      type="button"
                      onClick={handleCantSpeakNow}
                      className="btn-white rounded-2xl px-5 py-2.5 text-xs uppercase tracking-wider text-[#566B82]"
                    >
                      Can&apos;t speak now (Skip)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================== ICONIC DUOLINGO BOTTOM CHECK BAR ==================== */}
      <footer
        className={`border-t-2 transition-colors duration-200 ${
          feedback?.status === 'correct'
            ? 'animate-slide-up border-[#86EFAC] bg-[#D9FBE8]'
            : feedback?.status === 'typo_accent'
              ? 'animate-slide-up border-[#FFE27A] bg-[#FFF8D6]'
              : feedback?.status === 'wrong'
                ? 'animate-slide-up border-[#FFB8B8] bg-[#FFDFE0]'
                : 'border-[#DCE8F5] bg-white'
        }`}
      >
        <div
          className={`mx-auto flex max-w-4xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5 ${
            !feedback &&
            currentExercise?.kind !== 'match_pairs' &&
            currentExercise?.kind !== 'speak_back'
              ? 'flex-row items-center gap-2.5'
              : 'flex-col gap-3'
          }`}
        >
          {!feedback ? (
            <>
              <button
                type="button"
                onClick={handleSkip}
                className="btn-white min-h-[48px] shrink-0 rounded-2xl px-5 py-3 text-xs uppercase tracking-wider text-[#566B82] sm:px-7 sm:text-sm"
              >
                {currentExercise?.kind === 'speak_back' ? "Can't speak now" : 'Skip'}
              </button>
              {currentExercise?.kind === 'match_pairs' ? (
                <div className="text-center text-xs font-extrabold text-[#566B82]">
                  Match all {currentExercise.pairs.length} pairs (
                  {matchedPairIds.length}/{currentExercise.pairs.length})
                </div>
              ) : currentExercise?.kind === 'speak_back' ? (
                <div className="text-center text-xs font-extrabold text-[#566B82]">
                  Tap the mic above or skip anytime
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!canCheck}
                  onClick={handleCheck}
                  className={`min-h-[48px] flex-1 rounded-2xl px-8 py-3 text-sm uppercase tracking-wider sm:flex-none sm:px-10 sm:py-3.5 sm:text-base ${
                    canCheck
                      ? 'btn-emerald'
                      : 'font-display cursor-not-allowed border-2 border-[#DCE8F5] bg-[#E8F1FA] font-black text-[#8AA0B8]'
                  }`}
                >
                  Check
                </button>
              )}
            </>
          ) : feedback.status === 'correct' ? (
            <>
              <div className="flex items-center gap-3">
                <span className="animate-spring-pop flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-[#22C55E] shadow-sm">
                  <Check className="h-7 w-7 stroke-[3]" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="font-display text-xl font-black text-[#15803D]">
                      {feedback.message}
                    </div>
                    {feedback.bonusBadge && (
                      <span className="animate-combo-pop inline-flex items-center gap-1 rounded-full border border-[#FFE27A] bg-[#FFF9DC] px-2.5 py-0.5 text-xs font-black text-[#9A5B00]">
                        <Zap className="h-3.5 w-3.5 fill-[#FFC800] text-[#FF9600]" />
                        {feedback.bonusBadge}
                      </span>
                    )}
                    {feedback.comboMilestone && (
                      <span className="animate-combo-pop inline-flex items-center gap-1 rounded-full border border-[#FFD79A] bg-[#FFF4E0] px-2.5 py-0.5 text-xs font-black text-[#B85D00]">
                        <StreakFlameIcon size={16} active />
                        {feedback.comboMilestone}
                      </span>
                    )}
                  </div>
                  {feedback.detail && (
                    <p className="text-xs font-bold text-[#15803D]">
                      {feedback.detail}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={handleContinue}
                className="btn-emerald rounded-2xl px-10 py-3.5 text-sm uppercase tracking-wider sm:text-base"
              >
                Continue
              </button>
            </>
          ) : feedback.status === 'typo_accent' ? (
            <>
              <div className="flex items-center gap-3">
                <span className="animate-spring-pop flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-[#22C55E] shadow-sm">
                  <Check className="h-7 w-7 stroke-[3]" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="font-display text-lg font-black text-[#15803D]">
                      {feedback.message}
                    </div>
                    {feedback.bonusBadge && (
                      <span className="animate-combo-pop inline-flex items-center gap-1 rounded-full border border-[#FFE27A] bg-[#FFF9DC] px-2.5 py-0.5 text-xs font-black text-[#9A5B00]">
                        <Zap className="h-3.5 w-3.5 fill-[#FFC800] text-[#FF9600]" />
                        {feedback.bonusBadge}
                      </span>
                    )}
                    {feedback.comboMilestone && (
                      <span className="animate-combo-pop inline-flex items-center gap-1 rounded-full border border-[#FFD79A] bg-[#FFF4E0] px-2.5 py-0.5 text-xs font-black text-[#B85D00]">
                        <StreakFlameIcon size={16} active />
                        {feedback.comboMilestone}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-[#7A4E00]">
                    {feedback.detail}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleContinue}
                className="btn-emerald rounded-2xl px-10 py-3.5 text-sm uppercase tracking-wider sm:text-base"
              >
                Continue
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-1 items-start gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-[#FF4B4B] shadow-sm">
                  <XCircle className="h-7 w-7" />
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <div className="font-display text-base font-black text-[#C62828] sm:text-lg">
                      Correct answer:
                    </div>
                    <div className="font-display text-base font-extrabold text-[#8A1C1C]">
                      {feedback.correctAnswer}
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-2xl border border-[#FFB8B8] bg-white/85 px-3.5 py-2 text-xs font-semibold leading-relaxed text-[#7F2323]">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#D97B00]" />
                    <p>
                      <span className="font-black text-[#B83232]">Why? </span>
                      {feedback.whyTip}
                    </p>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleContinue}
                className="btn-coral shrink-0 rounded-2xl px-10 py-3.5 text-sm uppercase tracking-wider sm:text-base"
              >
                Got It
              </button>
            </>
          )}
        </div>
      </footer>

      {/* ==================== OUT-OF-HEARTS FRIENDLY MODAL (ZERO PAYWALL!) ==================== */}
      {!isProtectedMode && hearts === 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2744]/35 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-slide-in w-full max-w-md space-y-5 rounded-[28px] border border-[#E4EDF7] bg-white p-7 text-center shadow-[0_24px_64px_-16px_rgba(15,35,66,0.22)]">
            <div className="flex justify-center">
              <Mascot mood="oops" size={92} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-black text-[#0F2744]">
                You ran out of hearts!
              </h2>
              <p className="mt-1 text-sm font-medium text-[#5B6E87]">
                No paywalls here—refill instantly with Gems or do a quick free practice
                session to earn +1 heart!
              </p>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  playPopSound(soundEnabled);
                  onRefillHeartsWithGems();
                }}
                disabled={gems < 50}
                className="btn-sky flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm disabled:opacity-50"
              >
                <GemIcon size={18} />
                <span>
                  Refill All {MAX_HEARTS} Hearts (50 Gems · You have {gems})
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playPopSound(soundEnabled);
                  onStartQuickPractice();
                }}
                className="btn-emerald flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm"
              >
                <HeartIcon size={18} filled />
                <span>Free Quick Practice (+1 Heart)</span>
              </button>

              <button
                type="button"
                onClick={onExit}
                className="w-full py-2 text-xs font-extrabold text-[#566B82] hover:text-[#172B4D]"
              >
                Quit Lesson for Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
