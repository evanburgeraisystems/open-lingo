import { NextResponse } from 'next/server';
import { RoomServiceClient } from 'livekit-server-sdk';
import type { TestConnectionResponse } from '@/lib/contract';
import { getSetupStatus, toLiveKitHttpUrl } from '@/lib/env-check';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const TIMEOUT_MS = 6000;

export async function POST() {
  const startedAt = Date.now();

  try {
    const status = getSetupStatus();
    if (!status.configured) {
      const payload: TestConnectionResponse = {
        ok: false,
        message: `Missing or placeholder keys in web/.env.local: ${status.missingKeys.join(', ')}. Paste your free LiveKit Cloud credentials and restart the dev server.`,
        latencyMs: Date.now() - startedAt,
      };
      return NextResponse.json(payload, {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    const livekitUrl = process.env.LIVEKIT_URL!.trim();
    const apiKey = process.env.LIVEKIT_API_KEY!.trim();
    const apiSecret = process.env.LIVEKIT_API_SECRET!.trim();

    const httpUrl = toLiveKitHttpUrl(livekitUrl);
    const client = new RoomServiceClient(httpUrl, apiKey, apiSecret);

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error('Connection timed out after 6 seconds. Check LIVEKIT_URL and network access.'));
      }, TIMEOUT_MS);
    });

    await Promise.race([client.listRooms(), timeoutPromise]);

    const payload: TestConnectionResponse = {
      ok: true,
      message: 'Connected to LiveKit Cloud! Your keys are valid and ready for live lessons.',
      latencyMs: Date.now() - startedAt,
    };
    return NextResponse.json(payload, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : 'Unable to reach LiveKit Cloud.';
    let friendlyMessage = rawMessage;

    if (/401|unauthorized|invalid.*token|signature/i.test(rawMessage)) {
      friendlyMessage =
        'Authentication failed (401). Double-check LIVEKIT_API_KEY and LIVEKIT_API_SECRET in web/.env.local.';
    } else if (/enotfound|econnrefused|fetch failed|getaddrinfo/i.test(rawMessage)) {
      friendlyMessage =
        'Could not reach that LiveKit URL. Verify LIVEKIT_URL looks like wss://your-project.livekit.cloud.';
    }

    const payload: TestConnectionResponse = {
      ok: false,
      message: friendlyMessage,
      latencyMs: Date.now() - startedAt,
    };
    return NextResponse.json(payload, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
