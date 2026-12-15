import type { LanguageCode } from '../lib/contract';
import type {
  CourseSectionId,
  InteractiveStory,
  LanguageScriptDeck,
  RawUnitSpec,
  ScriptLanguageCode,
} from '../lib/course-types';
import { DE_UNITS } from './courses/de';
import { DE_EXTRA_UNITS } from './courses/de-extra';
import { EN_UNITS } from './courses/en';
import { EN_EXTRA_UNITS } from './courses/en-extra';
import { ES_UNITS } from './courses/es';
import { ES_EXTRA_UNITS } from './courses/es-extra';
import { FR_UNITS } from './courses/fr';
import { FR_EXTRA_UNITS } from './courses/fr-extra';
import { HI_UNITS } from './courses/hi';
import { HI_EXTRA_UNITS } from './courses/hi-extra';
import { IT_UNITS } from './courses/it';
import { IT_EXTRA_UNITS } from './courses/it-extra';
import { JA_UNITS } from './courses/ja';
import { JA_EXTRA_UNITS } from './courses/ja-extra';
import { KO_UNITS } from './courses/ko';
import { KO_EXTRA_UNITS } from './courses/ko-extra';
import { SCRIPT_DECKS as RAW_SCRIPT_DECKS } from './scripts';
import { ASIA_STORIES } from './stories/asia';
import { WEST_STORIES } from './stories/west';

const STAGE_ORDER: readonly CourseSectionId[] = [
  'foundations',
  'everyday',
  'conversation',
  'fluency',
];

function mergeCourseUnits(base: RawUnitSpec[], extra: RawUnitSpec[]): RawUnitSpec[] {
  const ordered: RawUnitSpec[] = [];
  for (const sectionId of STAGE_ORDER) {
    ordered.push(
      ...base.filter((unit) => unit.sectionId === sectionId),
      ...extra.filter((unit) => unit.sectionId === sectionId)
    );
  }
  return ordered.map((unit, idx) => ({
    ...unit,
    unitNumber: idx + 1,
  }));
}

export const COURSE_SPECS_BY_LANG: Record<LanguageCode, RawUnitSpec[]> = {
  en: mergeCourseUnits(EN_UNITS, EN_EXTRA_UNITS),
  es: mergeCourseUnits(ES_UNITS, ES_EXTRA_UNITS),
  fr: mergeCourseUnits(FR_UNITS, FR_EXTRA_UNITS),
  de: mergeCourseUnits(DE_UNITS, DE_EXTRA_UNITS),
  it: mergeCourseUnits(IT_UNITS, IT_EXTRA_UNITS),
  hi: mergeCourseUnits(HI_UNITS, HI_EXTRA_UNITS),
  ja: mergeCourseUnits(JA_UNITS, JA_EXTRA_UNITS),
  ko: mergeCourseUnits(KO_UNITS, KO_EXTRA_UNITS),
};

export const ALL_STORIES: InteractiveStory[] = [...WEST_STORIES, ...ASIA_STORIES];

export const SCRIPT_DECKS: Record<ScriptLanguageCode, LanguageScriptDeck> = RAW_SCRIPT_DECKS;
