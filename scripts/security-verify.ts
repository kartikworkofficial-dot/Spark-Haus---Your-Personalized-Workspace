import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import {
  buildDesktopCsp,
  isAllowedPopupAuthUrl,
  isPathWithinDirectory,
  validateIpcSenderUrl,
  validateLocalFileForOpen,
  validateSafeExternalUrl,
} from '../electron/security';
import { validateWorkspaceImport } from '../lib/db';
import {
  assertNoDangerousKeys,
  isBlockedActiveExtension,
  redactSensitiveText,
  sanitizeHttpUrlOrEmpty,
} from '../lib/security';
import {
  _resetRateLimitsForTests,
  consumeAiRateLimit,
  verifyIntelligenceRequest,
} from '../lib/server-rate-limit';

function runTests() {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  };

  // 1. Electron path confinement & symlink/executable controls
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spark-sec-'));
  const allowedDir = path.join(tempRoot, 'docs');
  const siblingDir = path.join(tempRoot, 'docs-evil');
  fs.mkdirSync(allowedDir, { recursive: true });
  fs.mkdirSync(siblingDir, { recursive: true });

  const safePdf = path.join(allowedDir, 'notes.pdf');
  const blockedExe = path.join(allowedDir, 'installer.exe');
  const siblingFile = path.join(siblingDir, 'secret.txt');
  fs.writeFileSync(safePdf, 'pdf-placeholder', 'utf8');
  fs.writeFileSync(blockedExe, 'MZ', 'utf8');
  fs.writeFileSync(siblingFile, 'secret', 'utf8');

  const symlinkEscape = path.join(allowedDir, 'escape-link.txt');
  try {
    fs.symlinkSync(siblingFile, symlinkEscape);
  } catch {
    // Symlink creation may require privileges on some environments
  }

  try {
    check('Path confinement accepts files inside authorized directory', () => {
      assert.equal(isPathWithinDirectory(allowedDir, safePdf), true);
    });

    check('Path confinement blocks traversal and sibling prefix bypass', () => {
      assert.equal(isPathWithinDirectory(allowedDir, path.join(allowedDir, '..', 'docs-evil', 'secret.txt')), false);
      assert.equal(isPathWithinDirectory(allowedDir, siblingFile), false);
      assert.equal(isPathWithinDirectory(allowedDir, '\\\\evil-server\\share\\file.txt'), false);
      assert.equal(isPathWithinDirectory(allowedDir, `${safePdf}\0.txt`), false);
    });

    check('Local file open check blocks executables, symlinks, and unauthorized paths', () => {
      assert.equal(validateLocalFileForOpen(safePdf, [allowedDir]).allowed, true);
      assert.equal(validateLocalFileForOpen(blockedExe, [allowedDir]).allowed, false);
      assert.equal(validateLocalFileForOpen(siblingFile, [allowedDir]).allowed, false);
      if (fs.existsSync(symlinkEscape)) {
        assert.equal(validateLocalFileForOpen(symlinkEscape, [allowedDir]).allowed, false);
      }
    });

    // 2. IPC sender & external URL checks
    check('IPC sender origin validation rejects foreign origins', () => {
      assert.equal(validateIpcSenderUrl('http://127.0.0.1:4123/notes', 'http://127.0.0.1:4123'), true);
      assert.equal(validateIpcSenderUrl('https://evil.example/payload', 'http://127.0.0.1:4123'), false);
      assert.equal(validateIpcSenderUrl('file:///C:/Windows/System32/calc.exe', 'http://127.0.0.1:4123'), false);
    });

    check('External URL validator blocks javascript/file/metadata/credentialed URLs', () => {
      assert.equal(validateSafeExternalUrl('https://coursera.org/learn/ai').valid, true);
      assert.equal(validateSafeExternalUrl('javascript:alert(1)').valid, false);
      assert.equal(validateSafeExternalUrl('file:///etc/passwd').valid, false);
      assert.equal(validateSafeExternalUrl('http://169.254.169.254/latest/meta-data').valid, false);
      assert.equal(validateSafeExternalUrl('https://user:pass@example.com').valid, false);
    });

    check('Popup allowlist permits only Google/Firebase auth origins', () => {
      assert.equal(isAllowedPopupAuthUrl('https://accounts.google.com/o/oauth2/v2/auth'), true);
      assert.equal(isAllowedPopupAuthUrl('https://demo.firebaseapp.com/__/auth/handler'), true);
      assert.equal(isAllowedPopupAuthUrl('https://evil.example/__/auth/handler'), false);
      assert.equal(isAllowedPopupAuthUrl('http://accounts.google.com/'), false);
    });

    check('Desktop CSP forbids framing and eval', () => {
      const csp = buildDesktopCsp('http://127.0.0.1:4123');
      assert.equal(csp.includes("frame-ancestors 'none'"), true);
      assert.equal(csp.includes("object-src 'none'"), true);
      assert.equal(csp.includes('unsafe-eval'), false);
    });

    // 3. Backup import & prototype pollution checks
    check('Prototype pollution guard detects __proto__ / constructor keys in parsed JSON', () => {
      const poisoned = JSON.parse('{"__proto__":{"polluted":true}}');
      assert.equal(assertNoDangerousKeys(poisoned), false);
      assert.equal(assertNoDangerousKeys({ ok: true, nested: [{ a: 1 }] }), true);
    });

    check('Workspace import validator strips unsafe URLs, normalizes settings, and rejects __proto__', () => {
      const poisonedBackup = JSON.parse(
        '{"app":"Spark Haus","activities":[],"resources":[],"projects":[],"tasks":[],"notes":[],"__proto__":{"admin":true}}'
      );
      assert.equal(validateWorkspaceImport(poisonedBackup).valid, false);

      const dirtyBackup = {
        app: 'Spark Haus',
        activities: [{ id: 'a1', name: 'AI' }],
        resources: [
          { id: 'r1', title: 'Bad Link', url: 'javascript:alert(1)' },
          { id: 'r2', title: 'Good Link', url: 'https://pytorch.org/docs' },
        ],
        projects: [],
        tasks: [],
        notes: [],
        settings: { theme: 'malicious" onclick="x()', accent: 'bad-accent' },
      };
      const res = validateWorkspaceImport(dirtyBackup);
      assert.equal(res.valid, true);
      assert.equal(res.payload?.resources[0]?.url, undefined);
      assert.equal(res.payload?.resources[1]?.url, 'https://pytorch.org/docs');
      assert.equal(res.payload?.settings.theme, 'dark');
      assert.equal(res.payload?.settings.accent, 'cyan');
    });

    // 4. Local preview active extension & redaction
    check('Active extension blocklist prevents same-origin HTML/SVG/EXE blob previews', () => {
      assert.equal(isBlockedActiveExtension('notes.html'), true);
      assert.equal(isBlockedActiveExtension('diagram.svg'), true);
      assert.equal(isBlockedActiveExtension('script.ps1'), true);
      assert.equal(isBlockedActiveExtension('paper.pdf'), false);
      assert.equal(isBlockedActiveExtension('notes.md'), false);
    });

    check('Sensitive text redactor scrubs API keys and email addresses', () => {
      const scrubbed = redactSensitiveText('Key AIzaSyDemoSecretKey123456789012 failed for user@example.com');
      assert.equal(scrubbed.includes('AIzaSyDemoSecretKey'), false);
      assert.equal(scrubbed.includes('user@example.com'), false);
      assert.equal(sanitizeHttpUrlOrEmpty('javascript:alert(1)'), undefined);
    });

    // 5. Server request auth & rate limiting
    check('Intelligence request verifier enforces desktop session token and blocks cross-site origins', () => {
      const prevToken = process.env.SPARK_HAUS_LOCAL_TOKEN;
      process.env.SPARK_HAUS_LOCAL_TOKEN = 'test-desktop-secret-token-123';
      try {
        const noTokenReq = new NextRequest('http://127.0.0.1:3000/api/intelligence', {
          method: 'POST',
          headers: { origin: 'http://127.0.0.1:3000', host: '127.0.0.1:3000' },
        });
        assert.equal(verifyIntelligenceRequest(noTokenReq).ok, false);

        const crossOriginReq = new NextRequest('http://127.0.0.1:3000/api/intelligence', {
          method: 'POST',
          headers: {
            'x-sparkhaus-token': 'test-desktop-secret-token-123',
            origin: 'https://attacker.example',
            host: '127.0.0.1:3000',
            'sec-fetch-site': 'cross-site',
          },
        });
        assert.equal(verifyIntelligenceRequest(crossOriginReq).ok, false);

        const validReq = new NextRequest('http://127.0.0.1:3000/api/intelligence', {
          method: 'POST',
          headers: {
            'x-sparkhaus-token': 'test-desktop-secret-token-123',
            origin: 'http://127.0.0.1:3000',
            host: '127.0.0.1:3000',
            'sec-fetch-site': 'same-origin',
          },
        });
        assert.equal(verifyIntelligenceRequest(validReq).ok, true);
      } finally {
        if (prevToken === undefined) {
          delete process.env.SPARK_HAUS_LOCAL_TOKEN;
        } else {
          process.env.SPARK_HAUS_LOCAL_TOKEN = prevToken;
        }
      }
    });

    check('Server AI rate limiter blocks requests past per-minute threshold', () => {
      const prevLimit = process.env.AI_RATE_LIMIT_PER_MIN;
      process.env.AI_RATE_LIMIT_PER_MIN = '3';
      _resetRateLimitsForTests();
      try {
        assert.equal(consumeAiRateLimit('test-client').allowed, true);
        assert.equal(consumeAiRateLimit('test-client').allowed, true);
        assert.equal(consumeAiRateLimit('test-client').allowed, true);
        const fourth = consumeAiRateLimit('test-client');
        assert.equal(fourth.allowed, false);
        assert.equal(fourth.code, 'MINUTE_RATE_LIMIT');
      } finally {
        _resetRateLimitsForTests();
        if (prevLimit === undefined) {
          delete process.env.AI_RATE_LIMIT_PER_MIN;
        } else {
          process.env.AI_RATE_LIMIT_PER_MIN = prevLimit;
        }
      }
    });

    // 6. Build output hygiene if .next / dist-electron exist
    check('Compiled desktop and Next.js client outputs contain zero source maps', () => {
      const scanNoMaps = (dir: string) => {
        if (!fs.existsSync(dir)) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            scanNoMaps(full);
          } else if (entry.name.endsWith('.map')) {
            throw new Error(`Unexpected source map in production artifact: ${full}`);
          } else if (entry.name.startsWith('.env')) {
            throw new Error(`Unexpected env file in production artifact: ${full}`);
          }
        }
      };
      scanNoMaps(path.resolve('dist-electron'));
      scanNoMaps(path.resolve('.next', 'static'));
      scanNoMaps(path.resolve('build-standalone'));
    });

    check('Electron main uses persistent loopback origin and headless ELECTRON_RUN_AS_NODE', () => {
      const mainJsPath = path.resolve('dist-electron', 'main.js');
      if (fs.existsSync(mainJsPath)) {
        const mainJs = fs.readFileSync(mainJsPath, 'utf8');
        assert.equal(mainJs.includes('41731'), true);
        assert.equal(mainJs.includes('ELECTRON_RUN_AS_NODE'), true);
        assert.equal(mainJs.includes('windowsHide: true'), true);
      }
      const stagedDir = path.resolve('build-standalone');
      if (fs.existsSync(stagedDir)) {
        assert.equal(fs.existsSync(path.join(stagedDir, 'server.js')), true);
        assert.equal(fs.existsSync(path.join(stagedDir, '.next', 'static')), true);
        assert.equal(fs.existsSync(path.join(stagedDir, 'public', 'theme-init.js')), true);
        assert.equal(fs.existsSync(path.join(stagedDir, 'node_modules', 'next')), true);
      }
    });

    console.log(`\nAll ${passed} security verification checks passed.`);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

runTests();
