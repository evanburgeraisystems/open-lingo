'use client';

import { getLanguageMeta, type LanguageCode, type VoiceGender } from './contract';

const VOICE_PREFS_STORAGE_KEY = 'openlingo_voice_prefs_v1';
const VOICE_GENDER_STORAGE_KEY = 'openlingo_voice_gender_v1';

export type DetectedVoiceGender = 'female' | 'male' | 'neutral';

export interface AvailableVoiceOption {
  name: string;
  lang: string;
  quality: 'Natural' | 'Standard';
  gender: DetectedVoiceGender;
  isDefault: boolean;
}

type VoicePrefsMap = Partial<Record<LanguageCode, string>>;

const FEMALE_VOICE_INDICATORS = new Set([
  'aria',
  'jenny',
  'zira',
  'samantha',
  'victoria',
  'karen',
  'moira',
  'paulina',
  'dalia',
  'sabina',
  'helena',
  'monica',
  'swara',
  'lekha',
  'kalpana',
  'denise',
  'amelie',
  'audrey',
  'hortense',
  'nanami',
  'kyoko',
  'haruka',
  'ayumi',
  'katja',
  'anna',
  'hedda',
  'amala',
  'elsa',
  'alice',
  'isabella',
  'sunhi',
  'yuna',
  'heami',
  'female',
  'woman',
  'girl',
]);

const MALE_VOICE_INDICATORS = new Set([
  'guy',
  'andrew',
  'david',
  'mark',
  'alex',
  'daniel',
  'fred',
  'oliver',
  'jorge',
  'alonso',
  'pablo',
  'diego',
  'raul',
  'madhur',
  'hemant',
  'rishi',
  'henri',
  'thomas',
  'paul',
  'claude',
  'keita',
  'otoya',
  'ichiro',
  'conrad',
  'stefan',
  'markus',
  'killian',
  'luca',
  'cosimo',
  'injoon',
  'minsu',
  'male',
  'man',
  'boy',
]);

const CURATED_NATURAL_VOICE_NAMES = [
  'microsoft aria',
  'microsoft jenny',
  'microsoft guy',
  'microsoft andrew',
  'microsoft swara',
  'microsoft madhur',
  'microsoft nanami',
  'microsoft keita',
  'microsoft dalia',
  'microsoft jorge',
  'microsoft alonso',
  'microsoft denise',
  'microsoft henri',
  'microsoft katja',
  'microsoft conrad',
  'microsoft killian',
  'microsoft amala',
  'microsoft elsa',
  'microsoft isabella',
  'microsoft diego',
  'microsoft sunhi',
  'microsoft injoon',
  'paulina',
  'kyoko',
  'otoya',
  'yuna',
  'lekha',
  'rishi',
  'samantha',
  'daniel',
  'amelie',
  'thomas',
  'luca',
  'alice',
];

const NATURAL_QUALITY_KEYWORDS = [
  'natural',
  'neural',
  'online',
  'enhanced',
  'premium',
  'google',
  'siri',
  ...CURATED_NATURAL_VOICE_NAMES,
];

const LEGACY_ROBOTIC_KEYWORDS = [
  'espeak',
  'compact',
  'festival',
  'mbrola',
  'novelty',
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'good news',
  'jester',
  'organ',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
];

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerBound = false;
let cachedPreferredGender: VoiceGender | null = null;

function normalizeLocale(tag: string): string {
  return tag.trim().replace(/_/g, '-').toLowerCase();
}

function normalizeAsciiLower(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function detectVoiceGender(voiceName: string): DetectedVoiceGender {
  const ascii = normalizeAsciiLower(voiceName || '');
  if (!ascii.trim()) return 'neutral';

  const rawTokens = ascii.split(/[^a-z0-9]+/).filter(Boolean);
  const hyphenCompactTokens = ascii
    .replace(/-/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const tokens = new Set([...rawTokens, ...hyphenCompactTokens]);

  for (const token of tokens) {
    if (FEMALE_VOICE_INDICATORS.has(token)) {
      return 'female';
    }
  }
  for (const token of tokens) {
    if (MALE_VOICE_INDICATORS.has(token)) {
      return 'male';
    }
  }

  return 'neutral';
}

export function getPreferredVoiceGender(): VoiceGender {
  if (cachedPreferredGender) {
    return cachedPreferredGender;
  }
  if (typeof window === 'undefined') {
    return 'female';
  }
  try {
    const saved = window.localStorage.getItem(VOICE_GENDER_STORAGE_KEY);
    const resolved: VoiceGender = saved === 'male' ? 'male' : 'female';
    cachedPreferredGender = resolved;
    return resolved;
  } catch {
    return 'female';
  }
}

export function setPreferredVoiceGender(gender: VoiceGender): void {
  const normalized: VoiceGender = gender === 'male' ? 'male' : 'female';
  cachedPreferredGender = normalized;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_GENDER_STORAGE_KEY, normalized);
  } catch {
    // Ignore localStorage quota or privacy-mode errors
  }
}

function getAllSystemVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }

  try {
    if (!voicesListenerBound && typeof window.speechSynthesis.addEventListener === 'function') {
      voicesListenerBound = true;
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        try {
          const fresh = window.speechSynthesis.getVoices();
          if (fresh.length > 0) {
            cachedVoices = fresh;
          }
        } catch {
          // Ignore browser voice refresh errors
        }
      });
    } else if (!voicesListenerBound && 'onvoiceschanged' in window.speechSynthesis) {
      voicesListenerBound = true;
      const prevHandler = window.speechSynthesis.onvoiceschanged;
      window.speechSynthesis.onvoiceschanged = (ev) => {
        try {
          const fresh = window.speechSynthesis.getVoices();
          if (fresh.length > 0) {
            cachedVoices = fresh;
          }
          if (typeof prevHandler === 'function') {
            prevHandler.call(window.speechSynthesis, ev);
          }
        } catch {
          // Ignore browser voice refresh errors
        }
      };
    }

    const live = window.speechSynthesis.getVoices();
    if (live.length > 0) {
      cachedVoices = live;
      return live;
    }
    return cachedVoices;
  } catch {
    return [];
  }
}

function isNaturalQualityVoice(voiceName: string): boolean {
  const lower = normalizeAsciiLower(voiceName);
  if (LEGACY_ROBOTIC_KEYWORDS.some((bad) => lower.includes(bad))) {
    return false;
  }
  return NATURAL_QUALITY_KEYWORDS.some((kw) => lower.includes(kw));
}

function scoreVoiceForLanguage(
  voice: SpeechSynthesisVoice,
  targetLocale: string,
  targetPrefix: string,
  preferredGender: VoiceGender
): number {
  const vLang = normalizeLocale(voice.lang || '');
  const vName = normalizeAsciiLower(voice.name || '');
  const detectedGender = detectVoiceGender(voice.name || '');

  let score = 0;

  if (vLang === targetLocale) {
    score += 30;
  } else if (vLang.startsWith(`${targetPrefix}-`) || vLang === targetPrefix) {
    score += 18;
  }

  if (detectedGender === preferredGender) {
    score += 220;
  } else if (detectedGender !== 'neutral') {
    score -= 140;
  }

  if (CURATED_NATURAL_VOICE_NAMES.some((name) => vName.includes(name))) {
    score += 90;
  }
  if (vName.includes('natural') || vName.includes('neural')) {
    score += 75;
  }
  if (vName.includes('online')) {
    score += 55;
  }
  if (vName.includes('enhanced') || vName.includes('premium')) {
    score += 50;
  }
  if (vName.includes('google')) {
    score += 45;
  }
  if (vName.includes('siri')) {
    score += 45;
  }

  if (LEGACY_ROBOTIC_KEYWORDS.some((bad) => vName.includes(bad))) {
    score -= 260;
  }

  if (voice.default) {
    score += 4;
  }

  return score;
}

function getRankedVoicesForLanguage(
  language: LanguageCode,
  gender?: VoiceGender
): SpeechSynthesisVoice[] {
  const allVoices = getAllSystemVoices();
  if (allVoices.length === 0) return [];

  const targetLocale = normalizeLocale(getLanguageMeta(language).speechLocale);
  const targetPrefix = targetLocale.split('-')[0];
  const preferredGender = gender ?? getPreferredVoiceGender();

  const matching = allVoices.filter((voice) => {
    const vLang = normalizeLocale(voice.lang || '');
    return vLang === targetLocale || vLang === targetPrefix || vLang.startsWith(`${targetPrefix}-`);
  });

  if (matching.length === 0) return [];

  const scored = matching.map((voice) => ({
    voice,
    score: scoreVoiceForLanguage(voice, targetLocale, targetPrefix, preferredGender),
  }));

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.voice.name.localeCompare(b.voice.name);
  });

  const seenNames = new Set<string>();
  const uniqueRanked: SpeechSynthesisVoice[] = [];
  for (const item of scored) {
    const key = item.voice.name.trim().toLowerCase();
    if (!key || seenNames.has(key)) continue;
    seenNames.add(key);
    uniqueRanked.push(item.voice);
  }

  return uniqueRanked;
}

function readVoicePrefs(): VoicePrefsMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(VOICE_PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as VoicePrefsMap;
  } catch {
    return {};
  }
}

function writeVoicePrefs(prefs: VoicePrefsMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore localStorage quota or privacy-mode errors
  }
}

export function getPreferredVoiceName(language: LanguageCode): string | null {
  const prefs = readVoicePrefs();
  const saved = prefs[language];
  return typeof saved === 'string' && saved.trim().length > 0 ? saved.trim() : null;
}

export function setPreferredVoiceName(
  language: LanguageCode,
  voiceName: string | null
): void {
  const prefs = readVoicePrefs();
  const cleaned = voiceName?.trim() || '';
  if (!cleaned) {
    delete prefs[language];
  } else {
    prefs[language] = cleaned;
  }
  writeVoicePrefs(prefs);
}

export function clearConflictingVoiceOverride(
  language: LanguageCode,
  gender: VoiceGender
): boolean {
  const saved = getPreferredVoiceName(language);
  if (!saved) return false;
  const detected = detectVoiceGender(saved);
  if (detected !== gender) {
    setPreferredVoiceName(language, null);
    return true;
  }
  return false;
}

export function getAvailableVoicesForLanguage(
  language: LanguageCode,
  gender?: VoiceGender
): AvailableVoiceOption[] {
  const ranked = getRankedVoicesForLanguage(language, gender);
  return ranked.map((voice, idx) => ({
    name: voice.name,
    lang: voice.lang,
    quality: isNaturalQualityVoice(voice.name) ? 'Natural' : 'Standard',
    gender: detectVoiceGender(voice.name),
    isDefault: idx === 0,
  }));
}

export function pickBestVoice(
  language: LanguageCode,
  gender?: VoiceGender
): SpeechSynthesisVoice | null {
  const activeGender = gender ?? getPreferredVoiceGender();
  const ranked = getRankedVoicesForLanguage(language, activeGender);
  if (ranked.length === 0) return null;

  const preferredName = getPreferredVoiceName(language);
  if (preferredName) {
    const matchedPreferred =
      ranked.find((v) => v.name === preferredName) ||
      ranked.find((v) => v.name.toLowerCase() === preferredName.toLowerCase());
    if (matchedPreferred) {
      const savedGender = detectVoiceGender(matchedPreferred.name);
      // Respect explicit manual pick unless caller asked for a conflicting gender
      if (savedGender === 'neutral' || savedGender === activeGender) {
        return matchedPreferred;
      }
    }
  }

  return ranked[0] ?? null;
}

export function speakWithBestVoice(
  text: string,
  language: LanguageCode,
  opts?: {
    slow?: boolean;
    rate?: number;
    pitch?: number;
    gender?: VoiceGender;
    onEnd?: () => void;
  }
): void {
  const cleaned = text.trim();
  if (!cleaned || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts?.onEnd?.();
    return;
  }

  const locale = getLanguageMeta(language).speechLocale;
  const gender = opts?.gender ?? getPreferredVoiceGender();
  let ended = false;
  const finishOnce = () => {
    if (ended) return;
    ended = true;
    opts?.onEnd?.();
  };

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = locale;
    utter.rate = opts?.rate ?? (opts?.slow ? 0.68 : 0.94);

    const bestVoice = pickBestVoice(language, gender);
    if (bestVoice) {
      utter.voice = bestVoice;
      if (bestVoice.lang) {
        utter.lang = bestVoice.lang;
      }
    }

    const explicitGenderMatch = bestVoice
      ? detectVoiceGender(bestVoice.name) === gender
      : false;

    if (typeof opts?.pitch === 'number') {
      utter.pitch = opts.pitch;
    } else if (!explicitGenderMatch) {
      utter.pitch = gender === 'male' ? 0.88 : 1.06;
    } else {
      utter.pitch = 1.0;
    }

    if (opts?.onEnd) {
      utter.onend = finishOnce;
      utter.onerror = finishOnce;
    }

    window.speechSynthesis.speak(utter);
  } catch {
    finishOnce();
  }
}
