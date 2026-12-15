import type { LanguageCode, ScenarioId } from './contract';

// ============================================================================
// Course Sections & Grammar Guidebook Types
// ============================================================================

export type CourseSectionId = 'foundations' | 'everyday' | 'conversation' | 'fluency';

export type StageLabel = 'Beginner' | 'Everyday' | 'Conversational' | 'Confident';

export interface CourseSectionMeta {
  id: CourseSectionId;
  sectionNumber: 1 | 2 | 3 | 4;
  stageLabel: StageLabel;
  title: string;
  subtitle: string;
  unitRange: [number, number]; // inclusive 1-based unit numbers
  accentColor: string;
  darkColor: string;
  softBg: string;
}

export const COURSE_SECTIONS: CourseSectionMeta[] = [
  {
    id: 'foundations',
    sectionNumber: 1,
    stageLabel: 'Beginner',
    title: 'First Steps',
    subtitle: 'Essential greetings, food, people, and survival basics',
    unitRange: [1, 6],
    accentColor: '#18A4E8',
    darkColor: '#0277BD',
    softBg: '#E0F4FF',
  },
  {
    id: 'everyday',
    sectionNumber: 2,
    stageLabel: 'Everyday',
    title: 'Everyday Life',
    subtitle: 'Getting around, daily routines, shopping, and schedules',
    unitRange: [7, 12],
    accentColor: '#4F8FF7',
    darkColor: '#2563EB',
    softBg: '#EAF2FF',
  },
  {
    id: 'conversation',
    sectionNumber: 3,
    stageLabel: 'Conversational',
    title: 'Real Conversations',
    subtitle: 'Past stories, feelings, health, and making real plans',
    unitRange: [13, 18],
    accentColor: '#06B6D4',
    darkColor: '#0891B2',
    softBg: '#E6FAFC',
  },
  {
    id: 'fluency',
    sectionNumber: 4,
    stageLabel: 'Confident',
    title: 'Confident Fluency',
    subtitle: 'Work, culture, opinions, debates, and natural expressions',
    unitRange: [19, 24],
    accentColor: '#9370F5',
    darkColor: '#7C3AED',
    softBg: '#F3EEFF',
  },
];

export interface GrammarTable {
  headers: string[];
  rows: string[][];
}

export interface GrammarNote {
  title: string;
  explanation: string;
  table?: GrammarTable;
  tip?: string;
}

// ============================================================================
// Authoring Formats for 24-Unit Language Courses
// ============================================================================

export interface RawWord {
  target: string;
  rom?: string;
  en: string;
  example: string;
}

export interface RawSentence {
  en: string;
  target: string;
  rom?: string;
  /** Optional alternate valid typed answers (e.g. without optional pronoun or alternate punctuation) */
  acceptedAnswers?: string[];
  tokens: string[];
  distractors: string[];
  blankSentence: string;
  blankAnswer: string;
  blankDistractors: string[];
  grammarHint?: string;
}

export interface RawUnitSpec {
  unitNumber: number; // 1..24
  sectionId: CourseSectionId;
  stageLabel: StageLabel;
  title: string;
  subtitle: string;
  grammarNote: GrammarNote;
  roleplayTitle: string;
  roleplaySubtitle: string;
  scenarioId: ScenarioId;
  storyId?: string;
  /** 6 authored base titles expanded into 10 progressive lessons per unit (240 lessons per language = 1,920 total) */
  lessonTitles: [string, string, string, string, string, string];
  lessonSubtitles: [string, string, string, string, string, string];
  /** 8 distinct curated words per unit (192 core words per language across 24 units) */
  words: [RawWord, RawWord, RawWord, RawWord, RawWord, RawWord, RawWord, RawWord];
  /** 6 distinct curated grammar sentences per unit (144 core sentence drills per language) */
  sentences: [RawSentence, RawSentence, RawSentence, RawSentence, RawSentence, RawSentence];
}

// ============================================================================
// Runtime Lesson Exercise Types (7 Exercise Kinds)
// ============================================================================

export type ExerciseKind =
  | 'word_bank'
  | 'match_pairs'
  | 'multiple_choice'
  | 'listen_choose'
  | 'fill_blank'
  | 'type_translation'
  | 'speak_back';

export interface WordBankExercise {
  id: string;
  kind: 'word_bank';
  instruction: string;
  prompt: string;
  promptRomanization?: string;
  speakText: string;
  speakLang: LanguageCode;
  correctTokens: string[];
  bankTokens: string[];
  displayAnswer: string;
}

export interface MatchPairItem {
  id: string;
  target: string;
  romanization?: string;
  english: string;
}

export interface MatchPairsExercise {
  id: string;
  kind: 'match_pairs';
  instruction: string;
  pairs: MatchPairItem[];
}

export interface MultipleChoiceOption {
  id: string;
  text: string;
  romanization?: string;
}

export interface MultipleChoiceExercise {
  id: string;
  kind: 'multiple_choice';
  instruction: string;
  prompt: string;
  promptRomanization?: string;
  speakText?: string;
  speakLang?: LanguageCode;
  options: MultipleChoiceOption[];
  correctOptionId: string;
  explanation?: string;
}

export interface ListenChooseExercise {
  id: string;
  kind: 'listen_choose';
  instruction: string;
  speakText: string;
  speakLang: LanguageCode;
  hintRomanization?: string;
  options: MultipleChoiceOption[];
  correctOptionId: string;
  displayAnswer: string;
}

export interface FillBlankExercise {
  id: string;
  kind: 'fill_blank';
  instruction: string;
  sentenceWithBlank: string;
  translationHint: string;
  romanization?: string;
  speakText: string;
  speakLang: LanguageCode;
  options: MultipleChoiceOption[];
  correctOptionId: string;
  grammarHint?: string;
  displayAnswer: string;
}

export interface TypeTranslationExercise {
  id: string;
  kind: 'type_translation';
  instruction: string;
  prompt: string;
  promptRomanization?: string;
  direction: 'to_target' | 'to_english';
  speakText: string;
  speakLang: LanguageCode;
  expectedAnswer: string;
  acceptedAnswers: string[];
  romanizationAnswer?: string;
  placeholder: string;
}

export interface SpeakBackExercise {
  id: string;
  kind: 'speak_back';
  instruction: string;
  targetText: string;
  romanization?: string;
  englishMeaning: string;
  speakLang: LanguageCode;
  acceptedPhrases: string[];
}

export type LessonExercise =
  | WordBankExercise
  | MatchPairsExercise
  | MultipleChoiceExercise
  | ListenChooseExercise
  | FillBlankExercise
  | TypeTranslationExercise
  | SpeakBackExercise;

export interface TaughtVocabItem {
  word: string;
  translation: string;
  pronunciation: string;
  example: string;
}

export interface LessonNodeData {
  id: string;
  kind: 'lesson';
  title: string;
  subtitle: string;
  focusLabel?: string;
  xpReward: number;
  gemsReward: number;
  exercises: LessonExercise[];
  taughtVocab: TaughtVocabItem[];
}

export interface ChestNodeData {
  id: string;
  kind: 'chest';
  title: string;
  gemsReward: number;
}

export interface StoryNodeData {
  id: string;
  kind: 'story';
  storyId: string;
  title: string;
  subtitle: string;
  xpReward: number;
  gemsReward: number;
}

export interface RoleplayNodeData {
  id: string;
  kind: 'roleplay';
  title: string;
  subtitle: string;
  scenarioId: ScenarioId;
  xpReward: number;
}

export type PathNode = LessonNodeData | ChestNodeData | StoryNodeData | RoleplayNodeData;

export interface CurriculumUnit {
  id: string;
  unitNumber: number;
  sectionId: CourseSectionId;
  stageLabel: StageLabel;
  title: string;
  subtitle: string;
  color: string;
  darkColor: string;
  softBg: string;
  grammarNote: GrammarNote;
  guidebookPhrases: { target: string; romanization?: string; english: string }[];
  nodes: PathNode[];
}

// ============================================================================
// Interactive Mini-Stories (Duolingo Stories Style)
// ============================================================================

export interface StoryWordGloss {
  word: string;
  meaning: string;
  rom?: string;
}

export interface StoryDialogueLine {
  id: string;
  type: 'narration' | 'dialogue';
  speaker?: string;
  speakerAvatarBg?: string;
  speakerInitial?: string;
  text: string;
  romanization?: string;
  translation: string;
  glosses: StoryWordGloss[];
}

export interface StoryQuestionStep {
  id: string;
  type: 'question';
  question: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
}

export type StoryStep = StoryDialogueLine | StoryQuestionStep;

export interface InteractiveStory {
  id: string;
  language: LanguageCode;
  stageLabel: StageLabel;
  unitNumber: number;
  title: string;
  nativeTitle: string;
  subtitle: string;
  accentColor: string;
  xpReward: number;
  gemsReward: number;
  estimatedMinutes: number;
  steps: StoryStep[];
}

// ============================================================================
// Script & Alphabet Trainer (Hindi Devanagari, Japanese Kana, Korean Hangul)
// ============================================================================

export type ScriptLanguageCode = 'hi' | 'ja' | 'ko';

export interface ScriptCharacter {
  id: string;
  glyph: string;
  sound: string;
  mnemonic: string;
  exampleWord: string;
  exampleRom: string;
  exampleMeaning: string;
}

export interface ScriptGroup {
  id: string;
  title: string;
  subtitle: string;
  characters: ScriptCharacter[];
}

export interface LanguageScriptDeck {
  language: ScriptLanguageCode;
  scriptName: string;
  tagline: string;
  accentColor: string;
  groups: ScriptGroup[];
}

// ============================================================================
// Mistakes Inbox & Spaced Repetition Types
// ============================================================================

export interface MistakeRecord {
  id: string;
  language: LanguageCode;
  source: 'lesson' | 'live_call' | 'story';
  prompt: string;
  userAnswer?: string;
  correctAnswer: string;
  explanation: string;
  romanization?: string;
  createdAt: number;
  resolvedCount: number;
}
