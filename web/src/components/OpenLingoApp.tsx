'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  BookMarked,
  BookOpen,
  Check,
  GraduationCap,
  Headphones,
  Languages,
  Layers,
  Sparkles,
  Turtle,
  Volume2,
} from 'lucide-react';
import {
  getLanguageMeta,
  type CorrectionPayload,
  type FinishLessonPayload,
  type FlashcardItem,
  type LanguageCode,
  type LevelId,
  type OpenLingoSettings,
  type OpenLingoState,
  type ScenarioId,
  type SessionConfig,
  type SetupStatusResponse,
  type VocabXpPayload,
  type VoiceGender,
} from '@/lib/contract';
import {
  buildQuickHeartPracticeLesson,
  buildUnitLegendaryExam,
  buildUnitRoleplayPrompt,
  getWordOfTheDay,
  type CourseSectionId,
  type CurriculumUnit,
  type LessonNodeData,
  type StageLabel,
  type TaughtVocabItem,
} from '@/lib/curriculum';
import {
  addVocabAndXpToState,
  claimDailyQuestInState,
  claimPathChestInState,
  completeOnboardingInState,
  earnPracticeHeartInState,
  ensureTodayQuests,
  getDailyQuestDefs,
  getDefaultState,
  getDueFlashcards,
  getTodayDateString,
  isXpBoostActive,
  loadOpenLingoState,
  loseHeartInState,
  mergeStarterDeckIntoState,
  purchaseShopItemInState,
  recordDailyChallengeWinInState,
  recordFinishedLessonInState,
  recordLegendaryUnitInState,
  recordMatchMadnessRun,
  recordMistake,
  recordPathLessonCompleteInState,
  recordScriptPractice,
  recordStoryCompletion,
  reopenOnboardingInState,
  resolveMistake,
  reviewFlashcardInState,
  saveOpenLingoState,
  savePhrasebookCardInState,
  setActiveSection,
  type ShopItemId,
  updateDailyXpGoalInState,
  updateSettingsInState,
} from '@/lib/storage';
import { playCorrectSound, playPopSound, speakPhrase } from '@/lib/sounds';
import {
  clearConflictingVoiceOverride,
  setPreferredVoiceGender,
} from '@/lib/voice-engine';
import { AppShell, type AppTab } from './AppShell';
import { AudioImmersionModal } from './AudioImmersionModal';
import {
  ChestIcon,
  GemIcon,
  PracticeTargetIcon,
  QuestsTrophyIcon,
} from './BrandIcons';
import { CharactersView } from './CharactersView';
import { FlashcardsView } from './FlashcardsView';
import { GrammarAtlasModal } from './GrammarAtlasModal';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal';
import { LearnPathView } from './LearnPathView';
import { LessonPlayer } from './LessonPlayer';
import { LiveCallView } from './LiveCallView';
import { LiveTutorHub } from './LiveTutorHub';
import { Mascot } from './Mascot';
import { OnboardingFlow, type OnboardingResult } from './OnboardingFlow';
import { PhrasebookModal } from './PhrasebookModal';
import { PlacementQuizModal } from './PlacementQuizModal';
import { PracticeHubView } from './PracticeHubView';
import { ProfileHubView, type ProfileSubTab } from './ProfileHubView';
import { QuestsLeagueView } from './QuestsLeagueView';
import { ScorecardView } from './ScorecardView';
import { ShopView } from './ShopView';
import { StoriesView } from './StoriesView';

type PracticeSubTab = 'drills' | 'stories' | 'flashcards' | 'scripts' | 'library';
type QuestsSubTab = 'quests' | 'shop';

const SCRIPT_BADGES: Partial<Record<LanguageCode, string>> = {
  hi: 'हि',
  ja: 'あ',
  ko: '한',
};

type ScreenMode =
  | { kind: 'tab'; tab: AppTab }
  | {
      kind: 'lesson';
      unitTitle: string;
      unitColor: string;
      lesson: LessonNodeData;
      language: LanguageCode;
      returnTab: AppTab;
      isHeartPractice?: boolean;
      isMistakeReview?: boolean;
      isLegendaryExam?: boolean;
      isDailyChallenge?: boolean;
      isGrammarForge?: boolean;
      legendaryUnitId?: string;
      legendaryLessonIds?: string[];
    }
  | { kind: 'call'; config: SessionConfig; previewMode: boolean }
  | {
      kind: 'scorecard';
      scorecard: FinishLessonPayload;
      sessionVocab: FlashcardItem[];
      lastConfig: SessionConfig;
      lastPreviewMode: boolean;
      boosted: boolean;
    };

export function OpenLingoApp() {
  const [state, setState] = useState<OpenLingoState>(getDefaultState);
  const stateRef = useRef<OpenLingoState>(state);
  const [hydrated, setHydrated] = useState(false);

  const [setupStatus, setSetupStatus] = useState<SetupStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [screen, setScreen] = useState<ScreenMode>({ kind: 'tab', tab: 'learn' });

  // Clean sub-tab state for unified hubs
  const [practiceSubTab, setPracticeSubTab] = useState<PracticeSubTab>('drills');
  const [questsSubTab, setQuestsSubTab] = useState<QuestsSubTab>('quests');
  const [profileSubTab, setProfileSubTab] = useState<ProfileSubTab>('progress');

  // Reference & utility modals
  const [phrasebookOpen, setPhrasebookOpen] = useState(false);
  const [grammarAtlasOpen, setGrammarAtlasOpen] = useState(false);
  const [placementQuizOpen, setPlacementQuizOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [audioModalDeck, setAudioModalDeck] = useState<'flashcards' | number>(1);
  const [initialStoryId, setInitialStoryId] = useState<string | null>(null);

  // Scenario selection state for Live Tutor Hub
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId>('street_tacos');
  const [customScenarioText, setCustomScenarioText] = useState('');

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const screenKey =
    screen.kind === 'tab'
      ? `tab:${screen.tab}:${
          screen.tab === 'practice'
            ? practiceSubTab
            : screen.tab === 'quests'
              ? questsSubTab
              : screen.tab === 'profile'
                ? profileSubTab
                : ''
        }`
      : screen.kind;

  // Reset viewport scroll to top whenever switching tabs or entering/exiting full-screen flows
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screenKey]);

  // Global `?` shortcut to toggle Keyboard Shortcuts quick sheet (outside text inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== '?') return;
      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        Boolean(target?.isContentEditable);
      if (isTypingTarget) return;
      e.preventDefault();
      playPopSound(stateRef.current.settings.soundEnabled);
      setShortcutsOpen((prev) => !prev);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load persisted localStorage state on client mount
  useEffect(() => {
    const loaded = loadOpenLingoState();
    stateRef.current = loaded;
    setPreferredVoiceGender(loaded.settings.voiceGender);
    setState(loaded);
    setHydrated(true);
  }, []);

  // Keep global voice engine gender synced whenever voiceGender changes
  useEffect(() => {
    if (!hydrated) return;
    setPreferredVoiceGender(state.settings.voiceGender);
  }, [hydrated, state.settings.voiceGender]);

  // Persist every state change after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveOpenLingoState(state);
  }, [state, hydrated]);

  // Fetch /api/setup-status on mount
  const refreshSetupStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/setup-status', { cache: 'no-store' });
      const data = (await res.json()) as SetupStatusResponse;
      setSetupStatus(data);
    } catch {
      setSetupStatus({
        configured: false,
        missingKeys: ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'],
        livekitUrlSet: false,
        geminiKeyAvailable: false,
        defaultAiMode: 'inference',
      });
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshSetupStatus();
  }, [refreshSetupStatus]);

  const handleUpdateSettings = useCallback((patch: Partial<OpenLingoSettings>) => {
    setState((prev) => updateSettingsInState(prev, patch));
  }, []);

  const handleSelectLanguage = useCallback(
    (language: LanguageCode) => {
      playPopSound(stateRef.current.settings.soundEnabled);
      if (
        stateRef.current.settings.preferredLanguage !== language &&
        customScenarioText.startsWith('Practice Unit ')
      ) {
        setCustomScenarioText('');
        setSelectedScenario('street_tacos');
      }
      handleUpdateSettings({ preferredLanguage: language });
    },
    [customScenarioText, handleUpdateSettings]
  );

  const handleSelectLevel = useCallback(
    (level: LevelId) => {
      playPopSound(stateRef.current.settings.soundEnabled);
      handleUpdateSettings({ preferredLevel: level });
    },
    [handleUpdateSettings]
  );

  const handleSelectVoiceGender = useCallback(
    (gender: VoiceGender) => {
      playPopSound(stateRef.current.settings.soundEnabled);
      setPreferredVoiceGender(gender);
      clearConflictingVoiceOverride(stateRef.current.settings.preferredLanguage, gender);
      handleUpdateSettings({ voiceGender: gender });
    },
    [handleUpdateSettings]
  );

  const handleSelectSection = useCallback((sectionId: CourseSectionId) => {
    playPopSound(stateRef.current.settings.soundEnabled);
    setState((prev) => setActiveSection(prev, prev.settings.preferredLanguage, sectionId));
  }, []);

  const buildSessionConfig = useCallback(
    (scenarioOverride?: ScenarioId): SessionConfig => {
      const currentSettings = stateRef.current.settings;
      const scene = scenarioOverride ?? selectedScenario;
      return {
        language: currentSettings.preferredLanguage,
        level: currentSettings.preferredLevel,
        scenarioId: scene,
        customScenario: scene === 'custom' ? customScenarioText.trim() : '',
        aiMode: currentSettings.aiMode,
        speechRate: currentSettings.preferredLevel === 'absolute_beginner' ? 'slow' : 'normal',
        voiceGender: currentSettings.voiceGender,
        userName: currentSettings.userName?.trim() || 'Learner',
      };
    },
    [selectedScenario, customScenarioText]
  );

  const launchCall = useCallback(
    (previewMode: boolean, overrideConfig?: SessionConfig) => {
      playPopSound(stateRef.current.settings.soundEnabled);
      const config = overrideConfig ?? buildSessionConfig();
      setScreen({ kind: 'call', config, previewMode });
    },
    [buildSessionConfig]
  );

  const launchRoleplayForScenario = useCallback(
    (scenarioId: ScenarioId) => {
      setSelectedScenario(scenarioId);
      const config = buildSessionConfig(scenarioId);
      const shouldPreview = !(setupStatus?.configured ?? false);
      launchCall(shouldPreview, config);
    },
    [buildSessionConfig, launchCall, setupStatus?.configured]
  );

  const handleStartUnitRoleplay = useCallback(
    (unit: CurriculumUnit) => {
      const currentSettings = stateRef.current.settings;
      const lang = currentSettings.preferredLanguage;
      const prompt = buildUnitRoleplayPrompt(lang, unit);
      const unitLevel: LevelId =
        unit.sectionId === 'fluency'
          ? 'fluent'
          : unit.sectionId === 'conversation'
            ? 'conversational'
            : unit.sectionId === 'everyday'
              ? 'travel'
              : 'absolute_beginner';
      setSelectedScenario('custom');
      setCustomScenarioText(prompt);
      const config: SessionConfig = {
        language: lang,
        level: unitLevel,
        scenarioId: 'custom',
        customScenario: prompt,
        aiMode: currentSettings.aiMode,
        speechRate: unitLevel === 'absolute_beginner' ? 'slow' : 'normal',
        voiceGender: currentSettings.voiceGender,
        userName: currentSettings.userName?.trim() || 'Learner',
      };
      const shouldPreview = !(setupStatus?.configured ?? false);
      launchCall(shouldPreview, config);
    },
    [launchCall, setupStatus?.configured]
  );

  const handleApplyPlacement = useCallback(
    (args: {
      sectionId: CourseSectionId;
      stageLabel: StageLabel;
      correctCount: number;
      totalQuestions: number;
    }) => {
      setPlacementQuizOpen(false);
      setState((prev) => {
        const lang = prev.settings.preferredLanguage;
        const nextLevel: LevelId =
          args.sectionId === 'fluency'
            ? 'fluent'
            : args.sectionId === 'conversation'
              ? 'conversational'
              : args.sectionId === 'everyday'
                ? 'travel'
                : 'absolute_beginner';
        const withSection = setActiveSection(prev, lang, args.sectionId);
        const withLevel = updateSettingsInState(withSection, {
          preferredLevel: nextLevel,
        });
        const quests = ensureTodayQuests(withLevel.dailyQuests);
        const xpGain = 30 * (isXpBoostActive(withLevel) ? 2 : 1);
        const today = getTodayDateString();
        return {
          ...withLevel,
          totalXp: withLevel.totalXp + xpGain,
          leagueXp: withLevel.leagueXp + xpGain,
          gems: withLevel.gems + 20,
          courseXp: {
            ...withLevel.courseXp,
            [lang]: (withLevel.courseXp[lang] ?? 0) + xpGain,
          },
          dailyXpHistory: {
            ...withLevel.dailyXpHistory,
            [today]: (withLevel.dailyXpHistory[today] ?? 0) + xpGain,
          },
          dailyQuests: {
            ...quests,
            xpEarnedToday: quests.xpEarnedToday + xpGain,
          },
        };
      });
      setScreen({ kind: 'tab', tab: 'learn' });
    },
    []
  );

  const handleStartPathLesson = useCallback((unit: CurriculumUnit, lesson: LessonNodeData) => {
    playPopSound(stateRef.current.settings.soundEnabled);
    setScreen({
      kind: 'lesson',
      unitTitle: `Unit ${unit.unitNumber} · ${unit.title}`,
      unitColor: unit.color,
      lesson,
      language: stateRef.current.settings.preferredLanguage,
      returnTab: 'learn',
    });
  }, []);

  const handleStartLegendaryExam = useCallback((unit: CurriculumUnit) => {
    playPopSound(stateRef.current.settings.soundEnabled);
    const lang = stateRef.current.settings.preferredLanguage;
    const examLesson = buildUnitLegendaryExam(lang, unit.unitNumber);
    const lessonIds = unit.nodes
      .filter((n): n is LessonNodeData => n.kind === 'lesson')
      .map((n) => n.id);
    setScreen({
      kind: 'lesson',
      unitTitle: `Unit ${unit.unitNumber} · ${unit.title}`,
      unitColor: '#FFB800',
      lesson: examLesson,
      language: lang,
      returnTab: 'learn',
      isLegendaryExam: true,
      legendaryUnitId: `${lang}-u${unit.unitNumber}`,
      legendaryLessonIds: lessonIds,
    });
  }, []);

  const handleOpenAudioMode = useCallback((deck: 'flashcards' | number = 1) => {
    playPopSound(stateRef.current.settings.soundEnabled);
    setAudioModalDeck(deck);
    setAudioModalOpen(true);
  }, []);

  const handleStartQuickHeartPractice = useCallback(
    (returnTab: AppTab = 'learn') => {
      playPopSound(stateRef.current.settings.soundEnabled);
      const lang = stateRef.current.settings.preferredLanguage;
      const quickLesson = buildQuickHeartPracticeLesson(lang);
      setScreen({
        kind: 'lesson',
        unitTitle: 'Heart Recovery Practice',
        unitColor: '#FF4B4B',
        lesson: quickLesson,
        language: lang,
        returnTab,
        isHeartPractice: true,
      });
    },
    []
  );

  const handleStartMistakeDrill = useCallback((lesson: LessonNodeData) => {
    playPopSound(stateRef.current.settings.soundEnabled);
    setScreen({
      kind: 'lesson',
      unitTitle: 'Mistakes Inbox Drill',
      unitColor: '#FF4B4B',
      lesson,
      language: stateRef.current.settings.preferredLanguage,
      returnTab: 'practice',
      isMistakeReview: true,
    });
  }, []);

  const handleStartDailyChallenge = useCallback((lesson: LessonNodeData) => {
    playPopSound(stateRef.current.settings.soundEnabled);
    setScreen({
      kind: 'lesson',
      unitTitle: 'Daily Lightning Challenge',
      unitColor: '#FF9600',
      lesson,
      language: stateRef.current.settings.preferredLanguage,
      returnTab: 'practice',
      isDailyChallenge: true,
    });
  }, []);

  const handleStartGrammarForge = useCallback((lesson: LessonNodeData) => {
    playPopSound(stateRef.current.settings.soundEnabled);
    setScreen({
      kind: 'lesson',
      unitTitle: lesson.title,
      unitColor: '#18A4E8',
      lesson,
      language: stateRef.current.settings.preferredLanguage,
      returnTab: 'practice',
      isGrammarForge: true,
    });
  }, []);

  const handleOpenStoryFromPath = useCallback((storyId: string) => {
    playPopSound(stateRef.current.settings.soundEnabled);
    setInitialStoryId(storyId);
    setPracticeSubTab('stories');
    setScreen({ kind: 'tab', tab: 'practice' });
  }, []);

  const handleCompleteLesson = useCallback(
    (
      lessonScreen: Extract<ScreenMode, { kind: 'lesson' }>,
      result: {
        xpEarned: number;
        gemsEarned: number;
        accuracy: number;
        taughtVocab: TaughtVocabItem[];
      }
    ) => {
      setState((prev) => {
        if (lessonScreen.isHeartPractice) {
          const withHeart = earnPracticeHeartInState(prev);
          if (result.xpEarned <= 0 && result.gemsEarned <= 0) return withHeart;
          const boosted = isXpBoostActive(withHeart);
          const baseXp = boosted ? Math.round(result.xpEarned / 2) : result.xpEarned;
          const res = recordPathLessonCompleteInState(withHeart, {
            nodeId: `__heart_practice_${lessonScreen.language}`,
            language: lessonScreen.language,
            baseXp: Math.max(0, baseXp),
            comboBonusXp: 0,
            gemsEarned: result.gemsEarned,
            taughtVocab: result.taughtVocab,
          });
          return {
            ...res.nextState,
            completedNodes: prev.completedNodes,
          };
        }

        if (lessonScreen.isMistakeReview) {
          let next = prev;
          const boosted = isXpBoostActive(prev);
          const baseTotalXp = boosted ? Math.round(result.xpEarned / 2) : result.xpEarned;
          const mistakeIds = lessonScreen.lesson.exercises
            .map((ex) => (ex.id.startsWith('mistake-ex-') ? ex.id.slice('mistake-ex-'.length) : null))
            .filter((id): id is string => Boolean(id));

          if (mistakeIds.length > 0) {
            const perXp = Math.max(3, Math.round(baseTotalXp / mistakeIds.length));
            for (const mId of mistakeIds) {
              next = resolveMistake(next, mId, perXp);
            }
          }
          if (result.gemsEarned > 0) {
            next = { ...next, gems: next.gems + result.gemsEarned };
          }
          return next;
        }

        if (lessonScreen.isLegendaryExam && lessonScreen.legendaryUnitId) {
          const boosted = isXpBoostActive(prev);
          const baseXp = boosted ? Math.round(result.xpEarned / 2) : result.xpEarned;
          const res = recordLegendaryUnitInState(prev, {
            unitId: lessonScreen.legendaryUnitId,
            language: lessonScreen.language,
            lessonIds: lessonScreen.legendaryLessonIds ?? [],
            xpEarned: Math.max(100, baseXp),
            gemsEarned: Math.max(30, result.gemsEarned),
            taughtVocab: result.taughtVocab,
          });
          return res.nextState;
        }

        if (lessonScreen.isDailyChallenge) {
          const boosted = isXpBoostActive(prev);
          const baseXp = boosted ? Math.round(result.xpEarned / 2) : result.xpEarned;
          const res = recordDailyChallengeWinInState(prev, {
            language: lessonScreen.language,
            xpEarned: Math.max(40, baseXp),
            gemsEarned: Math.max(25, result.gemsEarned),
            taughtVocab: result.taughtVocab,
          });
          return res.state;
        }

        if (lessonScreen.isGrammarForge) {
          const boosted = isXpBoostActive(prev);
          const baseXp = boosted ? Math.round(result.xpEarned / 2) : result.xpEarned;
          const res = recordPathLessonCompleteInState(prev, {
            nodeId: `__grammar_forge_${lessonScreen.language}`,
            language: lessonScreen.language,
            baseXp: Math.max(0, baseXp),
            comboBonusXp: 0,
            gemsEarned: result.gemsEarned,
            taughtVocab: result.taughtVocab,
          });
          return {
            ...res.nextState,
            completedNodes: prev.completedNodes,
          };
        }

        const boosted = isXpBoostActive(prev);
        const baseXp = boosted ? Math.round(result.xpEarned / 2) : result.xpEarned;
        const res = recordPathLessonCompleteInState(prev, {
          nodeId: lessonScreen.lesson.id,
          language: lessonScreen.language,
          baseXp: Math.max(0, baseXp),
          comboBonusXp: 0,
          gemsEarned: result.gemsEarned,
          taughtVocab: result.taughtVocab,
        });
        return res.nextState;
      });
    },
    []
  );

  const handleRecordLessonMistake = useCallback(
    (
      language: LanguageCode,
      mistake: {
        prompt: string;
        userAnswer?: string;
        correctAnswer: string;
        explanation: string;
        romanization?: string;
      }
    ) => {
      setState((prev) =>
        recordMistake(prev, {
          language,
          source: 'lesson',
          prompt: mistake.prompt,
          userAnswer: mistake.userAnswer,
          correctAnswer: mistake.correctAnswer,
          explanation: mistake.explanation,
          romanization: mistake.romanization,
        })
      );
    },
    []
  );

  const handleLiveCallCorrection = useCallback(
    (language: LanguageCode, corr: CorrectionPayload) => {
      if (corr.severity === 'praise') return;
      if (!corr.corrected.trim()) return;
      setState((prev) =>
        recordMistake(prev, {
          language,
          source: 'live_call',
          prompt: corr.original || 'Live conversation phrasing',
          userAnswer: corr.original,
          correctAnswer: corr.corrected,
          explanation: corr.explanation || 'Suggested by your Live AI Tutor.',
        })
      );
    },
    []
  );

  const handleResolveMistake = useCallback((mistakeId: string) => {
    setState((prev) => resolveMistake(prev, mistakeId, 10));
  }, []);

  const handleCompleteStory = useCallback(
    (args: { storyId: string; language: LanguageCode; xpReward: number; gemsReward: number }) => {
      setState((prev) => recordStoryCompletion(prev, args).state);
    },
    []
  );

  const handleSaveStoryVocab = useCallback(
    (item: { word: string; translation: string; pronunciation: string; example: string }) => {
      setState((prev) =>
        addVocabAndXpToState(prev, {
          id: `story-vocab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          word: item.word,
          translation: item.translation,
          pronunciation: item.pronunciation,
          example: item.example,
          language: prev.settings.preferredLanguage,
          xpDelta: 5,
          reason: 'Saved from Interactive Story',
          fromVision: false,
          timestamp: Date.now(),
        })
      );
    },
    []
  );

  const handleCompleteScriptPractice = useCallback(
    (args: {
      language: LanguageCode;
      charResults: { charId: string; correct: boolean }[];
      xpReward: number;
    }) => {
      setState((prev) => recordScriptPractice(prev, args).state);
    },
    []
  );

  const handleCompleteMatchBlitz = useCallback(
    (args: {
      language: LanguageCode;
      score: number;
      pairsMatched: number;
    }): { xpAwarded: number; gemsAwarded: number; isNewBest: boolean } => {
      const previewRes = recordMatchMadnessRun(stateRef.current, args);
      setState((prev) => recordMatchMadnessRun(prev, args).state);
      return {
        xpAwarded: previewRes.xpAwarded,
        gemsAwarded: previewRes.gemsAwarded,
        isNewBest: previewRes.isNewBest,
      };
    },
    []
  );

  const handleClaimPathChest = useCallback((chestId: string, gemsReward: number) => {
    setState((prev) => claimPathChestInState(prev, chestId, gemsReward));
  }, []);

  const handleClaimDailyQuest = useCallback((questId: string, gemsReward: number) => {
    setState((prev) => claimDailyQuestInState(prev, questId, gemsReward));
  }, []);

  const handleLoseHeart = useCallback(() => {
    setState((prev) => loseHeartInState(prev));
  }, []);

  const handlePurchaseShopItem = useCallback(
    (itemId: ShopItemId): { ok: boolean; message: string } => {
      const preview = purchaseShopItemInState(stateRef.current, itemId);
      setState((prev) => purchaseShopItemInState(prev, itemId).nextState);
      return { ok: preview.ok, message: preview.message };
    },
    []
  );

  const handleVocabCaptured = useCallback((payload: VocabXpPayload) => {
    setState((prev) => addVocabAndXpToState(prev, payload));
  }, []);

  const handleLessonFinished = useCallback(
    (scorecard: FinishLessonPayload, sessionVocab: FlashcardItem[], awardedXp: number) => {
      const boosted = isXpBoostActive(stateRef.current);
      setState((prev) => recordFinishedLessonInState(prev, scorecard, awardedXp));
      setScreen((prev) => {
        const lastConfig = prev.kind === 'call' ? prev.config : buildSessionConfig();
        const lastPreviewMode = prev.kind === 'call' ? prev.previewMode : false;
        return {
          kind: 'scorecard',
          scorecard: {
            ...scorecard,
            totalXpEarned: boosted ? scorecard.totalXpEarned * 2 : scorecard.totalXpEarned,
          },
          sessionVocab,
          lastConfig,
          lastPreviewMode,
          boosted,
        };
      });
    },
    [buildSessionConfig]
  );

  const handleReviewCard = useCallback((cardId: string, gotIt: boolean) => {
    setState((prev) => reviewFlashcardInState(prev, cardId, gotIt));
  }, []);

  const handleSavePhrasebookCard = useCallback(
    (item: {
      word: string;
      translation: string;
      pronunciation: string;
      example: string;
      language: LanguageCode;
    }) => {
      setState((prev) => savePhrasebookCardInState(prev, item));
    },
    []
  );

  const handleLoadStarterDeck = useCallback(() => {
    setState((prev) => mergeStarterDeckIntoState(prev));
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = getDefaultState();
    stateRef.current = fresh;
    setState(fresh);
    saveOpenLingoState(fresh);
  }, []);

  const handleImportState = useCallback((imported: OpenLingoState) => {
    stateRef.current = imported;
    setState(imported);
    saveOpenLingoState(imported);
  }, []);

  const handleUpdateDailyXpGoal = useCallback((goal: number) => {
    playPopSound(stateRef.current.settings.soundEnabled);
    setState((prev) => updateDailyXpGoalInState(prev, goal));
  }, []);

  const handleCompleteOnboarding = useCallback((result: OnboardingResult) => {
    setState((prev) =>
      completeOnboardingInState(prev, {
        language: result.language,
        sectionId: result.sectionId,
        level: result.level,
        learningGoalReason: result.learningGoalReason,
        dailyXpGoal: result.dailyXpGoal,
        completedWarmup: result.completedWarmup,
      })
    );
    setScreen({ kind: 'tab', tab: 'learn' });
  }, []);

  const handleSkipOnboarding = useCallback(() => {
    setState((prev) => ({
      ...prev,
      onboardingComplete: true,
    }));
    setScreen({ kind: 'tab', tab: 'learn' });
  }, []);

  const handleReplayOnboarding = useCallback(() => {
    playPopSound(stateRef.current.settings.soundEnabled);
    setState((prev) => reopenOnboardingInState(prev));
  }, []);

  const activeLanguage = state.settings.preferredLanguage;
  const activeLangMeta = getLanguageMeta(activeLanguage);
  const scriptBadge = SCRIPT_BADGES[activeLanguage];

  const activeMistakesCount = useMemo(
    () => (state.mistakes ?? []).filter((m) => m.language === activeLanguage).length,
    [state.mistakes, activeLanguage]
  );

  const dueFlashcardsCount = useMemo(() => getDueFlashcards(state, 'all').length, [state]);

  const todayQuests = useMemo(
    () => ensureTodayQuests(state.dailyQuests),
    [state.dailyQuests]
  );
  const claimableQuestsCount = useMemo(() => {
    const defs = getDailyQuestDefs(state.dailyXpGoal);
    return defs.filter((q) => {
      const cur = q.getCurrent(todayQuests);
      return cur >= q.target && !todayQuests.claimedIds.includes(q.id);
    }).length;
  }, [state.dailyXpGoal, todayQuests]);

  const wordOfTheDay = useMemo(() => getWordOfTheDay(activeLanguage), [activeLanguage]);
  const isWotdSaved = useMemo(() => {
    const key = wordOfTheDay.word.trim().toLowerCase();
    return state.flashcards.some(
      (c) => c.language === wordOfTheDay.language && c.word.trim().toLowerCase() === key
    );
  }, [state.flashcards, wordOfTheDay.language, wordOfTheDay.word]);

  // Avoid flashing onboarding vs main shell before client localStorage hydration
  if (!hydrated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-white text-[#15263E]">
        <Mascot mood="happy" size={76} className="animate-orb-float" />
        <span className="font-display text-lg font-black tracking-tight text-[#14A8F0]">
          OpenLingo
        </span>
      </div>
    );
  }

  // First-Run Interactive Onboarding Flow (or when replayed from Settings)
  if (!state.onboardingComplete) {
    return (
      <OnboardingFlow
        initialLanguage={state.settings.preferredLanguage}
        initialDailyGoal={state.dailyXpGoal}
        soundEnabled={state.settings.soundEnabled}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
      />
    );
  }

  // Full-screen interactive Lesson Player (Path Lesson, Heart Practice, or Mistakes Review)
  if (screen.kind === 'lesson') {
    return (
      <>
        <LessonPlayer
          language={screen.language}
          unitTitle={screen.unitTitle}
          unitColor={screen.unitColor}
          lesson={screen.lesson}
          hearts={state.hearts}
          gems={state.gems}
          xpBoostActive={isXpBoostActive(state)}
          streakCount={state.streak.count}
          streakHistory={state.streakHistory}
          isHeartPractice={screen.isHeartPractice}
          isMistakeReview={screen.isMistakeReview}
          isLegendaryExam={screen.isLegendaryExam}
          isDailyChallenge={screen.isDailyChallenge}
          onLoseHeart={handleLoseHeart}
          onRecordMistake={(mistake) => handleRecordLessonMistake(screen.language, mistake)}
          onRefillHeartsWithGems={() => {
            handlePurchaseShopItem('heart_refill');
          }}
          onStartQuickPractice={() => handleStartQuickHeartPractice(screen.returnTab)}
          onComplete={(result) => handleCompleteLesson(screen, result)}
          onExit={() => setScreen({ kind: 'tab', tab: screen.returnTab })}
        />
        <KeyboardShortcutsModal
          open={shortcutsOpen}
          onClose={() => setShortcutsOpen(false)}
        />
      </>
    );
  }

  // Full-screen Live Voice & Camera Roleplay Call
  if (screen.kind === 'call') {
    return (
      <div className="studio-dark-stage min-h-screen">
        <LiveCallView
          config={screen.config}
          previewMode={screen.previewMode}
          soundEnabled={state.settings.soundEnabled}
          onVocabCaptured={handleVocabCaptured}
          onCorrectionRecorded={(corr) => handleLiveCallCorrection(screen.config.language, corr)}
          onLessonFinished={handleLessonFinished}
          onCancel={() => setScreen({ kind: 'tab', tab: 'speak' })}
        />
      </div>
    );
  }

  // End-of-Call Fluency Scorecard
  if (screen.kind === 'scorecard') {
    return (
      <div className="min-h-screen bg-white">
        <ScorecardView
          scorecard={screen.scorecard}
          streakCount={state.streak.count}
          sessionVocab={screen.sessionVocab}
          boosted={screen.boosted}
          onReviewFlashcards={() => {
            setPracticeSubTab('flashcards');
            setScreen({ kind: 'tab', tab: 'practice' });
          }}
          onBackToScenarios={() => setScreen({ kind: 'tab', tab: 'speak' })}
          onPracticeAgain={() => launchCall(screen.lastPreviewMode, screen.lastConfig)}
        />
      </div>
    );
  }

  const activeTab: AppTab = screen.tab;

  const practiceTabs: {
    id: PracticeSubTab;
    label: string;
    icon: React.ReactNode;
    badge?: React.ReactNode;
  }[] = [
    {
      id: 'drills',
      label: 'Drills',
      icon: <PracticeTargetIcon size={17} />,
      badge:
        activeMistakesCount > 0 ? (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF4B4B] px-1 text-[10px] font-black text-white">
            {activeMistakesCount}
          </span>
        ) : undefined,
    },
    {
      id: 'stories',
      label: 'Stories',
      icon: <BookOpen className="h-4 w-4" />,
    },
    {
      id: 'flashcards',
      label: 'Flashcards',
      icon: <Layers className="h-4 w-4" />,
      badge:
        dueFlashcardsCount > 0 ? (
          <span className="rounded-full bg-[#EAF7FF] px-1.5 py-0.5 text-[10px] font-black text-[#1189C4]">
            {dueFlashcardsCount}
          </span>
        ) : undefined,
    },
    {
      id: 'scripts',
      label: 'Scripts',
      icon: <Languages className="h-4 w-4" />,
      badge: scriptBadge ? (
        <span className="rounded-full border border-[#DFC2FF] bg-[#F6ECFF] px-1.5 py-0.5 text-[10px] font-black leading-none text-[#8B35C9]">
          {scriptBadge}
        </span>
      ) : undefined,
    },
    {
      id: 'library',
      label: 'Library',
      icon: <BookMarked className="h-4 w-4" />,
    },
  ];

  return (
    <>
      <AppShell
        activeTab={activeTab}
        state={state}
        configured={setupStatus?.configured ?? false}
        onSelectTab={(tab) => {
          playPopSound(state.settings.soundEnabled);
          if (tab !== 'practice') {
            setInitialStoryId(null);
          }
          if (tab === 'quests') {
            setQuestsSubTab('quests');
          }
          if (tab === 'profile') {
            setProfileSubTab('progress');
          }
          setScreen({ kind: 'tab', tab });
        }}
        onSelectLanguage={handleSelectLanguage}
        onClaimDailyQuest={handleClaimDailyQuest}
        onOpenShop={() => {
          playPopSound(state.settings.soundEnabled);
          setQuestsSubTab('shop');
          setScreen({ kind: 'tab', tab: 'quests' });
        }}
        onOpenProfileSetup={() => {
          playPopSound(state.settings.soundEnabled);
          setProfileSubTab('settings');
          setScreen({ kind: 'tab', tab: 'profile' });
        }}
        onOpenQuickPracticeHeart={() => handleStartQuickHeartPractice(activeTab)}
        onBuyHeartRefill={() => {
          handlePurchaseShopItem('heart_refill');
        }}
        onToggleSound={() =>
          handleUpdateSettings({ soundEnabled: !state.settings.soundEnabled })
        }
        onOpenShortcuts={() => {
          playPopSound(state.settings.soundEnabled);
          setShortcutsOpen(true);
        }}
        onSaveWordOfTheDay={handleSavePhrasebookCard}
      >
        {/* ==================== TAB 1: LEARN ==================== */}
        {activeTab === 'learn' && (
          <LearnPathView
            language={activeLanguage}
            state={state}
            onSelectLanguage={handleSelectLanguage}
            onSelectSection={handleSelectSection}
            onStartLesson={handleStartPathLesson}
            onStartLegendaryExam={handleStartLegendaryExam}
            onOpenStory={handleOpenStoryFromPath}
            onOpenCharacters={() => {
              playPopSound(state.settings.soundEnabled);
              setPracticeSubTab('scripts');
              setScreen({ kind: 'tab', tab: 'practice' });
            }}
            onClaimChest={handleClaimPathChest}
            onStartRoleplay={launchRoleplayForScenario}
            onOpenPlacementQuiz={() => {
              playPopSound(state.settings.soundEnabled);
              setPlacementQuizOpen(true);
            }}
            onStartUnitRoleplay={handleStartUnitRoleplay}
          />
        )}

        {/* ==================== TAB 2: SPEAK (LIVE AI TUTOR) ==================== */}
        {activeTab === 'speak' && (
          <LiveTutorHub
            selectedLanguage={activeLanguage}
            selectedLevel={state.settings.preferredLevel}
            selectedScenario={selectedScenario}
            customScenarioText={customScenarioText}
            aiMode={state.settings.aiMode}
            voiceGender={state.settings.voiceGender}
            soundEnabled={state.settings.soundEnabled}
            configured={setupStatus?.configured ?? false}
            completedScenarios={state.completedScenarios}
            onSelectLanguage={handleSelectLanguage}
            onSelectLevel={handleSelectLevel}
            onSelectVoiceGender={handleSelectVoiceGender}
            onSelectScenario={(scene) => {
              playPopSound(state.settings.soundEnabled);
              setSelectedScenario(scene);
            }}
            onChangeCustomScenario={setCustomScenarioText}
            onStartLiveLesson={() => launchCall(false)}
            onStartPreviewLesson={() => launchCall(true)}
            onOpenSetup={() => {
              playPopSound(state.settings.soundEnabled);
              setProfileSubTab('settings');
              setScreen({ kind: 'tab', tab: 'profile' });
            }}
          />
        )}

        {/* ==================== TAB 3: PRACTICE HUB (5 SEGMENTED MODES) ==================== */}
        {activeTab === 'practice' && (
          <div className="mx-auto max-w-4xl space-y-5">
            {/* Apple-Style Segmented Sub-Tab Bar */}
            <div
              role="tablist"
              aria-label="Practice modes"
              className="segmented-track flex scroll-px-3 items-center gap-1 overflow-x-auto pr-2 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pr-1"
            >
              {practiceTabs.map((item) => {
                const active = practiceSubTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      playPopSound(state.settings.soundEnabled);
                      if (item.id !== 'stories') {
                        setInitialStoryId(null);
                      }
                      setPracticeSubTab(item.id);
                    }}
                    className={`font-display flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs transition-all duration-150 active:scale-[0.98] sm:min-h-[40px] sm:px-2 ${
                      active
                        ? 'segmented-pill-active font-extrabold'
                        : 'font-bold text-[#5B6E87] hover:text-[#0F2744]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {item.badge}
                  </button>
                );
              })}
            </div>

            {practiceSubTab === 'drills' && (
              <PracticeHubView
                language={activeLanguage}
                state={state}
                onStartMistakeDrill={handleStartMistakeDrill}
                onResolveMistake={handleResolveMistake}
                onCompleteMatchBlitz={handleCompleteMatchBlitz}
                onStartDailyChallenge={handleStartDailyChallenge}
                dailyChallengeDoneToday={state.dailyChallengeDate === getTodayDateString()}
                onStartGrammarForge={handleStartGrammarForge}
              />
            )}

            {practiceSubTab === 'stories' && (
              <StoriesView
                language={activeLanguage}
                initialStoryId={initialStoryId}
                state={state}
                onClearInitialStory={() => setInitialStoryId(null)}
                onCompleteStory={handleCompleteStory}
                onSaveStoryVocab={handleSaveStoryVocab}
              />
            )}

            {practiceSubTab === 'flashcards' && (
              <FlashcardsView
                state={state}
                soundEnabled={state.settings.soundEnabled}
                onReviewCard={handleReviewCard}
                onLoadStarterDeck={handleLoadStarterDeck}
                onGoToLearn={() => setScreen({ kind: 'tab', tab: 'learn' })}
                onOpenAudioMode={() => handleOpenAudioMode('flashcards')}
              />
            )}

            {practiceSubTab === 'scripts' && (
              <CharactersView
                language={activeLanguage}
                state={state}
                onSelectLanguage={handleSelectLanguage}
                onCompleteScriptPractice={handleCompleteScriptPractice}
              />
            )}

            {practiceSubTab === 'library' && (
              <div className="space-y-4">
                <div className="px-1">
                  <h1 className="font-display text-xl font-black tracking-tight text-[#15263E]">
                    {activeLangMeta.name} Study Library
                  </h1>
                  <p className="text-xs font-medium text-[#52657E]">
                    Instant searchable reference guides, dictionary, and hands-free audio playlists.
                  </p>
                </div>

                {/* Clean 3-Card Reference Launchpad */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Card 1: Searchable Phrasebook */}
                  <button
                    type="button"
                    onClick={() => {
                      playPopSound(state.settings.soundEnabled);
                      setPhrasebookOpen(true);
                    }}
                    className="card-tactile-interactive flex flex-col justify-between gap-4 bg-white p-5 text-left sm:p-6"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#BAE6FD] bg-[#E5F6FF] text-[#0284C7]">
                          <BookMarked className="h-5 w-5" />
                        </span>
                        <span className="rounded-full bg-[#E5F6FF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0284C7]">
                          1,536 Words · 1,152 Sentences
                        </span>
                      </div>
                      <div>
                        <h2 className="font-display text-lg font-black text-[#15263E]">
                          Searchable Phrasebook
                        </h2>
                        <p className="mt-1 text-xs font-medium leading-relaxed text-[#52657E]">
                          Look up any word or real sentence across all 8 languages, listen at normal or slow speed, and save straight to Flashcards.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wide text-[#0284C7]">
                      <span>Open Phrasebook</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  {/* Card 2: Grammar Library */}
                  <button
                    type="button"
                    onClick={() => {
                      playPopSound(state.settings.soundEnabled);
                      setGrammarAtlasOpen(true);
                    }}
                    className="card-tactile-interactive flex flex-col justify-between gap-4 bg-white p-5 text-left sm:p-6"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#DDD6FE] bg-[#F3EEFF] text-[#6D28D9]">
                          <GraduationCap className="h-5 w-5" />
                        </span>
                        <span className="rounded-full bg-[#F3EEFF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#6D28D9]">
                          192 Guides · 8 Languages
                        </span>
                      </div>
                      <div>
                        <h2 className="font-display text-lg font-black text-[#15263E]">
                          Grammar Library
                        </h2>
                        <p className="mt-1 text-xs font-medium leading-relaxed text-[#52657E]">
                          Browse all 24 plain-English unit guides per language with clean pattern tables, tips, and tap-to-hear examples.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wide text-[#6D28D9]">
                      <span>Open Grammar Library</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  {/* Card 3: Hands-Free Audio Mode (full width across 2 cols on md+) */}
                  <button
                    type="button"
                    onClick={() => handleOpenAudioMode(1)}
                    className="card-tactile-interactive flex flex-col justify-between gap-4 bg-white p-5 text-left sm:p-6 md:col-span-2 md:flex-row md:items-center"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FDE68A] bg-[#FFF8DC] text-[#D97706]">
                        <Headphones className="h-6 w-6" />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-lg font-black text-[#15263E]">
                            Hands-Free Audio Mode
                          </h2>
                          <span className="rounded-full bg-[#FFF8DC] px-2.5 py-0.5 text-[11px] font-extrabold text-[#9A5B00]">
                            Listen &amp; Repeat Playlists
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-medium leading-relaxed text-[#52657E]">
                          Play any unit or your saved flashcards like a podcast — hear English, pause to speak aloud, then hear crisp native audio.
                        </p>
                      </div>
                    </div>
                    <span className="btn-gold inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs uppercase tracking-wider">
                      <Headphones className="h-4 w-4" />
                      <span>Start Listening</span>
                    </span>
                  </button>
                </div>

                {/* Mobile/Tablet Word of the Day Card (xl+ lives in Right Rail) */}
                <section className="card-tactile bg-gradient-to-br from-white via-[#FBFDFF] to-[#FFFBEB] p-4 sm:p-5 xl:hidden">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8E1] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#B45309] ring-1 ring-[#FDE68A]">
                      <Sparkles className="h-3 w-3 text-[#FF9600]" />
                      Word of the Day
                    </span>
                    <span className="text-[11px] font-bold text-[#5B6E87]">
                      Unit {wordOfTheDay.unitNumber}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-display text-lg font-black text-[#0F2744]">
                          {wordOfTheDay.word}
                        </span>
                        {wordOfTheDay.romanization && (
                          <span className="text-xs font-bold text-[#0284C7]">
                            /{wordOfTheDay.romanization}/
                          </span>
                        )}
                        <span className="text-xs font-extrabold text-[#0284C7]">
                          · {wordOfTheDay.translation}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[#5B6E87]">
                        &ldquo;{wordOfTheDay.example}&rdquo;
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakPhrase(wordOfTheDay.word, wordOfTheDay.language, false)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#BAE6FD] bg-[#E8F6FF] text-[#0284C7] transition hover:bg-[#D7F0FF]"
                        aria-label={`Listen to ${wordOfTheDay.word}`}
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => speakPhrase(wordOfTheDay.word, wordOfTheDay.language, true)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4EDF7] bg-[#F7FAFE] text-[#5B6E87] transition hover:bg-white hover:text-[#0F2744]"
                        aria-label={`Listen slowly to ${wordOfTheDay.word}`}
                      >
                        <Turtle className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={isWotdSaved}
                        onClick={() => {
                          playCorrectSound(state.settings.soundEnabled);
                          handleSavePhrasebookCard({
                            word: wordOfTheDay.word,
                            translation: wordOfTheDay.translation,
                            pronunciation: wordOfTheDay.romanization,
                            example: wordOfTheDay.example,
                            language: wordOfTheDay.language,
                          });
                        }}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition ${
                          isWotdSaved
                            ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                            : 'border-[#BAE6FD] bg-white text-[#0284C7] hover:bg-[#E8F6FF]'
                        }`}
                      >
                        {isWotdSaved ? (
                          <>
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                            <span>Saved ✓</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-3.5 w-3.5" />
                            <span>+ Save Card</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 4: QUESTS (QUESTS & LEAGUE + GEM SHOP) ==================== */}
        {activeTab === 'quests' && (
          <div className="mx-auto max-w-3xl space-y-5">
            {/* Apple-Style 2-Pill Top Switcher */}
            <div
              role="tablist"
              aria-label="Quests and Gem Shop"
              className="segmented-track grid grid-cols-2 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={questsSubTab === 'quests'}
                onClick={() => {
                  playPopSound(state.settings.soundEnabled);
                  setQuestsSubTab('quests');
                }}
                className={`font-display flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs transition-all duration-150 active:scale-[0.98] sm:text-sm ${
                  questsSubTab === 'quests'
                    ? 'segmented-pill-active font-extrabold'
                    : 'font-bold text-[#52657E] hover:text-[#15263E]'
                }`}
              >
                <QuestsTrophyIcon size={18} />
                <span>Quests &amp; League</span>
                {claimableQuestsCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF9600] px-1.5 text-[10px] font-extrabold text-white">
                    {claimableQuestsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={questsSubTab === 'shop'}
                onClick={() => {
                  playPopSound(state.settings.soundEnabled);
                  setQuestsSubTab('shop');
                }}
                className={`font-display flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs transition-all duration-150 active:scale-[0.98] sm:text-sm ${
                  questsSubTab === 'shop'
                    ? 'segmented-pill-active font-extrabold'
                    : 'font-bold text-[#52657E] hover:text-[#15263E]'
                }`}
              >
                <ChestIcon size={18} />
                <span>Gem Shop</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F6FF] px-2 py-0.5 text-[11px] font-extrabold text-[#0284C7]">
                  <GemIcon size={13} />
                  {state.gems}
                </span>
              </button>
            </div>

            {questsSubTab === 'quests' ? (
              <QuestsLeagueView
                state={state}
                onClaimDailyQuest={handleClaimDailyQuest}
                onGoToLearn={() => setScreen({ kind: 'tab', tab: 'learn' })}
                onGoToTutor={() => setScreen({ kind: 'tab', tab: 'speak' })}
              />
            ) : (
              <ShopView
                state={state}
                onPurchaseItem={handlePurchaseShopItem}
                onOpenQuickPracticeHeart={() => handleStartQuickHeartPractice('quests')}
              />
            )}
          </div>
        )}

        {/* ==================== TAB 5: PROFILE (MY PROGRESS + SETTINGS & LIVEKIT SETUP) ==================== */}
        {activeTab === 'profile' && (
          <ProfileHubView
            subTab={profileSubTab}
            onChangeSubTab={setProfileSubTab}
            state={state}
            setupStatus={setupStatus}
            loadingStatus={loadingStatus}
            onRefreshStatus={refreshSetupStatus}
            onSelectLanguage={handleSelectLanguage}
            onUpdateSettings={handleUpdateSettings}
            onUpdateDailyXpGoal={handleUpdateDailyXpGoal}
            onReplayOnboarding={handleReplayOnboarding}
            onImportState={handleImportState}
            onResetProgress={handleResetProgress}
            onStartPreview={() => launchCall(true)}
            onGoToLearn={() => setScreen({ kind: 'tab', tab: 'learn' })}
          />
        )}
      </AppShell>

      <PhrasebookModal
        open={phrasebookOpen}
        initialLanguage={activeLanguage}
        state={state}
        onClose={() => setPhrasebookOpen(false)}
        onSaveFlashcard={handleSavePhrasebookCard}
      />

      <GrammarAtlasModal
        isOpen={grammarAtlasOpen}
        language={activeLanguage}
        onSelectLanguage={handleSelectLanguage}
        onClose={() => setGrammarAtlasOpen(false)}
      />

      <PlacementQuizModal
        isOpen={placementQuizOpen}
        language={activeLanguage}
        soundEnabled={state.settings.soundEnabled}
        onApplyPlacement={handleApplyPlacement}
        onClose={() => setPlacementQuizOpen(false)}
      />

      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <AudioImmersionModal
        open={audioModalOpen}
        language={activeLanguage}
        flashcards={state.flashcards}
        initialDeck={audioModalDeck}
        soundEnabled={state.settings.soundEnabled}
        onClose={() => setAudioModalOpen(false)}
      />
    </>
  );
}
