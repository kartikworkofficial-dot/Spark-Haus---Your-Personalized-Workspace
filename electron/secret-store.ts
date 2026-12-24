import fs from 'node:fs';
import path from 'node:path';
import { app, safeStorage } from 'electron';

/**
 * OS-protected local secret storage backed by Electron safeStorage (Windows DPAPI).
 *
 * Security boundary note:
 * - Protects stored secrets at rest on disk against offline file inspection or copying
 *   to another machine/Windows account.
 * - Does NOT protect against malicious software executing under the same active
 *   Windows user logon session, because DPAPI unprotects data for that user session.
 * - Secrets are kept strictly inside the Electron main / server process and NEVER sent
 *   to the renderer UI or localStorage.
 */

const SECRETS_FILENAME = 'spark-haus.secrets.enc.json';

type SecretMap = Record<string, string>;

function getSecretsFilePath(): string {
  return path.join(app.getPath('userData'), SECRETS_FILENAME);
}

export function isOsSecretEncryptionAvailable(): boolean {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

function readEncryptedStore(): SecretMap {
  if (!isOsSecretEncryptionAvailable()) return {};
  const filePath = getSecretsFilePath();
  if (!fs.existsSync(filePath)) return {};
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as SecretMap;
  } catch {
    return {};
  }
}

export function getProtectedSecret(keyName: string): string | null {
  if (!isOsSecretEncryptionAvailable()) return null;
  const store = readEncryptedStore();
  const encoded = store[keyName];
  if (typeof encoded !== 'string' || !encoded) return null;
  try {
    const decrypted = safeStorage.decryptString(Buffer.from(encoded, 'base64')).trim();
    return decrypted || null;
  } catch {
    return null;
  }
}

export function setProtectedSecret(keyName: string, secretValue: string): boolean {
  if (!isOsSecretEncryptionAvailable()) return false;
  const trimmed = secretValue.trim();
  if (!trimmed) return false;
  const store = readEncryptedStore();
  store[keyName] = safeStorage.encryptString(trimmed).toString('base64');
  const filePath = getSecretsFilePath();
  fs.writeFileSync(filePath, JSON.stringify(store, null, 2), { mode: 0o600 });
  return true;
}

export function clearProtectedSecret(keyName: string): boolean {
  const filePath = getSecretsFilePath();
  if (!fs.existsSync(filePath)) return true;
  const store = readEncryptedStore();
  delete store[keyName];
  fs.writeFileSync(filePath, JSON.stringify(store, null, 2), { mode: 0o600 });
  return true;
}
