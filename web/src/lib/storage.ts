import {
  type CompletedScenario,
  type DailyQuestsState,
  type FinishLessonPayload,
  type FlashcardItem,
  LANGUAGES,
  type LanguageCode,
  type LearningGoalReason,
  type LevelId,
  LOCAL_STORAGE_KEY,
  type OpenLingoSettings,
  type OpenLingoState,
  STARTER_FLASHCARDS,
  type VocabXpPayload,
  type VoiceGender,
} from './contract';
import type { CourseSectionId, MistakeRecord, TaughtVocabItem } from './course-types';

export const MAX_HEARTS = 5;

export interface DailyQuestDefinition {
  id: 'daily_xp' | 'daily_lesson' | 'daily_call';
  title: string;
  subtitle: string;
  target: number;
  gemsReward: number;
  getCurrent: (q: DailyQuestsState) => number;
}

export const DAILY_XP_GOAL_OPTIONS = [30, 50, 100, 150] as const;

export function getDailyQuestDefs(dailyXpGoal = 50): DailyQuestDefinition[] {
  const safeGoal =
    typeof dailyXpGoal === 'number' && Number.isFinite(dailyXpGoal) && dailyXpGoal >= 10
      ? Math.round(dailyXpGoal)
      : 50;
  return [
    {
      id: 'daily_xp',
      title: `Earn ${safeGoal} XP`,
      subtitle: 'Path lessons, flashcards, or live calls',
      target: safeGoal,
      gemsReward: safeGoal >= 100 ? 25 : 15,
      getCurrent: (q) => q.xpEarnedToday,
    },
    {
      id: 'daily_lesson',
      title: 'Complete 1 Path Lesson',
      subtitle: 'Finish any lesson along your learning path',
      target: 1,
      gemsReward: 25,
      getCurrent: (q) => q.lessonsToday,
    },
    {
      id: 'daily_call',
      title: 'Do 1 Voice Roleplay',
      subtitle: 'Chat with your live AI tutor',
      target: 1,
      gemsReward: 35,
      getCurrent: (q) => q.callsToday,
    },
  ];
}

export const DAILY_QUEST_DEFS: DailyQuestDefinition[] = getDailyQuestDefs(50);

export interface LeagueTier {
  id: 'bronze' | 'silver' | 'gold' | 'emerald' | 'diamond';
  name: string;
  minXp: number;
  color: string;
  bg: string;
  border: string;
}

export const LEAGUE_TIERS: LeagueTier[] = [
  { id: 'bronze', name: 'Bronze League', minXp: 0, color: '#B4690E', bg: '#FFF4E5', border: '#F5CBA7' },
  { id: 'silver', name: 'Silver League', minXp: 150, color: '#5A6775', bg: '#F2F5F8', border: '#CBD5E1' },
  { id: 'gold', name: 'Gold League', minXp: 350, color: '#B78103', bg: '#FFF9DC', border: '#FFE27A' },
  { id: 'emerald', name: 'Emerald League', minXp: 650, color: '#15803D', bg: '#D9FBE8', border: '#86EFAC' },
  { id: 'diamond', name: 'Diamond League', minXp: 1100, color: '#1189C4', bg: '#EAF7FF', border: '#99DDFF' },
];

export function getLeagueTier(leagueXp: number): LeagueTier {
  let active = LEAGUE_TIERS[0];
  for (const tier of LEAGUE_TIERS) {
    if (leagueXp >= tier.minXp) active = tier;
  }
  return active;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  badgeColor: string;
  icon: 'flame' | 'star' | 'mic' | 'book' | 'gem' | 'globe' | 'zap' | 'crown';
  getProgress: (state: OpenLingoState) => { current: number; target: number };
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_lesson',
    title: 'First Steps',
    description: 'Complete your first path lesson',
    badgeColor: '#18A4E8',
    icon: 'star',
    getProgress: (s) => ({ current: Object.keys(s.completedNodes).length, target: 1 }),
  },
  {
    id: 'wildfire_3',
    title: 'Wildfire Streak',
    description: 'Reach a 3-day learning streak',
    badgeColor: '#FF9600',
    icon: 'flame',
    getProgress: (s) => ({ current: s.streak.count, target: 3 }),
  },
  {
    id: 'voice_pioneer',
    title: 'Voice Pioneer',
    description: 'Finish a live AI voice roleplay',
    badgeColor: '#1CB0F6',
    icon: 'mic',
    getProgress: (s) => ({ current: s.completedScenarios.length, target: 1 }),
  },
  {
    id: 'vocab_collector',
    title: 'Word Collector',
    description: 'Save 10 vocabulary flashcards',
    badgeColor: '#CE82FF',
    icon: 'book',
    getProgress: (s) => ({ current: s.flashcards.length, target: 10 }),
  },
  {
    id: 'xp_hunter',
    title: 'XP Sprinter',
    description: 'Earn 250 total XP across OpenLingo',
    badgeColor: '#FFC800',
    icon: 'zap',
    getProgress: (s) => ({ current: s.totalXp, target: 250 }),
  },
  {
    id: 'treasure_seeker',
    title: 'Chest Hunter',
    description: 'Open 2 treasure chests along the path',
    badgeColor: '#1CB0F6',
    icon: 'gem',
    getProgress: (s) => ({ current: s.claimedChests.length, target: 2 }),
  },
  {
    id: 'polyglot_curious',
    title: 'Polyglot Spirit',
    description: 'Earn XP in 2 different languages',
    badgeColor: '#06B6D4',
    icon: 'globe',
    getProgress: (s) => ({
      current: Object.values(s.courseXp).filter((v) => (v ?? 0) > 0).length,
      target: 2,
    }),
  },
  {
    id: 'unit_champion',
    title: 'Unit Champion',
    description: 'Complete 10 path lessons (a full unit)',
    badgeColor: '#FF4B4B',
    icon: 'crown',
    getProgress: (s) => ({ current: Object.keys(s.completedNodes).length, target: 10 }),
  },
  {
    id: 'story_lover',
    title: 'Story Lover',
    description: 'Complete 2 interactive stories',
    badgeColor: '#CE82FF',
    icon: 'book',
    getProgress: (s) => ({ current: s.completedStories.length, target: 2 }),
  },
  {
    id: 'mistake_crusher',
    title: 'Mistake Crusher',
    description: 'Master 3 mistakes or finish a speed blitz',
    badgeColor: '#FF4B4B',
    icon: 'zap',
    getProgress: (s) => ({
      current: Math.max(s.resolvedMistakesCount ?? 0, s.matchBestScore > 0 ? 3 : 0),
      target: 3,
    }),
  },
];

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLast7DaysMeta(): { dateStr: string; dayShort: string; isToday: boolean }[] {
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayStr = getTodayDateString();
  const result: { dateStr: string; dayShort: string; isToday: boolean }[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${day}`;
    result.push({
      dateStr,
      dayShort: labels[d.getDay()],
      isToday: dateStr === todayStr,
    });
  }
  return result;
}

export function isXpBoostActive(state: OpenLingoState, now = Date.now()): boolean {
  return typeof state.xpBoostUntil === 'number' && state.xpBoostUntil > now;
}

export function getXpMultiplier(state: OpenLingoState, now = Date.now()): number {
  return isXpBoostActive(state, now) ? 2 : 1;
}

function defaultDailyQuests(): DailyQuestsState {
  return {
    date: getTodayDateString(),
    xpEarnedToday: 0,
    lessonsToday: 0,
    callsToday: 0,
    claimedIds: [],
  };
}

export function ensureTodayQuests(quests: DailyQuestsState | undefined): DailyQuestsState {
  const today = getTodayDateString();
  if (!quests || quests.date !== today) {
    return defaultDailyQuests();
  }
  return {
    date: today,
    xpEarnedToday: Number(quests.xpEarnedToday) || 0,
    lessonsToday: Number(quests.lessonsToday) || 0,
    callsToday: Number(quests.callsToday) || 0,
    claimedIds: Array.isArray(quests.claimedIds) ? quests.claimedIds : [],
  };
}

export function getDefaultState(): OpenLingoState {
  return {
    streak: {
      count: 0,
      lastActiveDate: '',
    },
    streakHistory: [],
    streakFreezes: 1,
    hearts: MAX_HEARTS,
    gems: 120,
    xpBoostUntil: null,
    totalXp: 0,
    leagueXp: 0,
    courseXp: {},
    dailyXpHistory: {},
    completedNodes: {},
    legendaryUnits: [],
    claimedChests: [],
    dailyQuests: defaultDailyQuests(),
    unlockedAchievements: [],
    completedScenarios: [],
    flashcards: [],
    mistakes: [],
    completedStories: [],
    scriptMastery: {},
    matchBestScore: 0,
    activeSectionByLang: {},
    resolvedMistakesCount: 0,
    dailyChallengeDate: null,
    dailyChallengesWon: 0,
    onboardingComplete: false,
    dailyXpGoal: 50,
    settings: {
      aiMode: 'inference',
      soundEnabled: true,
      preferredLanguage: 'es',
      preferredLevel: 'travel',
      voiceGender: 'female',
      userName: 'Learner',
    },
  };
}

const VALID_LANGUAGE_CODES = new Set<LanguageCode>(LANGUAGES.map((l) => l.code));
const VALID_LEVEL_IDS = new Set<LevelId>(['absolute_beginner', 'travel', 'conversational', 'fluent']);
const VALID_SECTION_IDS = new Set<CourseSectionId>(['foundations', 'everyday', 'conversation', 'fluency']);

function sanitizePositiveNumberMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof key === 'string' && key.length > 0 && typeof val === 'number' && Number.isFinite(val) && val > 0) {
      out[key] = Math.round(val);
    }
  }
  return out;
}

function sanitizeFlashcards(raw: unknown, fallbackLang: LanguageCode): FlashcardItem[] {
  if (!Array.isArray(raw)) return [];
  const out: FlashcardItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.word !== 'string' || rec.word.trim().length === 0) continue;
    const lang =
      typeof rec.language === 'string' && VALID_LANGUAGE_CODES.has(rec.language as LanguageCode)
        ? (rec.language as LanguageCode)
        : fallbackLang;
    const card: FlashcardItem = {
      id:
        typeof rec.id === 'string' && rec.id.trim().length > 0
          ? rec.id
          : `vocab-sanitized-${i}-${rec.word.trim().toLowerCase().slice(0, 16)}`,
      word: rec.word.trim(),
      translation: typeof rec.translation === 'string' ? rec.translation : '',
      pronunciation: typeof rec.pronunciation === 'string' ? rec.pronunciation : '',
      example: typeof rec.example === 'string' ? rec.example : '',
      language: lang,
      mastery:
        typeof rec.mastery === 'number' && Number.isFinite(rec.mastery)
          ? Math.max(0, Math.min(5, Math.round(rec.mastery)))
          : 0,
      nextReviewAt:
        typeof rec.nextReviewAt === 'number' && Number.isFinite(rec.nextReviewAt)
          ? rec.nextReviewAt
          : Date.now(),
      fromVision: Boolean(rec.fromVision),
    };
    if (typeof rec.easeFactor === 'number' && Number.isFinite(rec.easeFactor)) {
      card.easeFactor = Math.max(1.3, Math.min(2.8, rec.easeFactor));
    }
    if (typeof rec.repetitions === 'number' && Number.isFinite(rec.repetitions)) {
      card.repetitions = Math.max(0, Math.round(rec.repetitions));
    }
    if (typeof rec.intervalDays === 'number' && Number.isFinite(rec.intervalDays)) {
      card.intervalDays = Math.max(0, Math.round(rec.intervalDays));
    }
    out.push(card);
  }
  return out;
}

function sanitizeMistakes(raw: unknown, fallbackLang: LanguageCode): MistakeRecord[] {
  if (!Array.isArray(raw)) return [];
  const validSources = new Set<MistakeRecord['source']>(['lesson', 'live_call', 'story']);
  const out: MistakeRecord[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.correctAnswer !== 'string' || rec.correctAnswer.trim().length === 0) continue;
    const lang =
      typeof rec.language === 'string' && VALID_LANGUAGE_CODES.has(rec.language as LanguageCode)
        ? (rec.language as LanguageCode)
        : fallbackLang;
    const source =
      typeof rec.source === 'string' && validSources.has(rec.source as MistakeRecord['source'])
        ? (rec.source as MistakeRecord['source'])
        : 'lesson';
    out.push({
      id:
        typeof rec.id === 'string' && rec.id.trim().length > 0
          ? rec.id
          : `mistake-sanitized-${i}`,
      language: lang,
      source,
      prompt: typeof rec.prompt === 'string' ? rec.prompt : '',
      userAnswer: typeof rec.userAnswer === 'string' ? rec.userAnswer : undefined,
      correctAnswer: rec.correctAnswer.trim(),
      explanation: typeof rec.explanation === 'string' ? rec.explanation : '',
      romanization: typeof rec.romanization === 'string' ? rec.romanization : undefined,
      createdAt:
        typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt)
          ? rec.createdAt
          : Date.now(),
      resolvedCount:
        typeof rec.resolvedCount === 'number' && Number.isFinite(rec.resolvedCount)
          ? Math.max(0, Math.round(rec.resolvedCount))
          : 0,
    });
  }
  return out.slice(0, 40);
}

function sanitizeCompletedScenarios(raw: unknown, fallbackLang: LanguageCode): CompletedScenario[] {
  if (!Array.isArray(raw)) return [];
  const out: CompletedScenario[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.scenarioId !== 'string' || rec.scenarioId.trim().length === 0) continue;
    const language =
      typeof rec.language === 'string' && VALID_LANGUAGE_CODES.has(rec.language as LanguageCode)
        ? (rec.language as LanguageCode)
        : fallbackLang;
    const level =
      typeof rec.level === 'string' && VALID_LEVEL_IDS.has(rec.level as LevelId)
        ? (rec.level as LevelId)
        : 'travel';
    out.push({
      scenarioId: rec.scenarioId as CompletedScenario['scenarioId'],
      language,
      level,
      score:
        typeof rec.score === 'number' && Number.isFinite(rec.score)
          ? Math.max(0, Math.min(100, Math.round(rec.score)))
          : 0,
      completedAt:
        typeof rec.completedAt === 'string' ? rec.completedAt : new Date().toISOString(),
    });
  }
  return out.slice(0, 100);
}

export function sanitizeOpenLingoState(parsed: Partial<OpenLingoState>): OpenLingoState {
  const defaults = getDefaultState();
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return defaults;
  }

  const rawSettings: Partial<OpenLingoSettings> =
    parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
      ? parsed.settings
      : {};
  const preferredLanguage =
    typeof rawSettings.preferredLanguage === 'string' &&
    VALID_LANGUAGE_CODES.has(rawSettings.preferredLanguage as LanguageCode)
      ? (rawSettings.preferredLanguage as LanguageCode)
      : defaults.settings.preferredLanguage;
  const preferredLevel =
    typeof rawSettings.preferredLevel === 'string' &&
    VALID_LEVEL_IDS.has(rawSettings.preferredLevel as LevelId)
      ? (rawSettings.preferredLevel as LevelId)
      : defaults.settings.preferredLevel;
  const aiMode =
    rawSettings.aiMode === 'gemini_live' || rawSettings.aiMode === 'inference'
      ? rawSettings.aiMode
      : defaults.settings.aiMode;
  const voiceGender: VoiceGender =
    rawSettings.voiceGender === 'male' || rawSettings.voiceGender === 'female'
      ? rawSettings.voiceGender
      : defaults.settings.voiceGender;

  const rawStreak =
    parsed.streak && typeof parsed.streak === 'object' && !Array.isArray(parsed.streak)
      ? parsed.streak
      : undefined;
  const streak = {
    count:
      typeof rawStreak?.count === 'number' && Number.isFinite(rawStreak.count)
        ? Math.max(0, Math.round(rawStreak.count))
        : defaults.streak.count,
    lastActiveDate:
      typeof rawStreak?.lastActiveDate === 'string'
        ? rawStreak.lastActiveDate
        : defaults.streak.lastActiveDate,
  };

  const streakHistory = Array.isArray(parsed.streakHistory)
    ? parsed.streakHistory.filter((d): d is string => typeof d === 'string').slice(-14)
    : streak.lastActiveDate
      ? [streak.lastActiveDate]
      : [];

  const totalXp =
    typeof parsed.totalXp === 'number' && Number.isFinite(parsed.totalXp)
      ? Math.max(0, Math.round(parsed.totalXp))
      : defaults.totalXp;
  const completedNodes = sanitizePositiveNumberMap(parsed.completedNodes);
  const completedStories = Array.isArray(parsed.completedStories)
    ? parsed.completedStories.filter((id): id is string => typeof id === 'string')
    : defaults.completedStories;
  const legendaryUnits = Array.isArray(parsed.legendaryUnits)
    ? Array.from(new Set(parsed.legendaryUnits.filter((id): id is string => typeof id === 'string')))
    : defaults.legendaryUnits;
  const completedScenarios = sanitizeCompletedScenarios(parsed.completedScenarios, preferredLanguage);
  const flashcards = sanitizeFlashcards(parsed.flashcards, preferredLanguage);
  const mistakes = sanitizeMistakes(parsed.mistakes, preferredLanguage);

  const courseXp: Partial<Record<LanguageCode, number>> = {};
  if (parsed.courseXp && typeof parsed.courseXp === 'object' && !Array.isArray(parsed.courseXp)) {
    for (const [langKey, xpVal] of Object.entries(parsed.courseXp)) {
      if (
        VALID_LANGUAGE_CODES.has(langKey as LanguageCode) &&
        typeof xpVal === 'number' &&
        Number.isFinite(xpVal) &&
        xpVal >= 0
      ) {
        courseXp[langKey as LanguageCode] = Math.round(xpVal);
      }
    }
  }

  const activeSectionByLang: Partial<Record<LanguageCode, CourseSectionId>> = {};
  if (
    parsed.activeSectionByLang &&
    typeof parsed.activeSectionByLang === 'object' &&
    !Array.isArray(parsed.activeSectionByLang)
  ) {
    for (const [langKey, secVal] of Object.entries(parsed.activeSectionByLang)) {
      if (
        VALID_LANGUAGE_CODES.has(langKey as LanguageCode) &&
        typeof secVal === 'string' &&
        VALID_SECTION_IDS.has(secVal as CourseSectionId)
      ) {
        activeSectionByLang[langKey as LanguageCode] = secVal as CourseSectionId;
      }
    }
  }

  const hasExistingProgress =
    totalXp > 0 ||
    Object.keys(completedNodes).length > 0 ||
    completedStories.length > 0 ||
    completedScenarios.length > 0;

  const onboardingComplete =
    typeof parsed.onboardingComplete === 'boolean'
      ? parsed.onboardingComplete
      : hasExistingProgress;

  const validGoalReasons: LearningGoalReason[] = [
    'travel',
    'career',
    'family',
    'culture',
    'fun',
  ];
  const learningGoalReason =
    typeof parsed.learningGoalReason === 'string' &&
    validGoalReasons.includes(parsed.learningGoalReason as LearningGoalReason)
      ? (parsed.learningGoalReason as LearningGoalReason)
      : undefined;

  const dailyXpGoal =
    typeof parsed.dailyXpGoal === 'number' &&
    Number.isFinite(parsed.dailyXpGoal) &&
    parsed.dailyXpGoal >= 10
      ? Math.round(parsed.dailyXpGoal)
      : defaults.dailyXpGoal;

  const todayQuests = ensureTodayQuests(parsed.dailyQuests);
  const rawDailyXpHistory: Record<string, number> = {};
  if (parsed.dailyXpHistory && typeof parsed.dailyXpHistory === 'object' && !Array.isArray(parsed.dailyXpHistory)) {
    const entries = Object.entries(parsed.dailyXpHistory)
      .filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-30);
    for (const [k, v] of entries) {
      rawDailyXpHistory[k] = Math.round(v);
    }
  }
  const todayKey = getTodayDateString();
  if (todayQuests.xpEarnedToday > 0 && (rawDailyXpHistory[todayKey] ?? 0) < todayQuests.xpEarnedToday) {
    rawDailyXpHistory[todayKey] = todayQuests.xpEarnedToday;
  }

  return {
    streak,
    streakHistory,
    streakFreezes:
      typeof parsed.streakFreezes === 'number' && Number.isFinite(parsed.streakFreezes)
        ? Math.max(0, Math.min(2, Math.round(parsed.streakFreezes)))
        : defaults.streakFreezes,
    hearts:
      typeof parsed.hearts === 'number' && Number.isFinite(parsed.hearts)
        ? Math.max(0, Math.min(MAX_HEARTS, Math.round(parsed.hearts)))
        : defaults.hearts,
    gems:
      typeof parsed.gems === 'number' && Number.isFinite(parsed.gems)
        ? Math.max(0, Math.round(parsed.gems))
        : defaults.gems,
    xpBoostUntil:
      typeof parsed.xpBoostUntil === 'number' && Number.isFinite(parsed.xpBoostUntil)
        ? parsed.xpBoostUntil
        : defaults.xpBoostUntil,
    totalXp,
    leagueXp:
      typeof parsed.leagueXp === 'number' && Number.isFinite(parsed.leagueXp)
        ? Math.max(0, Math.round(parsed.leagueXp))
        : totalXp,
    courseXp,
    dailyXpHistory: rawDailyXpHistory,
    completedNodes,
    legendaryUnits,
    claimedChests: Array.isArray(parsed.claimedChests)
      ? parsed.claimedChests.filter((id): id is string => typeof id === 'string')
      : defaults.claimedChests,
    dailyQuests: todayQuests,
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
      ? parsed.unlockedAchievements.filter((id): id is string => typeof id === 'string')
      : defaults.unlockedAchievements,
    completedScenarios,
    flashcards,
    mistakes,
    completedStories,
    scriptMastery: sanitizePositiveNumberMap(parsed.scriptMastery),
    matchBestScore:
      typeof parsed.matchBestScore === 'number' && Number.isFinite(parsed.matchBestScore)
        ? Math.max(0, Math.round(parsed.matchBestScore))
        : defaults.matchBestScore,
    activeSectionByLang,
    resolvedMistakesCount:
      typeof parsed.resolvedMistakesCount === 'number' && Number.isFinite(parsed.resolvedMistakesCount)
        ? Math.max(0, Math.round(parsed.resolvedMistakesCount))
        : defaults.resolvedMistakesCount,
    dailyChallengeDate:
      typeof parsed.dailyChallengeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dailyChallengeDate)
        ? parsed.dailyChallengeDate
        : defaults.dailyChallengeDate,
    dailyChallengesWon:
      typeof parsed.dailyChallengesWon === 'number' && Number.isFinite(parsed.dailyChallengesWon)
        ? Math.max(0, Math.round(parsed.dailyChallengesWon))
        : defaults.dailyChallengesWon,
    onboardingComplete,
    learningGoalReason,
    dailyXpGoal,
    settings: {
      ...defaults.settings,
      aiMode,
      soundEnabled:
        typeof rawSettings.soundEnabled === 'boolean'
          ? rawSettings.soundEnabled
          : defaults.settings.soundEnabled,
      preferredLanguage,
      preferredLevel,
      voiceGender,
      userName:
        typeof rawSettings.userName === 'string'
          ? rawSettings.userName.slice(0, 40)
          : defaults.settings.userName,
    },
  };
}

export function loadOpenLingoState(): OpenLingoState {
  if (typeof window === 'undefined') {
    return getDefaultState();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<OpenLingoState>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return getDefaultState();
    }
    return sanitizeOpenLingoState(parsed);
  } catch {
    return getDefaultState();
  }
}

export function saveOpenLingoState(state: OpenLingoState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private-mode write errors
  }
}

export function touchDailyStreak(streak: OpenLingoState['streak']): OpenLingoState['streak'] {
  const today = getTodayDateString();
  if (streak.lastActiveDate === today) {
    return {
      count: Math.max(1, streak.count),
      lastActiveDate: today,
    };
  }
  const yesterday = getYesterdayDateString();
  if (streak.lastActiveDate === yesterday) {
    return {
      count: streak.count + 1,
      lastActiveDate: today,
    };
  }
  return {
    count: 1,
    lastActiveDate: today,
  };
}

function appendTodayToHistory(history: string[]): string[] {
  const today = getTodayDateString();
  if (history.includes(today)) return history;
  return [...history, today].slice(-14);
}

function addTodayXpHistory(
  history: Record<string, number> | undefined,
  xpGain: number
): Record<string, number> {
  const base = history ? { ...history } : {};
  if (xpGain <= 0) return base;
  const today = getTodayDateString();
  base[today] = (base[today] ?? 0) + xpGain;
  const keys = Object.keys(base).sort();
  if (keys.length > 30) {
    const trimmed: Record<string, number> = {};
    for (const k of keys.slice(-30)) {
      trimmed[k] = base[k];
    }
    return trimmed;
  }
  return base;
}

export function getWordsLearnedCount(state: OpenLingoState): number {
  const completedCount = Object.keys(state.completedNodes).filter(
    (id) => !id.startsWith('__')
  ).length;
  // 8 curated words per 10-lesson unit => 192 words across 240 lessons per language
  const lessonWordEstimate = Math.round((completedCount * 4) / 5);
  const uniqueCards = new Set(
    state.flashcards.map((c) => `${c.language}::${c.word.trim().toLowerCase()}`)
  ).size;
  return Math.max(lessonWordEstimate, uniqueCards);
}

export function savePhrasebookCardInState(
  state: OpenLingoState,
  item: {
    word: string;
    translation: string;
    pronunciation: string;
    example: string;
    language: LanguageCode;
  }
): OpenLingoState {
  const flashcards = mergeVocabCards(state.flashcards, [
    {
      word: item.word,
      translation: item.translation,
      pronunciation: item.pronunciation,
      example: item.example,
      language: item.language,
      fromVision: false,
    },
  ]);
  return evaluateUnlockedAchievements({
    ...state,
    flashcards,
  });
}

function evaluateUnlockedAchievements(state: OpenLingoState): OpenLingoState {
  const existing = new Set(state.unlockedAchievements);
  for (const ach of ACHIEVEMENTS) {
    const { current, target } = ach.getProgress(state);
    if (current >= target) {
      existing.add(ach.id);
    }
  }
  return {
    ...state,
    unlockedAchievements: Array.from(existing),
  };
}

function mergeVocabCards(
  existingCards: FlashcardItem[],
  incoming: Array<{
    id?: string;
    word: string;
    translation: string;
    pronunciation?: string;
    example?: string;
    language: LanguageCode;
    fromVision?: boolean;
  }>
): FlashcardItem[] {
  let cards = [...existingCards];
  for (const item of incoming) {
    const normalized = item.word.trim().toLowerCase();
    const idx = cards.findIndex(
      (c) => c.language === item.language && c.word.trim().toLowerCase() === normalized
    );
    if (idx >= 0) {
      cards = cards.map((card, i) =>
        i === idx
          ? {
              ...card,
              translation: item.translation || card.translation,
              pronunciation: item.pronunciation || card.pronunciation,
              example: item.example || card.example,
              fromVision: card.fromVision || Boolean(item.fromVision),
            }
          : card
      );
    } else {
      cards = [
        {
          id: item.id || `vocab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          word: item.word,
          translation: item.translation,
          pronunciation: item.pronunciation || '',
          example: item.example || '',
          language: item.language,
          mastery: 0,
          nextReviewAt: Date.now(),
          fromVision: Boolean(item.fromVision),
        },
        ...cards,
      ];
    }
  }
  return cards;
}

export function addVocabAndXpToState(
  state: OpenLingoState,
  payload: VocabXpPayload
): OpenLingoState {
  const flashcards = mergeVocabCards(state.flashcards, [
    {
      id: payload.id,
      word: payload.word,
      translation: payload.translation,
      pronunciation: payload.pronunciation,
      example: payload.example,
      language: payload.language,
      fromVision: payload.fromVision,
    },
  ]);

  const multiplier = getXpMultiplier(state);
  const xpGain = Math.max(0, Number(payload.xpDelta) || 0) * multiplier;
  const quests = ensureTodayQuests(state.dailyQuests);

  return evaluateUnlockedAchievements({
    ...state,
    streak: touchDailyStreak(state.streak),
    streakHistory: appendTodayToHistory(state.streakHistory),
    totalXp: state.totalXp + xpGain,
    leagueXp: state.leagueXp + xpGain,
    courseXp: {
      ...state.courseXp,
      [payload.language]: (state.courseXp[payload.language] ?? 0) + xpGain,
    },
    dailyXpHistory: addTodayXpHistory(state.dailyXpHistory, xpGain),
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + xpGain,
    },
    flashcards,
  });
}

export function recordFinishedLessonInState(
  state: OpenLingoState,
  scorecard: FinishLessonPayload,
  alreadyAwardedSessionXp: number
): OpenLingoState {
  const entry: CompletedScenario = {
    scenarioId: scorecard.scenarioId,
    language: scorecard.language,
    level: scorecard.level,
    score: Math.round(scorecard.fluencyScore),
    completedAt: new Date().toISOString(),
  };

  const multiplier = getXpMultiplier(state);
  const baseRemaining = Math.max(0, (scorecard.totalXpEarned || 0) - alreadyAwardedSessionXp);
  const xpGain = baseRemaining * multiplier;
  const gemsReward = 20;
  const quests = ensureTodayQuests(state.dailyQuests);

  return evaluateUnlockedAchievements({
    ...state,
    streak: touchDailyStreak(state.streak),
    streakHistory: appendTodayToHistory(state.streakHistory),
    totalXp: state.totalXp + xpGain,
    leagueXp: state.leagueXp + xpGain,
    gems: state.gems + gemsReward,
    courseXp: {
      ...state.courseXp,
      [scorecard.language]: (state.courseXp[scorecard.language] ?? 0) + xpGain,
    },
    dailyXpHistory: addTodayXpHistory(state.dailyXpHistory, xpGain),
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + xpGain,
      callsToday: quests.callsToday + 1,
    },
    completedScenarios: [entry, ...state.completedScenarios].slice(0, 100),
  });
}

export function recordPathLessonCompleteInState(
  state: OpenLingoState,
  params: {
    nodeId: string;
    language: LanguageCode;
    baseXp: number;
    comboBonusXp: number;
    gemsEarned: number;
    taughtVocab: Array<{
      word: string;
      translation: string;
      pronunciation: string;
      example: string;
    }>;
  }
): { nextState: OpenLingoState; totalXpAwarded: number; boosted: boolean } {
  const boosted = isXpBoostActive(state);
  const multiplier = boosted ? 2 : 1;
  const totalXpAwarded = (params.baseXp + params.comboBonusXp) * multiplier;
  const quests = ensureTodayQuests(state.dailyQuests);

  const flashcards = mergeVocabCards(
    state.flashcards,
    params.taughtVocab.map((v) => ({
      word: v.word,
      translation: v.translation,
      pronunciation: v.pronunciation,
      example: v.example,
      language: params.language,
      fromVision: false,
    }))
  );

  const nextState = evaluateUnlockedAchievements({
    ...state,
    streak: touchDailyStreak(state.streak),
    streakHistory: appendTodayToHistory(state.streakHistory),
    totalXp: state.totalXp + totalXpAwarded,
    leagueXp: state.leagueXp + totalXpAwarded,
    gems: state.gems + params.gemsEarned,
    courseXp: {
      ...state.courseXp,
      [params.language]: (state.courseXp[params.language] ?? 0) + totalXpAwarded,
    },
    dailyXpHistory: addTodayXpHistory(state.dailyXpHistory, totalXpAwarded),
    completedNodes: {
      ...state.completedNodes,
      [params.nodeId]: (state.completedNodes[params.nodeId] ?? 0) + 1,
    },
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + totalXpAwarded,
      lessonsToday: quests.lessonsToday + 1,
    },
    flashcards,
  });

  return { nextState, totalXpAwarded, boosted };
}

export function recordDailyChallengeWinInState(
  state: OpenLingoState,
  args: {
    language: LanguageCode;
    xpEarned: number;
    gemsEarned: number;
    taughtVocab: TaughtVocabItem[];
  }
): { state: OpenLingoState; xpAwarded: number } {
  const today = getTodayDateString();
  const alreadyWonToday = state.dailyChallengeDate === today;
  const multiplier = getXpMultiplier(state);
  const xpAwarded = Math.max(0, Math.round(args.xpEarned)) * multiplier;
  const gemsAwarded = Math.max(0, Math.round(args.gemsEarned));
  const quests = ensureTodayQuests(state.dailyQuests);

  const flashcards = mergeVocabCards(
    state.flashcards,
    args.taughtVocab.map((v) => ({
      word: v.word,
      translation: v.translation,
      pronunciation: v.pronunciation,
      example: v.example,
      language: args.language,
      fromVision: false,
    }))
  );

  const nextState = evaluateUnlockedAchievements({
    ...state,
    streak: touchDailyStreak(state.streak),
    streakHistory: appendTodayToHistory(state.streakHistory),
    totalXp: state.totalXp + xpAwarded,
    leagueXp: state.leagueXp + xpAwarded,
    gems: state.gems + gemsAwarded,
    courseXp: {
      ...state.courseXp,
      [args.language]: (state.courseXp[args.language] ?? 0) + xpAwarded,
    },
    dailyXpHistory: addTodayXpHistory(state.dailyXpHistory, xpAwarded),
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + xpAwarded,
      lessonsToday: quests.lessonsToday + 1,
    },
    dailyChallengeDate: today,
    dailyChallengesWon: alreadyWonToday
      ? Math.max(1, state.dailyChallengesWon)
      : state.dailyChallengesWon + 1,
    flashcards,
  });

  return { state: nextState, xpAwarded };
}

export function recordLegendaryUnitInState(
  state: OpenLingoState,
  params: {
    unitId: string;
    language: LanguageCode;
    lessonIds?: string[];
    xpEarned: number;
    gemsEarned: number;
    taughtVocab: Array<{
      word: string;
      translation: string;
      pronunciation: string;
      example: string;
    }>;
  }
): { nextState: OpenLingoState; totalXpAwarded: number; boosted: boolean } {
  const boosted = isXpBoostActive(state);
  const multiplier = boosted ? 2 : 1;
  const totalXpAwarded = Math.max(0, Math.round(params.xpEarned)) * multiplier;
  const gemsAwarded = Math.max(0, Math.round(params.gemsEarned));
  const quests = ensureTodayQuests(state.dailyQuests);

  const nextCompletedNodes: Record<string, number> = { ...state.completedNodes };
  const lessonIdsToMark = new Set<string>(params.lessonIds ?? []);
  const unitMatch = params.unitId.match(/^[a-z]{2}-(?:u|unit-)(\d+)$/i);
  if (unitMatch) {
    const unitNum = Number(unitMatch[1]);
    if (Number.isFinite(unitNum) && unitNum >= 1) {
      for (let lessonNum = 1; lessonNum <= 10; lessonNum += 1) {
        lessonIdsToMark.add(`${params.language}-u${unitNum}-l${lessonNum}`);
      }
    }
  }
  for (const lessonId of lessonIdsToMark) {
    nextCompletedNodes[lessonId] = Math.max(1, nextCompletedNodes[lessonId] ?? 0);
  }

  const existingLegendary = Array.isArray(state.legendaryUnits) ? state.legendaryUnits : [];
  const legendaryUnits = existingLegendary.includes(params.unitId)
    ? existingLegendary
    : [...existingLegendary, params.unitId];

  const flashcards = mergeVocabCards(
    state.flashcards,
    params.taughtVocab.map((v) => ({
      word: v.word,
      translation: v.translation,
      pronunciation: v.pronunciation,
      example: v.example,
      language: params.language,
      fromVision: false,
    }))
  );

  const nextState = evaluateUnlockedAchievements({
    ...state,
    streak: touchDailyStreak(state.streak),
    streakHistory: appendTodayToHistory(state.streakHistory),
    totalXp: state.totalXp + totalXpAwarded,
    leagueXp: state.leagueXp + totalXpAwarded,
    gems: state.gems + gemsAwarded,
    courseXp: {
      ...state.courseXp,
      [params.language]: (state.courseXp[params.language] ?? 0) + totalXpAwarded,
    },
    dailyXpHistory: addTodayXpHistory(state.dailyXpHistory, totalXpAwarded),
    completedNodes: nextCompletedNodes,
    legendaryUnits,
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + totalXpAwarded,
      lessonsToday: quests.lessonsToday + 1,
    },
    flashcards,
  });

  return { nextState, totalXpAwarded, boosted };
}

export function claimPathChestInState(
  state: OpenLingoState,
  chestId: string,
  gemsReward = 25
): OpenLingoState {
  if (state.claimedChests.includes(chestId)) return state;
  return evaluateUnlockedAchievements({
    ...state,
    gems: state.gems + gemsReward,
    claimedChests: [...state.claimedChests, chestId],
  });
}

export function claimDailyQuestInState(
  state: OpenLingoState,
  questId: string,
  gemsReward: number
): OpenLingoState {
  const quests = ensureTodayQuests(state.dailyQuests);
  if (quests.claimedIds.includes(questId)) return state;
  return {
    ...state,
    gems: state.gems + gemsReward,
    dailyQuests: {
      ...quests,
      claimedIds: [...quests.claimedIds, questId],
    },
  };
}

export function loseHeartInState(state: OpenLingoState): OpenLingoState {
  return {
    ...state,
    hearts: Math.max(0, state.hearts - 1),
  };
}

export function earnPracticeHeartInState(state: OpenLingoState): OpenLingoState {
  return {
    ...state,
    hearts: Math.min(MAX_HEARTS, state.hearts + 1),
  };
}

export type ShopItemId = 'heart_refill' | 'streak_freeze' | 'xp_boost';

export function purchaseShopItemInState(
  state: OpenLingoState,
  itemId: ShopItemId
): { nextState: OpenLingoState; ok: boolean; message: string } {
  if (itemId === 'heart_refill') {
    const cost = 50;
    if (state.hearts >= MAX_HEARTS) {
      return { nextState: state, ok: false, message: 'Your hearts are already full!' };
    }
    if (state.gems < cost) {
      return { nextState: state, ok: false, message: 'Not enough Gems—try Free Quick Practice!' };
    }
    return {
      nextState: { ...state, gems: state.gems - cost, hearts: MAX_HEARTS },
      ok: true,
      message: 'Hearts refilled to 5/5!',
    };
  }

  if (itemId === 'streak_freeze') {
    const cost = 100;
    if (state.streakFreezes >= 2) {
      return { nextState: state, ok: false, message: 'You already have the max 2 Streak Freezes!' };
    }
    if (state.gems < cost) {
      return { nextState: state, ok: false, message: 'Earn more Gems from lessons & quests!' };
    }
    return {
      nextState: {
        ...state,
        gems: state.gems - cost,
        streakFreezes: state.streakFreezes + 1,
      },
      ok: true,
      message: 'Streak Freeze equipped! Your streak is protected.',
    };
  }

  // xp_boost
  const cost = 75;
  if (state.gems < cost) {
    return { nextState: state, ok: false, message: 'Need 75 Gems to activate 2x XP Boost.' };
  }
  const baseTime = Math.max(Date.now(), state.xpBoostUntil ?? 0);
  return {
    nextState: {
      ...state,
      gems: state.gems - cost,
      xpBoostUntil: baseTime + 15 * 60 * 1000,
    },
    ok: true,
    message: '2x XP Boost active for 15 minutes!',
  };
}

export function reviewFlashcardInState(
  state: OpenLingoState,
  cardId: string,
  knewIt: boolean
): OpenLingoState {
  const now = Date.now();
  const DAY_MS = 86_400_000;

  const reviewedCard = state.flashcards.find((c) => c.id === cardId);

  const flashcards = state.flashcards.map((card) => {
    if (card.id !== cardId) return card;
    const prevEf = typeof card.easeFactor === 'number' ? card.easeFactor : 2.5;
    const prevReps = typeof card.repetitions === 'number' ? card.repetitions : 0;
    const prevInterval = typeof card.intervalDays === 'number' ? card.intervalDays : 0;

    if (knewIt) {
      const repetitions = prevReps + 1;
      const intervalDays =
        repetitions === 1
          ? 1
          : repetitions === 2
            ? 6
            : Math.max(1, Math.round((prevInterval || 6) * prevEf));
      const easeFactor = Math.min(2.8, Math.round((prevEf + 0.1) * 100) / 100);
      const nextMastery = Math.min(5, card.mastery + 1);
      return {
        ...card,
        mastery: nextMastery,
        repetitions,
        intervalDays,
        easeFactor,
        nextReviewAt: now + intervalDays * DAY_MS,
      };
    }

    const easeFactor = Math.max(1.3, Math.round((prevEf - 0.2) * 100) / 100);
    return {
      ...card,
      mastery: Math.max(0, card.mastery - 1),
      repetitions: 0,
      intervalDays: 0,
      easeFactor,
      nextReviewAt: now + 10 * 60 * 1000,
    };
  });

  const multiplier = getXpMultiplier(state);
  const xpGain = knewIt ? 5 * multiplier : 0;
  const quests = ensureTodayQuests(state.dailyQuests);
  const lang = reviewedCard?.language;

  return evaluateUnlockedAchievements({
    ...state,
    streak: knewIt ? touchDailyStreak(state.streak) : state.streak,
    streakHistory: knewIt ? appendTodayToHistory(state.streakHistory) : state.streakHistory,
    totalXp: state.totalXp + xpGain,
    leagueXp: state.leagueXp + xpGain,
    courseXp: lang
      ? { ...state.courseXp, [lang]: (state.courseXp[lang] ?? 0) + xpGain }
      : state.courseXp,
    dailyXpHistory: addTodayXpHistory(state.dailyXpHistory, xpGain),
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + xpGain,
    },
    flashcards,
  });
}

export const loadState = loadOpenLingoState;
export const reviewFlashcard = reviewFlashcardInState;

export function recordMistake(
  state: OpenLingoState,
  mistake: Omit<MistakeRecord, 'id' | 'createdAt' | 'resolvedCount'>
): OpenLingoState {
  const normKey = `${mistake.language}::${mistake.correctAnswer.trim().toLowerCase()}`;
  const now = Date.now();
  const existingIdx = state.mistakes.findIndex(
    (m) => `${m.language}::${m.correctAnswer.trim().toLowerCase()}` === normKey
  );

  let nextMistakes: MistakeRecord[];
  if (existingIdx >= 0) {
    const existing = state.mistakes[existingIdx];
    const updated: MistakeRecord = {
      ...existing,
      source: mistake.source,
      prompt: mistake.prompt,
      userAnswer: mistake.userAnswer,
      correctAnswer: mistake.correctAnswer,
      explanation: mistake.explanation,
      romanization: mistake.romanization ?? existing.romanization,
      createdAt: now,
      resolvedCount: 0,
    };
    nextMistakes = [updated, ...state.mistakes.filter((_, i) => i !== existingIdx)].slice(0, 40);
  } else {
    const created: MistakeRecord = {
      ...mistake,
      id: `mistake-${now}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
      resolvedCount: 0,
    };
    nextMistakes = [created, ...state.mistakes].slice(0, 40);
  }

  return {
    ...state,
    mistakes: nextMistakes,
  };
}

export function resolveMistake(
  state: OpenLingoState,
  mistakeId: string,
  xpEarned = 10
): OpenLingoState {
  const target = state.mistakes.find((m) => m.id === mistakeId);
  if (!target) return state;

  const nextResolved = target.resolvedCount + 1;
  const remainingMistakes =
    nextResolved >= 1
      ? state.mistakes.filter((m) => m.id !== mistakeId)
      : state.mistakes.map((m) =>
          m.id === mistakeId ? { ...m, resolvedCount: nextResolved } : m
        );

  const multiplier = getXpMultiplier(state);
  const xpGain = Math.max(0, xpEarned) * multiplier;
  const quests = ensureTodayQuests(state.dailyQuests);

  return evaluateUnlockedAchievements({
    ...state,
    streak: touchDailyStreak(state.streak),
    streakHistory: appendTodayToHistory(state.streakHistory),
    totalXp: state.totalXp + xpGain,
    leagueXp: state.leagueXp + xpGain,
    courseXp: {
      ...state.courseXp,
      [target.language]: (state.courseXp[target.language] ?? 0) + xpGain,
    },
    dailyXpHistory: addTodayXpHistory(state.dailyXpHistory, xpGain),
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + xpGain,
    },
    mistakes: remainingMistakes,
    resolvedMistakesCount: (state.resolvedMistakesCount ?? 0) + 1,
  });
}

export function recordStoryCompletion(
  state: OpenLingoState,
  args: { storyId: string; language: LanguageCode; xpReward: number; gemsReward: number }
): { state: OpenLingoState; xpAwarded: number } {
  const multiplier = getXpMultiplier(state);
  const xpAwarded = Math.max(0, args.xpReward) * multiplier;
  const quests = ensureTodayQuests(state.dailyQuests);
  const completedStories = state.completedStories.includes(args.storyId)
    ? state.completedStories
    : [...state.completedStories, args.storyId];

  const nextState = evaluateUnlockedAchievements({
    ...state,
    streak: touchDailyStreak(state.streak),
    streakHistory: appendTodayToHistory(state.streakHistory),
    totalXp: state.totalXp + xpAwarded,
    leagueXp: state.leagueXp + xpAwarded,
    gems: state.gems + Math.max(0, args.gemsReward),
    courseXp: {
      ...state.courseXp,
      [args.language]: (state.courseXp[args.language] ?? 0) + xpAwarded,
    },
    dailyXpHistory: addTodayXpHistory(state.dailyXpHistory, xpAwarded),
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + xpAwarded,
      lessonsToday: quests.lessonsToday + 1,
    },
    completedStories,
  });

  return { state: nextState, xpAwarded };
}

export function recordScriptPractice(
  state: OpenLingoState,
  args: {
    language: LanguageCode;
    charResults: { charId: string; correct: boolean }[];
    xpReward?: number;
  }
): { state: OpenLingoState; xpAwarded: number } {
  const nextScriptMastery: Record<string, number> = { ...state.scriptMastery };
  for (const res of args.charResults) {
    const prev = nextScriptMastery[res.charId] ?? 0;
    nextScriptMastery[res.charId] = res.correct
      ? Math.min(5, prev + 1)
      : Math.max(0, prev - 1);
  }

  const baseXp = typeof args.xpReward === 'number' ? args.xpReward : 20;
  const xpAwarded = Math.max(0, baseXp) * getXpMultiplier(state);
  const quests = ensureTodayQuests(state.dailyQuests);

  const nextState = evaluateUnlockedAchievements({
    ...state,
    streak: touchDailyStreak(state.streak),
    streakHistory: appendTodayToHistory(state.streakHistory),
    totalXp: state.totalXp + xpAwarded,
    leagueXp: state.leagueXp + xpAwarded,
    courseXp: {
      ...state.courseXp,
      [args.language]: (state.courseXp[args.language] ?? 0) + xpAwarded,
    },
    dailyXpHistory: addTodayXpHistory(state.dailyXpHistory, xpAwarded),
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + xpAwarded,
    },
    scriptMastery: nextScriptMastery,
  });

  return { state: nextState, xpAwarded };
}

export function recordMatchMadnessRun(
  state: OpenLingoState,
  args: { language: LanguageCode; score: number; pairsMatched: number }
): { state: OpenLingoState; xpAwarded: number; gemsAwarded: number; isNewBest: boolean } {
  const safeScore = Math.max(0, Math.round(args.score));
  const safePairs = Math.max(0, Math.round(args.pairsMatched));
  const isNewBest = safeScore > state.matchBestScore;

  const baseXp = Math.max(10, Math.min(60, Math.round(safePairs * 2 + safeScore / 50)));
  const xpAwarded = baseXp * getXpMultiplier(state);
  const gemsAwarded =
    (safePairs >= 10 ? 15 : safePairs >= 5 ? 10 : 5) + (isNewBest && safeScore > 0 ? 10 : 0);
  const quests = ensureTodayQuests(state.dailyQuests);

  const nextState = evaluateUnlockedAchievements({
    ...state,
    streak: touchDailyStreak(state.streak),
    streakHistory: appendTodayToHistory(state.streakHistory),
    totalXp: state.totalXp + xpAwarded,
    leagueXp: state.leagueXp + xpAwarded,
    gems: state.gems + gemsAwarded,
    courseXp: {
      ...state.courseXp,
      [args.language]: (state.courseXp[args.language] ?? 0) + xpAwarded,
    },
    dailyXpHistory: addTodayXpHistory(state.dailyXpHistory, xpAwarded),
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + xpAwarded,
    },
    matchBestScore: Math.max(state.matchBestScore, safeScore),
  });

  return { state: nextState, xpAwarded, gemsAwarded, isNewBest };
}

export function getDueFlashcards(
  state: OpenLingoState,
  language?: LanguageCode | 'all'
): FlashcardItem[] {
  const now = Date.now();
  return state.flashcards
    .filter((card) => {
      if (language && language !== 'all' && card.language !== language) return false;
      return card.nextReviewAt <= now;
    })
    .sort((a, b) => {
      if (a.nextReviewAt !== b.nextReviewAt) return a.nextReviewAt - b.nextReviewAt;
      return a.mastery - b.mastery;
    });
}

export function setActiveSection(
  state: OpenLingoState,
  language: LanguageCode,
  sectionId: CourseSectionId
): OpenLingoState {
  return {
    ...state,
    activeSectionByLang: {
      ...state.activeSectionByLang,
      [language]: sectionId,
    },
  };
}

export function mergeStarterDeckIntoState(state: OpenLingoState): OpenLingoState {
  const existingKeys = new Set(
    state.flashcards.map((c) => `${c.language}::${c.word.trim().toLowerCase()}`)
  );
  const additions = STARTER_FLASHCARDS.filter(
    (card) => !existingKeys.has(`${card.language}::${card.word.trim().toLowerCase()}`)
  ).map((card) => ({ ...card, nextReviewAt: Date.now() }));

  return evaluateUnlockedAchievements({
    ...state,
    flashcards: [...state.flashcards, ...additions],
  });
}

export function updateSettingsInState(
  state: OpenLingoState,
  patch: Partial<OpenLingoSettings>
): OpenLingoState {
  return {
    ...state,
    settings: {
      ...state.settings,
      ...patch,
    },
  };
}

export function updateDailyXpGoalInState(
  state: OpenLingoState,
  dailyXpGoal: number
): OpenLingoState {
  const safeGoal =
    typeof dailyXpGoal === 'number' && Number.isFinite(dailyXpGoal) && dailyXpGoal >= 10
      ? Math.round(dailyXpGoal)
      : 50;
  return {
    ...state,
    dailyXpGoal: safeGoal,
  };
}

export function completeOnboardingInState(
  state: OpenLingoState,
  params: {
    language: LanguageCode;
    sectionId: CourseSectionId;
    level: LevelId;
    learningGoalReason?: LearningGoalReason;
    dailyXpGoal: number;
    completedWarmup: boolean;
  }
): OpenLingoState {
  const safeGoal =
    typeof params.dailyXpGoal === 'number' &&
    Number.isFinite(params.dailyXpGoal) &&
    params.dailyXpGoal >= 10
      ? Math.round(params.dailyXpGoal)
      : 50;

  const baseState: OpenLingoState = {
    ...state,
    onboardingComplete: true,
    learningGoalReason: params.learningGoalReason ?? state.learningGoalReason,
    dailyXpGoal: safeGoal,
    activeSectionByLang: {
      ...state.activeSectionByLang,
      [params.language]: params.sectionId,
    },
    settings: {
      ...state.settings,
      preferredLanguage: params.language,
      preferredLevel: params.level,
    },
  };

  if (!params.completedWarmup) {
    return baseState;
  }

  const multiplier = getXpMultiplier(baseState);
  const xpGain = 15 * multiplier;
  const gemsReward = 25;
  const quests = ensureTodayQuests(baseState.dailyQuests);

  return evaluateUnlockedAchievements({
    ...baseState,
    streak: touchDailyStreak(baseState.streak),
    streakHistory: appendTodayToHistory(baseState.streakHistory),
    totalXp: baseState.totalXp + xpGain,
    leagueXp: baseState.leagueXp + xpGain,
    gems: baseState.gems + gemsReward,
    courseXp: {
      ...baseState.courseXp,
      [params.language]: (baseState.courseXp[params.language] ?? 0) + xpGain,
    },
    dailyXpHistory: addTodayXpHistory(baseState.dailyXpHistory, xpGain),
    dailyQuests: {
      ...quests,
      xpEarnedToday: quests.xpEarnedToday + xpGain,
    },
  });
}

export function reopenOnboardingInState(state: OpenLingoState): OpenLingoState {
  return {
    ...state,
    onboardingComplete: false,
  };
}

export interface OpenLingoBackupEnvelope {
  app: 'OpenLingo';
  schemaVersion: 1;
  exportedAt: string;
  state: OpenLingoState;
}

export function exportStateJson(state: OpenLingoState): string {
  const envelope: OpenLingoBackupEnvelope = {
    app: 'OpenLingo',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    state,
  };
  return JSON.stringify(envelope, null, 2);
}

export function importStateJson(
  rawJson: string
): { ok: true; state: OpenLingoState } | { ok: false; error: string } {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, error: 'Backup file is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'This file could not be read. Please choose a valid OpenLingo backup file.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Backup file format is not recognized as an OpenLingo export.',
    };
  }

  const record = parsed as Record<string, unknown>;
  let candidate: Record<string, unknown> | null = null;

  if (record.app === 'OpenLingo') {
    if (!record.state || typeof record.state !== 'object' || Array.isArray(record.state)) {
      return {
        ok: false,
        error: 'OpenLingo backup file is missing progress data.',
      };
    }
    candidate = record.state as Record<string, unknown>;
  } else {
    const hasKnownShape =
      'settings' in record &&
      typeof record.settings === 'object' &&
      record.settings !== null &&
      !Array.isArray(record.settings) &&
      ('totalXp' in record ||
        'completedNodes' in record ||
        'streak' in record ||
        'gems' in record ||
        'flashcards' in record);
    if (!hasKnownShape) {
      return {
        ok: false,
        error: 'This file is not an OpenLingo progress backup.',
      };
    }
    candidate = record;
  }

  const sanitized = evaluateUnlockedAchievements(
    sanitizeOpenLingoState(candidate as Partial<OpenLingoState>)
  );

  return { ok: true, state: sanitized };
}

export function buildProgressSummaryText(state: OpenLingoState): string {
  const streakCount = state.streak.count;
  const totalXp = state.totalXp;
  const legendaryCount = Array.isArray(state.legendaryUnits) ? state.legendaryUnits.length : 0;
  const wordsCount = getWordsLearnedCount(state);
  const legendaryLabel = legendaryCount === 1 ? 'Legendary Unit' : 'Legendary Units';
  const wordsLabel = wordsCount === 1 ? 'word' : 'words';
  return `🔥 ${streakCount}-day streak · ⚡ ${totalXp} XP · 👑 ${legendaryCount} ${legendaryLabel} · 📚 ${wordsCount} ${wordsLabel} on OpenLingo!`;
}
