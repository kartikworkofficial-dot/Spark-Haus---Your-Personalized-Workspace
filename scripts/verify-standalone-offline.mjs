import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const standaloneServer = path.resolve('build-standalone', 'server.js');

async function waitForHttp(url, timeoutMs = 15_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // Retry until ready
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  assert.equal(
    fs.existsSync(standaloneServer),
    true,
    'Missing build-standalone/server.js. Run "npm run desktop:prepare" first.'
  );

  const port = 41739;
  const origin = `http://127.0.0.1:${port}`;
  const token = 'offline-smoke-test-token-123';

  const child = spawn(process.execPath, [standaloneServer], {
    cwd: path.dirname(standaloneServer),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOSTNAME: '127.0.0.1',
      PORT: String(port),
      APP_URL: origin,
      SPARK_HAUS_LOCAL_TOKEN: token,
      GEMINI_API_KEY: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const stderrLines = [];
  child.stderr?.on('data', (chunk) => stderrLines.push(chunk.toString('utf8')));

  try {
    const homeRes = await waitForHttp(`${origin}/`);
    assert.equal(homeRes.status, 200);
    const csp = homeRes.headers.get('content-security-policy') ?? '';
    assert.equal(csp.includes('unsafe-eval'), false, 'Production CSP must not allow unsafe-eval');
    const html = await homeRes.text();
    assert.equal(html.includes('Spark Haus'), true);

    const themeScriptRes = await fetch(`${origin}/theme-init.js`);
    assert.equal(themeScriptRes.status, 200);

    const iconRes = await fetch(`${origin}/icon.svg`);
    assert.equal(iconRes.status, 200);

    const unauthAiRes = await fetch(`${origin}/api/intelligence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'personal_analyze' }),
    });
    assert.equal(unauthAiRes.status, 401);

    const offlineNoKeyAiRes = await fetch(`${origin}/api/intelligence`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SparkHaus-Token': token,
      },
      body: JSON.stringify({ action: 'personal_analyze', payload: {} }),
    });
    assert.equal(offlineNoKeyAiRes.status, 503);

    console.log('PASS: Standalone offline server boots on loopback without GEMINI_API_KEY or internet.');
    console.log('PASS: Production HTML, CSP (no unsafe-eval), static assets, and token auth verified.');
  } finally {
    child.kill('SIGTERM');
    if (stderrLines.length > 0) {
      const joined = stderrLines.join('').trim();
      if (joined) console.log('Standalone stderr:', joined);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
