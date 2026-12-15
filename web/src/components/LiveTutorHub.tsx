'use client';

import React from 'react';
import {
  CheckCircle2,
  Mic,
  Play,
  SlidersHorizontal,
  Sparkles,
  Video,
  Volume2,
} from 'lucide-react';
import {
  type AiMode,
  type CompletedScenario,
  CUSTOM_SCENARIO_META,
  getLanguageMeta,
  getLevelMeta,
  getScenarioMeta,
  getTutorName,
  LANGUAGES,
  type LanguageCode,
  LEVELS,
  type LevelId,
  SCENARIOS,
  type ScenarioId,
  type VoiceGender,
} from '@/lib/contract';
import { playPopSound, speakPhrase } from '@/lib/sounds';
import { speakWithBestVoice } from '@/lib/voice-engine';
import { GemIcon, QuestsTrophyIcon, SpeakMicIcon } from './BrandIcons';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';
import { SceneIllustration, type SceneTheme } from './SceneIllustration';

interface LiveTutorHubProps {
  selectedLanguage: LanguageCode;
  selectedLevel: LevelId;
  selectedScenario: ScenarioId;
  customScenarioText: string;
  aiMode: AiMode;
  voiceGender: VoiceGender;
  soundEnabled: boolean;
  configured: boolean;
  completedScenarios: CompletedScenario[];
  onSelectLanguage: (lang: LanguageCode) => void;
  onSelectLevel: (level: LevelId) => void;
  onSelectVoiceGender: (gender: VoiceGender) => void;
  onSelectScenario: (scenario: ScenarioId) => void;
  onChangeCustomScenario: (text: string) => void;
  onStartLiveLesson: () => void;
  onStartPreviewLesson: () => void;
  onOpenSetup: () => void;
}

const SCENARIO_THEMES: Record<ScenarioId, SceneTheme> = {
  street_tacos: 'tacos',
  tokyo_hotel: 'hotel',
  parisian_cafe: 'cafe',
  airport_customs: 'airport',
  coffee_shop: 'coffee',
  free_talk: 'chat',
  custom: 'custom',
};

const STARTER_PHRASES: Record<ScenarioId, Record<LanguageCode, string>> = {
  street_tacos: {
    es: 'Quiero dos tacos al pastor, por favor.',
    en: 'Could I grab two spicy tacos with extra salsa?',
    hi: 'कृपया दो मसालेदार टैकोस और चटनी दीजिए।',
    fr: 'Je voudrais deux tacos avec un peu de salsa.',
    ja: 'タコスを二つお願いします。',
    de: 'Ich hätte gern zwei Tacos mit Salsa, bitte.',
    it: 'Vorrei due tacos con salsa piccante, per favore.',
    ko: '타코 두 개랑 살사 주세요.',
  },
  tokyo_hotel: {
    es: 'Hola, tengo una reserva para dos noches.',
    en: 'Hi, I have a reservation under my name.',
    hi: 'नमस्ते, मेरे नाम से एक कमरा बुक है।',
    fr: 'Bonjour, j’ai une réservation pour deux nuits.',
    ja: 'チェックインをお願いします。',
    de: 'Hallo, ich habe ein Zimmer reserviert.',
    it: 'Buongiorno, ho una prenotazione per due notti.',
    ko: '체크인 부탁드립니다. 예약했어요.',
  },
  parisian_cafe: {
    es: 'Un café con leche y un croissant, por favor.',
    en: 'Could I get an espresso and a warm croissant?',
    hi: 'कृपया एक कॉफ़ी और एक क्रोइसैंट लाइए।',
    fr: 'Je voudrais un café et un croissant, s’il vous plaît.',
    ja: 'コーヒーとクロワッサンをお願いします。',
    de: 'Ich hätte gern einen Kaffee und ein Croissant.',
    it: 'Vorrei un caffè e un cornetto, per favore.',
    ko: '커피 한 잔하고 크루아상 주세요.',
  },
  airport_customs: {
    es: 'Vengo de vacaciones por cinco días.',
    en: 'I am visiting for a five-day vacation.',
    hi: 'मैं पाँच दिन की छुट्टी के लिए आया हूँ।',
    fr: 'Je viens en vacances pour cinq jours.',
    ja: '観光で五日間滞在します。',
    de: 'Ich mache hier fünf Tage Urlaub.',
    it: 'Sono qui in vacanza per cinque giorni.',
    ko: '여행으로 5일 동안 머물 예정이에요.',
  },
  coffee_shop: {
    es: '¡Qué buen aroma a café! ¿Vienes mucho aquí?',
    en: 'This place smells amazing—do you come here often?',
    hi: 'यहाँ की कॉफ़ी बहुत अच्छी है! क्या आप रोज़ आते हैं?',
    fr: 'Ça sent trop bon ici ! Vous venez souvent ?',
    ja: 'いい香りですね！よくここに来ますか？',
    de: 'Es riecht so gut hier! Kommst du oft vorbei?',
    it: 'Che buon profumo! Vieni spesso in questo bar?',
    ko: '커피 향이 정말 좋네요! 여기 자주 오세요?',
  },
  free_talk: {
    es: '¡Hola! Hoy quiero practicar hablar de mi día.',
    en: 'Hey! Let’s chat about my day and practice new words.',
    hi: 'नमस्ते! आज मैं अपने दिन के बारे में बात करना चाहता हूँ।',
    fr: 'Salut ! J’aimerais parler de ma journée aujourd’hui.',
    ja: 'こんにちは！今日は自分のことを話したいです。',
    de: 'Hallo! Heute möchte ich über meinen Tag sprechen.',
    it: 'Ciao! Oggi vorrei parlare della mia giornata.',
    ko: '안녕하세요! 오늘 제 하루에 대해 이야기해 봐요.',
  },
  custom: {
    es: 'Hola, ¿me puedes ayudar con esto, por favor?',
    en: 'Hi there, could you help me out with something?',
    hi: 'नमस्ते, क्या आप मेरी थोड़ी मदद कर सकते हैं?',
    fr: 'Bonjour, pourriez-vous m’aider avec ceci ?',
    ja: 'すみません、少し手伝っていただけますか？',
    de: 'Entschuldigung, könnten Sie mir kurz helfen?',
    it: 'Scusi, potrebbe aiutarmi un momento?',
    ko: '실례지만 잠깐 도와주실 수 있나요?',
  },
};

export function LiveTutorHub({
  selectedLanguage,
  selectedLevel,
  selectedScenario,
  customScenarioText,
  aiMode,
  voiceGender,
  soundEnabled,
  configured,
  completedScenarios,
  onSelectLanguage,
  onSelectLevel,
  onSelectVoiceGender,
  onSelectScenario,
  onChangeCustomScenario,
  onStartLiveLesson,
  onStartPreviewLesson,
  onOpenSetup,
}: LiveTutorHubProps) {
  const activeLang = getLanguageMeta(selectedLanguage);
  const activeTutorName = getTutorName(selectedLanguage, voiceGender);
  const activeLevel = getLevelMeta(selectedLevel);
  const activeScenario = getScenarioMeta(selectedScenario);

  const getBestScore = (scenarioId: ScenarioId): number | null => {
    const matches = completedScenarios.filter((c) => c.scenarioId === scenarioId);
    if (matches.length === 0) return null;
    return Math.max(...matches.map((m) => m.score));
  };

  const uniqueCompletedCount = new Set(completedScenarios.map((c) => c.scenarioId)).size;
  const customNeedsText =
    selectedScenario === 'custom' && customScenarioText.trim().length === 0;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Cinematic Midnight-Sky Live Studio Launch Card */}
      <section className="studio-dark-stage relative overflow-hidden rounded-[32px] border border-sky-400/25 p-5 text-white shadow-[0_20px_50px_-14px_rgba(7,17,34,0.45)] sm:p-7">
        {/* Ambient Electric-Sky Aurora Glow */}
        <div
          aria-hidden="true"
          className="animate-aurora-pulse pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 right-12 h-64 w-64 rounded-full bg-cyan-400/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="hidden shrink-0 items-center justify-center rounded-full border-2 border-sky-300/40 bg-gradient-to-b from-[#1A437A] to-[#0B1E3D] p-2 shadow-[0_0_32px_rgba(56,189,248,0.35)] sm:flex">
              <Mascot
                mood="happy"
                accessory="headphones"
                size={76}
                audioLevel={0.45}
                className="animate-orb-float"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/35 bg-sky-400/15 px-3 py-1 text-[11px] font-extrabold text-sky-100 backdrop-blur-md">
                  <SpeakMicIcon size={16} />
                  Live Voice Studio
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/35 bg-cyan-400/15 px-3 py-1 text-[11px] font-extrabold text-cyan-100 backdrop-blur-md">
                  <Video className="h-3.5 w-3.5 text-cyan-300" />
                  Show Me Camera
                </span>
                {uniqueCompletedCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-extrabold text-amber-200">
                    <QuestsTrophyIcon size={14} />
                    {uniqueCompletedCount} {uniqueCompletedCount === 1 ? 'Scene' : 'Scenes'}
                  </span>
                )}
              </div>

              <h1 className="font-display text-balance text-2xl font-black leading-[1.15] tracking-tight text-white sm:text-[28px]">
                <span>Speak live with {activeTutorName}</span>
                <CountryFlag
                  code={activeLang.code}
                  size="sm"
                  className="ml-2 inline-block align-middle"
                />
              </h1>

              <p className="max-w-xl text-xs font-medium leading-relaxed text-sky-100/85 sm:text-sm">
                Step into a real-time voice &amp; camera studio with instant correction cards,
                clickable slow-audio transcripts, +20 bonus Gems, and a full fluency scorecard.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-bold text-sky-200/90">
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1">
                  <GemIcon size={14} />
                  +20 Gems per call
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1">
                  <Sparkles className="h-3 w-3 text-sky-300" />
                  Tap any word for 0.7× audio
                </span>
              </div>
            </div>
          </div>

          {/* Frosted Dark-Glass Studio Launch Pod */}
          <div className="flex w-full shrink-0 flex-col gap-2.5 rounded-3xl border border-white/15 bg-white/[0.08] p-4 shadow-[0_14px_34px_rgba(0,0,0,0.35)] backdrop-blur-xl xl:w-[276px]">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-sky-200">
              <span>Ready to call</span>
              <span className="rounded-full border border-sky-300/35 bg-sky-400/15 px-2.5 py-0.5 font-extrabold text-white">
                {aiMode === 'gemini_live' ? 'Gemini Live' : 'LiveKit Inference'}
              </span>
            </div>
            <div className="font-display flex items-center gap-2 text-sm font-black text-white">
              <CountryFlag code={activeLang.code} size="xs" />
              <span>
                {activeLang.name} · {activeLevel.label}
              </span>
            </div>
            <div className="truncate text-xs font-semibold text-sky-100/80">
              {activeScenario.emoji}{' '}
              {selectedScenario === 'custom' && customScenarioText.trim()
                ? customScenarioText.trim()
                : activeScenario.title}
            </div>

            {/* Sleek Voice Style (Female | Male) Segmented Toggle + 1-Tap Preview */}
            <div className="space-y-1.5 rounded-2xl border border-white/15 bg-[#091830]/75 p-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-sky-200/85">
                <span>Voice Style</span>
                <span className="font-extrabold text-white">{activeTutorName}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div
                  role="radiogroup"
                  aria-label="Tutor voice style"
                  className="grid flex-1 grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/[0.06] p-1"
                >
                  {(['female', 'male'] as const).map((g) => {
                    const isSelected = voiceGender === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => onSelectVoiceGender(g)}
                        className={`font-display min-h-[32px] rounded-lg px-2.5 py-1 text-xs transition-all duration-150 active:scale-[0.98] ${
                          isSelected
                            ? 'bg-[#14A8F0] font-extrabold text-white shadow-[0_2px_10px_rgba(20,168,240,0.45)]'
                            : 'font-bold text-sky-100/75 hover:text-white'
                        }`}
                      >
                        {g === 'female' ? 'Female' : 'Male'}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playPopSound(soundEnabled);
                    speakWithBestVoice(activeLang.sampleGreeting, selectedLanguage, {
                      gender: voiceGender,
                    });
                  }}
                  className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-sky-300/40 bg-sky-400/20 text-sky-200 transition hover:bg-sky-400/30 hover:text-white active:scale-95"
                  title={`Preview ${activeTutorName}'s voice`}
                  aria-label={`Preview ${activeTutorName}'s voice`}
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {configured ? (
              <div className="mt-1 space-y-2">
                <button
                  type="button"
                  onClick={onStartLiveLesson}
                  disabled={customNeedsText}
                  className="btn-sky inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm shadow-[0_0_24px_rgba(20,168,240,0.45)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Mic className="h-4 w-4" />
                  <span>Start Live Call</span>
                </button>
                <button
                  type="button"
                  onClick={onStartPreviewLesson}
                  disabled={customNeedsText}
                  className="w-full text-center text-[11px] font-extrabold text-sky-200 transition hover:text-white"
                >
                  Or try an Interactive Demo Call →
                </button>
              </div>
            ) : (
              <div className="mt-1 space-y-2">
                <button
                  type="button"
                  onClick={onStartPreviewLesson}
                  disabled={customNeedsText}
                  className="btn-sky inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm shadow-[0_0_24px_rgba(20,168,240,0.45)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Play Interactive Demo Call</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSetup}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-extrabold text-white transition hover:bg-white/18 active:scale-[0.98]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-amber-300" />
                  <span>Connect Free LiveKit Keys</span>
                </button>
              </div>
            )}
            {customNeedsText && (
              <p className="text-center text-[11px] font-bold text-rose-300">
                Describe your custom scene below to start!
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Step 1: 8 Languages Grid with Crisp SVG Flags */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-black tracking-tight text-[#15263E]">
            1. Choose Your Language
          </h2>
          <span className="text-xs font-bold text-[#52657E]">8 Live AI Tutors</span>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          {LANGUAGES.map((lang) => {
            const active = selectedLanguage === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => onSelectLanguage(lang.code)}
                className={`card-tactile-interactive flex flex-col items-start gap-2.5 p-4 text-left ${
                  active ? '!border-[#38BDF8] !bg-[#F0F9FF] ring-2 ring-[#38BDF8]/30' : ''
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <CountryFlag code={lang.code} size="md" />
                  {active && <CheckCircle2 className="h-5 w-5 text-[#14A8F0]" />}
                </div>
                <div>
                  <div className="font-display text-sm font-black text-[#15263E]">{lang.name}</div>
                  <div className="text-[11px] font-semibold text-[#52657E]">{lang.nativeName}</div>
                </div>
                <div
                  className={`mt-auto w-full rounded-xl border px-2.5 py-1 text-[11px] font-bold text-[#3D526B] ${
                    active
                      ? 'border-[#BAE6FD] bg-white'
                      : 'border-[#E5EDF5] bg-[#F7FAFE]'
                  }`}
                >
                  Tutor: {getTutorName(lang.code, voiceGender)}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Proficiency Level */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-black tracking-tight text-[#15263E]">
            2. Pick Your Level
          </h2>
          <span className="text-xs font-bold text-[#52657E]">
            Adapts Speed &amp; Corrections
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {LEVELS.map((lvl) => {
            const active = selectedLevel === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => onSelectLevel(lvl.id)}
                className={`card-tactile-interactive flex flex-col justify-between p-4 text-left ${
                  active ? '!border-[#38BDF8] !bg-[#F0F9FF] ring-2 ring-[#38BDF8]/30' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-black text-[#15263E]">
                    {lvl.label}
                  </span>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: lvl.badgeColor }}
                  />
                </div>
                <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#52657E]">
                  {lvl.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 3: Illustrated Real-World Scenarios + Custom */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-black tracking-tight text-[#15263E]">
            3. Choose a Real-World Scenario
          </h2>
          <span className="text-xs font-bold text-[#52657E]">6 Illustrated Scenes + Custom</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SCENARIOS.map((scene) => {
            const active = selectedScenario === scene.id;
            const bestScore = getBestScore(scene.id);
            const starterPhrase = STARTER_PHRASES[scene.id][selectedLanguage];

            return (
              <div
                key={scene.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectScenario(scene.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectScenario(scene.id);
                  }
                }}
                className={`card-tactile-interactive flex cursor-pointer flex-col justify-between overflow-hidden text-left ${
                  active ? '!border-[#38BDF8] !bg-[#F0F9FF] ring-2 ring-[#38BDF8]/30' : ''
                }`}
              >
                <div>
                  {/* Full-bleed Rounded Top Scene Banner */}
                  <div className="relative overflow-hidden">
                    <SceneIllustration
                      theme={SCENARIO_THEMES[scene.id]}
                      className="h-28 w-full rounded-none"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/10 to-transparent"
                    />
                    <div className="pointer-events-none absolute right-2.5 top-2.5 flex items-center gap-1.5">
                      <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold text-[#15263E] shadow-xs backdrop-blur-sm">
                        {scene.tag}
                      </span>
                      {bestScore !== null && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8DC]/95 px-2 py-0.5 text-[10px] font-extrabold text-[#9A5B00] shadow-xs ring-1 ring-[#FDE68A]">
                          <QuestsTrophyIcon size={13} />
                          {bestScore}%
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3 p-4">
                    <div>
                      <h3 className="font-display text-base font-black text-[#15263E]">
                        {scene.title}
                      </h3>
                      <p className="mt-1 text-xs font-medium leading-relaxed text-[#52657E]">
                        {scene.description}
                      </p>
                    </div>

                    {/* Starter Phrase Preview Chip */}
                    <div className="flex items-start justify-between gap-2 rounded-2xl border border-[#E5EDF5] bg-[#F7FAFE] px-3 py-2.5">
                      <div className="min-w-0">
                        <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                          Try saying
                        </span>
                        <span className="mt-0.5 block text-xs font-bold leading-snug text-[#15263E]">
                          &ldquo;{starterPhrase}&rdquo;
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playPopSound(soundEnabled);
                          speakPhrase(starterPhrase, selectedLanguage, false);
                        }}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#E5F6FF] text-[#0284C7] transition hover:bg-[#D2EEFF] active:scale-95"
                        title={`Listen to starter phrase in ${activeLang.name}`}
                        aria-label={`Listen to starter phrase: ${starterPhrase}`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#E5EDF5] px-4 py-3 text-xs font-extrabold">
                  <span className={active ? 'text-[#0284C7]' : 'text-[#52657E]'}>
                    {active ? '✓ Selected' : 'Tap to pick'}
                  </span>
                  {scene.recommendedLanguage && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#52657E]">
                      <span>Great in</span>
                      <CountryFlag code={scene.recommendedLanguage} size="xs" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* Custom Scenario Card */}
          <div
            onClick={() => onSelectScenario('custom')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectScenario('custom');
              }
            }}
            className={`card-tactile-interactive flex cursor-pointer flex-col justify-between gap-3 p-5 text-left sm:col-span-2 lg:col-span-3 ${
              selectedScenario === 'custom'
                ? '!border-[#38BDF8] !bg-[#F0F9FF] ring-2 ring-[#38BDF8]/30'
                : ''
            }`}
          >
            <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-[#E5EDF5] md:col-span-4">
                <SceneIllustration
                  theme="custom"
                  className="h-28 w-full rounded-2xl"
                />
              </div>

              <div className="space-y-2.5 md:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display flex flex-wrap items-center gap-2 text-base font-black text-[#15263E]">
                      <span>{CUSTOM_SCENARIO_META.title}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8DC] px-2.5 py-0.5 text-[10px] font-extrabold text-[#9A5B00] ring-1 ring-[#FDE68A]">
                        <Sparkles className="h-3 w-3" />
                        Anything You Want
                      </span>
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[#52657E]">
                      Describe any real-life situation — a job interview, renting a scooter in Rome,
                      or ordering street chai in Delhi.
                    </p>
                  </div>
                </div>

                <input
                  type="text"
                  value={customScenarioText}
                  onFocus={() => onSelectScenario('custom')}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    if (selectedScenario !== 'custom') onSelectScenario('custom');
                    onChangeCustomScenario(e.target.value);
                  }}
                  placeholder="e.g., Buying concert tickets from a local box office and asking for good seats..."
                  className="w-full rounded-2xl border-2 border-[#E5EDF5] bg-white px-4 py-2.5 text-sm font-semibold text-[#15263E] placeholder:font-medium placeholder:text-[#8699B0] focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25 focus:outline-none"
                />

                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5EDF5] bg-[#F7FAFE] px-3 py-2 text-xs">
                  <span className="truncate font-semibold text-[#3D526B]">
                    <span className="mr-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                      Try saying:
                    </span>
                    &ldquo;{STARTER_PHRASES.custom[selectedLanguage]}&rdquo;
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      playPopSound(soundEnabled);
                      speakPhrase(STARTER_PHRASES.custom[selectedLanguage], selectedLanguage, false);
                    }}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#E5F6FF] text-[#0284C7] transition hover:bg-[#D2EEFF] active:scale-95"
                    title={`Listen to starter phrase in ${activeLang.name}`}
                    aria-label="Listen to custom starter phrase"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
