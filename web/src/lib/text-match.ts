export type TextMatchResult = {
  grade: 'exact' | 'typo_accent' | 'wrong';
  feedback: string;
  matchedTarget?: string;
};

/**
 * Normalizes case, whitespace, apostrophes/quotes, and common punctuation
 * across Western and Asian scripts (including Hindi danda and Japanese punctuation).
 */
export function normalizeAnswerText(input: string): string {
  return input
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[“”"]/g, '')
    .replace(/[—–-]/g, ' ')
    .replace(/[.,?!¡¿।。、;:()[\]{}·…/\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strips Latin combining diacritical marks (accents/umlauts/tildes) while keeping
 * Devanagari, Hiragana/Katakana dakuten, and Korean Hangul syllables intact.
 */
export function stripLatinDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/ß/g, 'ss')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae');
}

function stripSpaces(input: string): string {
  return input.replace(/\s+/g, '');
}

function stripApostrophes(input: string): string {
  return input.replace(/'/g, '');
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);

  for (let j = 0; j <= n; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const aChar = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j += 1) {
      const cost = aChar === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[n];
}

function hasCjkOrNonSpaceScript(text: string): boolean {
  return /[\u3040-\u30ff\u3400-\u9fff]/.test(text);
}

function maxAllowedTypoDistance(a: string, b: string): number {
  const len = Math.max(a.length, b.length);
  if (len >= 12) return 2;
  if (len >= 4) return 1;
  return 0;
}

/**
 * Forgiving learner-friendly answer grader:
 * - Ignores case, extra spaces, and punctuation (.,?!¡¿।。、)
 * - Accepts accent/diacritic slips with helpful coaching
 * - Accepts tiny typos (Levenshtein <= 1 for >= 4 chars, <= 2 for >= 12 chars)
 * - Accepts romanization cleanly for Hindi, Japanese, and Korean learners without a native keyboard
 */
export function gradeTypedAnswer(
  input: string,
  expected: string,
  acceptedAnswers?: string[],
  romanizationAnswer?: string
): TextMatchResult {
  const normInput = normalizeAnswerText(input);
  if (!normInput) {
    return {
      grade: 'wrong',
      feedback: `Correct answer: ${expected}`,
    };
  }

  const candidates = Array.from(
    new Set([expected, ...(acceptedAnswers ?? [])].map((s) => s.trim()).filter(Boolean))
  );
  const inputNoAccents = stripLatinDiacritics(normInput);
  const inputNoSpaces = stripSpaces(normInput);

  // 1. Exact normalized match against native expected / accepted answers
  for (const candidate of candidates) {
    const normCand = normalizeAnswerText(candidate);
    if (normInput === normCand) {
      return {
        grade: 'exact',
        feedback: 'Spot on!',
        matchedTarget: candidate,
      };
    }
    if (hasCjkOrNonSpaceScript(normCand) && inputNoSpaces === stripSpaces(normCand)) {
      return {
        grade: 'exact',
        feedback: 'Spot on!',
        matchedTarget: candidate,
      };
    }
  }

  // 2. Clean romanization match (for hi / ja / ko learners typing with a Latin keyboard)
  if (romanizationAnswer && romanizationAnswer.trim()) {
    const normRom = normalizeAnswerText(romanizationAnswer);
    const romNoAccents = stripLatinDiacritics(normRom);
    if (
      normInput === normRom ||
      inputNoAccents === romNoAccents ||
      stripApostrophes(inputNoAccents) === stripApostrophes(romNoAccents)
    ) {
      return {
        grade: 'exact',
        feedback: `Spot on! Native script: ${expected}`,
        matchedTarget: expected,
      };
    }
  }

  // 3. Accent / diacritic-only difference (or apostrophe slip) against native answers
  for (const candidate of candidates) {
    const normCand = normalizeAnswerText(candidate);
    const candNoAccents = stripLatinDiacritics(normCand);
    if (
      inputNoAccents === candNoAccents ||
      stripApostrophes(inputNoAccents) === stripApostrophes(candNoAccents)
    ) {
      return {
        grade: 'typo_accent',
        feedback: `Correct! Watch the accent: ${expected}`,
        matchedTarget: expected,
      };
    }
  }

  // 4. Small typo against native expected / accepted answers
  for (const candidate of candidates) {
    const normCand = normalizeAnswerText(candidate);
    const candNoAccents = stripLatinDiacritics(normCand);

    const a = hasCjkOrNonSpaceScript(normCand) ? stripSpaces(inputNoAccents) : inputNoAccents;
    const b = hasCjkOrNonSpaceScript(normCand) ? stripSpaces(candNoAccents) : candNoAccents;
    const maxDist = maxAllowedTypoDistance(a, b);
    if (maxDist > 0 && levenshteinDistance(a, b) <= maxDist) {
      return {
        grade: 'typo_accent',
        feedback: `Almost exact (tiny typo)! Standard spelling: ${expected}`,
        matchedTarget: expected,
      };
    }
  }

  // 5. Small typo against romanization answer
  if (romanizationAnswer && romanizationAnswer.trim()) {
    const romNoAccents = stripLatinDiacritics(normalizeAnswerText(romanizationAnswer));
    const maxDist = maxAllowedTypoDistance(inputNoAccents, romNoAccents);
    if (maxDist > 0 && levenshteinDistance(inputNoAccents, romNoAccents) <= maxDist) {
      return {
        grade: 'typo_accent',
        feedback: `Almost exact (tiny typo)! Native script: ${expected} (${romanizationAnswer})`,
        matchedTarget: expected,
      };
    }
  }

  return {
    grade: 'wrong',
    feedback: `Correct answer: ${expected}`,
  };
}

function computePairSimilarity(transcriptNorm: string, targetNorm: string): number {
  if (!transcriptNorm || !targetNorm) return 0;
  if (transcriptNorm === targetNorm) return 1;

  const aCompact = stripSpaces(transcriptNorm);
  const bCompact = stripSpaces(targetNorm);
  if (aCompact === bCompact) return 1;

  const charSimSpaced =
    1 - levenshteinDistance(transcriptNorm, targetNorm) / Math.max(transcriptNorm.length, targetNorm.length, 1);
  const charSimCompact =
    1 - levenshteinDistance(aCompact, bCompact) / Math.max(aCompact.length, bCompact.length, 1);
  const charSim = Math.max(charSimSpaced, charSimCompact);

  const transcriptTokens = transcriptNorm.split(' ').filter(Boolean);
  const targetTokens = targetNorm.split(' ').filter(Boolean);

  if (targetTokens.length <= 1 || transcriptTokens.length === 0) {
    return charSim;
  }

  let matchedTarget = 0;
  for (const tTok of targetTokens) {
    let bestTokSim = 0;
    for (const sTok of transcriptTokens) {
      if (sTok === tTok) {
        bestTokSim = 1;
        break;
      }
      const sim = 1 - levenshteinDistance(sTok, tTok) / Math.max(sTok.length, tTok.length, 1);
      if (sim > bestTokSim) bestTokSim = sim;
    }
    if (bestTokSim >= 0.72) {
      matchedTarget += bestTokSim;
    }
  }

  let matchedTranscript = 0;
  for (const sTok of transcriptTokens) {
    let bestTokSim = 0;
    for (const tTok of targetTokens) {
      if (sTok === tTok) {
        bestTokSim = 1;
        break;
      }
      const sim = 1 - levenshteinDistance(sTok, tTok) / Math.max(sTok.length, tTok.length, 1);
      if (sim > bestTokSim) bestTokSim = sim;
    }
    if (bestTokSim >= 0.72) {
      matchedTranscript += bestTokSim;
    }
  }

  const recall = matchedTarget / targetTokens.length;
  const precision = matchedTranscript / transcriptTokens.length;
  const f1 = recall + precision > 0 ? (2 * recall * precision) / (recall + precision) : 0;

  return Math.max(charSim, f1 * 0.6 + charSim * 0.4);
}

/**
 * Evaluates browser Web Speech API transcripts against a target phrase using
 * combined token overlap and normalized Levenshtein similarity.
 * Threshold >= 0.68 passes so real browser speech recognition feels fair and encouraging.
 */
export function gradeSpokenTranscript(
  transcript: string,
  targetText: string,
  acceptedPhrases?: string[]
): { passed: boolean; similarity: number } {
  const normTranscript = stripLatinDiacritics(normalizeAnswerText(transcript));
  if (!normTranscript) {
    return { passed: false, similarity: 0 };
  }

  const candidates = Array.from(
    new Set([targetText, ...(acceptedPhrases ?? [])].map((s) => s.trim()).filter(Boolean))
  );

  let best = 0;
  for (const candidate of candidates) {
    const normTarget = stripLatinDiacritics(normalizeAnswerText(candidate));
    const sim = computePairSimilarity(normTranscript, normTarget);
    if (sim > best) best = sim;
  }

  const rounded = Math.round(Math.max(0, Math.min(1, best)) * 100) / 100;
  return {
    passed: rounded >= 0.68,
    similarity: rounded,
  };
}
