import { NextRequest, NextResponse } from 'next/server';
import type { IntelligenceAction } from '@/lib/ai-client';
import { IntelligenceServiceError, runIntelligenceAction } from '@/lib/ai-server';
import { assertNoDangerousKeys, redactSensitiveText } from '@/lib/security';
import {
  MAX_INTELLIGENCE_BODY_BYTES,
  consumeAiRateLimit,
  verifyIntelligenceRequest,
} from '@/lib/server-rate-limit';

const ALLOWED_ACTIONS: IntelligenceAction[] = [
  'personal_analyze',
  'personal_explain',
  'personal_assess',
  'engineering_spec',
  'project_brief',
  'engineering_review',
];

export async function POST(req: NextRequest) {
  try {
    const authCheck = verifyIntelligenceRequest(req);
    if (!authCheck.ok) {
      return NextResponse.json(
        { ok: false, error: authCheck.error, code: authCheck.code },
        { status: authCheck.status }
      );
    }

    const declaredLength = Number.parseInt(req.headers.get('content-length') ?? '0', 10);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_INTELLIGENCE_BODY_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Request payload exceeds the 256 KB safety limit.',
          code: 'PAYLOAD_TOO_LARGE',
        },
        { status: 413 }
      );
    }

    const rawText = await req.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_INTELLIGENCE_BODY_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Request payload exceeds the 256 KB safety limit.',
          code: 'PAYLOAD_TOO_LARGE',
        },
        { status: 413 }
      );
    }

    let body: { action?: unknown; payload?: unknown } | null = null;
    try {
      body = JSON.parse(rawText) as { action?: unknown; payload?: unknown };
    } catch {
      return NextResponse.json(
        { ok: false, error: 'Request body must be valid JSON.', code: 'INVALID_JSON' },
        { status: 400 }
      );
    }

    if (!body || !assertNoDangerousKeys(body)) {
      return NextResponse.json(
        { ok: false, error: 'Rejected unsafe payload structure.', code: 'UNSAFE_PAYLOAD' },
        { status: 400 }
      );
    }

    if (typeof body.action !== 'string' || !ALLOWED_ACTIONS.includes(body.action as IntelligenceAction)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid or missing intelligence action.', code: 'BAD_ACTION' },
        { status: 400 }
      );
    }

    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local-user';
    const rate = consumeAiRateLimit(clientIp);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: rate.error, code: rate.code },
        {
          status: 429,
          headers: rate.retryAfterSec ? { 'Retry-After': String(rate.retryAfterSec) } : undefined,
        }
      );
    }

    const payload =
      body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
        ? (body.payload as Record<string, unknown>)
        : {};

    const data = await runIntelligenceAction(body.action as IntelligenceAction, payload);
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    if (err instanceof IntelligenceServiceError) {
      return NextResponse.json(
        { ok: false, error: redactSensitiveText(err.message), code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { ok: false, error: 'Unexpected intelligence server error.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
