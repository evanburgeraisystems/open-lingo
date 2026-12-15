'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wifi,
  XCircle,
} from 'lucide-react';
import type { SetupStatusResponse, TestConnectionResponse } from '@/lib/contract';
import { Mascot } from './Mascot';

interface SetupWizardProps {
  setupStatus: SetupStatusResponse | null;
  loadingStatus: boolean;
  onRefreshStatus: () => Promise<void>;
  onStartPreview: () => void;
  onGoToLearn: () => void;
}

const WEB_ENV_TEMPLATE = `# Save as: web/.env.local
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=APIxxxxxxxxxxxx
LIVEKIT_API_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx`;

const AGENT_ENV_TEMPLATE = `# Save as: agent/.env.local
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=APIxxxxxxxxxxxx
LIVEKIT_API_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx

# Optional: Uncomment for Gemini Live native audio + continuous vision
# GOOGLE_API_KEY=your-free-gemini-api-key`;

export function SetupWizard({
  setupStatus,
  loadingStatus,
  onRefreshStatus,
  onStartPreview,
  onGoToLearn,
}: SetupWizardProps) {
  const [copiedTarget, setCopiedTarget] = useState<'web' | 'agent' | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestConnectionResponse | null>(null);

  const configured = setupStatus?.configured ?? false;

  const copySnippet = async (target: 'web' | 'agent', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/test-connection', { method: 'POST' });
      const data = (await res.json()) as TestConnectionResponse;
      setTestResult(data);
      await onRefreshStatus();
    } catch {
      setTestResult({
        ok: false,
        message: 'Could not reach local /api/test-connection endpoint.',
        latencyMs: 0,
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Hero Banner */}
      <div className="card-tactile bg-hero-dots relative overflow-hidden bg-gradient-to-br from-white via-[#FBFDFF] to-[#EEF8FF] p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <Mascot
              mood={configured ? 'celebrating' : 'happy'}
              size={68}
              className="hidden sm:block"
            />
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#E8F6FF] px-3 py-0.5 text-[11px] font-extrabold text-[#0284C7] ring-1 ring-[#BAE6FD]/80">
                <Sparkles className="h-3.5 w-3.5" />
                3-Minute Free Setup · Powered by LiveKit Cloud
              </div>
              <h1 className="font-display text-2xl font-black tracking-tight text-[#0F2744]">
                {configured
                  ? 'LiveKit Cloud is Connected!'
                  : 'Connect Your Free AI Language Tutor'}
              </h1>
              <p className="max-w-xl text-xs font-medium leading-relaxed text-[#5B6E87] sm:text-sm">
                {configured
                  ? 'All set! Your live AI voice & camera tutor is ready to talk — jump into a real-time roleplay anytime, or verify your connection latency below.'
                  : "OpenLingo runs on LiveKit Cloud's free starter tier (no credit card required, 1,000 agent minutes/month). Want to look around first? Try a Demo Lesson with zero keys!"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 sm:items-end">
            {configured ? (
              <button
                type="button"
                onClick={onGoToLearn}
                className="btn-emerald inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm sm:text-base"
              >
                <span>Start Learning</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartPreview}
                className="btn-sky inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm sm:text-base"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Try a Demo Lesson</span>
              </button>
            )}
            {!configured && (
              <button
                type="button"
                onClick={onGoToLearn}
                className="text-xs font-extrabold text-[#5B6E87] underline decoration-[#C9DDF1] underline-offset-4 hover:text-[#0F2744]"
              >
                Explore Scenarios &amp; Flashcards →
              </button>
            )}
          </div>
        </div>

        {/* Status Strip */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4EDF7] bg-white px-4 py-3">
          <div className="flex items-center gap-2.5 text-sm font-bold">
            {loadingStatus ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#0EA5E9]" />
                <span className="text-[#5B6E87]">Checking web/.env.local...</span>
              </>
            ) : configured ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-[#22C55E]" />
                <span className="text-[#15803D]">
                  All LiveKit keys detected in web/.env.local
                </span>
              </>
            ) : (
              <>
                <XCircle className="h-5 w-5 text-[#FF9600]" />
                <span className="text-[#9E5600]">
                  Missing keys:{' '}
                  <code className="rounded bg-[#FFF7ED] px-1.5 py-0.5 text-xs font-extrabold">
                    {(setupStatus?.missingKeys ?? ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET']).join(', ')}
                  </code>
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => void onRefreshStatus()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4EDF7] bg-[#F7FAFE] px-3 py-1.5 text-xs font-bold text-[#5B6E87] transition hover:border-[#BAE6FD] hover:text-[#0F2744]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* 3-Step Guide */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Step 1 */}
        <div className="card-tactile flex flex-col justify-between p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F6FF] text-sm font-black text-[#0284C7]">
                1
              </span>
              <span className="rounded-full bg-[#E8F6FF] px-2.5 py-1 text-[11px] font-extrabold text-[#0284C7]">
                Free · No Card
              </span>
            </div>
            <h2 className="font-display text-lg font-black text-[#0F2744]">
              Get LiveKit Cloud Keys
            </h2>
            <p className="text-sm font-medium leading-relaxed text-[#5B6E87]">
              Create a free project at LiveKit Cloud (1,000 agent mins/mo included), then open{' '}
              <strong className="font-bold text-[#0F2744]">Settings → Keys</strong> to copy your URL, API
              Key, and API Secret.
            </p>
          </div>
          <a
            href="https://cloud.livekit.io"
            target="_blank"
            rel="noreferrer"
            className="btn-white mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs whitespace-nowrap"
          >
            <span>Open cloud.livekit.io</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#0EA5E9]" />
          </a>
        </div>

        {/* Step 2 */}
        <div className="card-tactile flex flex-col justify-between p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF8E1] text-sm font-black text-[#B45309]">
                2
              </span>
              <span className="rounded-full bg-[#FFF8E1] px-2.5 py-1 text-[11px] font-extrabold text-[#B45309]">
                2 Files
              </span>
            </div>
            <h2 className="font-display text-lg font-black text-[#0F2744]">
              Paste Into .env.local
            </h2>
            <p className="text-sm font-medium leading-relaxed text-[#5B6E87]">
              Paste the same 3 LiveKit values into both{' '}
              <code className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-xs font-bold text-[#0F2744]">
                web/.env.local
              </code>{' '}
              and{' '}
              <code className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-xs font-bold text-[#0F2744]">
                agent/.env.local
              </code>
              , then restart <code className="font-bold">npm run dev</code> &amp; the Python agent.
            </p>
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#F7FAFE] px-3 py-2 text-xs font-semibold text-[#5B6E87]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#0EA5E9]" />
            <span>Keys stay 100% local in your .env.local files.</span>
          </div>
        </div>

        {/* Step 3 */}
        <div className="card-tactile flex flex-col justify-between p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F6FF] text-sm font-black text-[#0284C7]">
                3
              </span>
              <span className="rounded-full bg-[#E8F6FF] px-2.5 py-1 text-[11px] font-extrabold text-[#0284C7]">
                Verify
              </span>
            </div>
            <h2 className="font-display text-lg font-black text-[#0F2744]">
              Test Live Connection
            </h2>
            <p className="text-sm font-medium leading-relaxed text-[#5B6E87]">
              Click below to authenticate against LiveKit Cloud and measure your real-time latency
              before starting your first conversation.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleTestConnection()}
            disabled={testing}
            className="btn-emerald mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs whitespace-nowrap disabled:opacity-70"
          >
            {testing ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span>Testing...</span>
              </>
            ) : (
              <>
                <Wifi className="h-4 w-4 shrink-0" />
                <span>Test Live Connection</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Connection Test Result */}
      {testResult && (
        <div
          className={`animate-slide-in flex flex-col gap-2 rounded-2xl border p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between ${
            testResult.ok
              ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
              : 'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]'
          }`}
        >
          <div className="flex items-start gap-3">
            {testResult.ok ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#22C55E]" />
            ) : (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F03E3E]" />
            )}
            <div>
              <div className="font-display text-sm font-black">
                {testResult.ok ? 'Connection Verified!' : 'Connection Check Failed'}
              </div>
              <p className="text-xs font-medium opacity-90">{testResult.message}</p>
            </div>
          </div>
          {testResult.latencyMs > 0 && (
            <span className="shrink-0 self-start rounded-full bg-white/90 px-3 py-1 text-xs font-extrabold sm:self-center">
              {testResult.latencyMs} ms
            </span>
          )}
        </div>
      )}

      {/* Copyable .env.local Templates */}
      <div className="grid gap-4 md:grid-cols-2">
        <EnvTemplateCard
          title="web/.env.local"
          subtitle="Next.js frontend & token server"
          content={WEB_ENV_TEMPLATE}
          copied={copiedTarget === 'web'}
          onCopy={() => void copySnippet('web', WEB_ENV_TEMPLATE)}
        />
        <EnvTemplateCard
          title="agent/.env.local"
          subtitle="Python LiveKit voice & vision tutor"
          content={AGENT_ENV_TEMPLATE}
          copied={copiedTarget === 'agent'}
          onCopy={() => void copySnippet('agent', AGENT_ENV_TEMPLATE)}
        />
      </div>
    </div>
  );
}

function EnvTemplateCard({
  title,
  subtitle,
  content,
  copied,
  onCopy,
}: {
  title: string;
  subtitle: string;
  content: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="card-tactile overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#EBF2FA] bg-[#FBFDFF] px-4 py-3">
        <div>
          <div className="font-display text-sm font-black text-[#0F2744]">{title}</div>
          <div className="text-[11px] font-medium text-[#5B6E87]">{subtitle}</div>
        </div>
        <button
          type="button"
          onClick={onCopy}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
            copied
              ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
              : 'border-[#E4EDF7] bg-white text-[#0F2744] hover:border-[#BAE6FD]'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied!' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto bg-[#0F2744] p-4 text-xs leading-relaxed text-[#F1F5F9]">
        <code>{content}</code>
      </pre>
    </div>
  );
}
