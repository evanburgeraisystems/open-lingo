import type { AiMode, SetupStatusResponse } from './contract';

const PLACEHOLDER_PATTERNS = [
  /^your[-_]/i,
  /your-project\.livekit\.cloud/i,
  /^api[-_]?key$/i,
  /^api[-_]?secret$/i,
  /^replace[-_]?me/i,
  /^changeme/i,
  /^xxx+$/i,
  /^<.+>$/,
  /^TODO/i,
];

export function isConfiguredValue(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function isValidLiveKitUrl(value: string | undefined): boolean {
  if (!isConfiguredValue(value)) return false;
  const trimmed = value!.trim();
  return /^(wss?|https?):\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed);
}

export function getSetupStatus(): SetupStatusResponse {
  const url = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const geminiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;

  const missingKeys: string[] = [];
  const livekitUrlSet = isValidLiveKitUrl(url);
  if (!livekitUrlSet) missingKeys.push('LIVEKIT_URL');
  if (!isConfiguredValue(apiKey)) missingKeys.push('LIVEKIT_API_KEY');
  if (!isConfiguredValue(apiSecret)) missingKeys.push('LIVEKIT_API_SECRET');

  const geminiKeyAvailable = isConfiguredValue(geminiKey);
  const envDefaultMode = process.env.OPENLINGO_AI_MODE?.trim();
  const defaultAiMode: AiMode =
    envDefaultMode === 'gemini_live' && geminiKeyAvailable ? 'gemini_live' : 'inference';

  return {
    configured: missingKeys.length === 0,
    missingKeys,
    livekitUrlSet,
    geminiKeyAvailable,
    defaultAiMode,
  };
}

export function toLiveKitHttpUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed.startsWith('wss://')) {
    return `https://${trimmed.slice('wss://'.length)}`;
  }
  if (trimmed.startsWith('ws://')) {
    return `http://${trimmed.slice('ws://'.length)}`;
  }
  return trimmed;
}
