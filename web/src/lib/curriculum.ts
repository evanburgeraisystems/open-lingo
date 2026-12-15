import { getLanguageMeta, type LanguageCode } from './contract';
import {
  type ChestNodeData,
  COURSE_SECTIONS,
  type CourseSectionId,
  type CurriculumUnit,
  type FillBlankExercise,
  type InteractiveStory,
  type LanguageScriptDeck,
  type LessonExercise,
  type LessonNodeData,
  type ListenChooseExercise,
  type MatchPairItem,
  type MatchPairsExercise,
  type MistakeRecord,
  type MultipleChoiceExercise,
  type MultipleChoiceOption,
  type PathNode,
  type RawSentence,
  type RawUnitSpec,
  type RawWord,
  type RoleplayNodeData,
  type ScriptLanguageCode,
  type SpeakBackExercise,
  type StageLabel,
  type StoryNodeData,
  type TypeTranslationExercise,
  type WordBankExercise,
} from './course-types';
import { ALL_STORIES, COURSE_SPECS_BY_LANG, SCRIPT_DECKS } from '../data';
import { speakWithBestVoice } from './voice-engine';

export * from './course-types';

const SECTION_META_BY_ID = new Map(COURSE_SECTIONS.map((s) => [s.id, s]));

const FALLBACK_THEMES = [
  { color: '#18A4E8', darkColor: '#0277BD', softBg: '#E0F4FF' },
  { color: '#4F8FF7', darkColor: '#2563EB', softBg: '#EAF2FF' },
  { color: '#06B6D4', darkColor: '#0891B2', softBg: '#E6FAFC' },
  { color: '#9370F5', darkColor: '#7C3AED', softBg: '#F3EEFF' },
];

const SCRIPT_LANGS = new Set<ScriptLanguageCode>(['hi', 'ja', 'ko']);

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) || 1;
}

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = Math.abs(seed) || 1;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function buildUniqueOptions(
  correct: { text: string; romanization?: string },
  distractors: Array<{ text: string; romanization?: string }>,
  seed: number
): MultipleChoiceOption[] {
  const seen = new Set<string>([correct.text.trim().toLowerCase()]);
  const picked: MultipleChoiceOption[] = [
    { id: 'a', text: correct.text, romanization: correct.romanization },
  ];
  const ids = ['b', 'c', 'd'];

  for (const d of distractors) {
    if (picked.length >= 4) break;
    const key = d.text.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    picked.push({
      id: ids[picked.length - 1],
      text: d.text,
      romanization: d.romanization,
    });
  }

  return deterministicShuffle(picked, seed);
}

function getTypePlaceholder(lang: LanguageCode, direction: 'to_target' | 'to_english'): string {
  if (direction === 'to_english') return 'Type the English meaning...';
  if (lang === 'en') return 'Type the natural English phrase...';
  if (lang === 'hi') return 'Type in Hindi or romanized Hindi...';
  if (lang === 'ja') return 'Type in Japanese or romaji...';
  if (lang === 'ko') return 'Type in Korean or romanized Korean...';
  const meta = getLanguageMeta(lang);
  return `Type in ${meta.name}...`;
}

function buildWordExplanation(
  word: RawWord,
  mode: 'target_to_en' | 'en_to_target',
  lang: LanguageCode
): string {
  const exampleNote = word.example ? ` Example: "${word.example}"` : '';
  if (lang === 'en') {
    const meaning = word.en.charAt(0).toLowerCase() + word.en.slice(1);
    return `"${word.target}" is a natural way to express: ${meaning}.${exampleNote}`;
  }
  const romNote = word.rom ? ` (${word.rom})` : '';
  if (mode === 'target_to_en') {
    return `"${word.target}"${romNote} means "${word.en}".${exampleNote}`;
  }
  return `To say "${word.en}", use "${word.target}"${romNote}.${exampleNote}`;
}

function buildFillBlankHint(sentence: RawSentence, spec?: RawUnitSpec): string {
  if (sentence.grammarHint && sentence.grammarHint.trim().length > 0) {
    return sentence.grammarHint.trim();
  }
  const topicNote = spec?.grammarNote?.title ? ` from ${spec.grammarNote.title}` : '';
  return `Use "${sentence.blankAnswer}" here to fit the pattern${topicNote}. Full sentence: "${sentence.target}".`;
}

function makeFillBlankExercise(
  id: string,
  lang: LanguageCode,
  sentence: RawSentence,
  seed: number,
  spec?: RawUnitSpec
): FillBlankExercise {
  const options = buildUniqueOptions(
    { text: sentence.blankAnswer },
    sentence.blankDistractors.map((text) => ({ text })),
    seed
  );

  return {
    id,
    kind: 'fill_blank',
    instruction: 'Fill in the missing word',
    sentenceWithBlank: sentence.blankSentence,
    translationHint: sentence.en,
    romanization: sentence.rom,
    speakText: sentence.target,
    speakLang: lang,
    options,
    correctOptionId: 'a',
    grammarHint: buildFillBlankHint(sentence, spec),
    displayAnswer: sentence.target,
  };
}

function makeWordMultipleChoice(
  id: string,
  lang: LanguageCode,
  word: RawWord,
  distractorWords: RawWord[],
  mode: 'target_to_en' | 'en_to_target',
  seed: number
): MultipleChoiceExercise {
  if (mode === 'target_to_en') {
    return {
      id,
      kind: 'multiple_choice',
      instruction: 'Select the correct meaning',
      prompt: word.target,
      promptRomanization: word.rom,
      speakText: word.target,
      speakLang: lang,
      options: buildUniqueOptions(
        { text: word.en },
        distractorWords.map((d) => ({ text: d.en })),
        seed
      ),
      correctOptionId: 'a',
      explanation: buildWordExplanation(word, 'target_to_en', lang),
    };
  }

  return {
    id,
    kind: 'multiple_choice',
    instruction: lang === 'en' ? 'Choose the natural English phrase' : 'Select the matching phrase',
    prompt: word.en,
    options: buildUniqueOptions(
      { text: word.target, romanization: word.rom },
      distractorWords.map((d) => ({ text: d.target, romanization: d.rom })),
      seed
    ),
    correctOptionId: 'a',
    explanation: buildWordExplanation(word, 'en_to_target', lang),
  };
}

function makeGrammarMultipleChoice(
  id: string,
  lang: LanguageCode,
  spec: RawUnitSpec,
  sentence: RawSentence,
  fallbackSentences: RawSentence[],
  seed: number
): MultipleChoiceExercise {
  const blankPattern = /_{2,}/;
  const hasBlank = blankPattern.test(sentence.blankSentence);
  const hint = buildFillBlankHint(sentence, spec);
  const tipSuffix =
    spec.grammarNote.tip && !hint.includes(spec.grammarNote.tip)
      ? ` Tip: ${spec.grammarNote.tip}`
      : '';

  if (hasBlank && sentence.blankDistractors.length >= 2) {
    const correctFull = sentence.blankSentence.replace(blankPattern, sentence.blankAnswer);
    const distractorFulls = sentence.blankDistractors.map((choice) => ({
      text: sentence.blankSentence.replace(blankPattern, choice),
    }));
    const options = buildUniqueOptions(
      { text: correctFull, romanization: sentence.rom },
      distractorFulls,
      seed
    );
    if (options.length >= 3) {
      return {
        id,
        kind: 'multiple_choice',
        instruction: 'Choose the sentence with the right wording',
        prompt: sentence.en,
        speakText: sentence.target,
        speakLang: lang,
        options,
        correctOptionId: 'a',
        explanation: `${hint}${tipSuffix}`,
      };
    }
  }

  return {
    id,
    kind: 'multiple_choice',
    instruction: 'Choose the natural way to say this',
    prompt: sentence.en,
    speakText: sentence.target,
    speakLang: lang,
    options: buildUniqueOptions(
      { text: sentence.target, romanization: sentence.rom },
      fallbackSentences.map((s) => ({ text: s.target, romanization: s.rom })),
      seed
    ),
    correctOptionId: 'a',
    explanation: `${hint}${tipSuffix}`,
  };
}

function makeListenWordExercise(
  id: string,
  lang: LanguageCode,
  word: RawWord,
  distractorWords: RawWord[],
  mode: 'pick_target' | 'pick_english',
  seed: number
): ListenChooseExercise {
  if (mode === 'pick_target') {
    return {
      id,
      kind: 'listen_choose',
      instruction: 'Tap the speaker and choose what you hear',
      speakText: word.target,
      speakLang: lang,
      hintRomanization: word.rom,
      options: buildUniqueOptions(
        { text: word.target, romanization: word.rom },
        distractorWords.map((d) => ({ text: d.target, romanization: d.rom })),
        seed
      ),
      correctOptionId: 'a',
      displayAnswer: `${word.target} (${word.en})`,
    };
  }

  return {
    id,
    kind: 'listen_choose',
    instruction: 'Listen carefully and pick the English meaning',
    speakText: word.target,
    speakLang: lang,
    hintRomanization: word.rom,
    options: buildUniqueOptions(
      { text: word.en },
      distractorWords.map((d) => ({ text: d.en })),
      seed
    ),
    correctOptionId: 'a',
    displayAnswer: `${word.en} (${word.target})`,
  };
}

function makeListenSentenceExercise(
  id: string,
  lang: LanguageCode,
  sentence: RawSentence,
  distractorSentences: RawSentence[],
  seed: number,
  instruction = 'Listen to the sentence and pick its meaning'
): ListenChooseExercise {
  return {
    id,
    kind: 'listen_choose',
    instruction,
    speakText: sentence.target,
    speakLang: lang,
    hintRomanization: sentence.rom,
    options: buildUniqueOptions(
      { text: sentence.en },
      distractorSentences.map((d) => ({ text: d.en })),
      seed
    ),
    correctOptionId: 'a',
    displayAnswer: `${sentence.en} (${sentence.target})`,
  };
}

function makeWordBankExercise(
  id: string,
  lang: LanguageCode,
  sentence: RawSentence,
  seed: number
): WordBankExercise {
  const bankTokens = deterministicShuffle([...sentence.tokens, ...sentence.distractors], seed);
  return {
    id,
    kind: 'word_bank',
    instruction: lang === 'en' ? 'Build the natural English phrase' : 'Tap the words to translate',
    prompt: sentence.en,
    promptRomanization: sentence.rom,
    speakText: sentence.target,
    speakLang: lang,
    correctTokens: sentence.tokens,
    bankTokens,
    displayAnswer: sentence.target,
  };
}

function makeMatchPairsExercise(
  id: string,
  pairWords: RawWord[]
): MatchPairsExercise {
  return {
    id,
    kind: 'match_pairs',
    instruction: 'Tap the matching pairs',
    pairs: pairWords.map((w, idx) => ({
      id: `${id}-p${idx}`,
      target: w.target,
      romanization: w.rom,
      english: w.en,
    })),
  };
}

function makeTypeWordExercise(
  id: string,
  lang: LanguageCode,
  word: RawWord,
  direction: 'to_target' | 'to_english'
): TypeTranslationExercise {
  const effectiveDirection = lang === 'en' ? 'to_target' : direction;
  if (effectiveDirection === 'to_english') {
    return {
      id,
      kind: 'type_translation',
      instruction: 'Type the English meaning',
      prompt: word.target,
      promptRomanization: word.rom,
      direction: 'to_english',
      speakText: word.target,
      speakLang: lang,
      expectedAnswer: word.en,
      acceptedAnswers: word.en
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean),
      placeholder: getTypePlaceholder(lang, 'to_english'),
    };
  }

  return {
    id,
    kind: 'type_translation',
    instruction: lang === 'en' ? 'Type the natural English phrase' : 'Type the translation',
    prompt: word.en,
    direction: 'to_target',
    speakText: word.target,
    speakLang: lang,
    expectedAnswer: word.target,
    acceptedAnswers: [word.target],
    romanizationAnswer: word.rom,
    placeholder: getTypePlaceholder(lang, 'to_target'),
  };
}

function makeTypeSentenceExercise(
  id: string,
  lang: LanguageCode,
  sentence: RawSentence,
  direction: 'to_target' | 'to_english'
): TypeTranslationExercise {
  const effectiveDirection = lang === 'en' ? 'to_target' : direction;
  if (effectiveDirection === 'to_english') {
    return {
      id,
      kind: 'type_translation',
      instruction: 'Translate this sentence into English',
      prompt: sentence.target,
      promptRomanization: sentence.rom,
      direction: 'to_english',
      speakText: sentence.target,
      speakLang: lang,
      expectedAnswer: sentence.en,
      acceptedAnswers: [sentence.en],
      placeholder: getTypePlaceholder(lang, 'to_english'),
    };
  }

  return {
    id,
    kind: 'type_translation',
    instruction: lang === 'en' ? 'Type this phrase cleanly' : 'Type this sentence',
    prompt: sentence.en,
    direction: 'to_target',
    speakText: sentence.target,
    speakLang: lang,
    expectedAnswer: sentence.target,
    acceptedAnswers: Array.from(new Set([sentence.target, ...(sentence.acceptedAnswers ?? [])])),
    romanizationAnswer: sentence.rom,
    placeholder: getTypePlaceholder(lang, 'to_target'),
  };
}

function makeSpeakBackExercise(
  id: string,
  lang: LanguageCode,
  targetText: string,
  englishMeaning: string,
  romanization?: string,
  acceptedPhrases?: string[]
): SpeakBackExercise {
  const phrases = Array.from(
    new Set([targetText, ...(acceptedPhrases ?? []), ...(romanization ? [romanization] : [])])
  );
  return {
    id,
    kind: 'speak_back',
    instruction: 'Tap the mic and say this out loud',
    targetText,
    romanization,
    englishMeaning,
    speakLang: lang,
    acceptedPhrases: phrases,
  };
}

const LESSON_FOCUS_LABELS: readonly [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
] = [
  'New Words',
  'More Vocabulary',
  'Sentence Builder',
  'Grammar Practice',
  'Listening Boost',
  'Listen & Speak',
  'Active Recall Typing',
  'Speed Match & Mix',
  'Speak Out Loud',
  'Unit Mastery Review',
];

const LESSON_XP_REWARDS: readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
] = [20, 20, 25, 25, 25, 30, 30, 30, 35, 40];

const LESSON_GEM_REWARDS: readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
] = [10, 10, 10, 10, 12, 12, 12, 12, 15, 15];

type LessonIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/**
 * Builds 7 genuinely differentiated, progressively sequenced exercises per lesson
 * across all 10 lessons of a unit (240 lessons per language = 1,920 total):
 * - l1 (idx 0): New Words (words 0–3 + sentence 0)
 * - l2 (idx 1): More Vocabulary (words 4–7 + sentence 1)
 * - l3 (idx 2): Sentence Builder (sentence 2 + word bank & blanks)
 * - l4 (idx 3): Grammar Practice (sentence 3 + grammar blanks & typing)
 * - l5 (idx 4): Listening Boost (audio-first listening across words & sentences 0–2)
 * - l6 (idx 5): Listen & Speak (sentence 4 + speak-back & listening)
 * - l7 (idx 6): Active Recall Typing (forgiving typing drills across sentences 1–4 + blanks)
 * - l8 (idx 7): Speed Match & Mix (2 Match Pairs sets + mixed drills across words 0–7 & sentences 4–5)
 * - l9 (idx 8): Speak Out Loud (speak-back + listening + word bank across sentences 0, 2, 4, 5)
 * - l10 (idx 9): Unit Mastery Review (full unit synthesis across all 8 words & sentence 5)
 */
function buildLessonExercises(
  lang: LanguageCode,
  spec: RawUnitSpec,
  lessonIdx: LessonIndex
): LessonExercise[] {
  const words = spec.words;
  const sentences = spec.sentences;
  const baseId = `${lang}-u${spec.unitNumber}-l${lessonIdx + 1}`;
  const seed = hashSeed(baseId);

  const w = (i: number) => words[i % words.length];
  const s = (i: number) => sentences[i % sentences.length];

  if (lessonIdx === 0) {
    // l1: New Words (words 0–3 + sentence 0)
    const ex1 = makeWordMultipleChoice(
      `${baseId}-ex1`,
      lang,
      w(0),
      [w(1), w(2), w(3), w(4)],
      'target_to_en',
      seed + 1
    );
    const ex2 = makeListenWordExercise(
      `${baseId}-ex2`,
      lang,
      w(1),
      [w(0), w(2), w(3), w(5)],
      'pick_target',
      seed + 2
    );
    const ex3 = makeMatchPairsExercise(`${baseId}-ex3`, [w(0), w(1), w(2), w(3)]);
    const ex4 = makeWordBankExercise(`${baseId}-ex4`, lang, s(0), seed + 4);
    const ex5 = makeFillBlankExercise(`${baseId}-ex5`, lang, s(0), seed + 5, spec);
    const ex6 = makeListenSentenceExercise(
      `${baseId}-ex6`,
      lang,
      s(0),
      [s(1), s(2), s(3), s(4)],
      seed + 6
    );
    const ex7 = makeWordMultipleChoice(
      `${baseId}-ex7`,
      lang,
      w(2),
      [w(0), w(1), w(3), w(6)],
      'en_to_target',
      seed + 7
    );

    return [ex1, ex2, ex3, ex4, ex5, ex6, ex7];
  }

  if (lessonIdx === 1) {
    // l2: More Vocabulary (words 4–7 + sentence 1)
    const ex1 = makeWordMultipleChoice(
      `${baseId}-ex1`,
      lang,
      w(4),
      [w(5), w(6), w(7), w(0)],
      'target_to_en',
      seed + 11
    );
    const ex2 = makeListenWordExercise(
      `${baseId}-ex2`,
      lang,
      w(5),
      [w(4), w(6), w(7), w(1)],
      'pick_target',
      seed + 12
    );
    const ex3 = makeMatchPairsExercise(`${baseId}-ex3`, [w(4), w(5), w(6), w(7)]);
    const ex4 = makeWordBankExercise(`${baseId}-ex4`, lang, s(1), seed + 14);
    const ex5 = makeFillBlankExercise(`${baseId}-ex5`, lang, s(1), seed + 15, spec);
    const ex6 = makeTypeWordExercise(`${baseId}-ex6`, lang, w(6), 'to_english');
    const ex7 = makeListenWordExercise(
      `${baseId}-ex7`,
      lang,
      w(7),
      [w(4), w(5), w(6), w(2)],
      'pick_english',
      seed + 17
    );

    return [ex1, ex2, ex3, ex4, ex5, ex6, ex7];
  }

  if (lessonIdx === 2) {
    // l3: Sentence Builder (sentence 2 + word bank & blanks)
    const ex1 = makeWordBankExercise(`${baseId}-ex1`, lang, s(2), seed + 21);
    const ex2 = makeFillBlankExercise(`${baseId}-ex2`, lang, s(2), seed + 22, spec);
    const ex3 = makeListenSentenceExercise(
      `${baseId}-ex3`,
      lang,
      s(2),
      [s(0), s(1), s(3), s(4)],
      seed + 23
    );
    const ex4 = makeTypeSentenceExercise(`${baseId}-ex4`, lang, s(2), 'to_target');
    const ex5 = makeMatchPairsExercise(`${baseId}-ex5`, [w(0), w(2), w(4), w(6)]);
    const ex6 = makeSpeakBackExercise(
      `${baseId}-ex6`,
      lang,
      s(2).target,
      s(2).en,
      s(2).rom,
      s(2).acceptedAnswers
    );
    const ex7 = makeWordBankExercise(`${baseId}-ex7`, lang, s(0), seed + 27);

    return [ex1, ex2, ex3, ex4, ex5, ex6, ex7];
  }

  if (lessonIdx === 3) {
    // l4: Grammar Practice (sentence 3 + grammar blanks & typing)
    const ex1 = makeFillBlankExercise(`${baseId}-ex1`, lang, s(3), seed + 31, spec);
    const ex2 = makeFillBlankExercise(`${baseId}-ex2`, lang, s(1), seed + 32, spec);
    const ex3 = makeWordBankExercise(`${baseId}-ex3`, lang, s(3), seed + 33);
    const ex4 = makeTypeSentenceExercise(`${baseId}-ex4`, lang, s(3), 'to_target');
    const ex5 = makeGrammarMultipleChoice(
      `${baseId}-ex5`,
      lang,
      spec,
      s(2),
      [s(0), s(1), s(4), s(5)],
      seed + 35
    );
    const ex6 = makeListenSentenceExercise(
      `${baseId}-ex6`,
      lang,
      s(3),
      [s(0), s(1), s(2), s(4)],
      seed + 36
    );
    const ex7 = makeSpeakBackExercise(
      `${baseId}-ex7`,
      lang,
      s(3).target,
      s(3).en,
      s(3).rom,
      s(3).acceptedAnswers
    );

    return [ex1, ex2, ex3, ex4, ex5, ex6, ex7];
  }

  if (lessonIdx === 4) {
    // l5: Listening Boost (audio-first listening across words & sentences 0–2)
    const ex1 = makeListenWordExercise(
      `${baseId}-ex1`,
      lang,
      w(0),
      [w(2), w(4), w(6), w(7)],
      'pick_english',
      seed + 41
    );
    const ex2 = makeListenWordExercise(
      `${baseId}-ex2`,
      lang,
      w(2),
      [w(1), w(3), w(5), w(7)],
      'pick_target',
      seed + 42
    );
    const ex3 = makeListenSentenceExercise(
      `${baseId}-ex3`,
      lang,
      s(0),
      [s(1), s(2), s(3), s(4)],
      seed + 43,
      'Listen closely and pick the meaning'
    );
    const ex4 = makeListenWordExercise(
      `${baseId}-ex4`,
      lang,
      w(4),
      [w(0), w(3), w(5), w(6)],
      'pick_english',
      seed + 44
    );
    const ex5 = makeListenSentenceExercise(
      `${baseId}-ex5`,
      lang,
      s(1),
      [s(0), s(2), s(4), s(5)],
      seed + 45,
      'Hear the natural phrasing and choose what it means'
    );
    const ex6 = makeListenWordExercise(
      `${baseId}-ex6`,
      lang,
      w(6),
      [w(1), w(2), w(4), w(7)],
      'pick_target',
      seed + 46
    );
    const ex7 = makeListenSentenceExercise(
      `${baseId}-ex7`,
      lang,
      s(2),
      [s(0), s(1), s(3), s(5)],
      seed + 47,
      'Listen to the full sentence and pick its meaning'
    );

    return [ex1, ex2, ex3, ex4, ex5, ex6, ex7];
  }

  if (lessonIdx === 5) {
    // l6: Listen & Speak (sentence 4 + speak-back & listening)
    const ex1 = makeListenWordExercise(
      `${baseId}-ex1`,
      lang,
      w(3),
      [w(0), w(4), w(6), w(7)],
      'pick_english',
      seed + 51
    );
    const ex2 = makeListenSentenceExercise(
      `${baseId}-ex2`,
      lang,
      s(4),
      [s(0), s(1), s(2), s(3)],
      seed + 52,
      'Listen closely to the full sentence and pick its meaning'
    );
    const ex3 = makeSpeakBackExercise(
      `${baseId}-ex3`,
      lang,
      s(4).target,
      s(4).en,
      s(4).rom,
      s(4).acceptedAnswers
    );
    const ex4 = makeWordBankExercise(`${baseId}-ex4`, lang, s(4), seed + 54);
    const ex5 = makeFillBlankExercise(`${baseId}-ex5`, lang, s(4), seed + 55, spec);
    const ex6 = makeMatchPairsExercise(`${baseId}-ex6`, [w(1), w(3), w(5), w(7)]);
    const ex7 = makeTypeSentenceExercise(`${baseId}-ex7`, lang, s(4), 'to_target');

    return [ex1, ex2, ex3, ex4, ex5, ex6, ex7];
  }

  if (lessonIdx === 6) {
    // l7: Active Recall Typing (forgiving typing drills across sentences 1–4 + blanks)
    const ex1 = makeTypeWordExercise(`${baseId}-ex1`, lang, w(1), 'to_target');
    const ex2 = makeFillBlankExercise(`${baseId}-ex2`, lang, s(1), seed + 62, spec);
    const ex3 = makeTypeSentenceExercise(`${baseId}-ex3`, lang, s(1), 'to_target');
    const ex4 = makeTypeWordExercise(`${baseId}-ex4`, lang, w(5), 'to_target');
    const ex5 = makeTypeSentenceExercise(`${baseId}-ex5`, lang, s(2), 'to_english');
    const ex6 = makeFillBlankExercise(`${baseId}-ex6`, lang, s(4), seed + 66, spec);
    const ex7 = makeTypeSentenceExercise(`${baseId}-ex7`, lang, s(3), 'to_target');

    return [ex1, ex2, ex3, ex4, ex5, ex6, ex7];
  }

  if (lessonIdx === 7) {
    // l8: Speed Match & Mix (2 Match Pairs sets + mixed drills across words 0–7 & sentences 4–5)
    const ex1 = makeMatchPairsExercise(`${baseId}-ex1`, [w(0), w(1), w(4), w(5)]);
    const ex2 = makeWordMultipleChoice(
      `${baseId}-ex2`,
      lang,
      w(3),
      [w(0), w(1), w(5), w(7)],
      'en_to_target',
      seed + 72
    );
    const ex3 = makeWordBankExercise(`${baseId}-ex3`, lang, s(4), seed + 73);
    const ex4 = makeMatchPairsExercise(`${baseId}-ex4`, [w(2), w(3), w(6), w(7)]);
    const ex5 = makeGrammarMultipleChoice(
      `${baseId}-ex5`,
      lang,
      spec,
      s(4),
      [s(0), s(1), s(2), s(3)],
      seed + 75
    );
    const ex6 = makeListenWordExercise(
      `${baseId}-ex6`,
      lang,
      w(7),
      [w(0), w(2), w(4), w(5)],
      'pick_target',
      seed + 76
    );
    const ex7 = makeWordMultipleChoice(
      `${baseId}-ex7`,
      lang,
      w(6),
      [w(0), w(2), w(3), w(4)],
      'target_to_en',
      seed + 77
    );

    return [ex1, ex2, ex3, ex4, ex5, ex6, ex7];
  }

  if (lessonIdx === 8) {
    // l9: Speak Out Loud (speak-back + listening + word bank across sentences 0, 2, 4, 5)
    const ex1 = makeListenSentenceExercise(
      `${baseId}-ex1`,
      lang,
      s(0),
      [s(2), s(3), s(4), s(5)],
      seed + 81,
      'Listen first, then get ready to speak it aloud'
    );
    const ex2 = makeSpeakBackExercise(
      `${baseId}-ex2`,
      lang,
      s(0).target,
      s(0).en,
      s(0).rom,
      s(0).acceptedAnswers
    );
    const ex3 = makeWordBankExercise(`${baseId}-ex3`, lang, s(2), seed + 83);
    const ex4 = makeSpeakBackExercise(
      `${baseId}-ex4`,
      lang,
      s(2).target,
      s(2).en,
      s(2).rom,
      s(2).acceptedAnswers
    );
    const ex5 = makeListenSentenceExercise(
      `${baseId}-ex5`,
      lang,
      s(4),
      [s(0), s(1), s(2), s(5)],
      seed + 85,
      'Catch the rhythm and pick the right meaning'
    );
    const ex6 = makeSpeakBackExercise(
      `${baseId}-ex6`,
      lang,
      s(4).target,
      s(4).en,
      s(4).rom,
      s(4).acceptedAnswers
    );
    const ex7 = makeSpeakBackExercise(
      `${baseId}-ex7`,
      lang,
      s(5).target,
      s(5).en,
      s(5).rom,
      s(5).acceptedAnswers
    );

    return [ex1, ex2, ex3, ex4, ex5, ex6, ex7];
  }

  // l10 (idx 9): Unit Mastery Review (full unit synthesis across all 8 words & sentence 5)
  const ex1 = makeMatchPairsExercise(`${baseId}-ex1`, [w(0), w(3), w(5), w(7)]);
  const ex2 = makeFillBlankExercise(`${baseId}-ex2`, lang, s(5), seed + 92, spec);
  const ex3 = makeWordBankExercise(`${baseId}-ex3`, lang, s(5), seed + 93);
  const ex4 = makeTypeSentenceExercise(`${baseId}-ex4`, lang, s(5), 'to_target');
  const ex5 = makeListenSentenceExercise(
    `${baseId}-ex5`,
    lang,
    s(5),
    [s(1), s(2), s(3), s(4)],
    seed + 95,
    'Listen to the full sentence and pick its meaning'
  );
  const ex6 = makeSpeakBackExercise(
    `${baseId}-ex6`,
    lang,
    s(5).target,
    s(5).en,
    s(5).rom,
    s(5).acceptedAnswers
  );
  const ex7 = makeTypeSentenceExercise(`${baseId}-ex7`, lang, s(0), 'to_english');

  return [ex1, ex2, ex3, ex4, ex5, ex6, ex7];
}

function getLessonTaughtWords(spec: RawUnitSpec, lessonIdx: LessonIndex): RawWord[] {
  const words = spec.words;
  const w = (i: number) => words[i % words.length];
  if (lessonIdx === 0) return [w(0), w(1), w(2), w(3)];
  if (lessonIdx === 1) return [w(4), w(5), w(6), w(7)];
  if (lessonIdx === 2) return [w(0), w(4)];
  if (lessonIdx === 3) return [w(1), w(5)];
  if (lessonIdx === 4) return [w(0), w(2), w(4), w(6)];
  if (lessonIdx === 5) return [w(2), w(6)];
  if (lessonIdx === 6) return [w(1), w(5)];
  if (lessonIdx === 7) return [w(3), w(7)];
  if (lessonIdx === 8) return [w(0), w(3), w(6)];
  return [w(3), w(7)];
}

function getLessonTitleAndSubtitle(
  langName: string,
  spec: RawUnitSpec,
  lessonIdx: LessonIndex
): { title: string; subtitle: string } {
  switch (lessonIdx) {
    case 0:
      return {
        title: spec.lessonTitles[0] ?? `${spec.title} · Part 1`,
        subtitle: spec.lessonSubtitles[0] ?? LESSON_FOCUS_LABELS[0],
      };
    case 1:
      return {
        title: spec.lessonTitles[1] ?? `${spec.title} · Part 2`,
        subtitle: spec.lessonSubtitles[1] ?? LESSON_FOCUS_LABELS[1],
      };
    case 2:
      return {
        title: spec.lessonTitles[2] ?? `${spec.title} · Part 3`,
        subtitle: spec.lessonSubtitles[2] ?? LESSON_FOCUS_LABELS[2],
      };
    case 3:
      return {
        title: spec.lessonTitles[3] ?? `${spec.title} · Part 4`,
        subtitle: spec.lessonSubtitles[3] ?? LESSON_FOCUS_LABELS[3],
      };
    case 4:
      return {
        title: `Listening: ${spec.title}`,
        subtitle: `Train your ear on natural ${langName} words and phrases`,
      };
    case 5:
      return {
        title: spec.lessonTitles[4] ?? `${spec.title} · Part 6`,
        subtitle: spec.lessonSubtitles[4] ?? LESSON_FOCUS_LABELS[5],
      };
    case 6:
      return {
        title: `Typing Drill: ${spec.title}`,
        subtitle: `Type real ${langName} phrases from memory`,
      };
    case 7:
      return {
        title: `Rapid Mix: ${spec.title}`,
        subtitle: 'Fast matching and mixed review across all 8 words',
      };
    case 8:
      return {
        title: `Speaking Studio: ${spec.title}`,
        subtitle: 'Say real sentences aloud with confidence',
      };
    case 9:
    default:
      return {
        title: spec.lessonTitles[5] ?? `${spec.title} · Mastery Review`,
        subtitle: spec.lessonSubtitles[5] ?? LESSON_FOCUS_LABELS[9],
      };
  }
}

function compileUnits(lang: LanguageCode, specs: RawUnitSpec[]): CurriculumUnit[] {
  const langName = getLanguageMeta(lang).name;
  const usedStoryIds = new Set<string>();

  return specs.map((spec, idx) => {
    const sectionMeta = SECTION_META_BY_ID.get(spec.sectionId);
    const fallbackTheme = FALLBACK_THEMES[idx % FALLBACK_THEMES.length];
    const color = sectionMeta?.accentColor ?? fallbackTheme.color;
    const darkColor = sectionMeta?.darkColor ?? fallbackTheme.darkColor;
    const softBg = sectionMeta?.softBg ?? fallbackTheme.softBg;

    const lessonIndices: LessonIndex[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const lessonNodes: LessonNodeData[] = lessonIndices.map((lessonIdx) => {
      const taught = getLessonTaughtWords(spec, lessonIdx).map((w) => ({
        word: w.target,
        translation: w.en,
        pronunciation: w.rom || '',
        example: w.example,
      }));
      const meta = getLessonTitleAndSubtitle(langName, spec, lessonIdx);
      return {
        id: `${lang}-u${spec.unitNumber}-l${lessonIdx + 1}`,
        kind: 'lesson',
        title: meta.title,
        subtitle: meta.subtitle,
        focusLabel: LESSON_FOCUS_LABELS[lessonIdx],
        xpReward: LESSON_XP_REWARDS[lessonIdx],
        gemsReward: LESSON_GEM_REWARDS[lessonIdx],
        exercises: buildLessonExercises(lang, spec, lessonIdx),
        taughtVocab: taught,
      };
    });

    const chestNode: ChestNodeData = {
      id: `${lang}-u${spec.unitNumber}-chest`,
      kind: 'chest',
      title: `Unit ${spec.unitNumber} Gem Chest`,
      gemsReward: 25,
    };

    const roleplayNode: RoleplayNodeData = {
      id: `${lang}-u${spec.unitNumber}-roleplay`,
      kind: 'roleplay',
      title: spec.roleplayTitle,
      subtitle: spec.roleplaySubtitle,
      scenarioId: spec.scenarioId,
      xpReward: 50,
    };

    // Clean path node arrangement:
    // l1 -> l2 -> l3 -> Chest (+25 Gems) -> l4 -> l5 -> l6 -> [Story Node] -> l7 -> l8 -> l9 -> l10 -> Live Roleplay
    const nodes: PathNode[] = [
      lessonNodes[0],
      lessonNodes[1],
      lessonNodes[2],
      chestNode,
      lessonNodes[3],
      lessonNodes[4],
      lessonNodes[5],
    ];

    // Map stories 6, 7, 8 evenly onto Beginner (U5), Conversational (U17), Confident (U24)
    // alongside authored stories 1 (U2), 2 (U7), 3 (U9), 4 (U14), 5 (U19) => 2 stories per stage, 8/lang!
    const fallbackStoryId =
      spec.unitNumber === 5
        ? `${lang}-story-6`
        : spec.unitNumber === 17
          ? `${lang}-story-7`
          : spec.unitNumber === 24
            ? `${lang}-story-8`
            : undefined;
    const candidateStoryId = spec.storyId ?? fallbackStoryId;
    const resolvedStory = candidateStoryId ? getStoryById(candidateStoryId) : undefined;

    if (
      candidateStoryId &&
      !usedStoryIds.has(candidateStoryId) &&
      (spec.storyId || resolvedStory)
    ) {
      usedStoryIds.add(candidateStoryId);
      const storyNode: StoryNodeData = {
        id: `${lang}-u${spec.unitNumber}-story`,
        kind: 'story',
        storyId: candidateStoryId,
        title: resolvedStory ? resolvedStory.title : `Story: ${spec.title}`,
        subtitle: resolvedStory
          ? resolvedStory.subtitle
          : 'Interactive dialogue & listening mini-story',
        xpReward: resolvedStory?.xpReward ?? 35,
        gemsReward: resolvedStory?.gemsReward ?? 15,
      };
      nodes.push(storyNode);
    }

    nodes.push(
      lessonNodes[6],
      lessonNodes[7],
      lessonNodes[8],
      lessonNodes[9],
      roleplayNode
    );

    return {
      id: `${lang}-unit-${spec.unitNumber}`,
      unitNumber: spec.unitNumber,
      sectionId: spec.sectionId,
      stageLabel: spec.stageLabel,
      title: spec.title,
      subtitle: spec.subtitle,
      color,
      darkColor,
      softBg,
      grammarNote: spec.grammarNote,
      guidebookPhrases: spec.words.map((w) => ({
        target: w.target,
        romanization: w.rom,
        english: w.en,
      })),
      nodes,
    };
  });
}

const COMPILED_CACHE = new Map<LanguageCode, CurriculumUnit[]>();

export function getCourseUnits(language: LanguageCode): CurriculumUnit[] {
  const cached = COMPILED_CACHE.get(language);
  if (cached) return cached;
  const specs = COURSE_SPECS_BY_LANG[language] ?? [];
  const compiled = compileUnits(language, specs);
  COMPILED_CACHE.set(language, compiled);
  return compiled;
}

/** Backwards-compatible alias for getCourseUnits */
export const getCurriculumForLanguage = getCourseUnits;

export function getUnitsBySection(
  language: LanguageCode,
  sectionId: CourseSectionId
): CurriculumUnit[] {
  return getCourseUnits(language).filter((unit) => unit.sectionId === sectionId);
}

export function getCourseStats(
  language: LanguageCode,
  completedNodes: Record<string, number>
): {
  totalLessons: number;
  completedLessons: number;
  totalUnits: number;
  totalWords: number;
  percent: number;
} {
  const units = getCourseUnits(language);
  const specs = COURSE_SPECS_BY_LANG[language] ?? [];

  let totalLessons = 0;
  let completedLessons = 0;

  for (const unit of units) {
    for (const node of unit.nodes) {
      if (node.kind === 'lesson') {
        totalLessons += 1;
        if ((completedNodes[node.id] ?? 0) > 0) {
          completedLessons += 1;
        }
      }
    }
  }

  const uniqueWords = new Set<string>();
  for (const spec of specs) {
    for (const w of spec.words) {
      uniqueWords.add(w.target.trim().toLowerCase());
    }
  }

  return {
    totalLessons,
    completedLessons,
    totalUnits: units.length,
    totalWords: uniqueWords.size,
    percent: totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
  };
}

export function getStoriesForLanguage(language: LanguageCode): InteractiveStory[] {
  return ALL_STORIES.filter((story) => story.language === language);
}

export function getStoryById(storyId: string): InteractiveStory | undefined {
  return ALL_STORIES.find((story) => story.id === storyId);
}

export function getScriptDeck(language: LanguageCode): LanguageScriptDeck | null {
  if (!SCRIPT_LANGS.has(language as ScriptLanguageCode)) return null;
  return SCRIPT_DECKS[language as ScriptLanguageCode] ?? null;
}

export function getAllVocabPairsForLanguage(language: LanguageCode): MatchPairItem[] {
  const specs = COURSE_SPECS_BY_LANG[language] ?? [];
  const seen = new Set<string>();
  const pairs: MatchPairItem[] = [];

  for (const spec of specs) {
    for (const w of spec.words) {
      const key = w.target.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      pairs.push({
        id: `${language}-pair-${pairs.length}`,
        target: w.target,
        romanization: w.rom,
        english: w.en,
      });
    }
  }

  return pairs;
}

export function buildMistakeReviewLesson(
  language: LanguageCode,
  mistakes: MistakeRecord[]
): LessonNodeData | null {
  const langMistakes = mistakes.filter((m) => m.language === language).slice(0, 8);
  if (langMistakes.length === 0) return null;

  const vocabPool = getAllVocabPairsForLanguage(language);
  const exercises: LessonExercise[] = langMistakes.map((mistake, idx) => {
    const useTyping = idx % 2 === 1 && mistake.correctAnswer.length <= 48;
    if (useTyping) {
      const ex: TypeTranslationExercise = {
        id: `mistake-ex-${mistake.id}`,
        kind: 'type_translation',
        instruction: 'Fix your past mistake — type the right answer',
        prompt: mistake.prompt,
        direction: 'to_target',
        speakText: mistake.correctAnswer,
        speakLang: language,
        expectedAnswer: mistake.correctAnswer,
        acceptedAnswers: [mistake.correctAnswer],
        romanizationAnswer: mistake.romanization,
        placeholder: getTypePlaceholder(language, 'to_target'),
      };
      return ex;
    }

    const seed = hashSeed(`${mistake.id}-${idx}`);
    const distractorCandidates: Array<{ text: string; romanization?: string }> =
      deterministicShuffle(vocabPool, seed)
        .filter((p) => p.target.trim().toLowerCase() !== mistake.correctAnswer.trim().toLowerCase())
        .slice(0, 5)
        .map((p) => ({ text: p.target, romanization: p.romanization }));

    if (
      mistake.userAnswer &&
      mistake.userAnswer.trim() &&
      mistake.userAnswer.trim().toLowerCase() !== mistake.correctAnswer.trim().toLowerCase()
    ) {
      distractorCandidates.unshift({ text: mistake.userAnswer.trim() });
    }

    const ex: MultipleChoiceExercise = {
      id: `mistake-ex-${mistake.id}`,
      kind: 'multiple_choice',
      instruction: 'Choose the right correction',
      prompt: mistake.prompt,
      speakText: mistake.correctAnswer,
      speakLang: language,
      options: buildUniqueOptions(
        { text: mistake.correctAnswer, romanization: mistake.romanization },
        distractorCandidates,
        seed + 7
      ),
      correctOptionId: 'a',
      explanation: mistake.explanation || `Correct answer: "${mistake.correctAnswer}".`,
    };
    return ex;
  });

  return {
    id: `mistake-review-${language}`,
    kind: 'lesson',
    title: 'Mistakes Review',
    subtitle: `Master ${langMistakes.length} recent ${langMistakes.length === 1 ? 'slip-up' : 'slip-ups'}`,
    focusLabel: 'Mistakes Review',
    xpReward: 20,
    gemsReward: 10,
    exercises,
    taughtVocab: [],
  };
}

export function buildQuickHeartPracticeLesson(language: LanguageCode): LessonNodeData {
  const specs = COURSE_SPECS_BY_LANG[language] ?? [];
  const unit1 = specs[0];
  const baseId = `heart-practice-${language}`;
  const seed = hashSeed(baseId);

  if (!unit1) {
    return {
      id: baseId,
      kind: 'lesson',
      title: 'Quick Heart Practice',
      subtitle: 'Warm up to earn back a heart',
      focusLabel: 'Heart Warm-Up',
      xpReward: 15,
      gemsReward: 5,
      exercises: [getQuickPracticeQuestion(language)],
      taughtVocab: [],
    };
  }

  const words = unit1.words;
  const sentence = unit1.sentences[0];

  const ex1 = makeWordMultipleChoice(
    `${baseId}-ex1`,
    language,
    words[0],
    [words[1], words[2], words[3]],
    'target_to_en',
    seed + 1
  );
  ex1.instruction = 'Warm-up: select the correct meaning';

  const ex2 = makeListenWordExercise(
    `${baseId}-ex2`,
    language,
    words[1],
    [words[0], words[2], words[4]],
    'pick_target',
    seed + 2
  );
  ex2.instruction = 'Listen and pick what you hear';

  const ex3 = makeMatchPairsExercise(`${baseId}-ex3`, [words[0], words[1], words[2], words[3]]);
  const ex4 = makeFillBlankExercise(`${baseId}-ex4`, language, sentence, seed + 4, unit1);
  const ex5 = makeWordBankExercise(`${baseId}-ex5`, language, sentence, seed + 5);

  return {
    id: baseId,
    kind: 'lesson',
    title: 'Quick Heart Practice',
    subtitle: 'Finish 5 quick drills to restore a heart',
    focusLabel: 'Heart Warm-Up',
    xpReward: 15,
    gemsReward: 5,
    exercises: [ex1, ex2, ex3, ex4, ex5],
    taughtVocab: words.slice(0, 2).map((w) => ({
      word: w.target,
      translation: w.en,
      pronunciation: w.rom || '',
      example: w.example,
    })),
  };
}

/**
 * Builds a challenging 10-question Unit Mastery Exam drawing across ALL 6 sentences
 * and all 8 words of the unit (listening, grammar blanks, matching, word bank,
 * grammar choice, and typed recall). Worth 100 XP + 30 Gems and unlocks the Legendary Gold Crown!
 */
export function buildUnitLegendaryExam(
  language: LanguageCode,
  unitNumber: number
): LessonNodeData {
  const specs = COURSE_SPECS_BY_LANG[language] ?? [];
  const spec = specs.find((u) => u.unitNumber === unitNumber) ?? specs[0];
  const baseId = `${language}-u${unitNumber}-legendary`;
  const seed = hashSeed(baseId);

  if (!spec) {
    return {
      id: baseId,
      kind: 'lesson',
      title: `Unit ${unitNumber} Mastery Exam`,
      subtitle: 'Prove your mastery to unlock the Legendary Gold Crown',
      focusLabel: 'Mastery Exam',
      xpReward: 100,
      gemsReward: 30,
      exercises: [getQuickPracticeQuestion(language)],
      taughtVocab: [],
    };
  }

  const words = spec.words;
  const sentences = spec.sentences;
  const w = (i: number) => words[i % words.length];
  const s = (i: number) => sentences[i % sentences.length];

  // 1. Listening comprehension on sentence 0
  const ex1 = makeListenSentenceExercise(
    `${baseId}-ex1`,
    language,
    s(0),
    [s(1), s(2), s(3)],
    seed + 1,
    'Listen closely and select the English meaning'
  );

  // 2. Grammar fill-in-the-blank from sentence 0
  const ex2 = makeFillBlankExercise(`${baseId}-ex2`, language, s(0), seed + 2, spec);

  // 3. Match first 4 core unit words (0–3)
  const ex3 = makeMatchPairsExercise(`${baseId}-ex3`, [w(0), w(1), w(2), w(3)]);

  // 4. Sentence builder word bank from sentence 1
  const ex4 = makeWordBankExercise(`${baseId}-ex4`, language, s(1), seed + 4);

  // 5. Grammar-focused multiple choice from sentence 2
  const ex5 = makeGrammarMultipleChoice(
    `${baseId}-ex5`,
    language,
    spec,
    s(2),
    [s(0), s(1), s(4), s(5)],
    seed + 5
  );

  // 6. Grammar fill-in-the-blank from sentence 3
  const ex6 = makeFillBlankExercise(`${baseId}-ex6`, language, s(3), seed + 6, spec);

  // 7. Match remaining 4 core unit words (4–7)
  const ex7 = makeMatchPairsExercise(`${baseId}-ex7`, [w(4), w(5), w(6), w(7)]);

  // 8. Full sentence translation to English (sentence 4)
  const ex8 = makeTypeSentenceExercise(`${baseId}-ex8`, language, s(4), 'to_english');

  // 9. Listening comprehension on sentence 5
  const ex9 = makeListenSentenceExercise(
    `${baseId}-ex9`,
    language,
    s(5),
    [s(0), s(2), s(3)],
    seed + 9,
    'Listen to the full sentence and pick the right meaning'
  );

  // 10. Final challenge: type full sentence 5 in the target language
  const ex10 = makeTypeSentenceExercise(`${baseId}-ex10`, language, s(5), 'to_target');

  return {
    id: baseId,
    kind: 'lesson',
    title: `Unit ${spec.unitNumber} Mastery Exam`,
    subtitle: `Prove mastery of ${spec.title} to earn the Legendary Gold Crown`,
    focusLabel: 'Mastery Exam',
    xpReward: 100,
    gemsReward: 30,
    exercises: [ex1, ex2, ex3, ex4, ex5, ex6, ex7, ex8, ex9, ex10],
    taughtVocab: words.map((item) => ({
      word: item.target,
      translation: item.en,
      pronunciation: item.rom || '',
      example: item.example,
    })),
  };
}

/**
 * Deterministically builds an 8-exercise Daily Lightning Challenge for the given
 * language and date, spanning multiple units and mixing all 7 exercise formats.
 */
export function buildDailyLightningChallenge(
  language: LanguageCode,
  dateStr?: string
): LessonNodeData {
  const resolvedDate =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : getLocalDateKey();
  const langMeta = getLanguageMeta(language);
  const specs = COURSE_SPECS_BY_LANG[language] ?? [];
  const baseId = `daily-lightning-${language}-${resolvedDate}`;
  const seed = hashSeed(`${language}:${resolvedDate}`);

  if (specs.length === 0) {
    return {
      id: baseId,
      kind: 'lesson',
      title: 'Daily Lightning Challenge',
      subtitle: `8 rapid-fire ${langMeta.name} drills across your course`,
      focusLabel: 'Daily Challenge',
      xpReward: 40,
      gemsReward: 25,
      exercises: [getQuickPracticeQuestion(language)],
      taughtVocab: [],
    };
  }

  const shuffledUnits = deterministicShuffle(specs, seed);
  const pickUnit = (offset: number): RawUnitSpec =>
    shuffledUnits[offset % shuffledUnits.length];
  const pickWord = (spec: RawUnitSpec, offset: number): RawWord =>
    spec.words[(seed + offset) % spec.words.length];
  const pickSentence = (spec: RawUnitSpec, offset: number): RawSentence =>
    spec.sentences[(seed + offset) % spec.sentences.length];
  const otherWords = (spec: RawUnitSpec, target: RawWord): RawWord[] =>
    spec.words.filter((w) => w.target !== target.target);
  const otherSentences = (spec: RawUnitSpec, target: RawSentence): RawSentence[] =>
    spec.sentences.filter((s) => s.target !== target.target);

  const u0 = pickUnit(0);
  const u1 = pickUnit(1);
  const u2 = pickUnit(2);
  const u3 = pickUnit(3);
  const u4 = pickUnit(4);
  const u5 = pickUnit(5);
  const u6 = pickUnit(6);

  // 1. Listening comprehension (listen_choose)
  const s0 = pickSentence(u0, 1);
  const ex1 = makeListenSentenceExercise(
    `${baseId}-ex1`,
    language,
    s0,
    otherSentences(u0, s0),
    seed + 11,
    'Lightning Listen: tap the speaker and pick the meaning'
  );

  // 2. Vocabulary multiple choice (multiple_choice)
  const w1 = pickWord(u1, 2);
  const ex2 = makeWordMultipleChoice(
    `${baseId}-ex2`,
    language,
    w1,
    otherWords(u1, w1),
    seed % 2 === 0 ? 'target_to_en' : 'en_to_target',
    seed + 22
  );

  // 3. Sentence builder (word_bank)
  const s2 = pickSentence(u2, 3);
  const ex3 = makeWordBankExercise(`${baseId}-ex3`, language, s2, seed + 33);

  // 4. Grammar fill-in-the-blank (fill_blank)
  const s3 = pickSentence(u3, 4);
  const ex4 = makeFillBlankExercise(`${baseId}-ex4`, language, s3, seed + 44, u3);

  // 5. Cross-unit Match Pairs (match_pairs)
  const pairCandidates: RawWord[] = [];
  const seenTargets = new Set<string>();
  for (let i = 0; i < shuffledUnits.length && pairCandidates.length < 4; i += 1) {
    const candidate = pickWord(pickUnit(i), i + 5);
    const key = candidate.target.trim().toLowerCase();
    if (!seenTargets.has(key)) {
      seenTargets.add(key);
      pairCandidates.push(candidate);
    }
  }
  for (const w of u0.words) {
    if (pairCandidates.length >= 4) break;
    const key = w.target.trim().toLowerCase();
    if (!seenTargets.has(key)) {
      seenTargets.add(key);
      pairCandidates.push(w);
    }
  }
  const ex5 = makeMatchPairsExercise(`${baseId}-ex5`, pairCandidates);

  // 6. Active typed translation (type_translation)
  const s4 = pickSentence(u4, 6);
  const ex6 = makeTypeSentenceExercise(
    `${baseId}-ex6`,
    language,
    s4,
    seed % 3 === 0 ? 'to_english' : 'to_target'
  );

  // 7. Speaking aloud (speak_back)
  const s5 = pickSentence(u5, 7);
  const ex7 = makeSpeakBackExercise(
    `${baseId}-ex7`,
    language,
    s5.target,
    s5.en,
    s5.rom,
    s5.acceptedAnswers
  );

  // 8. Grammar mastery choice (multiple_choice)
  const s6 = pickSentence(u6, 8);
  const ex8 = makeGrammarMultipleChoice(
    `${baseId}-ex8`,
    language,
    u6,
    s6,
    otherSentences(u6, s6),
    seed + 88
  );

  // Gather deduplicated taught vocabulary from the selected units
  const vocabPool: RawWord[] = [
    ...pairCandidates,
    w1,
    pickWord(u4, 9),
    pickWord(u5, 10),
    pickWord(u6, 11),
  ];
  const seenVocab = new Set<string>();
  const taughtVocab = vocabPool
    .filter((w) => {
      const key = w.target.trim().toLowerCase();
      if (!key || seenVocab.has(key)) return false;
      seenVocab.add(key);
      return true;
    })
    .slice(0, 6)
    .map((w) => ({
      word: w.target,
      translation: w.en,
      pronunciation: w.rom || '',
      example: w.example,
    }));

  return {
    id: baseId,
    kind: 'lesson',
    title: 'Daily Lightning Challenge',
    subtitle: `8 rapid-fire ${langMeta.name} drills across your course`,
    focusLabel: 'Daily Challenge',
    xpReward: 40,
    gemsReward: 25,
    exercises: [ex1, ex2, ex3, ex4, ex5, ex6, ex7, ex8],
    taughtVocab,
  };
}

export function findLessonNode(
  language: LanguageCode,
  nodeId: string
): { unit: CurriculumUnit; node: LessonNodeData } | null {
  const units = getCourseUnits(language);
  for (const unit of units) {
    for (const node of unit.nodes) {
      if (node.kind === 'lesson' && node.id === nodeId) {
        return { unit, node };
      }
    }
  }
  return null;
}

export function getQuickPracticeQuestion(language: LanguageCode): MultipleChoiceExercise {
  const units = getCourseUnits(language);
  const firstLesson = units[0]?.nodes.find((n): n is LessonNodeData => n.kind === 'lesson');
  const mc = firstLesson?.exercises.find(
    (e): e is MultipleChoiceExercise => e.kind === 'multiple_choice'
  );
  if (mc) return mc;
  return {
    id: `quick-${language}`,
    kind: 'multiple_choice',
    instruction: 'Quick warm-up to earn +1 Heart!',
    prompt: 'Hello!',
    options: [
      { id: 'a', text: 'A warm greeting' },
      { id: 'b', text: 'A train ticket' },
      { id: 'c', text: 'A coffee mug' },
      { id: 'd', text: 'A suitcase' },
    ],
    correctOptionId: 'a',
    explanation: '"Hello!" is a friendly everyday greeting.',
  };
}

export interface WordOfTheDayItem {
  word: string;
  translation: string;
  romanization: string;
  example: string;
  unitNumber: number;
  unitTitle: string;
  stageLabel: StageLabel;
  language: LanguageCode;
  dateStr: string;
}

function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWordOfTheDay(
  language: LanguageCode,
  dateStr?: string
): WordOfTheDayItem {
  const resolvedDate =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : getLocalDateKey();
  const specs = COURSE_SPECS_BY_LANG[language] ?? COURSE_SPECS_BY_LANG.es;

  const pool: Array<{
    spec: RawUnitSpec;
    word: RawWord;
  }> = [];

  for (const spec of specs) {
    for (const word of spec.words) {
      pool.push({ spec, word });
    }
  }

  const idx = pool.length > 0 ? hashSeed(`${language}:${resolvedDate}:wotd`) % pool.length : 0;
  const picked = pool[idx] ?? pool[0];

  if (!picked) {
    return {
      word: 'Hola',
      translation: 'Hello',
      romanization: 'OH-lah',
      example: '¡Hola! ¿Cómo estás?',
      unitNumber: 1,
      unitTitle: 'Greetings',
      stageLabel: 'Beginner',
      language,
      dateStr: resolvedDate,
    };
  }

  return {
    word: picked.word.target,
    translation: picked.word.en,
    romanization: picked.word.rom ?? '',
    example: picked.word.example,
    unitNumber: picked.spec.unitNumber,
    unitTitle: picked.spec.title,
    stageLabel: picked.spec.stageLabel,
    language,
    dateStr: resolvedDate,
  };
}

export function buildUnitRoleplayPrompt(
  language: LanguageCode,
  unit: CurriculumUnit
): string {
  const langMeta = getLanguageMeta(language);
  const specs = COURSE_SPECS_BY_LANG[language] ?? [];
  const spec = specs.find((s) => s.unitNumber === unit.unitNumber);

  const phraseEntries =
    unit.guidebookPhrases.length > 0
      ? unit.guidebookPhrases.slice(0, 8).map((p) => `${p.target} (${p.english})`)
      : (spec?.words ?? []).slice(0, 8).map((w) => `${w.target} (${w.en})`);

  const vocabList = phraseEntries.join(', ');
  const grammarTitle = unit.grammarNote?.title || 'natural phrasing';
  const grammarTip = unit.grammarNote?.tip ? ` Helpful coaching tip: ${unit.grammarNote.tip}` : '';

  return `Practice Unit ${unit.unitNumber}: ${unit.title} (${unit.subtitle}) in ${langMeta.name}. Roleplay a warm, natural ${unit.stageLabel.toLowerCase()}-level conversation weaving in these 8 key words: ${vocabList}. Offer gentle, encouraging coaching on "${grammarTitle}" as the learner replies.${grammarTip}`;
}

export interface PlacementQuestion {
  id: string;
  stage: StageLabel;
  sectionId: CourseSectionId;
  prompt: string;
  promptRomanization?: string;
  speakText: string;
  speakLang: LanguageCode;
  options: { id: string; text: string; romanization?: string }[];
  correctOptionId: string;
  explanation: string;
}

export function buildAdaptivePlacementQuestions(
  language: LanguageCode
): PlacementQuestion[] {
  const specs = COURSE_SPECS_BY_LANG[language] ?? COURSE_SPECS_BY_LANG.es;
  const pickSpec = (unitNumber: number, fallbackIdx: number): RawUnitSpec =>
    specs.find((u) => u.unitNumber === unitNumber) ??
    specs[Math.min(fallbackIdx, Math.max(0, specs.length - 1))];

  const u1 = pickSpec(1, 0);
  const u7 = pickSpec(7, 6);
  const u13 = pickSpec(13, 12);
  const u16 = pickSpec(16, 15);
  const u21 = pickSpec(21, 20);

  const questions: PlacementQuestion[] = [];

  // Q1: Unit 1 (Beginner) — Core word meaning
  if (u1) {
    const word = u1.words[0];
    const seed = hashSeed(`placement-${language}-q1-u${u1.unitNumber}`);
    const options = buildUniqueOptions(
      { text: word.en },
      u1.words.slice(1).map((w) => ({ text: w.en })),
      seed
    );
    questions.push({
      id: `placement-${language}-q1`,
      stage: u1.stageLabel,
      sectionId: u1.sectionId,
      prompt: word.target,
      promptRomanization: word.rom,
      speakText: word.target,
      speakLang: language,
      options,
      correctOptionId: 'a',
      explanation: buildWordExplanation(word, 'target_to_en', language),
    });
  }

  // Q2: Unit 7 (Everyday) — Everyday sentence meaning
  if (u7) {
    const sentence = u7.sentences[0];
    const seed = hashSeed(`placement-${language}-q2-u${u7.unitNumber}`);
    const options = buildUniqueOptions(
      { text: sentence.en },
      u7.sentences.slice(1).map((s) => ({ text: s.en })),
      seed
    );
    const romNote = sentence.rom ? ` (${sentence.rom})` : '';
    questions.push({
      id: `placement-${language}-q2`,
      stage: u7.stageLabel,
      sectionId: u7.sectionId,
      prompt: sentence.target,
      promptRomanization: sentence.rom,
      speakText: sentence.target,
      speakLang: language,
      options,
      correctOptionId: 'a',
      explanation: `"${sentence.target}"${romNote} means "${sentence.en}".`,
    });
  }

  // Q3: Unit 13 (Conversational) — Choose the matching phrase in target language
  if (u13) {
    const word = u13.words[2 % u13.words.length];
    const distractors = u13.words.filter((w) => w.target !== word.target);
    const seed = hashSeed(`placement-${language}-q3-u${u13.unitNumber}`);
    const options = buildUniqueOptions(
      { text: word.target, romanization: word.rom },
      distractors.map((w) => ({ text: w.target, romanization: w.rom })),
      seed
    );
    questions.push({
      id: `placement-${language}-q3`,
      stage: u13.stageLabel,
      sectionId: u13.sectionId,
      prompt: word.en,
      speakText: word.target,
      speakLang: language,
      options,
      correctOptionId: 'a',
      explanation: buildWordExplanation(word, 'en_to_target', language),
    });
  }

  // Q4: Unit 16 (Conversational) — Grammar fill-in-the-blank
  if (u16) {
    const sentence = u16.sentences[2 % u16.sentences.length];
    const seed = hashSeed(`placement-${language}-q4-u${u16.unitNumber}`);
    const fallbackDistractors = u16.words.map((w) => ({ text: w.target }));
    const options = buildUniqueOptions(
      { text: sentence.blankAnswer },
      [
        ...sentence.blankDistractors.map((text) => ({ text })),
        ...fallbackDistractors,
      ],
      seed
    );
    questions.push({
      id: `placement-${language}-q4`,
      stage: u16.stageLabel,
      sectionId: u16.sectionId,
      prompt: `${sentence.blankSentence} — "${sentence.en}"`,
      promptRomanization: sentence.rom,
      speakText: sentence.target,
      speakLang: language,
      options,
      correctOptionId: 'a',
      explanation: buildFillBlankHint(sentence, u16),
    });
  }

  // Q5: Unit 21 (Confident) — Fluent sentence comprehension
  if (u21) {
    const sentence = u21.sentences[3 % u21.sentences.length];
    const seed = hashSeed(`placement-${language}-q5-u${u21.unitNumber}`);
    const otherSentences = u21.sentences.filter((s) => s.target !== sentence.target);
    const options = buildUniqueOptions(
      { text: sentence.en },
      otherSentences.map((s) => ({ text: s.en })),
      seed
    );
    const romNote = sentence.rom ? ` (${sentence.rom})` : '';
    questions.push({
      id: `placement-${language}-q5`,
      stage: u21.stageLabel,
      sectionId: u21.sectionId,
      prompt: sentence.target,
      promptRomanization: sentence.rom,
      speakText: sentence.target,
      speakLang: language,
      options,
      correctOptionId: 'a',
      explanation: `"${sentence.target}"${romNote} means "${sentence.en}". ${buildFillBlankHint(sentence, u21)}`,
    });
  }

  return questions;
}

export function buildGrammarForgeLesson(
  language: LanguageCode,
  stage?: StageLabel | 'All'
): LessonNodeData {
  const langMeta = getLanguageMeta(language);
  const allSpecs = COURSE_SPECS_BY_LANG[language] ?? [];
  const stageFilter = stage && stage !== 'All' ? stage : 'All';
  const stageSlug = stageFilter.toLowerCase();
  const baseId = `grammar-forge-${language}-${stageSlug}`;
  const seed = hashSeed(`${language}:${stageSlug}:grammar-forge`);

  const matchingSpecs =
    stageFilter === 'All'
      ? allSpecs
      : allSpecs.filter((spec) => spec.stageLabel === stageFilter);
  const activeSpecs = matchingSpecs.length > 0 ? matchingSpecs : allSpecs;

  if (activeSpecs.length === 0) {
    return {
      id: baseId,
      kind: 'lesson',
      title: stageFilter === 'All' ? 'Grammar & Sentence Forge' : `${stageFilter} Grammar Forge`,
      subtitle: `8 focused sentence-building & phrasing drills in ${langMeta.name}`,
      focusLabel: 'Grammar Forge',
      xpReward: 35,
      gemsReward: 15,
      exercises: [getQuickPracticeQuestion(language)],
      taughtVocab: [],
    };
  }

  // Gather all (spec, sentence) pairs from matching units and spread picks across units
  const candidatePairs: Array<{ spec: RawUnitSpec; sentence: RawSentence }> = [];
  const maxSentences = Math.max(...activeSpecs.map((s) => s.sentences.length));
  const shuffledSpecs = deterministicShuffle(activeSpecs, seed);

  for (let sIdx = 0; sIdx < maxSentences; sIdx += 1) {
    const roundSpecs = deterministicShuffle(shuffledSpecs, seed + (sIdx + 1) * 31);
    for (const spec of roundSpecs) {
      const sentence = spec.sentences[sIdx];
      if (sentence) {
        candidatePairs.push({ spec, sentence });
      }
    }
  }

  const picked: Array<{ spec: RawUnitSpec; sentence: RawSentence }> = [];
  const seenSentenceKeys = new Set<string>();
  for (const pair of candidatePairs) {
    if (picked.length >= 8) break;
    const key = pair.sentence.target.trim().toLowerCase();
    if (!key || seenSentenceKeys.has(key)) continue;
    seenSentenceKeys.add(key);
    picked.push(pair);
  }
  // Fallback pad if fewer than 8 unique sentences exist
  let padIdx = 0;
  while (picked.length < 8 && candidatePairs.length > 0) {
    picked.push(candidatePairs[padIdx % candidatePairs.length]);
    padIdx += 1;
  }

  const formatPlan: Array<'fill_blank' | 'word_bank' | 'type_to_target' | 'type_to_english'> = [
    'fill_blank',
    'word_bank',
    'fill_blank',
    'type_to_target',
    'word_bank',
    'fill_blank',
    'word_bank',
    'type_to_english',
  ];

  const exercises: LessonExercise[] = picked.map((item, idx) => {
    const exId = `${baseId}-ex${idx + 1}`;
    const format = formatPlan[idx % formatPlan.length];
    if (format === 'fill_blank') {
      return makeFillBlankExercise(exId, language, item.sentence, seed + (idx + 1) * 19, item.spec);
    }
    if (format === 'word_bank') {
      return makeWordBankExercise(exId, language, item.sentence, seed + (idx + 1) * 23);
    }
    if (format === 'type_to_target') {
      return makeTypeSentenceExercise(exId, language, item.sentence, 'to_target');
    }
    return makeTypeSentenceExercise(exId, language, item.sentence, 'to_english');
  });

  const seenVocab = new Set<string>();
  const taughtVocab = picked
    .map((item, idx) => item.spec.words[idx % item.spec.words.length])
    .filter((w) => {
      const key = w.target.trim().toLowerCase();
      if (!key || seenVocab.has(key)) return false;
      seenVocab.add(key);
      return true;
    })
    .slice(0, 6)
    .map((w) => ({
      word: w.target,
      translation: w.en,
      pronunciation: w.rom || '',
      example: w.example,
    }));

  return {
    id: baseId,
    kind: 'lesson',
    title: stageFilter === 'All' ? 'Grammar & Sentence Forge' : `${stageFilter} Grammar Forge`,
    subtitle:
      stageFilter === 'All'
        ? `8 focused sentence-building & phrasing drills across all ${langMeta.name} units`
        : `8 targeted ${stageFilter.toLowerCase()} phrasing & sentence drills in ${langMeta.name}`,
    focusLabel: 'Grammar Forge',
    xpReward: 35,
    gemsReward: 15,
    exercises,
    taughtVocab,
  };
}

export function getSpeechLocale(language: LanguageCode): string {
  return getLanguageMeta(language).speechLocale;
}

export function speakPhrase(text: string, language: LanguageCode, slow = false): void {
  speakWithBestVoice(text, language, { slow });
}
