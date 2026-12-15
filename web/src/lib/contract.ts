import type { CourseSectionId, MistakeRecord } from './course-types';

export type LanguageCode = 'en' | 'es' | 'hi' | 'fr' | 'ja' | 'de' | 'it' | 'ko';

export type LevelId = 'absolute_beginner' | 'travel' | 'conversational' | 'fluent';

export type ScenarioId =
  | 'street_tacos'
  | 'tokyo_hotel'
  | 'parisian_cafe'
  | 'airport_customs'
  | 'coffee_shop'
  | 'free_talk'
  | 'custom';

export type AiMode = 'inference' | 'gemini_live';

export type SpeechRate = 'slow' | 'normal';

export type VoiceGender = 'female' | 'male';

export type LearningGoalReason = 'travel' | 'career' | 'family' | 'culture' | 'fun';

export type DailyXpGoalOption = 30 | 50 | 100 | 150;

export interface SessionConfig {
  language: LanguageCode;
  level: LevelId;
  scenarioId: ScenarioId;
  customScenario: string;
  aiMode: AiMode;
  speechRate: SpeechRate;
  voiceGender?: VoiceGender;
  userName: string;
}

export type CorrectionCategory = 'grammar' | 'vocabulary' | 'pronunciation' | 'phrasing';
export type CorrectionSeverity = 'gentle' | 'tip' | 'praise';

export interface CorrectionPayload {
  id: string;
  original: string;
  corrected: string;
  explanation: string;
  category: CorrectionCategory;
  severity: CorrectionSeverity;
  timestamp: number;
}

export interface VocabXpPayload {
  id: string;
  word: string;
  translation: string;
  pronunciation: string;
  example: string;
  language: LanguageCode;
  xpDelta: number;
  reason: string;
  fromVision: boolean;
  timestamp: number;
}

export interface FinishLessonPayload {
  summary: string;
  fluencyScore: number;
  pronunciationScore: number;
  vocabularyScore: number;
  grammarScore: number;
  totalXpEarned: number;
  strengths: string[];
  nextFocus: string;
  savedVocabCount: number;
  correctionsCount: number;
  scenarioId: ScenarioId;
  language: LanguageCode;
  level: LevelId;
  durationSeconds: number;
}

export type HelperActionName =
  | 'slower'
  | 'normal_speed'
  | 'translate_last'
  | 'hint_phrase'
  | 'show_me_toggle'
  | 'end_lesson';

export interface HelperActionPayload {
  action: HelperActionName;
  enabled?: boolean;
}

export interface SetupStatusResponse {
  configured: boolean;
  missingKeys: string[];
  livekitUrlSet: boolean;
  geminiKeyAvailable: boolean;
  defaultAiMode: AiMode;
}

export interface TestConnectionResponse {
  ok: boolean;
  message: string;
  latencyMs: number;
}

export interface ConnectionDetailsResponse {
  serverUrl: string;
  roomName: string;
  participantName: string;
  participantToken: string;
}

export interface CompletedScenario {
  scenarioId: ScenarioId;
  language: LanguageCode;
  level: LevelId;
  score: number;
  completedAt: string;
}

export interface FlashcardItem {
  id: string;
  word: string;
  translation: string;
  pronunciation: string;
  example: string;
  language: LanguageCode;
  mastery: number;
  nextReviewAt: number;
  fromVision: boolean;
  easeFactor?: number;
  intervalDays?: number;
  repetitions?: number;
}

export interface OpenLingoSettings {
  aiMode: AiMode;
  soundEnabled: boolean;
  preferredLanguage: LanguageCode;
  preferredLevel: LevelId;
  voiceGender: VoiceGender;
  userName?: string;
}

export interface DailyQuestsState {
  date: string;
  xpEarnedToday: number;
  lessonsToday: number;
  callsToday: number;
  claimedIds: string[];
}

export interface OpenLingoState {
  streak: {
    count: number;
    lastActiveDate: string;
  };
  streakHistory: string[];
  streakFreezes: number;
  hearts: number;
  gems: number;
  xpBoostUntil: number | null;
  totalXp: number;
  leagueXp: number;
  courseXp: Partial<Record<LanguageCode, number>>;
  dailyXpHistory: Record<string, number>;
  completedNodes: Record<string, number>;
  legendaryUnits: string[];
  claimedChests: string[];
  dailyQuests: DailyQuestsState;
  unlockedAchievements: string[];
  completedScenarios: CompletedScenario[];
  flashcards: FlashcardItem[];
  mistakes: MistakeRecord[];
  completedStories: string[];
  scriptMastery: Record<string, number>;
  matchBestScore: number;
  activeSectionByLang: Partial<Record<LanguageCode, CourseSectionId>>;
  resolvedMistakesCount?: number;
  dailyChallengeDate: string | null;
  dailyChallengesWon: number;
  onboardingComplete: boolean;
  learningGoalReason?: LearningGoalReason;
  dailyXpGoal: number;
  settings: OpenLingoSettings;
}

export const LOCAL_STORAGE_KEY = 'openlingo_state_v1';

export const RPC_METHODS = {
  SHOW_CORRECTION: 'openlingo.show_correction',
  SAVE_VOCAB_AND_XP: 'openlingo.save_vocab_and_xp',
  FINISH_LESSON: 'openlingo.finish_lesson',
  HELPER_ACTION: 'openlingo.helper_action',
} as const;

export const HELPER_DATA_TOPIC = 'openlingo.helper';

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  nativeName: string;
  flag: string;
  speechLocale: string;
  tutorName: string;
  tutorNameFemale: string;
  tutorNameMale: string;
  tutorRole: string;
  sampleGreeting: string;
  sampleTranslation: string;
  accentHex: string;
}

export const LANGUAGES: LanguageMeta[] = [
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    flag: '🇲🇽',
    speechLocale: 'es-MX',
    tutorName: 'Sofía',
    tutorNameFemale: 'Sofía',
    tutorNameMale: 'Mateo',
    tutorRole: 'Warm, upbeat Mexico City local',
    sampleGreeting: '¡Hola! ¿Qué tal? ¿Listo para practicar?',
    sampleTranslation: 'Hi! How is it going? Ready to practice?',
    accentHex: '#FF9600',
  },
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    flag: '🇺🇸',
    speechLocale: 'en-US',
    tutorName: 'Claire',
    tutorNameFemale: 'Claire',
    tutorNameMale: 'Alex',
    tutorRole: 'Friendly, encouraging everyday coach',
    sampleGreeting: 'Hey there! Great to see you—ready to chat?',
    sampleTranslation: 'Warm casual greeting to start speaking right away.',
    accentHex: '#1CB0F6',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    flag: '🇮🇳',
    speechLocale: 'hi-IN',
    tutorName: 'Priya',
    tutorNameFemale: 'Priya',
    tutorNameMale: 'Aarav',
    tutorRole: 'Warm, patient Delhi host',
    sampleGreeting: 'नमस्ते! आप कैसे हैं? चलिए शुरू करते हैं।',
    sampleTranslation: 'Hello! How are you? Let us get started.',
    accentHex: '#FF7A00',
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    flag: '🇫🇷',
    speechLocale: 'fr-FR',
    tutorName: 'Camille',
    tutorNameFemale: 'Camille',
    tutorNameMale: 'Julien',
    tutorRole: 'Friendly, encouraging Parisian',
    sampleGreeting: 'Bonjour ! Installez-vous, on commence ?',
    sampleTranslation: 'Hello! Make yourself comfortable, shall we start?',
    accentHex: '#2B70C9',
  },
  {
    code: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    flag: '🇯🇵',
    speechLocale: 'ja-JP',
    tutorName: 'Hana',
    tutorNameFemale: 'Hana',
    tutorNameMale: 'Kenji',
    tutorRole: 'Polite, patient Tokyo host',
    sampleGreeting: 'こんにちは！ゆっくり楽しく話しましょう。',
    sampleTranslation: 'Hello! Let us talk slowly and have fun.',
    accentHex: '#FF4B4B',
  },
  {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    flag: '🇩🇪',
    speechLocale: 'de-DE',
    tutorName: 'Clara',
    tutorNameFemale: 'Clara',
    tutorNameMale: 'Lukas',
    tutorRole: 'Clear, cheerful Berlin guide',
    sampleGreeting: 'Hallo! Schön, dass du da bist. Wollen wir starten?',
    sampleTranslation: 'Hello! Nice that you are here. Shall we start?',
    accentHex: '#FFC800',
  },
  {
    code: 'it',
    name: 'Italian',
    nativeName: 'Italiano',
    flag: '🇮🇹',
    speechLocale: 'it-IT',
    tutorName: 'Giulia',
    tutorNameFemale: 'Giulia',
    tutorNameMale: 'Marco',
    tutorRole: 'Expressive, welcoming Milanese',
    sampleGreeting: 'Ciao! Che piacere! Pronto a parlare italiano?',
    sampleTranslation: 'Hi! What a pleasure! Ready to speak Italian?',
    accentHex: '#22C55E',
  },
  {
    code: 'ko',
    name: 'Korean',
    nativeName: '한국어',
    flag: '🇰🇷',
    speechLocale: 'ko-KR',
    tutorName: 'Mina',
    tutorNameFemale: 'Mina',
    tutorNameMale: 'Minho',
    tutorRole: 'Warm, encouraging Seoul local',
    sampleGreeting: '안녕하세요! 오늘 같이 재미있게 연습해요.',
    sampleTranslation: 'Hello! Let us practice together and have fun today.',
    accentHex: '#CE82FF',
  },
];

export interface LevelMeta {
  id: LevelId;
  label: string;
  tagline: string;
  tutorBehavior: string;
  badgeColor: string;
}

export const LEVELS: LevelMeta[] = [
  {
    id: 'absolute_beginner',
    label: 'Absolute Beginner',
    tagline: 'Slow pace & gentle English help',
    tutorBehavior:
      'Very simple words, slow pace, short sentences, brief English clarification when learner is stuck.',
    badgeColor: '#18A4E8',
  },
  {
    id: 'travel',
    label: 'Travel',
    tagline: 'Real-world ordering & directions',
    tutorBehavior:
      'Practical everyday phrases for ordering, hotels, directions, and polite requests.',
    badgeColor: '#1CB0F6',
  },
  {
    id: 'conversational',
    label: 'Conversational',
    tagline: 'Natural flow & light idioms',
    tutorBehavior:
      'Natural back-and-forth speed, light idioms, follow-up questions that invite full sentences.',
    badgeColor: '#FF9600',
  },
  {
    id: 'fluent',
    label: 'Fluent',
    tagline: 'Native cadence & nuance polish',
    tutorBehavior: 'Native cadence, richer vocabulary, nuance, and subtle phrasing feedback.',
    badgeColor: '#CE82FF',
  },
];

export interface ScenarioMeta {
  id: ScenarioId;
  title: string;
  description: string;
  emoji: string;
  recommendedLanguage?: LanguageCode;
  tag: string;
  cardTint: string;
}

export const SCENARIOS: ScenarioMeta[] = [
  {
    id: 'street_tacos',
    title: 'Street Tacos in Mexico City',
    description:
      'Order tacos al pastor, pick salsas, and chat with the taquero at a bustling night stand.',
    emoji: '🌮',
    recommendedLanguage: 'es',
    tag: 'Food & Culture',
    cardTint: '#FFF6E5',
  },
  {
    id: 'tokyo_hotel',
    title: 'Tokyo Hotel Check-In',
    description:
      'Check into your boutique hotel, ask about luggage, breakfast hours, and neighborhood tips.',
    emoji: '🏨',
    recommendedLanguage: 'ja',
    tag: 'Travel Essentials',
    cardTint: '#EAF6FF',
  },
  {
    id: 'parisian_cafe',
    title: 'Parisian Café',
    description:
      'Claim a sidewalk table, order espresso and pastries, and politely ask for the check.',
    emoji: '🥐',
    recommendedLanguage: 'fr',
    tag: 'Dining & Etiquette',
    cardTint: '#FFF1F0',
  },
  {
    id: 'airport_customs',
    title: 'Airport Customs',
    description:
      'Breeze through immigration by explaining your trip, stay length, and plans clearly.',
    emoji: '🛂',
    tag: 'Arrival & Travel',
    cardTint: '#E0F4FF',
  },
  {
    id: 'coffee_shop',
    title: 'Coffee Shop Small Talk',
    description:
      'Strike up friendly conversation with a local while waiting for your morning coffee.',
    emoji: '☕',
    tag: 'Everyday Chat',
    cardTint: '#F5EEFF',
  },
  {
    id: 'free_talk',
    title: 'Free Talk',
    description:
      'Open conversation on any topic—or turn on your camera for Show Me Mode object practice.',
    emoji: '🎥',
    tag: 'Open & Camera',
    cardTint: '#E6FAFF',
  },
];

export const CUSTOM_SCENARIO_META: ScenarioMeta = {
  id: 'custom',
  title: 'Custom Scenario',
  description: 'Turn your own scene idea into a custom live roleplay.',
  emoji: '✨',
  tag: 'Your Own Scene',
  cardTint: '#FFF9E2',
};

export function getLanguageMeta(code: LanguageCode): LanguageMeta {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

export function getTutorName(code: LanguageCode, gender: VoiceGender = 'female'): string {
  const meta = getLanguageMeta(code);
  return gender === 'male' ? meta.tutorNameMale : meta.tutorNameFemale;
}

export function getLevelMeta(id: LevelId): LevelMeta {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[1];
}

export function getScenarioMeta(id: ScenarioId): ScenarioMeta {
  if (id === 'custom') return CUSTOM_SCENARIO_META;
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
}

export const STARTER_FLASHCARDS: FlashcardItem[] = [
  {
    id: 'starter-es-1',
    word: 'la cuenta',
    translation: 'the check / bill',
    pronunciation: 'lah KWEN-tah',
    example: '¿Me trae la cuenta, por favor?',
    language: 'es',
    mastery: 1,
    nextReviewAt: 0,
    fromVision: false,
  },
  {
    id: 'starter-es-2',
    word: 'con todo',
    translation: 'with everything (on tacos)',
    pronunciation: 'kohn TOH-doh',
    example: 'Dos de pastor con todo, por favor.',
    language: 'es',
    mastery: 0,
    nextReviewAt: 0,
    fromVision: false,
  },
  {
    id: 'starter-en-1',
    word: 'Could I grab',
    translation: 'polite casual way to order food or coffee',
    pronunciation: 'kud eye grab',
    example: 'Could I grab an iced latte to go?',
    language: 'en',
    mastery: 0,
    nextReviewAt: 0,
    fromVision: false,
  },
  {
    id: 'starter-hi-1',
    word: 'बहुत बढ़िया',
    translation: 'very good / awesome',
    pronunciation: 'bahut badhiya',
    example: 'यह चाय बहुत बढ़िया है!',
    language: 'hi',
    mastery: 0,
    nextReviewAt: 0,
    fromVision: false,
  },
  {
    id: 'starter-fr-1',
    word: "l'addition",
    translation: 'the bill / check',
    pronunciation: 'lah-dee-SYOHN',
    example: "Excusez-moi, l'addition s'il vous plaît.",
    language: 'fr',
    mastery: 0,
    nextReviewAt: 0,
    fromVision: false,
  },
  {
    id: 'starter-ja-1',
    word: 'チェックイン',
    translation: 'check-in',
    pronunciation: 'chek-ku-in',
    example: 'チェックインをお願いします。',
    language: 'ja',
    mastery: 0,
    nextReviewAt: 0,
    fromVision: false,
  },
  {
    id: 'starter-de-1',
    word: 'zum Mitnehmen',
    translation: 'to go / takeaway',
    pronunciation: 'tsoom MIT-nay-men',
    example: 'Einen Kaffee zum Mitnehmen, bitte.',
    language: 'de',
    mastery: 0,
    nextReviewAt: 0,
    fromVision: false,
  },
  {
    id: 'starter-it-1',
    word: 'un caffè al banco',
    translation: 'an espresso at the counter',
    pronunciation: 'oon kahf-FEH ahl BAHN-koh',
    example: 'Buongiorno, vorrei un caffè al banco.',
    language: 'it',
    mastery: 0,
    nextReviewAt: 0,
    fromVision: false,
  },
  {
    id: 'starter-ko-1',
    word: '포장해 주세요',
    translation: 'please pack it to go',
    pronunciation: 'po-jang-hae ju-se-yo',
    example: '아이스 아메리카노 포장해 주세요.',
    language: 'ko',
    mastery: 0,
    nextReviewAt: 0,
    fromVision: false,
  },
];
