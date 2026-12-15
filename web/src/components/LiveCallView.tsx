'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useLocalParticipant,
  useRemoteParticipants,
  useRoomContext,
  useTracks,
  useVoiceAssistant,
  VideoTrack,
} from '@livekit/components-react';
import {
  type Participant,
  ParticipantKind,
  RoomEvent,
  type RpcInvocationData,
  Track,
  type TranscriptionSegment,
} from 'livekit-client';
import {
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Gauge,
  Languages,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Sparkles,
  Turtle,
  Volume2,
} from 'lucide-react';
import {
  type ConnectionDetailsResponse,
  type CorrectionPayload,
  type FinishLessonPayload,
  type FlashcardItem,
  getLanguageMeta,
  getLevelMeta,
  getScenarioMeta,
  getTutorName,
  HELPER_DATA_TOPIC,
  type HelperActionPayload,
  type LanguageCode,
  RPC_METHODS,
  type SessionConfig,
  type VocabXpPayload,
} from '@/lib/contract';
import { type CurriculumUnit, getCourseUnits, speakPhrase } from '@/lib/curriculum';
import {
  playCorrectionSound,
  playLessonCompleteSound,
  playPopSound,
  playXpSound,
} from '@/lib/sounds';
import { GemIcon, QuestsTrophyIcon } from './BrandIcons';
import { CountryFlag } from './CountryFlag';
import { Mascot } from './Mascot';
import { TutorOrb, type TutorVisualState } from './TutorOrb';

interface LiveCallViewProps {
  config: SessionConfig;
  previewMode: boolean;
  soundEnabled: boolean;
  onVocabCaptured: (payload: VocabXpPayload) => void;
  onCorrectionRecorded?: (correction: CorrectionPayload) => void;
  onLessonFinished: (
    scorecard: FinishLessonPayload,
    sessionVocab: FlashcardItem[],
    awardedXp: number
  ) => void;
  onCancel: () => void;
}

interface XpBurst {
  id: string;
  amount: number;
  label: string;
}

interface TranscriptMessage {
  id: string;
  speaker: 'tutor' | 'user';
  text: string;
  translation?: string;
  timestamp: number;
}

interface DemoQuickReply {
  id: string;
  text: string;
  meaning: string;
  toneTag: 'Natural' | 'Learner Try' | 'Curious';
  correction?: Omit<CorrectionPayload, 'id' | 'timestamp'>;
  vocab?: {
    word: string;
    translation: string;
    pronunciation: string;
    example: string;
    xpDelta?: number;
    reason?: string;
  };
}

interface DemoTurn {
  tutorLine: string;
  tutorTranslation: string;
  hintPhrase: string;
  hintMeaning: string;
  replies: [DemoQuickReply, DemoQuickReply, DemoQuickReply];
}

interface DemoVisionObject {
  id: string;
  emoji: string;
  label: string;
  word: string;
  translation: string;
  pronunciation: string;
  example: string;
}

interface DemoLanguageScript {
  turns: [DemoTurn, DemoTurn, DemoTurn, DemoTurn];
  closingLine: string;
  closingTranslation: string;
  visionObjects: DemoVisionObject[];
}

const DEMO_SCRIPTS: Record<LanguageCode, DemoLanguageScript> = {
  es: {
    turns: [
      {
        tutorLine: '¡Hola! Bienvenido. ¿Qué te gustaría ordenar hoy?',
        tutorTranslation: 'Hello! Welcome. What would you like to order today?',
        hintPhrase: 'Quiero dos tacos al pastor, por favor.',
        hintMeaning: 'I would like two al pastor tacos, please.',
        replies: [
          {
            id: 'es-t0-a',
            text: 'Quiero dos tacos al pastor, por favor.',
            meaning: 'I would like two al pastor tacos, please.',
            toneTag: 'Natural',
            vocab: {
              word: 'al pastor',
              translation: 'spit-grilled spiced pork tacos',
              pronunciation: 'ahl pahs-TOHR',
              example: 'Quiero dos tacos al pastor, por favor.',
              xpDelta: 15,
              reason: 'Ordered like a Mexico City local!',
            },
          },
          {
            id: 'es-t0-b',
            text: 'Yo quiero dos taco por favor.',
            meaning: 'I want two taco please.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Yo quiero dos taco por favor.',
              corrected: 'Quiero dos tacos, por favor.',
              explanation: "Use plural 'tacos' after 'dos'. Dropping 'yo' sounds warmer and more natural.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'es-t0-c',
            text: '¿Cuál es tu especialidad de la casa?',
            meaning: 'What is your house specialty?',
            toneTag: 'Curious',
            vocab: {
              word: 'especialidad de la casa',
              translation: 'house specialty',
              pronunciation: 'ehs-peh-syah-lee-DAHD',
              example: '¿Cuál es tu especialidad de la casa?',
              xpDelta: 15,
              reason: 'Awesome curious question!',
            },
          },
        ],
      },
      {
        tutorLine: '¡Excelente elección! ¿Los quieres con todo — cebolla, cilantro y salsa picante?',
        tutorTranslation: 'Excellent choice! Do you want them with everything — onion, cilantro, and spicy salsa?',
        hintPhrase: 'Sí, con todo y un poco de salsa verde.',
        hintMeaning: 'Yes, with everything and a little green salsa.',
        replies: [
          {
            id: 'es-t1-a',
            text: 'Sí, con todo y salsa verde, por favor.',
            meaning: 'Yes, with everything and green salsa, please.',
            toneTag: 'Natural',
            vocab: {
              word: 'con todo',
              translation: 'with everything (all toppings)',
              pronunciation: 'kohn TOH-doh',
              example: 'Dos de pastor con todo, por favor.',
              xpDelta: 15,
              reason: 'Nailed essential street food phrasing!',
            },
          },
          {
            id: 'es-t1-b',
            text: 'No picante mucho, solo poquito.',
            meaning: 'Not spicy much, just a tiny bit.',
            toneTag: 'Learner Try',
            correction: {
              original: 'No picante mucho, solo poquito.',
              corrected: 'No muy picante, solo un poquito.',
              explanation: "Put 'muy' before 'picante' ('no muy picante') for natural Spanish word order.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'es-t1-c',
            text: '¿Qué tan picante está la salsa roja?',
            meaning: 'How spicy is the red salsa?',
            toneTag: 'Curious',
            vocab: {
              word: '¿Qué tan picante...?',
              translation: 'How spicy is...?',
              pronunciation: 'keh tahn pee-KAHN-teh',
              example: '¿Qué tan picante está la salsa roja?',
              xpDelta: 15,
              reason: 'Super useful food question!',
            },
          },
        ],
      },
      {
        tutorLine: '¡Aquí tienes! ¿Te traigo también una horchata bien fría o un agua fresca?',
        tutorTranslation: 'Here you go! Can I also bring you a cold horchata or a fresh fruit drink?',
        hintPhrase: 'Una horchata bien fría suena increíble.',
        hintMeaning: 'A cold horchata sounds amazing.',
        replies: [
          {
            id: 'es-t2-a',
            text: '¡Sí! Una horchata bien fría, por favor.',
            meaning: 'Yes! A nice cold horchata, please.',
            toneTag: 'Natural',
            vocab: {
              word: 'bien fría',
              translation: 'nice and cold',
              pronunciation: 'byehn FREE-ah',
              example: 'Una horchata bien fría, por favor.',
              xpDelta: 15,
              reason: "Using 'bien' for emphasis sounds totally native!",
            },
          },
          {
            id: 'es-t2-b',
            text: 'Sí, dame agua fría.',
            meaning: 'Yes, give me cold water.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Sí, dame agua fría.',
              corrected: '¿Me das un agua fría, por favor?',
              explanation: "Asking '¿Me das...?' sounds much friendlier than a direct command 'dame'.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'es-t2-c',
            text: '¿Qué sabores de agua fresca tienen hoy?',
            meaning: 'What flavors of fresh fruit water do you have today?',
            toneTag: 'Curious',
            vocab: {
              word: 'agua fresca',
              translation: 'fresh fruit drink',
              pronunciation: 'AH-gwah FREHS-kah',
              example: '¿Qué sabores de agua fresca tienen?',
              xpDelta: 15,
              reason: 'Great everyday dining phrase!',
            },
          },
        ],
      },
      {
        tutorLine: '¡Qué rico estuvo todo! ¿Te puedo ayudar con algo más o te traigo la cuenta?',
        tutorTranslation: 'Everything was so delicious! Can I help you with anything else or bring the check?',
        hintPhrase: '¿Me trae la cuenta, por favor? ¡Estuvo delicioso!',
        hintMeaning: 'Could you bring me the check, please? It was delicious!',
        replies: [
          {
            id: 'es-t3-a',
            text: '¿Me trae la cuenta, por favor? ¡Todo estuvo delicioso!',
            meaning: 'Could you bring the check, please? Everything was delicious!',
            toneTag: 'Natural',
            vocab: {
              word: 'la cuenta',
              translation: 'the check / bill',
              pronunciation: 'lah KWEN-tah',
              example: '¿Me trae la cuenta, por favor?',
              xpDelta: 15,
              reason: 'Polite finish with a warm compliment!',
            },
          },
          {
            id: 'es-t3-b',
            text: 'Quiero pagar ahora, gracias.',
            meaning: 'I want to pay now, thanks.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Quiero pagar ahora, gracias.',
              corrected: '¿Me puede cobrar, por favor? Gracias.',
              explanation: "In Mexico, '¿Me puede cobrar?' is the go-to polite way to ask to pay.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'es-t3-c',
            text: '¿Aceptan tarjeta o solo efectivo?',
            meaning: 'Do you accept card or cash only?',
            toneTag: 'Curious',
            vocab: {
              word: 'solo efectivo',
              translation: 'cash only',
              pronunciation: 'SOH-loh eh-fehk-TEE-boh',
              example: '¿Aceptan tarjeta o solo efectivo?',
              xpDelta: 15,
              reason: 'Super practical travel phrase!',
            },
          },
        ],
      },
    ],
    closingLine: '¡Muchísimas gracias por venir! Hablaste con mucha confianza hoy. ¡Hasta pronto!',
    closingTranslation: 'Thank you so much for coming! You spoke with great confidence today. See you soon!',
    visionObjects: [
      { id: 'es-mug', emoji: '☕', label: 'Coffee Mug', word: 'la taza de café', translation: 'coffee mug', pronunciation: 'lah TAH-sah deh kah-FEH', example: '¡Qué bonita taza de café tienes!' },
      { id: 'es-book', emoji: '📓', label: 'Notebook', word: 'el cuaderno', translation: 'notebook', pronunciation: 'ehl kwah-DEHR-noh', example: 'Escribo palabras nuevas en mi cuaderno.' },
      { id: 'es-hp', emoji: '🎧', label: 'Headphones', word: 'los audífonos', translation: 'headphones', pronunciation: 'lohs ow-DEE-foh-nohs', example: 'Escucho historias con mis audífonos.' },
    ],
  },
  en: {
    turns: [
      {
        tutorLine: 'Hey there! Welcome in—what can I get started for you today?',
        tutorTranslation: 'Friendly café greeting asking for your order.',
        hintPhrase: 'Could I grab an iced oat latte to go, please?',
        hintMeaning: 'Warm, natural way to order a drink.',
        replies: [
          {
            id: 'en-t0-a',
            text: 'Could I grab an iced latte to go, please?',
            meaning: 'Polite, casual everyday phrasing.',
            toneTag: 'Natural',
            vocab: {
              word: 'Could I grab',
              translation: 'friendly everyday way to order',
              pronunciation: 'kud eye grab',
              example: 'Could I grab an iced latte to go, please?',
              xpDelta: 15,
              reason: 'Smooth, friendly café phrasing!',
            },
          },
          {
            id: 'en-t0-b',
            text: 'Give me one coffee to go.',
            meaning: 'Direct request for a takeaway coffee.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Give me one coffee to go.',
              corrected: 'Could I grab a coffee to go, please?',
              explanation: "'Could I grab...' sounds much warmer and more polite than 'Give me...'.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'en-t0-c',
            text: 'What seasonal drink do you recommend today?',
            meaning: 'Asking the barista for a recommendation.',
            toneTag: 'Curious',
            vocab: {
              word: 'seasonal drink',
              translation: 'limited-time menu special',
              pronunciation: 'SEE-zuh-nuhl drink',
              example: 'What seasonal drink do you recommend today?',
              xpDelta: 15,
              reason: 'Natural small-talk opener!',
            },
          },
        ],
      },
      {
        tutorLine: 'Awesome choice! Would you like that for here or to go, and any pastry on the side?',
        tutorTranslation: 'Asking whether you are staying and if you want food.',
        hintPhrase: 'To go, please—and I will add a warm croissant.',
        hintMeaning: 'Clear takeaway order with a pastry.',
        replies: [
          {
            id: 'en-t1-a',
            text: 'To go, please—and let me add a warm croissant.',
            meaning: 'Natural takeaway order.',
            toneTag: 'Natural',
            vocab: {
              word: 'for here or to go',
              translation: 'dining in or takeaway',
              pronunciation: 'for heer or too goh',
              example: 'I will take that to go, please.',
              xpDelta: 15,
              reason: 'Spot-on everyday English!',
            },
          },
          {
            id: 'en-t1-b',
            text: 'I want take out and one bread.',
            meaning: 'Asking for takeaway and a pastry.',
            toneTag: 'Learner Try',
            correction: {
              original: 'I want take out and one bread.',
              corrected: "I'll take it to go with a pastry, please.",
              explanation: "Use 'to go' for café drinks and 'pastry' or 'croissant' instead of 'one bread'.",
              category: 'vocabulary',
              severity: 'gentle',
            },
          },
          {
            id: 'en-t1-c',
            text: 'Are those blueberry muffins fresh out of the oven?',
            meaning: 'Asking if the pastries are freshly baked.',
            toneTag: 'Curious',
            vocab: {
              word: 'fresh out of the oven',
              translation: 'just baked and still warm',
              pronunciation: 'fresh owt uv thee UH-vuhn',
              example: 'Those muffins look fresh out of the oven!',
              xpDelta: 15,
              reason: 'Vivid, idiomatic phrasing!',
            },
          },
        ],
      },
      {
        tutorLine: 'Coming right up! Are you visiting the neighborhood or heading to work?',
        tutorTranslation: 'Friendly small-talk follow-up question.',
        hintPhrase: 'Just exploring the neighborhood—any favorite spots nearby?',
        hintMeaning: 'Warm small talk inviting local tips.',
        replies: [
          {
            id: 'en-t2-a',
            text: 'Just exploring the neighborhood! Any favorite spots nearby?',
            meaning: 'Friendly conversational reply.',
            toneTag: 'Natural',
            vocab: {
              word: 'favorite spots nearby',
              translation: 'best local places close by',
              pronunciation: 'FAY-vrit spahts neer-BYE',
              example: 'Do you have any favorite spots nearby?',
              xpDelta: 15,
              reason: 'Keeps the conversation flowing effortlessly!',
            },
          },
          {
            id: 'en-t2-b',
            text: 'I am travel here for five day.',
            meaning: 'Explaining a five-day visit.',
            toneTag: 'Learner Try',
            correction: {
              original: 'I am travel here for five day.',
              corrected: "I'm traveling here for five days.",
              explanation: "Use '-ing' after 'I am' ('I'm traveling') and plural 'days' after 'five'.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'en-t2-c',
            text: 'Heading to a morning meeting—I definitely need the caffeine!',
            meaning: 'Playful everyday banter.',
            toneTag: 'Curious',
            vocab: {
              word: 'heading to',
              translation: 'on the way to',
              pronunciation: 'HED-ing too',
              example: "I'm heading to a morning meeting.",
              xpDelta: 15,
              reason: 'Super natural everyday verb phrase!',
            },
          },
        ],
      },
      {
        tutorLine: 'Your order is all set at the counter! Can I get you anything else?',
        tutorTranslation: 'Handing over your order and checking if you need anything more.',
        hintPhrase: 'I am all set—thanks a ton, have a great day!',
        hintMeaning: 'Warm, natural goodbye.',
        replies: [
          {
            id: 'en-t3-a',
            text: "I'm all set—thanks a ton, and have a great day!",
            meaning: 'Friendly native sign-off.',
            toneTag: 'Natural',
            vocab: {
              word: "I'm all set",
              translation: 'I have everything I need, thanks',
              pronunciation: 'eyem awl set',
              example: "I'm all set—thank you so much!",
              xpDelta: 15,
              reason: 'Classic polite sign-off!',
            },
          },
          {
            id: 'en-t3-b',
            text: 'No more things, thank you bye.',
            meaning: 'Saying you do not need anything else.',
            toneTag: 'Learner Try',
            correction: {
              original: 'No more things, thank you bye.',
              corrected: "That's everything for me—thanks, have a great one!",
              explanation: "'That's everything for me' or 'I'm all set' sounds natural and polished.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'en-t3-c',
            text: 'Could I also grab a couple of napkins and a receipt?',
            meaning: 'Polite last-second request.',
            toneTag: 'Curious',
            vocab: {
              word: 'a couple of',
              translation: 'two or a few',
              pronunciation: 'uh KUH-puhl uv',
              example: 'Could I grab a couple of napkins?',
              xpDelta: 15,
              reason: 'Natural everyday quantity phrase!',
            },
          },
        ],
      },
    ],
    closingLine: 'You sounded super natural today! Awesome energy—see you next time!',
    closingTranslation: 'Warm encouragement wrapping up your session.',
    visionObjects: [
      { id: 'en-mug', emoji: '☕', label: 'Coffee Mug', word: 'ceramic mug', translation: 'sturdy mug for hot drinks', pronunciation: 'seh-RAM-ik mug', example: 'That is a super cozy ceramic mug!' },
      { id: 'en-book', emoji: '📓', label: 'Notebook', word: 'spiral notebook', translation: 'notebook for jotting ideas', pronunciation: 'SPY-ruhl NOHT-buk', example: 'I keep new phrases in my spiral notebook.' },
      { id: 'en-hp', emoji: '🎧', label: 'Headphones', word: 'wireless headphones', translation: 'cable-free headphones', pronunciation: 'WY-er-less HED-fohnz', example: 'My wireless headphones make listening practice easy.' },
    ],
  },
  hi: {
    turns: [
      {
        tutorLine: 'नमस्ते! आपका स्वागत है। आज आप क्या लेना पसंद करेंगे?',
        tutorTranslation: 'Hello! Welcome. What would you like to have today?',
        hintPhrase: 'कृपया एक मसाला चाय दीजिए।',
        hintMeaning: 'Please give me one masala chai.',
        replies: [
          {
            id: 'hi-t0-a',
            text: 'नमस्ते! कृपया एक गरम मसाला चाय दीजिए।',
            meaning: 'Hello! Please give me one hot masala chai.',
            toneTag: 'Natural',
            vocab: {
              word: 'कृपया ... दीजिए',
              translation: 'please give me (polite)',
              pronunciation: 'kri-pa-ya ... dee-ji-ye',
              example: 'कृपया एक गरम मसाला चाय दीजिए।',
              xpDelta: 15,
              reason: 'Warm, respectful Hindi phrasing!',
            },
          },
          {
            id: 'hi-t0-b',
            text: 'मुझे एक चाय देना।',
            meaning: 'Give me one tea.',
            toneTag: 'Learner Try',
            correction: {
              original: 'मुझे एक चाय देना।',
              corrected: 'कृपया एक गरम चाय दीजिए।',
              explanation: "Using 'कृपया ... दीजिए' (kripaya ... dijiye) sounds warm and respectful.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'hi-t0-c',
            text: 'आज यहाँ का सबसे अच्छा नाश्ता क्या है?',
            meaning: 'What is the best snack here today?',
            toneTag: 'Curious',
            vocab: {
              word: 'सबसे अच्छा',
              translation: 'the very best',
              pronunciation: 'sab-se ach-chha',
              example: 'यहाँ का सबसे अच्छा नाश्ता क्या है?',
              xpDelta: 15,
              reason: 'Great local question!',
            },
          },
        ],
      },
      {
        tutorLine: 'बहुत बढ़िया! क्या आप चाय में कम चीनी या अदरक पसंद करेंगे?',
        tutorTranslation: 'Awesome! Would you prefer less sugar or ginger in your chai?',
        hintPhrase: 'हाँ, थोड़ा अदरक और कम चीनी डाल दीजिए।',
        hintMeaning: 'Yes, please add a little ginger and less sugar.',
        replies: [
          {
            id: 'hi-t1-a',
            text: 'हाँ, थोड़ा अदरक और कम चीनी डाल दीजिए।',
            meaning: 'Yes, please add a little ginger and less sugar.',
            toneTag: 'Natural',
            vocab: {
              word: 'कम चीनी',
              translation: 'less sugar',
              pronunciation: 'kam chee-nee',
              example: 'मेरी चाय में कम चीनी डाल दीजिए।',
              xpDelta: 15,
              reason: 'Essential everyday chai phrase!',
            },
          },
          {
            id: 'hi-t1-b',
            text: 'चीनी नहीं ज़्यादा।',
            meaning: 'Sugar not much.',
            toneTag: 'Learner Try',
            correction: {
              original: 'चीनी नहीं ज़्यादा।',
              corrected: 'ज़्यादा चीनी मत डालिए।',
              explanation: "Put 'ज़्यादा' before 'चीनी' and use polite 'मत डालिए' (please don't add).",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'hi-t1-c',
            text: 'क्या गरमा-गरम समोसे भी तैयार हैं?',
            meaning: 'Are piping-hot samosas ready too?',
            toneTag: 'Curious',
            vocab: {
              word: 'गरमा-गरम',
              translation: 'piping hot / freshly made',
              pronunciation: 'gar-ma ga-ram',
              example: 'गरमा-गरम समोसे बहुत स्वादिष्ट हैं!',
              xpDelta: 15,
              reason: 'Classic expressive Hindi word!',
            },
          },
        ],
      },
      {
        tutorLine: 'लीजिए, आपकी गरमा-गरम चाय तैयार है! क्या आप दिल्ली घूमने आए हैं?',
        tutorTranslation: 'Here you go, your hot chai is ready! Are you visiting Delhi?',
        hintPhrase: 'हाँ, मैं पहली बार दिल्ली घूमने आया हूँ।',
        hintMeaning: 'Yes, I am visiting Delhi for the first time.',
        replies: [
          {
            id: 'hi-t2-a',
            text: 'हाँ, मैं पहली बार दिल्ली घूमने आया हूँ!',
            meaning: 'Yes, I am visiting Delhi for the first time!',
            toneTag: 'Natural',
            vocab: {
              word: 'पहली बार',
              translation: 'for the first time',
              pronunciation: 'peh-lee baar',
              example: 'मैं पहली बार दिल्ली आया हूँ।',
              xpDelta: 15,
              reason: 'Natural conversational flow!',
            },
          },
          {
            id: 'hi-t2-b',
            text: 'हाँ, दिल्ली बहुत अच्छा जगह है।',
            meaning: 'Yes, Delhi is a very nice place.',
            toneTag: 'Learner Try',
            correction: {
              original: 'हाँ, दिल्ली बहुत अच्छा जगह है।',
              corrected: 'हाँ, दिल्ली बहुत अच्छी जगह है।',
              explanation: "'जगह' (place) is feminine in Hindi, so use 'अच्छी' (achchhi) instead of 'अच्छा'.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'hi-t2-c',
            text: 'पास में देखने के लिए कौन सी जगह अच्छी है?',
            meaning: 'Which place nearby is good to visit?',
            toneTag: 'Curious',
            vocab: {
              word: 'पास में',
              translation: 'nearby',
              pronunciation: 'paas mein',
              example: 'पास में एक सुंदर बाज़ार है।',
              xpDelta: 15,
              reason: 'Awesome travel question!',
            },
          },
        ],
      },
      {
        tutorLine: 'उम्मीद है आपको चाय पसंद आई! क्या और कुछ चाहिए या बिल लाऊँ?',
        tutorTranslation: 'I hope you enjoyed the chai! Would you like anything else or shall I bring the bill?',
        hintPhrase: 'बहुत बढ़िया थी! कृपया बिल दीजिए।',
        hintMeaning: 'It was wonderful! Please bring the bill.',
        replies: [
          {
            id: 'hi-t3-a',
            text: 'चाय बहुत बढ़िया थी! कृपया बिल दीजिए।',
            meaning: 'The chai was awesome! Please bring the bill.',
            toneTag: 'Natural',
            vocab: {
              word: 'बहुत बढ़िया',
              translation: 'very good / awesome',
              pronunciation: 'ba-hut ba-dhi-ya',
              example: 'यह चाय बहुत बढ़िया थी!',
              xpDelta: 15,
              reason: 'Warm compliment + polite closing!',
            },
          },
          {
            id: 'hi-t3-b',
            text: 'कितना पैसा हुआ?',
            meaning: 'How much money?',
            toneTag: 'Learner Try',
            correction: {
              original: 'कितना पैसा हुआ?',
              corrected: 'कुल कितने पैसे हुए?',
              explanation: "Using plural 'कितने पैसे हुए' sounds much smoother and more natural.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'hi-t3-c',
            text: 'धन्यवाद! फिर मिलेंगे।',
            meaning: 'Thank you! See you again.',
            toneTag: 'Curious',
            vocab: {
              word: 'फिर मिलेंगे',
              translation: 'see you again',
              pronunciation: 'phir mi-len-ge',
              example: 'धन्यवाद! फिर मिलेंगे।',
              xpDelta: 15,
              reason: 'Warm everyday farewell!',
            },
          },
        ],
      },
    ],
    closingLine: 'शाबाश! आज आपने बहुत आत्मविश्वास से हिंदी बोली। फिर मिलेंगे!',
    closingTranslation: 'Well done! You spoke Hindi with great confidence today. See you again!',
    visionObjects: [
      { id: 'hi-mug', emoji: '☕', label: 'Coffee Mug', word: 'चाय का कप', translation: 'tea / coffee mug', pronunciation: 'chai ka cup', example: 'आपका चाय का कप बहुत सुंदर है!' },
      { id: 'hi-book', emoji: '📓', label: 'Notebook', word: 'कॉपी / डायरी', translation: 'notebook', pronunciation: 'copy / diary', example: 'मैं नए शब्द अपनी डायरी में लिखता हूँ।' },
      { id: 'hi-hp', emoji: '🎧', label: 'Headphones', word: 'हेडफ़ोन', translation: 'headphones', pronunciation: 'headphone', example: 'मैं हेडफ़ोन से हिंदी कहानियाँ सुनता हूँ।' },
    ],
  },
  fr: {
    turns: [
      {
        tutorLine: 'Bonjour ! Installez-vous en terrasse. Qu’est-ce qui vous ferait plaisir ?',
        tutorTranslation: 'Hello! Have a seat on the terrace. What would you like?',
        hintPhrase: 'Je voudrais un café et un croissant, s’il vous plaît.',
        hintMeaning: 'I would like a coffee and a croissant, please.',
        replies: [
          {
            id: 'fr-t0-a',
            text: 'Bonjour ! Je voudrais un café et un croissant, s’il vous plaît.',
            meaning: 'Hello! I would like a coffee and a croissant, please.',
            toneTag: 'Natural',
            vocab: {
              word: 'Je voudrais',
              translation: 'I would like (polite)',
              pronunciation: 'zhuh voo-DREH',
              example: 'Je voudrais un café, s’il vous plaît.',
              xpDelta: 15,
              reason: 'Polite Parisian café perfection!',
            },
          },
          {
            id: 'fr-t0-b',
            text: 'Je veux un café et un croissant.',
            meaning: 'I want a coffee and a croissant.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Je veux un café et un croissant.',
              corrected: 'Je voudrais un café et un croissant, s’il vous plaît.',
              explanation: "'Je voudrais' + 's’il vous plaît' is much warmer and more polite in French cafés.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'fr-t0-c',
            text: 'Est-ce que vos croissants sont tout chauds ?',
            meaning: 'Are your croissants still warm?',
            toneTag: 'Curious',
            vocab: {
              word: 'tout chauds',
              translation: 'fresh and warm',
              pronunciation: 'too shoh',
              example: 'Les croissants sont tout chauds ce matin !',
              xpDelta: 15,
              reason: 'Charming Parisian phrasing!',
            },
          },
        ],
      },
      {
        tutorLine: 'Très bon choix ! Vous préférez un expresso ou un café crème ?',
        tutorTranslation: 'Great choice! Do you prefer an espresso or a coffee with steamed milk?',
        hintPhrase: 'Un café crème, s’il vous plaît.',
        hintMeaning: 'A coffee with steamed milk, please.',
        replies: [
          {
            id: 'fr-t1-a',
            text: 'Un café crème, s’il vous plaît, et une carafe d’eau.',
            meaning: 'A café crème, please, and a pitcher of tap water.',
            toneTag: 'Natural',
            vocab: {
              word: 'une carafe d’eau',
              translation: 'a pitcher of free tap water',
              pronunciation: 'oon kah-rahf doh',
              example: 'Pourrais-je avoir une carafe d’eau ?',
              xpDelta: 15,
              reason: 'Real insider Paris dining tip!',
            },
          },
          {
            id: 'fr-t1-b',
            text: 'Je prends café avec lait.',
            meaning: 'I take coffee with milk.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Je prends café avec lait.',
              corrected: 'Je vais prendre un café crème, merci.',
              explanation: "In France, keep the article ('un') and order 'un café crème' at cafés.",
              category: 'vocabulary',
              severity: 'gentle',
            },
          },
          {
            id: 'fr-t1-c',
            text: 'Vous avez du lait d’avoine aujourd’hui ?',
            meaning: 'Do you have oat milk today?',
            toneTag: 'Curious',
            vocab: {
              word: 'lait d’avoine',
              translation: 'oat milk',
              pronunciation: 'leh dah-VWAHN',
              example: 'Un café avec du lait d’avoine, s’il vous plaît.',
              xpDelta: 15,
              reason: 'Super handy modern café phrase!',
            },
          },
        ],
      },
      {
        tutorLine: 'Et voilà ! Profitez bien du soleil. Vous visitez Paris pour la première fois ?',
        tutorTranslation: 'Here you are! Enjoy the sunshine. Are you visiting Paris for the first time?',
        hintPhrase: 'Oui, j’adore ce quartier !',
        hintMeaning: 'Yes, I love this neighborhood!',
        replies: [
          {
            id: 'fr-t2-a',
            text: 'Oui, c’est ma première fois et j’adore ce quartier !',
            meaning: 'Yes, it is my first time and I love this neighborhood!',
            toneTag: 'Natural',
            vocab: {
              word: 'ce quartier',
              translation: 'this neighborhood',
              pronunciation: 'suh kahr-TYEH',
              example: 'J’adore ce quartier !',
              xpDelta: 15,
              reason: 'Expressive and effortless!',
            },
          },
          {
            id: 'fr-t2-b',
            text: 'Oui, je suis visiter Paris maintenant.',
            meaning: 'Yes, I am visiting Paris now.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Oui, je suis visiter Paris maintenant.',
              corrected: 'Oui, je visite Paris en ce moment.',
              explanation: "French uses simple present 'je visite' instead of 'je suis + infinitive'.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'fr-t2-c',
            text: 'Avez-vous une librairie sympa à conseiller tout près ?',
            meaning: 'Do you have a nice bookshop to recommend nearby?',
            toneTag: 'Curious',
            vocab: {
              word: 'tout près',
              translation: 'right nearby',
              pronunciation: 'too preh',
              example: 'Il y a un parc tout près d’ici.',
              xpDelta: 15,
              reason: 'Lovely local conversation!',
            },
          },
        ],
      },
      {
        tutorLine: 'Tout s’est bien passé ? Désirez-vous autre chose ou l’addition ?',
        tutorTranslation: 'Did everything go well? Would you like anything else or the check?',
        hintPhrase: 'C’était délicieux ! L’addition, s’il vous plaît.',
        hintMeaning: 'It was delicious! The check, please.',
        replies: [
          {
            id: 'fr-t3-a',
            text: 'C’était délicieux ! L’addition, s’il vous plaît.',
            meaning: 'It was delicious! The check, please.',
            toneTag: 'Natural',
            vocab: {
              word: "l'addition",
              translation: 'the check / bill',
              pronunciation: 'lah-dee-SYOHN',
              example: "Excusez-moi, l'addition s'il vous plaît.",
              xpDelta: 15,
              reason: 'Classic Parisian sign-off!',
            },
          },
          {
            id: 'fr-t3-b',
            text: 'Je veux payer le papier.',
            meaning: 'I want to pay the bill.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Je veux payer le papier.',
              corrected: 'Pourrais-je avoir l’addition, s’il vous plaît ?',
              explanation: "Use 'l’addition' for a café or restaurant check.",
              category: 'vocabulary',
              severity: 'gentle',
            },
          },
          {
            id: 'fr-t3-c',
            text: 'Est-ce que je peux régler par carte sans contact ?',
            meaning: 'Can I pay by contactless card?',
            toneTag: 'Curious',
            vocab: {
              word: 'sans contact',
              translation: 'contactless / tap to pay',
              pronunciation: 'sahn kohn-TAHKT',
              example: 'Je paie par carte sans contact.',
              xpDelta: 15,
              reason: 'Practical everyday French!',
            },
          },
        ],
      },
    ],
    closingLine: 'Bravo ! Votre français est super naturel. Passez une excellente journée !',
    closingTranslation: 'Bravo! Your French sounds super natural. Have a wonderful day!',
    visionObjects: [
      { id: 'fr-mug', emoji: '☕', label: 'Coffee Mug', word: 'une tasse', translation: 'a mug / cup', pronunciation: 'oon tahss', example: "C'est une très belle tasse !" },
      { id: 'fr-book', emoji: '📓', label: 'Notebook', word: 'un carnet', translation: 'a notebook', pronunciation: 'uhn kahr-NEH', example: 'J’écris des phrases dans mon carnet.' },
      { id: 'fr-hp', emoji: '🎧', label: 'Headphones', word: 'un casque audio', translation: 'headphones', pronunciation: 'uhn kahsk oh-DYOH', example: 'J’écoute des histoires avec mon casque audio.' },
    ],
  },
  ja: {
    turns: [
      {
        tutorLine: 'いらっしゃいませ！チェックインでしょうか？',
        tutorTranslation: 'Welcome! Are you checking in?',
        hintPhrase: 'はい、チェックインをお願いします。',
        hintMeaning: 'Yes, check-in please.',
        replies: [
          {
            id: 'ja-t0-a',
            text: 'はい、チェックインをお願いします。予約しています。',
            meaning: 'Yes, check-in please. I have a reservation.',
            toneTag: 'Natural',
            vocab: {
              word: 'チェックインをお願いします',
              translation: 'check-in, please',
              pronunciation: 'chek-ku-in o o-ne-gai shi-ma-su',
              example: 'すみません、チェックインをお願いします。',
              xpDelta: 15,
              reason: 'Polite and crystal clear!',
            },
          },
          {
            id: 'ja-t0-b',
            text: 'チェックインしたい。',
            meaning: 'I want to check in.',
            toneTag: 'Learner Try',
            correction: {
              original: 'チェックインしたい。',
              corrected: 'チェックインをお願いします。',
              explanation: "Adding 'をお願いします' makes hotel requests polite and smooth.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'ja-t0-c',
            text: '荷物を先に預けられますか？',
            meaning: 'Can I leave my luggage first?',
            toneTag: 'Curious',
            vocab: {
              word: '荷物を預ける',
              translation: 'to store / leave luggage',
              pronunciation: 'ni-mo-tsu o a-zu-ke-ru',
              example: '荷物を先に預けられますか？',
              xpDelta: 15,
              reason: 'Super helpful Tokyo travel phrase!',
            },
          },
        ],
      },
      {
        tutorLine: 'ありがとうございます！二泊のご予約ですね。朝食はつけますか？',
        tutorTranslation: 'Thank you! A two-night reservation, right? Would you like to include breakfast?',
        hintPhrase: 'はい、朝食は何時からですか？',
        hintMeaning: 'Yes, what time does breakfast start?',
        replies: [
          {
            id: 'ja-t1-a',
            text: 'はい、お願いします！朝食は何時からですか？',
            meaning: 'Yes, please! What time does breakfast start?',
            toneTag: 'Natural',
            vocab: {
              word: '何時からですか',
              translation: 'what time does it start?',
              pronunciation: 'nan-ji ka-ra de-su ka',
              example: '朝食は何時からですか？',
              xpDelta: 15,
              reason: 'Useful for hotels, museums & cafés!',
            },
          },
          {
            id: 'ja-t1-b',
            text: '朝ごはん、いつ？',
            meaning: 'Breakfast, when?',
            toneTag: 'Learner Try',
            correction: {
              original: '朝ごはん、いつ？',
              corrected: '朝食は何時からですか？',
              explanation: "Using '何時からですか' (from what time?) sounds polite with hotel staff.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'ja-t1-c',
            text: '近くに美味しいカフェはありますか？',
            meaning: 'Is there a delicious café nearby?',
            toneTag: 'Curious',
            vocab: {
              word: '近くに',
              translation: 'nearby',
              pronunciation: 'chi-ka-ku ni',
              example: '近くに美味しいカフェはありますか？',
              xpDelta: 15,
              reason: 'Great way to get local tips!',
            },
          },
        ],
      },
      {
        tutorLine: '朝食は七時からです！こちらがお部屋の鍵です。何か質問はありますか？',
        tutorTranslation: 'Breakfast is from 7:00! Here is your room key. Do you have any questions?',
        hintPhrase: 'エレベーターはどこですか？',
        hintMeaning: 'Where is the elevator?',
        replies: [
          {
            id: 'ja-t2-a',
            text: 'ありがとうございます！エレベーターはどこですか？',
            meaning: 'Thank you! Where is the elevator?',
            toneTag: 'Natural',
            vocab: {
              word: 'どこですか',
              translation: 'where is it?',
              pronunciation: 'do-ko de-su ka',
              example: 'エレベーターはどこですか？',
              xpDelta: 15,
              reason: 'Clean, natural polite Japanese!',
            },
          },
          {
            id: 'ja-t2-b',
            text: 'Wi-Fi パスワード、どこ？',
            meaning: 'Wi-Fi password, where?',
            toneTag: 'Learner Try',
            correction: {
              original: 'Wi-Fi パスワード、どこ？',
              corrected: 'Wi-Fiのパスワードを教えていただけますか？',
              explanation: "Using 'の' to connect nouns and '教えていただけますか' sounds super polite.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'ja-t2-c',
            text: 'チェックアウトは何時までですか？',
            meaning: 'What time is check-out?',
            toneTag: 'Curious',
            vocab: {
              word: '何時まで',
              translation: 'until what time',
              pronunciation: 'nan-ji ma-de',
              example: 'チェックアウトは何時までですか？',
              xpDelta: 15,
              reason: 'Smart follow-up question!',
            },
          },
        ],
      },
      {
        tutorLine: 'エレベーターは右側です。ごゆっくりお過ごしください！',
        tutorTranslation: 'The elevator is on the right. Please enjoy a relaxing stay!',
        hintPhrase: 'ご親切にありがとうございます！',
        hintMeaning: 'Thank you for your kindness!',
        replies: [
          {
            id: 'ja-t3-a',
            text: 'ご親切にありがとうございます！楽しみです。',
            meaning: 'Thank you for your kindness! I am looking forward to it.',
            toneTag: 'Natural',
            vocab: {
              word: '楽しみです',
              translation: 'I am looking forward to it',
              pronunciation: 'ta-no-shi-mi de-su',
              example: '東京の旅行が楽しみです！',
              xpDelta: 15,
              reason: 'Warm, natural Japanese expression!',
            },
          },
          {
            id: 'ja-t3-b',
            text: 'ありがとう、さようなら。',
            meaning: 'Thanks, goodbye.',
            toneTag: 'Learner Try',
            correction: {
              original: 'ありがとう、さようなら。',
              corrected: 'ありがとうございます。また後ほど！',
              explanation: "'ありがとうございます' keeps the polite tone, and 'さようなら' feels too permanent for a hotel lobby.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'ja-t3-c',
            text: 'とても助かりました。またお願いします！',
            meaning: 'That was a huge help. Thanks again!',
            toneTag: 'Curious',
            vocab: {
              word: '助かりました',
              translation: 'that really helped me',
              pronunciation: 'ta-su-ka-ri-ma-shi-ta',
              example: 'とても助かりました！',
              xpDelta: 15,
              reason: 'Native-level polite gratitude!',
            },
          },
        ],
      },
    ],
    closingLine: 'すばらしいです！とても丁寧で自然な日本語でしたよ。また話しましょう！',
    closingTranslation: 'Wonderful! Your Japanese was so polite and natural. Let us talk again soon!',
    visionObjects: [
      { id: 'ja-mug', emoji: '☕', label: 'Coffee Mug', word: 'マグカップ', translation: 'coffee mug', pronunciation: 'ma-gu-kap-pu', example: 'すてきなマグカップですね！' },
      { id: 'ja-book', emoji: '📓', label: 'Notebook', word: 'ノート', translation: 'notebook', pronunciation: 'noo-to', example: '新しい言葉をノートに書きます。' },
      { id: 'ja-hp', emoji: '🎧', label: 'Headphones', word: 'ヘッドホン', translation: 'headphones', pronunciation: 'hed-do-hon', example: 'ヘッドホンで日本語を聞いています。' },
    ],
  },
  de: {
    turns: [
      {
        tutorLine: 'Hallo! Schön, dass du da bist. Was darf ich dir heute bringen?',
        tutorTranslation: 'Hello! Nice that you are here. What can I bring you today?',
        hintPhrase: 'Ich hätte gern einen Kaffee zum Mitnehmen, bitte.',
        hintMeaning: 'I would like a coffee to go, please.',
        replies: [
          {
            id: 'de-t0-a',
            text: 'Ich hätte gern einen Kaffee zum Mitnehmen, bitte.',
            meaning: 'I would like a coffee to go, please.',
            toneTag: 'Natural',
            vocab: {
              word: 'zum Mitnehmen',
              translation: 'to go / takeaway',
              pronunciation: 'tsoom MIT-nay-men',
              example: 'Einen Kaffee zum Mitnehmen, bitte.',
              xpDelta: 15,
              reason: 'Sounds straight out of Berlin!',
            },
          },
          {
            id: 'de-t0-b',
            text: 'Ich möchte ein Kaffee.',
            meaning: 'I want a coffee.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Ich möchte ein Kaffee.',
              corrected: 'Ich hätte gern einen Kaffee, bitte.',
              explanation: "'Kaffee' is masculine, so use 'einen' here, and 'Ich hätte gern' sounds warm.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'de-t0-c',
            text: 'Welchen Kuchen kannst du heute empfehlen?',
            meaning: 'Which cake can you recommend today?',
            toneTag: 'Curious',
            vocab: {
              word: 'empfehlen',
              translation: 'to recommend',
              pronunciation: 'emp-FAY-len',
              example: 'Was kannst du heute empfehlen?',
              xpDelta: 15,
              reason: 'Awesome café conversation starter!',
            },
          },
        ],
      },
      {
        tutorLine: 'Sehr gern! Möchtest du Hafermilch oder normale Milch dazu?',
        tutorTranslation: 'Gladly! Would you like oat milk or regular milk with that?',
        hintPhrase: 'Mit Hafermilch, bitte!',
        hintMeaning: 'With oat milk, please!',
        replies: [
          {
            id: 'de-t1-a',
            text: 'Mit Hafermilch, bitte—und ein frisches Brezel dazu!',
            meaning: 'With oat milk, please—and a fresh pretzel with it!',
            toneTag: 'Natural',
            vocab: {
              word: 'Hafermilch',
              translation: 'oat milk',
              pronunciation: 'HAH-fer-milkh',
              example: 'Einen Cappuccino mit Hafermilch, bitte.',
              xpDelta: 15,
              reason: 'Spot-on modern German!',
            },
          },
          {
            id: 'de-t1-b',
            text: 'Ohne Milch, nur schwarz Kaffee.',
            meaning: 'Without milk, just black coffee.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Ohne Milch, nur schwarz Kaffee.',
              corrected: 'Ohne Milch, einfach schwarzen Kaffee.',
              explanation: "Add '-en' to the adjective ('schwarzen Kaffee') when ordering a masculine item.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'de-t1-c',
            text: 'Habt ihr hier auch einen Platz draußen in der Sonne?',
            meaning: 'Do you also have a seat outside in the sun?',
            toneTag: 'Curious',
            vocab: {
              word: 'draußen in der Sonne',
              translation: 'outside in the sun',
              pronunciation: 'DROW-sen in der ZON-neh',
              example: 'Sitzen wir draußen in der Sonne?',
              xpDelta: 15,
              reason: 'Lovely everyday German!',
            },
          },
        ],
      },
      {
        tutorLine: 'Kommt sofort! Wohnst du hier in der Nähe oder bist du zu Besuch?',
        tutorTranslation: 'Coming right up! Do you live nearby or are you visiting?',
        hintPhrase: 'Ich bin für fünf Tage zu Besuch hier!',
        hintMeaning: 'I am visiting here for five days!',
        replies: [
          {
            id: 'de-t2-a',
            text: 'Ich bin für fünf Tage zu Besuch und liebe die Stadt!',
            meaning: 'I am visiting for five days and love the city!',
            toneTag: 'Natural',
            vocab: {
              word: 'zu Besuch',
              translation: 'visiting',
              pronunciation: 'tsoo beh-ZOOKH',
              example: 'Ich bin für ein paar Tage zu Besuch.',
              xpDelta: 15,
              reason: 'Natural conversational German!',
            },
          },
          {
            id: 'de-t2-b',
            text: 'Ich reise hier für Urlaub.',
            meaning: 'I travel here for vacation.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Ich reise hier für Urlaub.',
              corrected: 'Ich mache hier Urlaub.',
              explanation: "Germans say 'Urlaub machen' (to do/take vacation) rather than 'reisen für Urlaub'.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'de-t2-c',
            text: 'Gibt es hier in der Nähe einen schönen Park?',
            meaning: 'Is there a nice park nearby?',
            toneTag: 'Curious',
            vocab: {
              word: 'in der Nähe',
              translation: 'nearby',
              pronunciation: 'in der NAY-eh',
              example: 'Gibt es hier in der Nähe einen Park?',
              xpDelta: 15,
              reason: 'Essential travel phrase!',
            },
          },
        ],
      },
      {
        tutorLine: 'Bitte schön! Möchtest du bar oder mit Karte zahlen?',
        tutorTranslation: 'Here you go! Would you like to pay cash or by card?',
        hintPhrase: 'Mit Karte, bitte. Stimmt so!',
        hintMeaning: 'By card, please. Keep the change!',
        replies: [
          {
            id: 'de-t3-a',
            text: 'Mit Karte, bitte! Vielen Dank und schönen Tag noch!',
            meaning: 'By card, please! Many thanks and have a great day!',
            toneTag: 'Natural',
            vocab: {
              word: 'schönen Tag noch',
              translation: 'have a nice rest of your day',
              pronunciation: 'SHUR-nen tahk nokh',
              example: 'Vielen Dank und schönen Tag noch!',
              xpDelta: 15,
              reason: 'Warmest everyday German goodbye!',
            },
          },
          {
            id: 'de-t3-b',
            text: 'Ich bezahle Karte.',
            meaning: 'I pay card.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Ich bezahle Karte.',
              corrected: 'Ich zahle gern mit Karte, bitte.',
              explanation: "Include 'mit' ('mit Karte') when saying how you want to pay.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'de-t3-c',
            text: 'Die Rechnung, bitte—und das stimmt so!',
            meaning: 'The bill, please—and keep the change!',
            toneTag: 'Curious',
            vocab: {
              word: 'Stimmt so!',
              translation: 'Keep the change!',
              pronunciation: 'shtimt zoh',
              example: 'Hier bitte—stimmt so!',
              xpDelta: 15,
              reason: 'Iconic German café phrase!',
            },
          },
        ],
      },
    ],
    closingLine: 'Klasse gemacht! Dein Deutsch klingt richtig entspannt und sicher. Bis bald!',
    closingTranslation: 'Well done! Your German sounds really relaxed and confident. See you soon!',
    visionObjects: [
      { id: 'de-mug', emoji: '☕', label: 'Coffee Mug', word: 'die Kaffeetasse', translation: 'coffee mug', pronunciation: 'dee KAH-feh-tah-seh', example: 'Das ist eine schöne Kaffeetasse!' },
      { id: 'de-book', emoji: '📓', label: 'Notebook', word: 'das Notizbuch', translation: 'notebook', pronunciation: 'dahs noh-TEETS-bookh', example: 'Ich schreibe neue Wörter ins Notizbuch.' },
      { id: 'de-hp', emoji: '🎧', label: 'Headphones', word: 'die Kopfhörer', translation: 'headphones', pronunciation: 'dee KOPF-hur-er', example: 'Mit meinen Kopfhörern übe ich jeden Tag.' },
    ],
  },
  it: {
    turns: [
      {
        tutorLine: 'Buongiorno! Benvenuto al bar. Cosa le preparo oggi?',
        tutorTranslation: 'Good morning! Welcome to the café. What can I make for you today?',
        hintPhrase: 'Vorrei un caffè al banco e un cornetto, per favore.',
        hintMeaning: 'I would like an espresso at the counter and a pastry, please.',
        replies: [
          {
            id: 'it-t0-a',
            text: 'Buongiorno! Vorrei un caffè al banco, per favore.',
            meaning: 'Good morning! I would like an espresso at the counter, please.',
            toneTag: 'Natural',
            vocab: {
              word: 'un caffè al banco',
              translation: 'an espresso at the counter',
              pronunciation: 'oon kahf-FEH ahl BAHN-koh',
              example: 'Buongiorno, vorrei un caffè al banco.',
              xpDelta: 15,
              reason: 'True Italian espresso bar style!',
            },
          },
          {
            id: 'it-t0-b',
            text: 'Posso avere un caffè?',
            meaning: 'Can I have a coffee?',
            toneTag: 'Learner Try',
            correction: {
              original: 'Posso avere un caffè?',
              corrected: 'Vorrei un caffè, per favore.',
              explanation: "Italians prefer 'Vorrei...' (I would like) instead of literally translating 'Can I have...'.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'it-t0-c',
            text: 'Quali cornetti sono appena sfornati?',
            meaning: 'Which pastries are freshly out of the oven?',
            toneTag: 'Curious',
            vocab: {
              word: 'appena sfornati',
              translation: 'freshly baked',
              pronunciation: 'ahp-PEH-nah sfor-NAH-tee',
              example: 'I cornetti al pistacchio sono appena sfornati!',
              xpDelta: 15,
              reason: 'Delicious local phrasing!',
            },
          },
        ],
      },
      {
        tutorLine: 'Subito! Preferisce il cornetto alla crema o al pistacchio?',
        tutorTranslation: 'Right away! Do you prefer the pastry with cream or pistachio?',
        hintPhrase: 'Al pistacchio, grazie mille!',
        hintMeaning: 'Pistachio, thank you very much!',
        replies: [
          {
            id: 'it-t1-a',
            text: 'Al pistacchio, grazie mille! Che profumo fantastico!',
            meaning: 'Pistachio, thank you so much! What an amazing aroma!',
            toneTag: 'Natural',
            vocab: {
              word: 'grazie mille',
              translation: 'thank you very much',
              pronunciation: 'GRAHT-syeh MEEL-leh',
              example: 'Al pistacchio, grazie mille!',
              xpDelta: 15,
              reason: 'Warm, expressive Italian!',
            },
          },
          {
            id: 'it-t1-b',
            text: 'Io voglio quello pistacchio.',
            meaning: 'I want that pistachio one.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Io voglio quello pistacchio.',
              corrected: 'Prendo quello al pistacchio, grazie.',
              explanation: "'Prendo...' (I'll take...) sounds much friendlier than 'Io voglio' when ordering.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'it-t1-c',
            text: 'Posso avere anche un bicchiere d’acqua naturale?',
            meaning: 'Could I also have a glass of still water?',
            toneTag: 'Curious',
            vocab: {
              word: 'acqua naturale',
              translation: 'still water',
              pronunciation: 'AHK-wah nah-too-RAH-leh',
              example: 'Un bicchiere d’acqua naturale, per favore.',
              xpDelta: 15,
              reason: 'Essential Italian dining phrase!',
            },
          },
        ],
      },
      {
        tutorLine: 'Ecco a lei! È in vacanza in Italia in questi giorni?',
        tutorTranslation: 'Here you go! Are you on vacation in Italy these days?',
        hintPhrase: 'Sì, sono qui in vacanza per una settimana!',
        hintMeaning: 'Yes, I am here on vacation for a week!',
        replies: [
          {
            id: 'it-t2-a',
            text: 'Sì, sono qui in vacanza per cinque giorni e mi piace tantissimo!',
            meaning: 'Yes, I am here on vacation for five days and love it so much!',
            toneTag: 'Natural',
            vocab: {
              word: 'mi piace tantissimo',
              translation: 'I love it so much',
              pronunciation: 'mee PYAH-cheh tahn-TEES-see-moh',
              example: 'Questa città mi piace tantissimo!',
              xpDelta: 15,
              reason: 'Expressive and natural!',
            },
          },
          {
            id: 'it-t2-b',
            text: 'Sì, sono vacanza cinque giorno.',
            meaning: 'Yes, I am vacation five day.',
            toneTag: 'Learner Try',
            correction: {
              original: 'Sì, sono vacanza cinque giorno.',
              corrected: 'Sì, sono in vacanza per cinque giorni.',
              explanation: "Add 'in' before 'vacanza' and use plural 'giorni' after 'cinque'.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'it-t2-c',
            text: 'C’è una piazza carina qui vicino da vedere?',
            meaning: 'Is there a lovely square nearby to see?',
            toneTag: 'Curious',
            vocab: {
              word: 'qui vicino',
              translation: 'nearby here',
              pronunciation: 'kwee vee-CHEE-noh',
              example: 'C’è una piazza bellissima qui vicino.',
              xpDelta: 15,
              reason: 'Great travel conversation!',
            },
          },
        ],
      },
      {
        tutorLine: 'È stato un piacere! Desidera altro o facciamo il conto?',
        tutorTranslation: 'It was a pleasure! Would you like anything else or shall we settle the check?',
        hintPhrase: 'Il conto, per favore. Tutto buonissimo!',
        hintMeaning: 'The check, please. Everything was delicious!',
        replies: [
          {
            id: 'it-t3-a',
            text: 'Il conto, per favore! Tutto era buonissimo!',
            meaning: 'The check, please! Everything was delicious!',
            toneTag: 'Natural',
            vocab: {
              word: 'il conto',
              translation: 'the check / bill',
              pronunciation: 'eel KOHN-toh',
              example: 'Il conto, per favore.',
              xpDelta: 15,
              reason: 'Polite and warm Italian finish!',
            },
          },
          {
            id: 'it-t3-b',
            text: 'Quanto costa tutto adesso?',
            meaning: 'How much does everything cost now?',
            toneTag: 'Learner Try',
            correction: {
              original: 'Quanto costa tutto adesso?',
              corrected: 'Quant’è in tutto, per favore?',
              explanation: "'Quant’è in tutto?' is the breezy, natural way Italians ask for the total.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'it-t3-c',
            text: 'Grazie di tutto! Buona giornata e a presto!',
            meaning: 'Thanks for everything! Have a great day and see you soon!',
            toneTag: 'Curious',
            vocab: {
              word: 'Buona giornata',
              translation: 'Have a great day',
              pronunciation: 'BWOH-nah johr-NAH-tah',
              example: 'Grazie mille, buona giornata!',
              xpDelta: 15,
              reason: 'Warmest Italian farewell!',
            },
          },
        ],
      },
    ],
    closingLine: 'Bravissimo! Hai parlato italiano con grande naturalezza. Alla prossima!',
    closingTranslation: 'Bravo! You spoke Italian with wonderful natural flow. Until next time!',
    visionObjects: [
      { id: 'it-mug', emoji: '☕', label: 'Coffee Mug', word: 'la tazza', translation: 'the mug / cup', pronunciation: 'lah TAHT-sah', example: 'Che bella tazza colorata!' },
      { id: 'it-book', emoji: '📓', label: 'Notebook', word: 'il quaderno', translation: 'the notebook', pronunciation: 'eel kwah-DEHR-noh', example: 'Scrivo nuove parole sul quaderno.' },
      { id: 'it-hp', emoji: '🎧', label: 'Headphones', word: 'le cuffie', translation: 'the headphones', pronunciation: 'leh KOOF-fyeh', example: 'Ascolto storie italiane con le cuffie.' },
    ],
  },
  ko: {
    turns: [
      {
        tutorLine: '안녕하세요! 어서 오세요. 어떤 음료로 도와드릴까요?',
        tutorTranslation: 'Hello! Welcome. What drink can I get for you?',
        hintPhrase: '아이스 아메리카노 한 잔 주세요.',
        hintMeaning: 'One iced Americano, please.',
        replies: [
          {
            id: 'ko-t0-a',
            text: '안녕하세요! 아이스 아메리카노 한 잔 주세요.',
            meaning: 'Hello! One iced Americano, please.',
            toneTag: 'Natural',
            vocab: {
              word: '한 잔 주세요',
              translation: 'one cup, please',
              pronunciation: 'han jan ju-se-yo',
              example: '아이스 아메리카노 한 잔 주세요.',
              xpDelta: 15,
              reason: 'Seoul café classic!',
            },
          },
          {
            id: 'ko-t0-b',
            text: '커피 주세요 하나.',
            meaning: 'Coffee please one.',
            toneTag: 'Learner Try',
            correction: {
              original: '커피 주세요 하나.',
              corrected: '커피 한 잔 주세요.',
              explanation: "Put the cup counter '한 잔' right before '주세요' for smooth, natural Korean.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'ko-t0-c',
            text: '여기서 제일 인기 있는 메뉴가 뭐예요?',
            meaning: 'What is the most popular menu item here?',
            toneTag: 'Curious',
            vocab: {
              word: '제일 인기 있는',
              translation: 'the most popular',
              pronunciation: 'je-il in-gi in-neun',
              example: '제일 인기 있는 메뉴가 뭐예요?',
              xpDelta: 15,
              reason: 'Super natural café question!',
            },
          },
        ],
      },
      {
        tutorLine: '좋은 선택이에요! 여기서 드시고 가세요, 아니면 포장해 드릴까요?',
        tutorTranslation: 'Great choice! Are you having it here, or should I pack it to go?',
        hintPhrase: '포장해 주세요!',
        hintMeaning: 'Please pack it to go!',
        replies: [
          {
            id: 'ko-t1-a',
            text: '포장해 주세요! 얼음은 조금만 넣어 주세요.',
            meaning: 'To go, please! Just a little ice, please.',
            toneTag: 'Natural',
            vocab: {
              word: '포장해 주세요',
              translation: 'please pack it to go',
              pronunciation: 'po-jang-hae ju-se-yo',
              example: '아이스 라떼 포장해 주세요.',
              xpDelta: 15,
              reason: 'Real Seoul daily phrasing!',
            },
          },
          {
            id: 'ko-t1-b',
            text: '여기 먹어요.',
            meaning: 'Here eat.',
            toneTag: 'Learner Try',
            correction: {
              original: '여기 먹어요.',
              corrected: '여기서 마시고 갈게요.',
              explanation: "Add '서' (at) and say '마시고 갈게요' (I'll drink it here) for café drinks.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'ko-t1-c',
            text: '따뜻한 크루아상도 하나 같이 주세요!',
            meaning: 'Please add one warm croissant as well!',
            toneTag: 'Curious',
            vocab: {
              word: '같이 주세요',
              translation: 'please include it together',
              pronunciation: 'ga-chi ju-se-yo',
              example: '크루아상도 하나 같이 주세요.',
              xpDelta: 15,
              reason: 'Smooth ordering combo!',
            },
          },
        ],
      },
      {
        tutorLine: '금방 준비해 드릴게요! 오늘 서울에서 특별한 계획이 있으세요?',
        tutorTranslation: 'I will have that right out! Do you have any special plans in Seoul today?',
        hintPhrase: '네, 근처 골목을 구경하려고 해요!',
        hintMeaning: 'Yes, I plan to explore the nearby streets!',
        replies: [
          {
            id: 'ko-t2-a',
            text: '네, 근처 예쁜 골목을 구경하려고 해요!',
            meaning: 'Yes, I plan to explore the pretty nearby streets!',
            toneTag: 'Natural',
            vocab: {
              word: '구경하려고 해요',
              translation: 'I plan to look around / explore',
              pronunciation: 'gu-gyeong-ha-ryeo-go hae-yo',
              example: '근처 골목을 구경하려고 해요.',
              xpDelta: 15,
              reason: 'Natural conversational Korean!',
            },
          },
          {
            id: 'ko-t2-b',
            text: '네, 오늘 친구 만나다.',
            meaning: 'Yes, today friend meet.',
            toneTag: 'Learner Try',
            correction: {
              original: '네, 오늘 친구 만나다.',
              corrected: '네, 오늘 친구를 만날 거예요.',
              explanation: "Conjugate '만나다' into polite future '만날 거예요' when sharing plans.",
              category: 'grammar',
              severity: 'gentle',
            },
          },
          {
            id: 'ko-t2-c',
            text: '이 근처에 추천해 주실 맛집 있어요?',
            meaning: 'Is there a great local restaurant nearby you recommend?',
            toneTag: 'Curious',
            vocab: {
              word: '맛집',
              translation: 'amazing local food spot',
              pronunciation: 'mat-jip',
              example: '근처에 추천할 맛집 있어요?',
              xpDelta: 15,
              reason: 'Everyone in Korea loves this word!',
            },
          },
        ],
      },
      {
        tutorLine: '주문하신 음료 나왔습니다! 영수증도 드릴까요?',
        tutorTranslation: 'Your drink is ready! Would you like a receipt too?',
        hintPhrase: '괜찮아요, 감사합니다! 좋은 하루 보내세요.',
        hintMeaning: 'I am okay, thank you! Have a great day.',
        replies: [
          {
            id: 'ko-t3-a',
            text: '영수증은 괜찮아요! 감사합니다, 좋은 하루 보내세요.',
            meaning: 'No receipt needed! Thank you, have a great day.',
            toneTag: 'Natural',
            vocab: {
              word: '좋은 하루 보내세요',
              translation: 'have a wonderful day',
              pronunciation: 'jo-eun ha-ru bo-nae-se-yo',
              example: '감사합니다, 좋은 하루 보내세요!',
              xpDelta: 15,
              reason: 'Warmest polite Korean sign-off!',
            },
          },
          {
            id: 'ko-t3-b',
            text: '아니요 필요 없어요 안녕.',
            meaning: 'No do not need bye.',
            toneTag: 'Learner Try',
            correction: {
              original: '아니요 필요 없어요 안녕.',
              corrected: '괜찮아요, 감사합니다! 수고하세요.',
              explanation: "'괜찮아요' (I'm fine) is much softer than '필요 없어요', and avoid casual '안녕' with staff.",
              category: 'phrasing',
              severity: 'gentle',
            },
          },
          {
            id: 'ko-t3-c',
            text: '네, 영수증 부탁드려요! 또 올게요.',
            meaning: 'Yes, receipt please! I will come again.',
            toneTag: 'Curious',
            vocab: {
              word: '또 올게요',
              translation: 'I will come again',
              pronunciation: 'tto ol-ge-yo',
              example: '맛있었어요, 또 올게요!',
              xpDelta: 15,
              reason: 'Friendly, authentic parting phrase!',
            },
          },
        ],
      },
    ],
    closingLine: '정말 잘하셨어요! 오늘 한국어가 아주 자연스러웠어요. 다음에 또 이야기해요!',
    closingTranslation: 'You did amazing! Your Korean sounded so natural today. Let us chat again next time!',
    visionObjects: [
      { id: 'ko-mug', emoji: '☕', label: 'Coffee Mug', word: '머그컵', translation: 'coffee mug', pronunciation: 'meo-geu-keop', example: '머그컵이 정말 예뻐요!' },
      { id: 'ko-book', emoji: '📓', label: 'Notebook', word: '공책', translation: 'notebook', pronunciation: 'gong-chaek', example: '새 단어를 공책에 적어요.' },
      { id: 'ko-hp', emoji: '🎧', label: 'Headphones', word: '헤드폰', translation: 'headphones', pronunciation: 'he-deu-pon', example: '헤드폰으로 한국어를 들어요.' },
    ],
  },
};

function tokenizeTranscriptText(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (/\s/.test(trimmed)) {
    return trimmed.split(/\s+/).filter(Boolean);
  }
  // For scripts without spaces (like Japanese), split gently on punctuation/clauses so chips stay natural
  const chunks = trimmed.match(/[^、。！？!?]+[、。！？!?]?/g);
  return chunks && chunks.length > 0 ? chunks : [trimmed];
}

function cleanWordForCard(token: string): string {
  return token
    .replace(/^[\s"'“”‘’¡¿([«]+/, '')
    .replace(/[\s"'“”‘’.,!?;:)\]}»、。！？—–-]+$/, '')
    .trim();
}

function buildFallbackScorecard(
  config: SessionConfig,
  durationSeconds: number,
  correctionsCount: number,
  vocabList: FlashcardItem[],
  sessionXp: number
): FinishLessonPayload {
  const lang = getLanguageMeta(config.language);
  const tutorName = getTutorName(config.language, config.voiceGender);
  const scenario = getScenarioMeta(config.scenarioId);
  const baseScore = Math.min(95, 80 + vocabList.length * 4 + (durationSeconds > 35 ? 4 : 0));

  return {
    summary: `Nice work practicing ${lang.name} with ${tutorName} in "${
      config.scenarioId === 'custom' && config.customScenario
        ? config.customScenario
        : scenario.title
    }"! You stayed engaged and built real speaking confidence.`,
    fluencyScore: baseScore,
    pronunciationScore: Math.max(72, baseScore - 2),
    vocabularyScore: Math.min(97, baseScore + 4),
    grammarScore: Math.max(74, baseScore - 1),
    totalXpEarned: Math.max(40, sessionXp + 25),
    strengths: [
      `Completed live roleplay with ${tutorName}`,
      vocabList.length > 0
        ? `Captured ${vocabList.length} practical ${lang.name} ${
            vocabList.length === 1 ? 'expression' : 'expressions'
          }`
        : 'Kept the conversation moving naturally',
    ],
    nextFocus: 'Review your saved flashcards and try one longer follow-up answer next time.',
    savedVocabCount: vocabList.length,
    correctionsCount,
    scenarioId: config.scenarioId,
    language: config.language,
    level: config.level,
    durationSeconds,
  };
}

export function LiveCallView({
  config,
  previewMode,
  soundEnabled,
  onVocabCaptured,
  onCorrectionRecorded,
  onLessonFinished,
  onCancel,
}: LiveCallViewProps) {
  const [connection, setConnection] = useState<ConnectionDetailsResponse | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [fetchingToken, setFetchingToken] = useState(!previewMode);

  useEffect(() => {
    if (previewMode) return;
    let active = true;
    const fetchDetails = async () => {
      setFetchingToken(true);
      setConnectError(null);
      try {
        const res = await fetch('/api/connection-details', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config),
        });
        const data = (await res.json()) as ConnectionDetailsResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Could not start LiveKit room session.');
        }
        if (active) {
          setConnection(data);
        }
      } catch (err) {
        if (active) {
          setConnectError(
            err instanceof Error ? err.message : 'Unable to connect to LiveKit Cloud.'
          );
        }
      } finally {
        if (active) setFetchingToken(false);
      }
    };
    void fetchDetails();
    return () => {
      active = false;
    };
  }, [config, previewMode]);

  if (previewMode) {
    return (
      <PreviewCallStage
        config={config}
        soundEnabled={soundEnabled}
        onVocabCaptured={onVocabCaptured}
        onCorrectionRecorded={onCorrectionRecorded}
        onLessonFinished={onLessonFinished}
        onCancel={onCancel}
      />
    );
  }

  if (fetchingToken) {
    return (
      <div className="studio-dark-stage flex min-h-screen items-center justify-center px-4 py-16 text-white">
        <div className="flex w-full max-w-lg flex-col items-center space-y-4 rounded-[32px] border border-white/15 bg-white/[0.07] p-8 text-center shadow-[0_24px_60px_rgba(0,0,0,0.5)] backdrop-blur-xl">
          <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-sky-300/40 bg-sky-400/15 shadow-[0_0_32px_rgba(56,189,248,0.35)]">
            <Mascot mood="happy" accessory="headphones" size={82} className="animate-orb-float" />
          </div>
          <Loader2 className="h-7 w-7 animate-spin text-sky-300" />
          <h2 className="font-display text-xl font-black text-white">
            Preparing your live room with {getTutorName(config.language, config.voiceGender)}...
          </h2>
          <p className="text-sm font-medium text-sky-100/80">
            Connecting to LiveKit Cloud and dispatching your AI language tutor.
          </p>
        </div>
      </div>
    );
  }

  if (connectError || !connection) {
    return (
      <div className="studio-dark-stage flex min-h-screen items-center justify-center px-4 py-14 text-white">
        <div className="w-full max-w-lg space-y-4 rounded-[32px] border border-rose-400/35 bg-white/[0.07] p-7 text-center shadow-[0_24px_60px_rgba(0,0,0,0.5)] backdrop-blur-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/20 text-rose-200">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="font-display text-xl font-black text-white">
            Could Not Connect to LiveKit
          </h2>
          <p className="text-sm font-medium text-slate-200">
            {connectError || 'Missing connection token.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="btn-sky rounded-2xl px-6 py-2.5 text-sm"
            >
              Back to Scenarios
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <LiveKitRoom
      token={connection.participantToken}
      serverUrl={connection.serverUrl}
      connect={true}
      audio={true}
      video={false}
      onDisconnected={() => {
        // Handled cleanly inside LiveRoomStage
      }}
      className="w-full"
    >
      <RoomAudioRenderer />
      <LiveRoomStage
        config={config}
        soundEnabled={soundEnabled}
        onVocabCaptured={onVocabCaptured}
        onCorrectionRecorded={onCorrectionRecorded}
        onLessonFinished={onLessonFinished}
        onCancel={onCancel}
      />
    </LiveKitRoom>
  );
}

/* ==========================================================================
   LIVE LIVEKIT ROOM STAGE (Real Audio + Video + Live Transcript + RPC Sync)
   ========================================================================== */
function LiveRoomStage({
  config,
  soundEnabled,
  onVocabCaptured,
  onCorrectionRecorded,
  onLessonFinished,
  onCancel,
}: Omit<LiveCallViewProps, 'previewMode'>) {
  const room = useRoomContext();
  const voiceAssistant = useVoiceAssistant();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();
  const localCameraTracks = useTracks([Track.Source.Camera]).filter(
    (t) => t.participant.isLocal
  );

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [slowMode, setSlowMode] = useState(config.speechRate === 'slow');
  const [corrections, setCorrections] = useState<CorrectionPayload[]>([]);
  const [sessionVocab, setSessionVocab] = useState<FlashcardItem[]>([]);
  const [sessionXp, setSessionXp] = useState(0);
  const [xpBursts, setXpBursts] = useState<XpBurst[]>([]);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [endingLesson, setEndingLesson] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);

  const finishedRef = useRef(false);
  const elapsedRef = useRef(0);
  const correctionsRef = useRef<CorrectionPayload[]>([]);
  const vocabRef = useRef<FlashcardItem[]>([]);
  const xpRef = useRef(0);

  useEffect(() => {
    elapsedRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  useEffect(() => {
    correctionsRef.current = corrections;
  }, [corrections]);

  useEffect(() => {
    vocabRef.current = sessionVocab;
  }, [sessionVocab]);

  useEffect(() => {
    xpRef.current = sessionXp;
  }, [sessionXp]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Capture live room transcriptions (both tutor & learner) for clickable slow-audio & 1-tap flashcard saves
  useEffect(() => {
    if (!room) return;
    const handleTranscription = (
      segments: TranscriptionSegment[],
      participant?: Participant
    ) => {
      const speaker: 'tutor' | 'user' = participant?.isLocal ? 'user' : 'tutor';
      setTranscript((prev) => {
        const next = [...prev];
        for (const seg of segments) {
          const text = (seg.text || '').trim();
          if (!text) continue;
          const segId = `lk-${speaker}-${seg.id}`;
          const existingIdx = next.findIndex((m) => m.id === segId);
          if (existingIdx >= 0) {
            next[existingIdx] = { ...next[existingIdx], text };
          } else {
            next.push({
              id: segId,
              speaker,
              text,
              timestamp: Date.now(),
            });
          }
        }
        return next.slice(-40);
      });
    };

    room.on(RoomEvent.TranscriptionReceived, handleTranscription);
    return () => {
      room.off(RoomEvent.TranscriptionReceived, handleTranscription);
    };
  }, [room]);

  // Measure live audio energy from the agent's audio track for orb reactivity
  useEffect(() => {
    const mediaTrack = voiceAssistant.audioTrack?.publication?.track?.mediaStreamTrack;
    if (!mediaTrack || typeof window === 'undefined') {
      setAudioLevel(voiceAssistant.state === 'speaking' ? 0.55 : 0.08);
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let rafId = 0;
    let ctx: AudioContext | null = null;
    try {
      ctx = new AudioCtx();
      const stream = new MediaStream([mediaTrack]);
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          sum += buffer[i];
        }
        const avg = sum / (buffer.length * 255);
        setAudioLevel(Math.min(1, avg * 2.4));
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    } catch {
      setAudioLevel(0.2);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (ctx) {
        ctx.close().catch(() => {});
      }
    };
  }, [voiceAssistant.audioTrack, voiceAssistant.state]);

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => {
      setStatusToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const triggerXpBurst = useCallback((amount: number, label: string) => {
    const id = `xp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setXpBursts((prev) => [...prev.slice(-3), { id, amount, label }]);
    window.setTimeout(() => {
      setXpBursts((prev) => prev.filter((item) => item.id !== id));
    }, 2400);
  }, []);

  const handleSaveTranscriptWord = useCallback(
    (word: string, exampleSentence: string, translation?: string) => {
      const cleaned = word.trim();
      if (!cleaned) return;
      const alreadySaved = vocabRef.current.some(
        (c) => c.word.trim().toLowerCase() === cleaned.toLowerCase() && c.language === config.language
      );
      if (alreadySaved) {
        showToast(`"${cleaned}" is already in your flashcards!`);
        return;
      }
      const payload: VocabXpPayload = {
        id: `live-tap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        word: cleaned,
        translation: translation || `From live ${getLanguageMeta(config.language).name} call`,
        pronunciation: '',
        example: exampleSentence,
        language: config.language,
        xpDelta: 5,
        reason: 'Saved from live transcript!',
        fromVision: false,
        timestamp: Date.now(),
      };
      const card: FlashcardItem = {
        id: payload.id,
        word: payload.word,
        translation: payload.translation,
        pronunciation: '',
        example: payload.example,
        language: config.language,
        mastery: 0,
        nextReviewAt: Date.now(),
        fromVision: false,
      };
      setSessionVocab((prev) => [card, ...prev]);
      setSessionXp((prev) => prev + payload.xpDelta);
      onVocabCaptured(payload);
      triggerXpBurst(payload.xpDelta, cleaned);
      playXpSound(soundEnabled);
      showToast(`Saved "${cleaned}" to Flashcards (+5 XP)!`);
    },
    [config.language, onVocabCaptured, showToast, soundEnabled, triggerXpBurst]
  );

  // Register LiveKit Room RPC methods
  useEffect(() => {
    if (!room) return;

    const handleShowCorrection = async (data: RpcInvocationData): Promise<string> => {
      try {
        const payload = JSON.parse(data.payload) as CorrectionPayload;
        const normalized: CorrectionPayload = {
          id: payload.id || `corr-${Date.now()}`,
          original: payload.original || '',
          corrected: payload.corrected || '',
          explanation: payload.explanation || '',
          category: payload.category || 'phrasing',
          severity: payload.severity || 'gentle',
          timestamp: payload.timestamp || Date.now(),
        };
        setCorrections((prev) => [normalized, ...prev].slice(0, 20));
        if (normalized.severity !== 'praise' && normalized.corrected.trim().length > 0) {
          onCorrectionRecorded?.(normalized);
        }
        playCorrectionSound(soundEnabled);
      } catch (err) {
        console.error('Failed to parse openlingo.show_correction payload', err);
      }
      return JSON.stringify({ ok: true });
    };

    const handleSaveVocabAndXp = async (data: RpcInvocationData): Promise<string> => {
      try {
        const payload = JSON.parse(data.payload) as VocabXpPayload;
        const xpDelta = Math.max(0, Number(payload.xpDelta) || 10);
        const card: FlashcardItem = {
          id: payload.id || `vocab-${Date.now()}`,
          word: payload.word,
          translation: payload.translation,
          pronunciation: payload.pronunciation || '',
          example: payload.example || '',
          language: payload.language || config.language,
          mastery: 0,
          nextReviewAt: Date.now(),
          fromVision: Boolean(payload.fromVision),
        };
        setSessionVocab((prev) => {
          const exists = prev.some(
            (c) => c.word.toLowerCase() === card.word.toLowerCase() && c.language === card.language
          );
          return exists ? prev : [card, ...prev];
        });
        setSessionXp((prev) => prev + xpDelta);
        onVocabCaptured({ ...payload, xpDelta, language: card.language });
        triggerXpBurst(xpDelta, payload.reason || payload.word);
        playXpSound(soundEnabled);
      } catch (err) {
        console.error('Failed to parse openlingo.save_vocab_and_xp payload', err);
      }
      return JSON.stringify({ ok: true });
    };

    const handleFinishLesson = async (data: RpcInvocationData): Promise<string> => {
      try {
        if (finishedRef.current) return JSON.stringify({ ok: true });
        finishedRef.current = true;
        const payload = JSON.parse(data.payload) as FinishLessonPayload;
        playLessonCompleteSound(soundEnabled);
        onLessonFinished(
          {
            ...payload,
            scenarioId: payload.scenarioId || config.scenarioId,
            language: payload.language || config.language,
            level: payload.level || config.level,
            durationSeconds: payload.durationSeconds || elapsedRef.current,
          },
          vocabRef.current,
          xpRef.current
        );
      } catch (err) {
        console.error('Failed to parse openlingo.finish_lesson payload', err);
      }
      return JSON.stringify({ ok: true });
    };

    room.registerRpcMethod(RPC_METHODS.SHOW_CORRECTION, handleShowCorrection);
    room.registerRpcMethod(RPC_METHODS.SAVE_VOCAB_AND_XP, handleSaveVocabAndXp);
    room.registerRpcMethod(RPC_METHODS.FINISH_LESSON, handleFinishLesson);

    return () => {
      room.unregisterRpcMethod(RPC_METHODS.SHOW_CORRECTION);
      room.unregisterRpcMethod(RPC_METHODS.SAVE_VOCAB_AND_XP);
      room.unregisterRpcMethod(RPC_METHODS.FINISH_LESSON);
    };
  }, [room, config, soundEnabled, onVocabCaptured, onCorrectionRecorded, onLessonFinished, triggerXpBurst]);

  // Send Helper Action via performRpc to agent participant with publishData fallback
  const sendHelperAction = useCallback(
    async (payload: HelperActionPayload) => {
      const encodedJson = JSON.stringify(payload);
      const agentParticipant =
        voiceAssistant.agent ||
        remoteParticipants.find((p) => p.kind === ParticipantKind.AGENT) ||
        remoteParticipants[0];

      if (agentParticipant) {
        try {
          await localParticipant.performRpc({
            destinationIdentity: agentParticipant.identity,
            method: RPC_METHODS.HELPER_ACTION,
            payload: encodedJson,
            responseTimeout: 4000,
          });
          return;
        } catch {
          // Fall back to reliable data packet below
        }
      }

      try {
        await localParticipant.publishData(new TextEncoder().encode(encodedJson), {
          reliable: true,
          topic: HELPER_DATA_TOPIC,
        });
      } catch {
        // Ignore if room is disconnecting
      }
    },
    [localParticipant, remoteParticipants, voiceAssistant.agent]
  );

  const handleToggleSpeed = async () => {
    const nextSlow = !slowMode;
    setSlowMode(nextSlow);
    playPopSound(soundEnabled);
    showToast(nextSlow ? 'Asked tutor to speak slower' : 'Switched back to normal speed');
    await sendHelperAction({ action: nextSlow ? 'slower' : 'normal_speed', enabled: nextSlow });
  };

  const handleTranslateLast = async () => {
    playPopSound(soundEnabled);
    showToast('Requested English translation...');
    await sendHelperAction({ action: 'translate_last' });
  };

  const handleHintPhrase = async () => {
    playPopSound(soundEnabled);
    showToast('Asking tutor for a helpful phrase...');
    await sendHelperAction({ action: 'hint_phrase' });
  };

  const handleToggleCamera = async () => {
    const nextEnabled = !isCameraEnabled;
    playPopSound(soundEnabled);
    try {
      await localParticipant.setCameraEnabled(nextEnabled);
      showToast(
        nextEnabled ? 'Show Me Mode ON — hold up an object!' : 'Show Me camera turned off'
      );
      await sendHelperAction({ action: 'show_me_toggle', enabled: nextEnabled });
    } catch {
      showToast('Camera permission denied or no webcam found.');
    }
  };

  const handleToggleMic = async () => {
    playPopSound(soundEnabled);
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    } catch {
      showToast('Could not toggle microphone.');
    }
  };

  const handleEndLesson = async () => {
    if (endingLesson) return;
    setEndingLesson(true);
    playPopSound(soundEnabled);
    showToast('Wrapping up lesson and building your scorecard...');
    await sendHelperAction({ action: 'end_lesson' });

    window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        playLessonCompleteSound(soundEnabled);
        onLessonFinished(
          buildFallbackScorecard(
            config,
            elapsedRef.current,
            correctionsRef.current.length,
            vocabRef.current,
            xpRef.current
          ),
          vocabRef.current,
          xpRef.current
        );
      }
    }, 3500);
  };

  const orbState: TutorVisualState = useMemo(() => {
    if (voiceAssistant.state === 'speaking') return 'speaking';
    if (voiceAssistant.state === 'thinking') return 'thinking';
    if (voiceAssistant.state === 'listening') return 'listening';
    return 'connecting';
  }, [voiceAssistant.state]);

  return (
    <CallStageLayout
      config={config}
      previewMode={false}
      soundEnabled={soundEnabled}
      elapsedSeconds={elapsedSeconds}
      orbState={orbState}
      audioLevel={audioLevel}
      slowMode={slowMode}
      micMuted={!isMicrophoneEnabled}
      cameraActive={isCameraEnabled}
      cameraPreviewNode={
        isCameraEnabled && localCameraTracks[0] ? (
          <VideoTrack
            trackRef={localCameraTracks[0]}
            className="h-full w-full -scale-x-100 object-cover"
          />
        ) : null
      }
      transcript={transcript}
      corrections={corrections}
      sessionVocab={sessionVocab}
      sessionXp={sessionXp}
      xpBursts={xpBursts}
      statusToast={statusToast}
      endingLesson={endingLesson}
      onSaveTranscriptWord={handleSaveTranscriptWord}
      onToggleSpeed={() => void handleToggleSpeed()}
      onTranslateLast={() => void handleTranslateLast()}
      onHintPhrase={() => void handleHintPhrase()}
      onToggleCamera={() => void handleToggleCamera()}
      onToggleMic={() => void handleToggleMic()}
      onEndLesson={() => void handleEndLesson()}
      onCancel={onCancel}
    />
  );
}

interface UnitRoleplayContext {
  unitNumber: number;
  title: string;
  subtitle: string;
  unit: CurriculumUnit | null;
}

function parseUnitRoleplayContext(config: SessionConfig): UnitRoleplayContext | null {
  if (
    config.scenarioId !== 'custom' ||
    typeof config.customScenario !== 'string' ||
    !config.customScenario.startsWith('Practice Unit ')
  ) {
    return null;
  }

  const match = config.customScenario.match(
    /^Practice Unit\s+(\d+)(?::\s*([^(\n.]+))?(?:\s*\(([^)]+)\))?/i
  );
  const unitNumber = match ? Number.parseInt(match[1], 10) : 1;
  const parsedTitle = match?.[2]?.trim();
  const parsedSubtitle = match?.[3]?.trim();

  const units = getCourseUnits(config.language);
  const unit = units.find((u) => u.unitNumber === unitNumber) ?? units[0] ?? null;

  return {
    unitNumber: unit?.unitNumber ?? unitNumber,
    title: unit?.title ?? parsedTitle ?? `Unit ${unitNumber} Conversation`,
    subtitle: unit?.subtitle ?? parsedSubtitle ?? 'Live conversation practice',
    unit,
  };
}

function extractUnitSentences(unit: CurriculumUnit): Array<{ target: string; english: string }> {
  const seen = new Set<string>();
  const sentences: Array<{ target: string; english: string }> = [];

  for (const node of unit.nodes) {
    if (node.kind !== 'lesson') continue;
    for (const ex of node.exercises) {
      let target = '';
      let english = '';
      if (ex.kind === 'word_bank') {
        target = ex.displayAnswer || ex.speakText;
        english = ex.prompt;
      } else if (ex.kind === 'fill_blank') {
        target = ex.displayAnswer || ex.speakText;
        english = ex.translationHint;
      } else if (ex.kind === 'speak_back') {
        target = ex.targetText;
        english = ex.englishMeaning;
      }
      const key = target.trim().toLowerCase();
      if (!key || !english.trim() || seen.has(key)) continue;
      seen.add(key);
      sentences.push({ target: target.trim(), english: english.trim() });
      if (sentences.length >= 6) return sentences;
    }
  }
  return sentences;
}

function buildUnitAwareDemoScript(
  config: SessionConfig,
  baseScript: DemoLanguageScript
): DemoLanguageScript {
  const ctx = parseUnitRoleplayContext(config);
  if (!ctx || !ctx.unit) return baseScript;

  const unit = ctx.unit;
  const lang = getLanguageMeta(config.language);
  const phrases = unit.guidebookPhrases;
  if (phrases.length < 4) return baseScript;

  const p = (i: number) => phrases[i % phrases.length];
  const unitSentences = extractUnitSentences(unit);
  const s = (i: number) =>
    unitSentences.length > 0
      ? unitSentences[i % unitSentences.length]
      : { target: p(i).target, english: p(i).english };

  const grammarTitle = unit.grammarNote?.title || 'natural phrasing';
  const grammarTip =
    unit.grammarNote?.tip ||
    `Remember the key pattern from "${grammarTitle}" to sound warm and natural.`;

  const turn0: DemoTurn = {
    tutorLine: `${lang.sampleGreeting} ${s(0).target}`,
    tutorTranslation: `Unit ${unit.unitNumber} (${unit.title}): ${lang.sampleTranslation} "${s(0).english}"`,
    hintPhrase: s(1).target,
    hintMeaning: `${s(1).english} (Key word: ${p(0).target} = ${p(0).english})`,
    replies: [
      {
        id: `unit-${unit.unitNumber}-t0-a`,
        text: s(1).target,
        meaning: s(1).english,
        toneTag: 'Natural',
        vocab: {
          word: p(0).target,
          translation: p(0).english,
          pronunciation: p(0).romanization ?? '',
          example: s(1).target,
          xpDelta: 15,
          reason: `Nailed Unit ${unit.unitNumber} phrasing!`,
        },
      },
      {
        id: `unit-${unit.unitNumber}-t0-b`,
        text: `${p(0).target} ... ${p(1).target}`,
        meaning: `Quick try combining "${p(0).english}" & "${p(1).english}"`,
        toneTag: 'Learner Try',
        correction: {
          original: `${p(0).target} ... ${p(1).target}`,
          corrected: s(1).target,
          explanation: `${grammarTitle}: "${s(1).target}" (${s(1).english}). ${grammarTip}`,
          category: 'grammar',
          severity: 'gentle',
        },
      },
      {
        id: `unit-${unit.unitNumber}-t0-c`,
        text: p(1).target,
        meaning: p(1).english,
        toneTag: 'Curious',
        vocab: {
          word: p(1).target,
          translation: p(1).english,
          pronunciation: p(1).romanization ?? '',
          example: s(0).target,
          xpDelta: 15,
          reason: `Used Unit ${unit.unitNumber} vocabulary!`,
        },
      },
    ],
  };

  const turn1: DemoTurn = {
    tutorLine: s(2).target,
    tutorTranslation: `Unit ${unit.unitNumber} follow-up: "${s(2).english}"`,
    hintPhrase: s(3).target,
    hintMeaning: `${s(3).english} (Key word: ${p(2).target} = ${p(2).english})`,
    replies: [
      {
        id: `unit-${unit.unitNumber}-t1-a`,
        text: s(3).target,
        meaning: s(3).english,
        toneTag: 'Natural',
        vocab: {
          word: p(2).target,
          translation: p(2).english,
          pronunciation: p(2).romanization ?? '',
          example: s(3).target,
          xpDelta: 15,
          reason: 'Smooth everyday sentence!',
        },
      },
      {
        id: `unit-${unit.unitNumber}-t1-b`,
        text: `${p(2).target}, ${p(3).target}`,
        meaning: `Trying "${p(2).english}" and "${p(3).english}"`,
        toneTag: 'Learner Try',
        correction: {
          original: `${p(2).target}, ${p(3).target}`,
          corrected: s(3).target,
          explanation: `Build a full sentence with ${grammarTitle}: "${s(3).target}" means "${s(3).english}".`,
          category: 'phrasing',
          severity: 'gentle',
        },
      },
      {
        id: `unit-${unit.unitNumber}-t1-c`,
        text: p(3).target,
        meaning: p(3).english,
        toneTag: 'Curious',
        vocab: {
          word: p(3).target,
          translation: p(3).english,
          pronunciation: p(3).romanization ?? '',
          example: s(2).target,
          xpDelta: 15,
          reason: 'Great active recall!',
        },
      },
    ],
  };

  const turn2: DemoTurn = {
    tutorLine: s(4).target,
    tutorTranslation: `Continuing ${unit.title}: "${s(4).english}"`,
    hintPhrase: p(4).target,
    hintMeaning: `${p(4).english} — try weaving in "${p(5).target}" (${p(5).english})`,
    replies: [
      {
        id: `unit-${unit.unitNumber}-t2-a`,
        text: s(5).target,
        meaning: s(5).english,
        toneTag: 'Natural',
        vocab: {
          word: p(4).target,
          translation: p(4).english,
          pronunciation: p(4).romanization ?? '',
          example: s(5).target,
          xpDelta: 15,
          reason: 'Confident Unit phrasing!',
        },
      },
      {
        id: `unit-${unit.unitNumber}-t2-b`,
        text: `${p(4).target} — ${p(5).target}`,
        meaning: `Combining "${p(4).english}" & "${p(5).english}"`,
        toneTag: 'Learner Try',
        correction: {
          original: `${p(4).target} — ${p(5).target}`,
          corrected: s(5).target,
          explanation: `Connect your ideas smoothly using ${grammarTitle}: "${s(5).target}".`,
          category: 'grammar',
          severity: 'gentle',
        },
      },
      {
        id: `unit-${unit.unitNumber}-t2-c`,
        text: p(5).target,
        meaning: p(5).english,
        toneTag: 'Curious',
        vocab: {
          word: p(5).target,
          translation: p(5).english,
          pronunciation: p(5).romanization ?? '',
          example: s(4).target,
          xpDelta: 15,
          reason: 'Awesome word choice!',
        },
      },
    ],
  };

  const turn3: DemoTurn = {
    tutorLine: `${p(6).target} — ${s(0).target}`,
    tutorTranslation: `Final Unit ${unit.unitNumber} prompt ("${p(6).english}"): "${s(0).english}"`,
    hintPhrase: `${p(6).target} · ${p(7).target}`,
    hintMeaning: `Wrap up with "${p(6).english}" or "${p(7).english}"`,
    replies: [
      {
        id: `unit-${unit.unitNumber}-t3-a`,
        text: p(6).target,
        meaning: p(6).english,
        toneTag: 'Natural',
        vocab: {
          word: p(6).target,
          translation: p(6).english,
          pronunciation: p(6).romanization ?? '',
          example: s(1).target,
          xpDelta: 15,
          reason: `Mastered Unit ${unit.unitNumber} wrap-up!`,
        },
      },
      {
        id: `unit-${unit.unitNumber}-t3-b`,
        text: `${p(7).target} ... ${p(0).target}`,
        meaning: `Wrapping up with "${p(7).english}"`,
        toneTag: 'Learner Try',
        correction: {
          original: `${p(7).target} ... ${p(0).target}`,
          corrected: s(5).target,
          explanation: `Lovely effort! Finishing with "${s(5).target}" (${s(5).english}) sounds super natural.`,
          category: 'phrasing',
          severity: 'gentle',
        },
      },
      {
        id: `unit-${unit.unitNumber}-t3-c`,
        text: p(7).target,
        meaning: p(7).english,
        toneTag: 'Curious',
        vocab: {
          word: p(7).target,
          translation: p(7).english,
          pronunciation: p(7).romanization ?? '',
          example: s(5).target,
          xpDelta: 15,
          reason: `Saved final Unit ${unit.unitNumber} phrase!`,
        },
      },
    ],
  };

  return {
    turns: [turn0, turn1, turn2, turn3],
    closingLine: baseScript.closingLine,
    closingTranslation: `Unit ${unit.unitNumber} (${unit.title}) complete! ${baseScript.closingTranslation}`,
    visionObjects: baseScript.visionObjects,
  };
}

/* ==========================================================================
   INTERACTIVE 4-TURN PLAYABLE DEMO CALL STAGE (Zero-Key Full Roleplay)
   ========================================================================== */
function PreviewCallStage({
  config,
  soundEnabled,
  onVocabCaptured,
  onCorrectionRecorded,
  onLessonFinished,
  onCancel,
}: Omit<LiveCallViewProps, 'previewMode'>) {
  const lang = getLanguageMeta(config.language);
  const unitRoleplayContext = useMemo(() => parseUnitRoleplayContext(config), [config]);
  const script = useMemo(() => {
    const base = DEMO_SCRIPTS[config.language] ?? DEMO_SCRIPTS.es;
    return buildUnitAwareDemoScript(config, base);
  }, [config]);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [orbState, setOrbState] = useState<TutorVisualState>('speaking');
  const [audioLevel, setAudioLevel] = useState(0.55);
  const [slowMode, setSlowMode] = useState(config.speechRate === 'slow');
  const [micMuted, setMicMuted] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [turnIndex, setTurnIndex] = useState(0); // 0..3 active turns, 4 = finished roleplay
  const [isResponding, setIsResponding] = useState(false);
  const [freeTextInput, setFreeTextInput] = useState('');
  const [transcript, setTranscript] = useState<TranscriptMessage[]>(() => [
    {
      id: 'demo-tutor-0',
      speaker: 'tutor',
      text: script.turns[0].tutorLine,
      translation: script.turns[0].tutorTranslation,
      timestamp: Date.now(),
    },
  ]);
  const [corrections, setCorrections] = useState<CorrectionPayload[]>([]);
  const [sessionVocab, setSessionVocab] = useState<FlashcardItem[]>([]);
  const [sessionXp, setSessionXp] = useState(0);
  const [xpBursts, setXpBursts] = useState<XpBurst[]>([]);
  const [statusToast, setStatusToast] = useState<string | null>(
    unitRoleplayContext
      ? `Unit ${unitRoleplayContext.unitNumber} Roleplay: ${unitRoleplayContext.title} — tap a reply or type your own!`
      : `${getTutorName(config.language, config.voiceGender)} is waiting for your reply — tap a quick reply or type your own!`
  );

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const timer = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, []);

  // Gentle organic animation for demo orb
  useEffect(() => {
    const wave = window.setInterval(() => {
      if (orbState === 'speaking') {
        setAudioLevel(0.28 + Math.random() * 0.62);
      } else if (orbState === 'listening') {
        setAudioLevel(0.12 + Math.random() * 0.14);
      } else {
        setAudioLevel(0.1);
      }
    }, 180);
    return () => window.clearInterval(wave);
  }, [orbState]);

  useEffect(() => {
    const cycle = window.setTimeout(() => {
      setOrbState('listening');
    }, 1900);
    return () => window.clearTimeout(cycle);
  }, []);

  const flashToast = useCallback((msg: string) => {
    setStatusToast(msg);
  }, []);

  const pushBurst = useCallback((amount: number, label: string) => {
    const id = `xp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setXpBursts((prev) => [...prev.slice(-3), { id, amount, label }]);
    window.setTimeout(() => {
      setXpBursts((prev) => prev.filter((b) => b.id !== id));
    }, 2400);
  }, []);

  const awardVocab = useCallback(
    (item: {
      word: string;
      translation: string;
      pronunciation: string;
      example: string;
      xpDelta: number;
      reason: string;
      fromVision: boolean;
    }) => {
      const payload: VocabXpPayload = {
        id: `demo-vocab-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        word: item.word,
        translation: item.translation,
        pronunciation: item.pronunciation,
        example: item.example,
        language: config.language,
        xpDelta: item.xpDelta,
        reason: item.reason,
        fromVision: item.fromVision,
        timestamp: Date.now(),
      };

      const card: FlashcardItem = {
        id: payload.id,
        word: payload.word,
        translation: payload.translation,
        pronunciation: payload.pronunciation,
        example: payload.example,
        language: config.language,
        mastery: 0,
        nextReviewAt: Date.now(),
        fromVision: item.fromVision,
      };

      setSessionVocab((prev) => {
        const exists = prev.some(
          (c) => c.word.trim().toLowerCase() === card.word.trim().toLowerCase()
        );
        return exists ? prev : [card, ...prev];
      });
      setSessionXp((prev) => prev + payload.xpDelta);
      onVocabCaptured(payload);
      pushBurst(payload.xpDelta, payload.reason);
      playXpSound(soundEnabled);
    },
    [config.language, onVocabCaptured, pushBurst, soundEnabled]
  );

  const handleSaveTranscriptWord = useCallback(
    (word: string, exampleSentence: string, translation?: string) => {
      const cleaned = word.trim();
      if (!cleaned) return;
      const alreadySaved = sessionVocab.some(
        (c) => c.word.trim().toLowerCase() === cleaned.toLowerCase()
      );
      if (alreadySaved) {
        flashToast(`"${cleaned}" is already saved in your Flashcards!`);
        return;
      }
      awardVocab({
        word: cleaned,
        translation: translation || `Saved from ${getTutorName(config.language, config.voiceGender)}'s line`,
        pronunciation: '',
        example: exampleSentence,
        xpDelta: 5,
        reason: 'Saved from transcript!',
        fromVision: false,
      });
      flashToast(`Saved "${cleaned}" to Flashcards (+5 XP)!`);
    },
    [awardVocab, config.language, config.voiceGender, flashToast, sessionVocab]
  );

  const advanceConversation = useCallback(
    (
      userText: string,
      options?: {
        correction?: Omit<CorrectionPayload, 'id' | 'timestamp'>;
        vocab?: DemoQuickReply['vocab'];
      }
    ) => {
      const trimmed = userText.trim();
      if (!trimmed || isResponding) return;

      setIsResponding(true);
      playPopSound(soundEnabled);

      setTranscript((prev) => [
        ...prev,
        {
          id: `demo-user-${Date.now()}`,
          speaker: 'user',
          text: trimmed,
          timestamp: Date.now(),
        },
      ]);

      setOrbState('thinking');
      const activeTutorName = getTutorName(config.language, config.voiceGender);
      flashToast(`${activeTutorName} is listening and replying...`);

      const currentStep = turnIndex;
      const t1 = window.setTimeout(() => {
        // Trigger correction card or vocab reward from the learner's reply
        if (options?.correction) {
          const corr: CorrectionPayload = {
            id: `demo-corr-${Date.now()}`,
            timestamp: Date.now(),
            ...options.correction,
          };
          setCorrections((prev) => [corr, ...prev]);
          onCorrectionRecorded?.(corr);
          playCorrectionSound(soundEnabled);
          flashToast(`${activeTutorName} sent a gentle red → green phrasing tip!`);
        } else if (options?.vocab) {
          awardVocab({
            word: options.vocab.word,
            translation: options.vocab.translation,
            pronunciation: options.vocab.pronunciation,
            example: options.vocab.example,
            xpDelta: options.vocab.xpDelta ?? 15,
            reason: options.vocab.reason ?? 'Great phrasing!',
            fromVision: false,
          });
          flashToast(`Captured "${options.vocab.word}" (+${options.vocab.xpDelta ?? 15} XP)!`);
        } else {
          // Free-text learner reply: award +15 XP praise & helpful suggestion
          const activeTurn = script.turns[Math.min(currentStep, script.turns.length - 1)];
          const praise: CorrectionPayload = {
            id: `demo-praise-${Date.now()}`,
            original: trimmed,
            corrected: activeTurn.hintPhrase,
            explanation: `Nice free-form reply! Another natural way locals say it: "${activeTurn.hintMeaning}".`,
            category: 'phrasing',
            severity: 'praise',
            timestamp: Date.now(),
          };
          setCorrections((prev) => [praise, ...prev]);
          awardVocab({
            word: activeTurn.hintPhrase,
            translation: activeTurn.hintMeaning,
            pronunciation: '',
            example: activeTurn.hintPhrase,
            xpDelta: 15,
            reason: 'Great original reply!',
            fromVision: false,
          });
        }

        // Advance tutor line
        const nextStep = currentStep + 1;
        setTurnIndex(nextStep);
        setOrbState('speaking');

        const nextTutorLine =
          nextStep < script.turns.length
            ? script.turns[nextStep].tutorLine
            : script.closingLine;
        const nextTutorTranslation =
          nextStep < script.turns.length
            ? script.turns[nextStep].tutorTranslation
            : script.closingTranslation;

        setTranscript((prev) => [
          ...prev,
          {
            id: `demo-tutor-${nextStep}-${Date.now()}`,
            speaker: 'tutor',
            text: nextTutorLine,
            translation: nextTutorTranslation,
            timestamp: Date.now(),
          },
        ]);

        if (soundEnabled) {
          speakPhrase(nextTutorLine, config.language, slowMode);
        }

        const t2 = window.setTimeout(() => {
          setOrbState('listening');
          setIsResponding(false);
          if (nextStep >= script.turns.length) {
            flashToast('4-turn roleplay complete! Tap "View Fluency Scorecard" or try Show Me camera!');
          }
        }, 1600);
        timersRef.current.push(t2);
      }, 650);

      timersRef.current.push(t1);
    },
    [
      awardVocab,
      config.language,
      config.voiceGender,
      flashToast,
      isResponding,
      onCorrectionRecorded,
      script.closingLine,
      script.closingTranslation,
      script.turns,
      slowMode,
      soundEnabled,
      turnIndex,
    ]
  );

  const handleQuickReply = (reply: DemoQuickReply) => {
    advanceConversation(reply.text, {
      correction: reply.correction,
      vocab: reply.vocab,
    });
  };

  const handleSubmitFreeText = (e: React.FormEvent) => {
    e.preventDefault();
    const text = freeTextInput.trim();
    if (!text) return;
    setFreeTextInput('');
    advanceConversation(text);
  };

  const handleHoldUpObject = (obj: DemoVisionObject) => {
    setOrbState('speaking');
    awardVocab({
      word: obj.word,
      translation: obj.translation,
      pronunciation: obj.pronunciation,
      example: obj.example,
      xpDelta: 20,
      reason: `Show Me: ${obj.label}!`,
      fromVision: true,
    });
    setTranscript((prev) => [
      ...prev,
      {
        id: `demo-vision-${Date.now()}`,
        speaker: 'tutor',
        text: obj.example,
        translation: `Show Me object (${obj.label}): "${obj.word}" means "${obj.translation}".`,
        timestamp: Date.now(),
      },
    ]);
    if (soundEnabled) {
      speakPhrase(obj.example, config.language, slowMode);
    }
    flashToast(`Show Me captured "${obj.word}" (+20 XP)!`);
    const t = window.setTimeout(() => setOrbState('listening'), 1500);
    timersRef.current.push(t);
  };

  const latestTutorMessage = useMemo(() => {
    for (let i = transcript.length - 1; i >= 0; i -= 1) {
      if (transcript[i].speaker === 'tutor') return transcript[i];
    }
    return transcript[0];
  }, [transcript]);

  const currentTurn = turnIndex < script.turns.length ? script.turns[turnIndex] : null;

  const finishDemoCall = () => {
    playLessonCompleteSound(soundEnabled);
    onLessonFinished(
      buildFallbackScorecard(
        config,
        Math.max(40, elapsedSeconds),
        corrections.filter((c) => c.severity !== 'tip' && c.severity !== 'praise').length,
        sessionVocab,
        sessionXp
      ),
      sessionVocab,
      sessionXp
    );
  };

  return (
    <CallStageLayout
      config={config}
      previewMode={true}
      soundEnabled={soundEnabled}
      elapsedSeconds={elapsedSeconds}
      orbState={orbState}
      audioLevel={audioLevel}
      slowMode={slowMode}
      micMuted={micMuted}
      cameraActive={cameraActive}
      cameraPreviewNode={
        cameraActive ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0D2344] via-[#0B1E3B] to-[#08152C] p-4 text-center text-white">
            <span className="text-[11px] font-black uppercase tracking-wider text-cyan-200">
              Show Me Camera Practice · Tap an item to hold it up
            </span>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {script.visionObjects.map((obj) => (
                <button
                  key={obj.id}
                  type="button"
                  onClick={() => handleHoldUpObject(obj)}
                  className="btn-sky inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs"
                >
                  <span className="text-base leading-none">{obj.emoji}</span>
                  <span>{obj.label} (+20 XP)</span>
                </button>
              ))}
            </div>
          </div>
        ) : null
      }
      transcript={transcript}
      corrections={corrections}
      sessionVocab={sessionVocab}
      sessionXp={sessionXp}
      xpBursts={xpBursts}
      statusToast={statusToast}
      endingLesson={false}
      onSaveTranscriptWord={handleSaveTranscriptWord}
      onToggleSpeed={() => {
        const next = !slowMode;
        setSlowMode(next);
        playPopSound(soundEnabled);
        if (latestTutorMessage && soundEnabled) {
          speakPhrase(latestTutorMessage.text, config.language, next);
        }
        flashToast(
          next
            ? `${getTutorName(config.language, config.voiceGender)} slowed down to 0.7× pace and replayed.`
            : 'Switched back to natural speed!'
        );
      }}
      onTranslateLast={() => {
        if (!latestTutorMessage) return;
        playCorrectionSound(soundEnabled);
        setCorrections((prev) => [
          {
            id: `tip-trans-${Date.now()}`,
            original: latestTutorMessage.text,
            corrected: latestTutorMessage.translation || lang.sampleTranslation,
            explanation: `English meaning of ${getTutorName(config.language, config.voiceGender)}'s last line.`,
            category: 'vocabulary',
            severity: 'tip',
            timestamp: Date.now(),
          },
          ...prev,
        ]);
        flashToast('Translation card added to your Coaching Feed!');
      }}
      onHintPhrase={() => {
        const hintTurn = currentTurn ?? script.turns[script.turns.length - 1];
        playCorrectionSound(soundEnabled);
        setCorrections((prev) => [
          {
            id: `tip-hint-${Date.now()}`,
            original: 'Try saying next:',
            corrected: hintTurn.hintPhrase,
            explanation: `Meaning: "${hintTurn.hintMeaning}"`,
            category: 'phrasing',
            severity: 'tip',
            timestamp: Date.now(),
          },
          ...prev,
        ]);
        flashToast('Hint phrase ready in your Coaching Feed!');
      }}
      onToggleCamera={() => {
        const next = !cameraActive;
        setCameraActive(next);
        playPopSound(soundEnabled);
        flashToast(
          next
            ? 'Show Me Mode ON — tap a desk item to practice live vocabulary!'
            : 'Returned to voice-only roleplay.'
        );
      }}
      onToggleMic={() => {
        setMicMuted((m) => !m);
        playPopSound(soundEnabled);
      }}
      onEndLesson={finishDemoCall}
      onCancel={onCancel}
      interactiveReplyStage={
        <div className="mt-3 rounded-3xl border border-white/15 bg-white/[0.06] p-3.5 shadow-[0_8px_28px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/35 bg-sky-400/15 px-3 py-1 text-[11px] font-extrabold text-sky-100">
                <Sparkles className="h-3 w-3 text-sky-300" />
                {currentTurn
                  ? `Turn ${turnIndex + 1} of 4 · Your Reply`
                  : '4-Turn Roleplay Complete!'}
              </span>
            </div>
            {/* 4-Turn Progress Dots */}
            <div className="flex items-center gap-1.5" aria-label={`Turn ${Math.min(turnIndex, 4)} of 4`}>
              {[0, 1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    step < turnIndex
                      ? 'w-5 bg-[#4ADE80] shadow-[0_0_8px_rgba(74,222,128,0.6)]'
                      : step === turnIndex
                        ? 'w-5 bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.7)]'
                        : 'w-2 bg-white/20'
                  }`}
                />
              ))}
            </div>
          </div>

          {currentTurn ? (
            <div className="space-y-3">
              {/* 3 Tactile Dark-Glass Quick-Reply Chips */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {currentTurn.replies.map((reply) => {
                  const tagColors =
                    reply.toneTag === 'Natural'
                      ? 'bg-sky-400/20 text-sky-200 border border-sky-300/35'
                      : reply.toneTag === 'Learner Try'
                        ? 'bg-amber-400/20 text-amber-200 border border-amber-300/35'
                        : 'bg-violet-400/20 text-violet-200 border border-violet-300/35';

                  return (
                    <button
                      key={reply.id}
                      type="button"
                      disabled={isResponding}
                      onClick={() => handleQuickReply(reply)}
                      className="flex flex-col justify-between rounded-2xl border border-white/15 bg-white/[0.08] p-3.5 text-left text-white transition duration-150 hover:-translate-y-0.5 hover:border-sky-300/50 hover:bg-white/[0.15] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      <div>
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${tagColors}`}
                        >
                          {reply.toneTag}
                        </span>
                        <div className="font-display mt-2 text-xs font-extrabold leading-snug text-white sm:text-[13px]">
                          {reply.text}
                        </div>
                      </div>
                      <div className="mt-1.5 text-[11px] font-medium leading-snug text-sky-100/80">
                        {reply.meaning}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Dark-Glass Free-Text Reply Input */}
              <form onSubmit={handleSubmitFreeText} className="flex items-center gap-2">
                <input
                  type="text"
                  value={freeTextInput}
                  disabled={isResponding}
                  onChange={(e) => setFreeTextInput(e.target.value)}
                  placeholder={`Type a reply in ${lang.name}...`}
                  className="min-w-0 flex-1 rounded-2xl border border-white/20 bg-white/[0.08] px-3.5 py-2.5 text-xs font-semibold text-white placeholder:font-medium placeholder:text-slate-300 focus:border-sky-300 focus:bg-white/[0.14] focus:ring-2 focus:ring-sky-400/30 focus:outline-none sm:px-4 sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={isResponding || freeTextInput.trim().length === 0}
                  className="btn-sky inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                >
                  <Send className="h-4 w-4" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-sky-300/35 bg-sky-400/15 p-4 sm:flex-row">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 shadow-sm">
                  <QuestsTrophyIcon size={28} />
                </span>
                <div>
                  <div className="font-display text-sm font-black text-white">
                    Awesome 4-turn conversation with {getTutorName(config.language, config.voiceGender)}!
                  </div>
                  <div className="text-xs font-semibold text-sky-200">
                    Ready to claim your +20 Gems &amp; full Fluency Scorecard?
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={finishDemoCall}
                className="btn-gold inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-sm sm:w-auto"
              >
                <span>View Fluency Scorecard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      }
    />
  );
}

/* ==========================================================================
   SHARED VISUAL CALL STAGE LAYOUT (With Clickable Live Conversation Panel)
   ========================================================================== */
interface CallStageLayoutProps {
  config: SessionConfig;
  previewMode: boolean;
  soundEnabled: boolean;
  elapsedSeconds: number;
  orbState: TutorVisualState;
  audioLevel: number;
  slowMode: boolean;
  micMuted: boolean;
  cameraActive: boolean;
  cameraPreviewNode: React.ReactNode;
  transcript: TranscriptMessage[];
  corrections: CorrectionPayload[];
  sessionVocab: FlashcardItem[];
  sessionXp: number;
  xpBursts: XpBurst[];
  statusToast: string | null;
  endingLesson: boolean;
  onSaveTranscriptWord: (word: string, exampleSentence: string, translation?: string) => void;
  onToggleSpeed: () => void;
  onTranslateLast: () => void;
  onHintPhrase: () => void;
  onToggleCamera: () => void;
  onToggleMic: () => void;
  onEndLesson: () => void;
  onCancel: () => void;
  interactiveReplyStage?: React.ReactNode;
}

function CallStageLayout({
  config,
  previewMode,
  soundEnabled,
  elapsedSeconds,
  orbState,
  audioLevel,
  slowMode,
  micMuted,
  cameraActive,
  cameraPreviewNode,
  transcript,
  corrections,
  sessionVocab,
  sessionXp,
  xpBursts,
  statusToast,
  endingLesson,
  onSaveTranscriptWord,
  onToggleSpeed,
  onTranslateLast,
  onHintPhrase,
  onToggleCamera,
  onToggleMic,
  onEndLesson,
  onCancel,
  interactiveReplyStage,
}: CallStageLayoutProps) {
  const lang = getLanguageMeta(config.language);
  const tutorName = getTutorName(config.language, config.voiceGender);
  const level = getLevelMeta(config.level);
  const scenario = getScenarioMeta(config.scenarioId);
  const unitRoleplayContext = useMemo(() => parseUnitRoleplayContext(config), [config]);

  const [selectedWord, setSelectedWord] = useState<{
    messageId: string;
    word: string;
    example: string;
    translation?: string;
  } | null>(null);
  const [revealedTranslations, setRevealedTranslations] = useState<Record<string, boolean>>({});
  const transcriptScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = transcriptScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [transcript.length]);

  const savedWordSet = useMemo(() => {
    return new Set(sessionVocab.map((c) => c.word.trim().toLowerCase()));
  }, [sessionVocab]);

  const mins = Math.floor(elapsedSeconds / 60);
  const secs = elapsedSeconds % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div className="studio-dark-stage min-h-screen w-full text-white">
      <div className="mx-auto max-w-6xl space-y-3 px-3 py-3 sm:px-6 sm:py-3.5">
        {/* Top Frosted Dark-Glass Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-sky-300/40 bg-sky-400/15 shadow-[0_0_18px_rgba(56,189,248,0.25)]">
              <Mascot
                mood={orbState === 'speaking' ? 'speaking' : 'happy'}
                accessory="headphones"
                size={38}
                audioLevel={audioLevel}
              />
            </div>
            <div className="min-w-0">
              <div className="font-display flex flex-wrap items-center gap-1.5 text-sm font-black text-white sm:text-base">
                <span>{scenario.emoji}</span>
                <span className="truncate">
                  {unitRoleplayContext
                    ? `Unit ${unitRoleplayContext.unitNumber}: ${unitRoleplayContext.title}`
                    : config.scenarioId === 'custom' && config.customScenario
                      ? config.customScenario
                      : scenario.title}
                </span>
                {unitRoleplayContext && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-300/35 bg-sky-400/20 px-2.5 py-0.5 text-[10px] font-extrabold text-sky-100">
                    <Sparkles className="h-3 w-3 text-sky-300" />
                    <span>Unit Live Roleplay</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-sky-100/80">
                <span className="inline-flex items-center gap-1">
                  <CountryFlag code={lang.code} size="xs" />
                  <span className="font-bold text-white">{tutorName}</span>
                </span>
                <span className="text-white/40">·</span>
                <span className="text-slate-200">{level.label}</span>
                <span className="text-white/40">·</span>
                <span className="font-bold text-sky-300">
                  {config.aiMode === 'gemini_live' ? 'Gemini Live' : 'LiveKit Inference'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold backdrop-blur-md ${
                previewMode
                  ? 'border-sky-300/35 bg-sky-400/15 text-sky-100'
                  : 'border-emerald-300/35 bg-emerald-400/15 text-emerald-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  previewMode
                    ? 'bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.8)]'
                    : 'animate-pulse bg-[#4ADE80] shadow-[0_0_8px_rgba(74,222,128,0.85)]'
                }`}
              />
              {previewMode ? 'Interactive Demo' : 'Live'} · {formattedTime}
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-xs font-extrabold text-amber-200 shadow-[0_0_16px_rgba(255,200,0,0.16)]">
              <GemIcon size={15} />
              <span>+{sessionXp} XP</span>
            </span>
          </div>
        </div>

        {/* Main Split Cinematic Studio Stage */}
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left/Center: Translucent Midnight Glass Stage Card + Tutor Orb + Interactive Replies + FaceTime Pill Dock */}
          <div className="relative flex flex-col justify-between overflow-hidden rounded-[32px] border border-white/12 bg-white/[0.06] p-4 shadow-[0_24px_56px_-14px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:p-5 lg:col-span-7">
            {/* Subtle Ambient Top Aurora Light */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 h-56 w-80 -translate-x-1/2 rounded-full bg-sky-400/15 blur-3xl"
            />

            {/* Tutor Orb Stage */}
            <div className="relative z-10 flex flex-1 flex-col items-center justify-center py-1">
              {/* Floating Animated +XP Bursts */}
              <div className="pointer-events-none absolute right-0 top-0 z-20 flex flex-col items-end gap-2">
                {xpBursts.map((burst) => (
                  <div
                    key={burst.id}
                    className="animate-xp-burst flex items-center gap-1.5 rounded-full border border-amber-300/45 bg-[#102648]/95 px-3.5 py-1.5 text-xs font-extrabold text-amber-200 shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-xl"
                  >
                    <span>⚡ +{burst.amount} XP</span>
                    <span className="max-w-[140px] truncate text-[11px] font-semibold text-sky-200">
                      {burst.label}
                    </span>
                  </div>
                ))}
              </div>

              <TutorOrb
                state={orbState}
                audioLevel={audioLevel}
                tutorName={tutorName}
                language={lang.code}
                slowMode={slowMode}
                darkStudio
              />

              {statusToast && (
                <div className="mt-2.5 max-w-md rounded-2xl border border-white/15 bg-white/10 px-4 py-2 text-center text-xs font-semibold text-sky-100 shadow-[0_6px_20px_rgba(0,0,0,0.24)] backdrop-blur-md">
                  {statusToast}
                </div>
              )}

              {/* Show Me Live Camera Self-Preview with Electric-Cyan Frame */}
              {cameraActive && (
                <div className="animate-slide-in mt-4 w-full max-w-md overflow-hidden rounded-3xl border-2 border-cyan-300/70 bg-[#08162C] shadow-[0_0_32px_rgba(34,211,238,0.3)]">
                  <div className="flex items-center justify-between bg-gradient-to-r from-[#06B6D4] via-[#14A8F0] to-[#0284C7] px-3.5 py-2 text-[11px] font-extrabold text-white">
                    <span className="inline-flex items-center gap-1.5">
                      <Camera className="h-3.5 w-3.5" />
                      Show Me Active — hold up an object!
                    </span>
                    <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                  </div>
                  <div className="min-h-[144px] w-full overflow-hidden">{cameraPreviewNode}</div>
                </div>
              )}
            </div>

            {/* Interactive 4-Turn Playable Demo Reply Stage */}
            <div className="relative z-10">{interactiveReplyStage}</div>

            {/* FaceTime-Style Floating Pill Control Dock */}
            <div className="relative z-10 mt-3 space-y-2">
              <div className="rounded-3xl border border-white/15 bg-[#0A1830]/85 p-2 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:rounded-full">
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                  <HelperButton
                    active={slowMode}
                    activeStyle="bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/45"
                    icon={<Gauge className="h-4 w-4 text-sky-300" />}
                    label={slowMode ? 'Normal' : 'Slower'}
                    onClick={onToggleSpeed}
                  />
                  <HelperButton
                    icon={<Languages className="h-4 w-4 text-sky-300" />}
                    label="Translate"
                    onClick={onTranslateLast}
                  />
                  <HelperButton
                    icon={<Lightbulb className="h-4 w-4 text-amber-300" />}
                    label="Hint"
                    onClick={onHintPhrase}
                  />
                  <HelperButton
                    active={cameraActive}
                    activeStyle="bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-300/50 shadow-[0_0_16px_rgba(34,211,238,0.28)]"
                    icon={
                      cameraActive ? (
                        <CameraOff className="h-4 w-4 text-cyan-200" />
                      ) : (
                        <Camera className="h-4 w-4 text-cyan-300" />
                      )
                    }
                    label="Show Me"
                    onClick={onToggleCamera}
                  />
                  <HelperButton
                    active={micMuted}
                    activeStyle="bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/50"
                    icon={
                      micMuted ? (
                        <MicOff className="h-4 w-4 text-rose-300" />
                      ) : (
                        <Mic className="h-4 w-4 text-[#4ADE80]" />
                      )
                    }
                    label={micMuted ? 'Unmute' : 'Mic On'}
                    onClick={onToggleMic}
                  />
                  <button
                    type="button"
                    onClick={onEndLesson}
                    disabled={endingLesson}
                    className="btn-coral flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-extrabold shadow-[0_0_22px_rgba(255,75,75,0.42)] disabled:opacity-60 sm:rounded-full"
                  >
                    {endingLesson ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <PhoneOff className="h-4 w-4" />
                    )}
                    <span>End</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-semibold text-sky-100/75">
                <span>Tip: Tap any word in Live Conversation to hear it slowly (0.7×) or save it!</span>
                <button
                  type="button"
                  onClick={onCancel}
                  className="shrink-0 font-bold text-sky-200 underline decoration-sky-300/40 underline-offset-2 transition hover:text-white"
                >
                  Leave quietly
                </button>
              </div>
            </div>
          </div>

          {/* Right Studio Column: Dark-Glass Live Conversation + Live Coaching Feed + Auto-Saved Flashcards */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            {/* Clickable Live Conversation Transcript Panel */}
            <div className="flex flex-col rounded-[28px] border border-white/12 bg-white/[0.07] p-4 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.4)] backdrop-blur-xl sm:p-5">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4 text-sky-300" />
                  <h2 className="font-display text-base font-black text-white">
                    Live Conversation
                  </h2>
                </div>
                <span className="rounded-full border border-sky-300/30 bg-sky-400/15 px-2.5 py-0.5 text-[10px] font-extrabold text-sky-200">
                  Tap words · 0.7×
                </span>
              </div>

              <div
                ref={transcriptScrollRef}
                className="mt-3 max-h-[270px] space-y-3 overflow-y-auto pr-0.5"
              >
                {transcript.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/[0.04] px-4 py-6 text-center">
                    <p className="text-xs font-extrabold text-white">
                      Spoken lines appear live here
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-slate-300">
                      Tap any word {tutorName} says to hear it slowly at 0.7× or save it as a
                      flashcard in 1 tap.
                    </p>
                  </div>
                ) : (
                  transcript.map((msg) => {
                    if (msg.speaker === 'user') {
                      return (
                        <div key={msg.id} className="flex justify-end">
                          <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#14A8F0] px-3.5 py-2.5 text-xs font-bold text-white shadow-[0_6px_18px_rgba(20,168,240,0.34)]">
                            {msg.text}
                          </div>
                        </div>
                      );
                    }

                    const tokens = tokenizeTranscriptText(msg.text);
                    const phraseSaved = savedWordSet.has(msg.text.trim().toLowerCase());
                    const showTrans = Boolean(revealedTranslations[msg.id]);

                    return (
                      <div key={msg.id} className="space-y-1.5">
                        <div className="rounded-2xl rounded-bl-md border border-white/12 bg-white/10 px-3.5 py-3 text-white">
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-sky-200">
                              <CountryFlag code={lang.code} size="xs" />
                              <span>{tutorName}</span>
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  playPopSound(soundEnabled);
                                  speakPhrase(msg.text, config.language, true);
                                }}
                                className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-extrabold text-sky-200 transition hover:bg-white/20 hover:text-white"
                                title="Hear full sentence slowly (0.7×)"
                              >
                                <Turtle className="h-3 w-3" />
                                <span>0.7×</span>
                              </button>
                              <button
                                type="button"
                                disabled={phraseSaved}
                                onClick={() =>
                                  onSaveTranscriptWord(msg.text, msg.text, msg.translation)
                                }
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold transition ${
                                  phraseSaved
                                    ? 'border-emerald-400/40 bg-emerald-400/20 text-[#4ADE80]'
                                    : 'border-white/20 bg-white/10 text-sky-200 hover:bg-white/20 hover:text-white'
                                }`}
                                title="Save full phrase as flashcard"
                              >
                                {phraseSaved ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    <span>Saved</span>
                                  </>
                                ) : (
                                  <>
                                    <BookmarkPlus className="h-3 w-3" />
                                    <span>+ Save</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Interactive Clickable Sky-Highlighted Word Chips */}
                          <div className="flex flex-wrap gap-1 leading-relaxed">
                            {tokens.map((tok, idx) => {
                              const cleaned = cleanWordForCard(tok) || tok;
                              const isSelected =
                                selectedWord?.messageId === msg.id &&
                                selectedWord.word === cleaned;
                              return (
                                <button
                                  key={`${msg.id}-tok-${idx}`}
                                  type="button"
                                  onClick={() => {
                                    playPopSound(soundEnabled);
                                    speakPhrase(cleaned, config.language, true);
                                    setSelectedWord({
                                      messageId: msg.id,
                                      word: cleaned,
                                      example: msg.text,
                                      translation: msg.translation,
                                    });
                                  }}
                                  className={`rounded-lg px-1.5 py-0.5 text-left text-xs font-bold transition ${
                                    isSelected
                                      ? 'bg-[#14A8F0] text-white shadow-[0_0_12px_rgba(20,168,240,0.65)]'
                                      : 'text-white decoration-sky-300/45 underline-offset-4 hover:bg-sky-400/25 hover:text-sky-100'
                                  }`}
                                  title={`Tap to hear "${cleaned}" slowly (0.7×)`}
                                >
                                  {tok}
                                </button>
                              );
                            })}
                          </div>

                          {msg.translation && (
                            <div className="mt-2 border-t border-white/10 pt-1.5">
                              {showTrans ? (
                                <p className="text-[11px] font-medium text-sky-100/85">
                                  {msg.translation}
                                </p>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedTranslations((prev) => ({
                                      ...prev,
                                      [msg.id]: true,
                                    }))
                                  }
                                  className="text-[10px] font-extrabold text-sky-300 hover:text-sky-200 hover:underline"
                                >
                                  Show English meaning
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Crisp White/Sky Floating Pill Word-Selection Bar */}
              {selectedWord && (
                <div className="animate-slide-in mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#7DD3FC] bg-white px-3.5 py-2.5 text-[#15263E] shadow-[0_12px_28px_rgba(0,0,0,0.35)]">
                  <div className="min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                      Selected Word
                    </div>
                    <div className="font-display truncate text-sm font-black text-[#15263E]">
                      {selectedWord.word}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => speakPhrase(selectedWord.word, config.language, true)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#BAE6FD] bg-[#E5F6FF] px-2.5 py-1.5 text-[11px] font-extrabold text-[#0284C7] transition hover:bg-[#D2EEFF]"
                    >
                      <Turtle className="h-3.5 w-3.5" />
                      <span>0.7×</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => speakPhrase(selectedWord.word, config.language, false)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E5EDF5] bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#15263E] transition hover:bg-[#F1F6FB]"
                      aria-label="Play normal speed"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#14A8F0]" />
                      <span>Listen</span>
                    </button>
                    <button
                      type="button"
                      disabled={savedWordSet.has(selectedWord.word.trim().toLowerCase())}
                      onClick={() =>
                        onSaveTranscriptWord(
                          selectedWord.word,
                          selectedWord.example,
                          selectedWord.translation
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                        savedWordSet.has(selectedWord.word.trim().toLowerCase())
                          ? 'border border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                          : 'bg-[#14A8F0] text-white shadow-xs hover:bg-[#0284C7]'
                      }`}
                    >
                      {savedWordSet.has(selectedWord.word.trim().toLowerCase()) ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          <span>+ Save Flashcard</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Live Coaching Feed */}
            <div className="flex flex-1 flex-col rounded-[28px] border border-white/12 bg-white/[0.07] p-4 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.4)] backdrop-blur-xl sm:p-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-sky-300" />
                  <h2 className="font-display text-base font-black text-white">
                    Live Coaching Feed
                  </h2>
                </div>
                <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-sky-100">
                  {corrections.length} {corrections.length === 1 ? 'card' : 'cards'}
                </span>
              </div>

              <div className="mt-3 max-h-[240px] flex-1 space-y-2.5 overflow-y-auto pr-0.5">
                {corrections.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/[0.04] px-4 py-6 text-center">
                    <p className="text-xs font-extrabold text-white">
                      Live corrections &amp; hints appear here
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-slate-300">
                      Try a &ldquo;Learner Try&rdquo; reply or speak naturally to see instant coral →
                      mint coaching cards.
                    </p>
                  </div>
                ) : (
                  corrections.map((item) => <CorrectionCard key={item.id} item={item} />)
                )}
              </div>
            </div>

            {/* Auto-Saved Flashcards */}
            <div className="rounded-[28px] border border-white/12 bg-white/[0.07] p-4 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.4)] backdrop-blur-xl sm:p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-black text-white">
                  Auto-Saved Flashcards
                </h3>
                <span className="rounded-full border border-sky-300/35 bg-sky-400/15 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-200">
                  {sessionVocab.length} saved
                </span>
              </div>

              {sessionVocab.length === 0 ? (
                <p className="mt-2 text-xs font-medium text-slate-300">
                  Great phrases, Show Me objects, and transcript words you tap save right to your
                  Flashcards tab.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {sessionVocab.map((card) => (
                    <div
                      key={card.id}
                      className="animate-slide-in flex items-center gap-1.5 rounded-2xl border border-sky-300/35 bg-sky-400/15 px-3 py-1.5 text-xs shadow-[0_0_16px_rgba(56,189,248,0.16)]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                      <span className="font-extrabold text-white">{card.word}</span>
                      <span className="text-sky-200">— {card.translation}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function HelperButton({
  icon,
  label,
  active,
  activeStyle,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  activeStyle?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`font-display flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-extrabold transition duration-150 active:scale-[0.96] sm:rounded-full ${
        active && activeStyle
          ? activeStyle
          : 'bg-transparent text-slate-200 hover:bg-white/12 hover:text-white'
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

function CorrectionCard({ item }: { item: CorrectionPayload }) {
  const isTip = item.severity === 'tip';
  const isPraise = item.severity === 'praise';

  return (
    <div
      className={`animate-slide-in rounded-2xl border p-3.5 shadow-[0_6px_18px_rgba(0,0,0,0.24)] ${
        isTip
          ? 'border-sky-400/35 bg-[#0F2647]/90'
          : isPraise
            ? 'border-emerald-400/35 bg-[#0E2B3E]/90'
            : 'border-rose-400/35 bg-[#102442]/90'
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
            isTip
              ? 'bg-sky-400/20 text-sky-200'
              : isPraise
                ? 'bg-emerald-400/20 text-[#4ADE80]'
                : 'bg-rose-500/25 text-rose-200'
          }`}
        >
          {isTip ? 'Helper Tip' : isPraise ? 'Great Job' : item.category}
        </span>
        {!isPraise && !isTip && (
          <span className="rounded-full border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-200">
            Saved to Practice
          </span>
        )}
      </div>

      {item.original && (
        <div
          className={`text-xs font-bold ${
            isTip || isPraise ? 'text-sky-200/85' : 'text-rose-300 line-through decoration-2'
          }`}
        >
          {item.original}
        </div>
      )}

      {item.corrected && (
        <div
          className={`mt-1 flex items-start gap-1.5 text-sm font-black ${
            isTip ? 'text-white' : 'text-[#4ADE80]'
          }`}
        >
          <ArrowRight
            className={`mt-0.5 h-4 w-4 shrink-0 ${isTip ? 'text-sky-300' : 'text-[#4ADE80]'}`}
          />
          <span>{item.corrected}</span>
        </div>
      )}

      {item.explanation && (
        <p className="mt-1.5 text-xs font-medium leading-relaxed text-sky-100/90">
          {item.explanation}
        </p>
      )}
    </div>
  );
}
