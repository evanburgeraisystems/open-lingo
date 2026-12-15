import { NextResponse } from 'next/server';
import { getSetupStatus } from '@/lib/env-check';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const status = getSetupStatus();
  return NextResponse.json(status, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
