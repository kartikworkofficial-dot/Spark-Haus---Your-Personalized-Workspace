import fs from 'node:fs';
import path from 'node:path';

export const MAX_IPC_URL_LENGTH = 2048;
export const MAX_DESKTOP_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

const BLOCKED_DESKTOP_EXEC_EXTENSIONS = new Set([
  '.exe',
  '.msi',
  '.msp',
  '.bat',
  '.cmd',
  '.ps1',
  '.psm1',
  '.vbs',
  '.vbe',
  '.js',
  '.jse',
  '.wsf',
  '.wsh',
  '.hta',
  '.scr',
  '.com',
  '.cpl',
  '.dll',
  '.reg',
  '.lnk',
  '.jar',
]);

function normalizeForPlatform(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function safeRealpath(targetPath: string): string {
  try {
    return fs.realpathSync(targetPath);
  } catch {
    return path.resolve(targetPath);
  }
}

/**
 * Confirms targetPath strictly resides inside baseDir (or equals baseDir),
 * resolving symlinks when paths exist on disk and rejecting UNC paths and null bytes.
 */
export function isPathWithinDirectory(baseDir: string, targetPath: string): boolean {
  if (!baseDir || !targetPath) return false;
  if (baseDir.includes('\0') || targetPath.includes('\0')) return false;
  if (targetPath.startsWith('\\\\') || targetPath.startsWith('//')) return false;

  const realBase = normalizeForPlatform(safeRealpath(baseDir));
  const realTarget = normalizeForPlatform(safeRealpath(targetPath));

  if (realTarget === realBase) return true;
  const baseWithSep = realBase.endsWith(path.sep) ? realBase : `${realBase}${path.sep}`;
  return realTarget.startsWith(baseWithSep);
}

/**
 * Validates IPC event.senderFrame.url against the local loopback app origin.
 */
export function validateIpcSenderUrl(senderUrl: string | undefined | null, allowedOrigin: string): boolean {
  if (!senderUrl || !allowedOrigin) return false;
  try {
    const parsedSender = new URL(senderUrl);
    const parsedAllowed = new URL(allowedOrigin);
    return parsedSender.origin === parsedAllowed.origin;
  } catch {
    return false;
  }
}

/**
 * Validates external URLs opened from the desktop UI before passing to shell.openExternal.
 */
export function validateSafeExternalUrl(rawUrl: unknown): {
  valid: boolean;
  normalized?: string;
  reason?: string;
} {
  if (typeof rawUrl !== 'string') {
    return { valid: false, reason: 'URL must be a string.' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_IPC_URL_LENGTH) {
    return { valid: false, reason: 'URL is empty or exceeds maximum length.' };
  }
  if (trimmed.includes('\0')) {
    return { valid: false, reason: 'URL contains invalid control characters.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, reason: 'Only http:// and https:// URLs are allowed.' };
    }
    if (parsed.username || parsed.password) {
      return { valid: false, reason: 'Credentialed URLs are not permitted.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host === '0.0.0.0' ||
      host.startsWith('169.254.')
    ) {
      return { valid: false, reason: 'Restricted internal metadata host.' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, reason: 'Malformed URL.' };
  }
}

/**
 * Restricts Electron popup windows strictly to Firebase / Google Auth sign-in flows.
 */
export function isAllowedPopupAuthUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'accounts.google.com' ||
      host === 'apis.google.com' ||
      (host.endsWith('.firebaseapp.com') && parsed.pathname.startsWith('/__/auth/'))
    );
  } catch {
    return false;
  }
}

/**
 * Validates a local file open request against user-authorized directories,
 * regular-file checks, executable extension blocklist, and file size ceiling.
 */
export function validateLocalFileForOpen(
  rawFilePath: unknown,
  authorizedDirs: string[]
): { allowed: boolean; resolvedPath?: string; reason?: string } {
  if (typeof rawFilePath !== 'string' || !rawFilePath.trim()) {
    return { allowed: false, reason: 'File path is required.' };
  }
  if (rawFilePath.includes('\0') || rawFilePath.length > 1024) {
    return { allowed: false, reason: 'Invalid file path.' };
  }
  if (authorizedDirs.length === 0) {
    return { allowed: false, reason: 'No authorized folder has been selected yet.' };
  }

  const resolved = path.resolve(rawFilePath);
  const inAuthorizedDir = authorizedDirs.some((dir) => isPathWithinDirectory(dir, resolved));
  if (!inAuthorizedDir) {
    return { allowed: false, reason: 'Access denied: file is outside authorized workspace folders.' };
  }

  const ext = path.extname(resolved).toLowerCase();
  if (BLOCKED_DESKTOP_EXEC_EXTENSIONS.has(ext)) {
    return {
      allowed: false,
      reason: `Blocked launching "${path.basename(resolved)}" (${ext}): executable and script files are restricted.`,
    };
  }

  try {
    const stat = fs.lstatSync(resolved);
    if (stat.isSymbolicLink()) {
      return { allowed: false, reason: 'Symbolic links cannot be opened directly.' };
    }
    if (!stat.isFile()) {
      return { allowed: false, reason: 'Only regular files can be opened.' };
    }
    if (stat.size > MAX_DESKTOP_FILE_BYTES) {
      return { allowed: false, reason: 'File exceeds the 50 MB open safety limit.' };
    }
    const real = fs.realpathSync(resolved);
    if (!authorizedDirs.some((dir) => isPathWithinDirectory(dir, real))) {
      return { allowed: false, reason: 'Resolved file path escapes authorized workspace folders.' };
    }
    return { allowed: true, resolvedPath: real };
  } catch {
    return { allowed: false, reason: 'Target file does not exist or is unreadable.' };
  }
}

/**
 * Strict desktop Content-Security-Policy enforced by Electron's webRequest hook.
 * Disallows framing (frame-ancestors 'none'), plugins, and eval.
 */
export function buildDesktopCsp(localOrigin: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${localOrigin} https://apis.google.com https://accounts.google.com https://www.gstatic.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://picsum.photos https://lh3.googleusercontent.com",
    "font-src 'self' data:",
    `connect-src 'self' ${localOrigin} https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com`,
    "frame-src https://accounts.google.com https://*.firebaseapp.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}
