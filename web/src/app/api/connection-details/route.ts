import { NextResponse } from 'next/server';
import {
  AccessToken,
  RoomAgentDispatch,
  RoomConfiguration,
  type VideoGrant,
} from 'livekit-server-sdk';
import type {
  AiMode,
  ConnectionDetailsResponse,
  LanguageCode,
  LevelId,
  ScenarioId,
  SessionConfig,
  SpeechRate,
  VoiceGender,
} from '@/lib/contract';
import { getSetupStatus } from '@/lib/env-check';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const VALID_LANGUAGES = new Set<LanguageCode>(['en', 'es', 'hi', 'fr', 'ja', 'de', 'it', 'ko']);
const VALID_LEVELS = new Set<LevelId>(['absolute_beginner', 'travel', 'conversational', 'fluent']);
const VALID_SCENARIOS = new Set<ScenarioId>([
  'street_tacos',
  'tokyo_hotel',
  'parisian_cafe',
  'airport_customs',
  'coffee_shop',
  'free_talk',
  'custom',
]);
const VALID_AI_MODES = new Set<AiMode>(['inference', 'gemini_live']);
const VALID_SPEECH_RATES = new Set<SpeechRate>(['slow', 'normal']);

function sanitizeSessionConfig(input: Partial<SessionConfig> | null | undefined): SessionConfig {
  const language: LanguageCode =
    input?.language && VALID_LANGUAGES.has(input.language) ? input.language : 'es';
  const level: LevelId =
    input?.level && VALID_LEVELS.has(input.level) ? input.level : 'travel';
  const scenarioId: ScenarioId =
    input?.scenarioId && VALID_SCENARIOS.has(input.scenarioId)
      ? input.scenarioId
      : 'street_tacos';
  const aiMode: AiMode =
    input?.aiMode && VALID_AI_MODES.has(input.aiMode) ? input.aiMode : 'inference';
  const speechRate: SpeechRate =
    input?.speechRate && VALID_SPEECH_RATES.has(input.speechRate)
      ? input.speechRate
      : 'normal';
  const voiceGender: VoiceGender = input?.voiceGender === 'male' ? 'male' : 'female';
  const customScenario =
    typeof input?.customScenario === 'string' ? input.customScenario.trim().slice(0, 400) : '';
  const userName =
    typeof input?.userName === 'string' && input.userName.trim()
      ? input.userName.trim().slice(0, 48)
      : 'Learner';

  return {
    language,
    level,
    scenarioId,
    customScenario,
    aiMode,
    speechRate,
    voiceGender,
    userName,
  };
}

export async function POST(req: Request) {
  try {
    const status = getSetupStatus();
    if (!status.configured) {
      return NextResponse.json(
        {
          error: `LiveKit credentials are not configured yet (${status.missingKeys.join(', ')}). Open the Setup tab to add your free LiveKit Cloud keys.`,
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const livekitUrl = process.env.LIVEKIT_URL!.trim();
    const apiKey = process.env.LIVEKIT_API_KEY!.trim();
    const apiSecret = process.env.LIVEKIT_API_SECRET!.trim();
    const agentName = process.env.OPENLINGO_AGENT_NAME?.trim() || '';

    let rawBody: Partial<SessionConfig> = {};
    try {
      rawBody = (await req.json()) as Partial<SessionConfig>;
    } catch {
      rawBody = {};
    }

    const config = sanitizeSessionConfig(rawBody);
    const metadataString = JSON.stringify(config);

    const randomSuffix = Math.random().toString(36).slice(2, 8);
    const roomName = `openlingo-${config.language}-${config.scenarioId}-${randomSuffix}`;
    const participantIdentity = `learner-${randomSuffix}`;
    const participantName = config.userName;

    const token = new AccessToken(apiKey, apiSecret, {
      identity: participantIdentity,
      name: participantName,
      metadata: metadataString,
      ttl: '30m',
    });

    const grant: VideoGrant = {
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canPublishData: true,
      canSubscribe: true,
    };
    token.addGrant(grant);

    if (agentName) {
      token.roomConfig = new RoomConfiguration({
        agents: [
          new RoomAgentDispatch({
            agentName,
            metadata: metadataString,
          }),
        ],
      });
    }

    const participantToken = await token.toJwt();

    const response: ConnectionDetailsResponse = {
      serverUrl: livekitUrl,
      roomName,
      participantName,
      participantToken,
    };

    return NextResponse.json(response, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create LiveKit token.';
    return NextResponse.json(
      { error: message },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
