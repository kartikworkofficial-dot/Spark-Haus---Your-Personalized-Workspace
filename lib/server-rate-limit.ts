import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';

export const MAX_INTELLIGENCE_BODY_BYTES = 256 * 1024; // 256 KB

const DEFAULT_PER_MINUTE_LIMIT = 20;
const DEFAULT_DAILY_LIMIT = 250;

interface RateState {
  minuteTimestamps: number[];
  dayKey: string;
  dayCount: number;
}

const rateBuckets = new Map<string, RateState>();

function getPositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function getTodayUtcKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyIntelligenceRequest(
  req: NextRequest
): { ok: true } | { ok: false; status: number; code: string; error: string } {
  const desktopToken = process.env.SPARK_HAUS_LOCAL_TOKEN?.trim();
  if (desktopToken) {
    const provided = req.headers.get('x-sparkhaus-token')?.trim() ?? '';
    if (!provided || !timingSafeEquals(provided, desktopToken)) {
      return {
        ok: false,
        status: 401,
        code: 'DESKTOP_TOKEN_REQUIRED',
        error: 'Unauthorized desktop session token for intelligence endpoint.',
      };
    }
  }

  const secFetchSite = req.headers.get('sec-fetch-site')?.toLowerCase();
  if (secFetchSite === 'cross-site') {
    return {
      ok: false,
      status: 403,
      code: 'CROSS_SITE_BLOCKED',
      error: 'Cross-site requests to the intelligence API are not permitted.',
    };
  }

  const origin = req.headers.get('origin');
  if (origin) {
    try {
      const originUrl = new URL(origin);
      const hostHeader = req.headers.get('host');
      const expectedOrigins = new Set<string>([req.nextUrl.origin]);
      if (hostHeader) {
        expectedOrigins.add(`${originUrl.protocol}//${hostHeader}`);
      }
      const appUrl = process.env.APP_URL?.trim();
      if (appUrl && appUrl !== 'MY_APP_URL') {
        try {
          expectedOrigins.add(new URL(appUrl).origin);
        } catch {
          // Ignore malformed APP_URL
        }
      }
      if (!expectedOrigins.has(originUrl.origin)) {
        return {
          ok: false,
          status: 403,
          code: 'ORIGIN_MISMATCH',
          error: 'Origin does not match this Spark Haus workspace.',
        };
      }
    } catch {
      return {
        ok: false,
        status: 403,
        code: 'INVALID_ORIGIN',
        error: 'Invalid request origin header.',
      };
    }
  }

  return { ok: true };
}

export function consumeAiRateLimit(clientKey = 'local-user'): {
  allowed: boolean;
  retryAfterSec?: number;
  code?: 'MINUTE_RATE_LIMIT' | 'DAILY_QUOTA_EXCEEDED';
  error?: string;
} {
  const perMinute = getPositiveIntEnv('AI_RATE_LIMIT_PER_MIN', DEFAULT_PER_MINUTE_LIMIT);
  const dailyLimit = getPositiveIntEnv('AI_DAILY_LIMIT', DEFAULT_DAILY_LIMIT);
  const now = Date.now();
  const todayKey = getTodayUtcKey();

  const state = rateBuckets.get(clientKey) ?? {
    minuteTimestamps: [],
    dayKey: todayKey,
    dayCount: 0,
  };

  if (state.dayKey !== todayKey) {
    state.dayKey = todayKey;
    state.dayCount = 0;
  }

  state.minuteTimestamps = state.minuteTimestamps.filter((ts) => now - ts < 60_000);

  if (state.dayCount >= dailyLimit) {
    rateBuckets.set(clientKey, state);
    return {
      allowed: false,
      retryAfterSec: 3600,
      code: 'DAILY_QUOTA_EXCEEDED',
      error: `Daily local AI safety budget (${dailyLimit} requests) reached. Adjust AI_DAILY_LIMIT if needed.`,
    };
  }

  if (state.minuteTimestamps.length >= perMinute) {
    const oldest = state.minuteTimestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((60_000 - (now - oldest)) / 1000));
    rateBuckets.set(clientKey, state);
    return {
      allowed: false,
      retryAfterSec,
      code: 'MINUTE_RATE_LIMIT',
      error: `Too many AI requests in one minute (limit ${perMinute}/min). Retry in ${retryAfterSec}s.`,
    };
  }

  state.minuteTimestamps.push(now);
  state.dayCount += 1;
  rateBuckets.set(clientKey, state);
  return { allowed: true };
}

/** Test-only helper to clear in-memory rate state. */
export function _resetRateLimitsForTests() {
  rateBuckets.clear();
}
