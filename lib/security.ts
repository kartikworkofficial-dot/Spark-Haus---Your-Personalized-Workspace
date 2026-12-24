export const ALLOWED_THEMES = ['dark', 'light'] as const;
export type AllowedTheme = (typeof ALLOWED_THEMES)[number];

export const ALLOWED_ACCENTS = ['cyan', 'teal', 'indigo', 'amber'] as const;
export type AllowedAccent = (typeof ALLOWED_ACCENTS)[number];

export const ALLOWED_HOME_SECTIONS = ['continue', 'activities', 'weekly'] as const;
export type AllowedHomeSection = (typeof ALLOWED_HOME_SECTIONS)[number];

export const MAX_BACKUP_IMPORT_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_BACKUP_COLLECTION_LENGTH = 5000;
export const MAX_LOCAL_PREVIEW_BYTES = 25 * 1024 * 1024; // 25 MB

const DANGEROUS_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Active web or executable extensions that must never be opened inline inside the
 * application's origin or launched silently via a browser blob tab.
 */
export const BLOCKED_ACTIVE_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.xhtml',
  '.svg',
  '.svgz',
  '.js',
  '.mjs',
  '.cjs',
  '.jsx',
  '.ts',
  '.tsx',
  '.vbs',
  '.vbe',
  '.bat',
  '.cmd',
  '.ps1',
  '.psm1',
  '.exe',
  '.msi',
  '.msp',
  '.com',
  '.scr',
  '.dll',
  '.hta',
  '.jar',
  '.lnk',
  '.reg',
]);

export function isAllowedTheme(value: unknown): value is AllowedTheme {
  return typeof value === 'string' && (ALLOWED_THEMES as readonly string[]).includes(value);
}

export function isAllowedAccent(value: unknown): value is AllowedAccent {
  return typeof value === 'string' && (ALLOWED_ACCENTS as readonly string[]).includes(value);
}

export function isAllowedHomeSection(value: unknown): value is AllowedHomeSection {
  return typeof value === 'string' && (ALLOWED_HOME_SECTIONS as readonly string[]).includes(value);
}

export function getLowercaseExtension(fileName: string): string {
  const trimmed = fileName.trim().toLowerCase();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0) return '';
  return trimmed.slice(lastDot);
}

export function isBlockedActiveExtension(fileName: string): boolean {
  const ext = getLowercaseExtension(fileName);
  return ext !== '' && BLOCKED_ACTIVE_EXTENSIONS.has(ext);
}

/**
 * Recursively verifies that parsed JSON values contain no prototype-pollution
 * own property names (__proto__, constructor, prototype).
 */
export function assertNoDangerousKeys(value: unknown, depth = 0): boolean {
  if (depth > 25) return false;
  if (value === null || typeof value !== 'object') return true;

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      if (!assertNoDangerousKeys(value[i], depth + 1)) return false;
    }
    return true;
  }

  const keys = Object.getOwnPropertyNames(value);
  for (const key of keys) {
    if (DANGEROUS_OBJECT_KEYS.has(key)) return false;
    const child = (value as Record<string, unknown>)[key];
    if (!assertNoDangerousKeys(child, depth + 1)) return false;
  }
  return true;
}

export function sanitizeHttpUrlOrEmpty(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
    if (parsed.username || parsed.password) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function redactSensitiveText(input: string): string {
  return input
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/sk-[0-9A-Za-z\-_]{16,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]')
    .slice(0, 600);
}
