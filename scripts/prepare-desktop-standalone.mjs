import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const nextStandaloneDir = path.join(rootDir, '.next', 'standalone');
const nextStaticDir = path.join(rootDir, '.next', 'static');
const publicDir = path.join(rootDir, 'public');
const stageDir = path.join(rootDir, 'build-standalone');

function assertExists(targetPath, message) {
  if (!fs.existsSync(targetPath)) {
    throw new Error(message);
  }
}

function shouldIncludeFile(srcPath) {
  const base = path.basename(srcPath);
  if (base === '.bin') return false;
  if (base.startsWith('.env')) return false;
  if (base.endsWith('.map')) return false;
  return true;
}

function main() {
  assertExists(
    path.join(nextStandaloneDir, 'server.js'),
    'Missing .next/standalone/server.js. Run production Next.js build first (node scripts/build-next-prod.mjs).'
  );
  assertExists(nextStaticDir, 'Missing .next/static directory.');
  assertExists(publicDir, 'Missing public directory.');

  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.mkdirSync(stageDir, { recursive: true });

  fs.cpSync(nextStandaloneDir, stageDir, {
    recursive: true,
    dereference: true,
    filter: shouldIncludeFile,
  });

  const stagedStatic = path.join(stageDir, '.next', 'static');
  fs.mkdirSync(path.dirname(stagedStatic), { recursive: true });
  fs.cpSync(nextStaticDir, stagedStatic, {
    recursive: true,
    dereference: true,
    filter: shouldIncludeFile,
  });

  const stagedPublic = path.join(stageDir, 'public');
  fs.cpSync(publicDir, stagedPublic, {
    recursive: true,
    dereference: true,
    filter: shouldIncludeFile,
  });

  assertExists(path.join(stageDir, 'server.js'), 'Staged server.js missing.');
  assertExists(path.join(stageDir, '.next', 'BUILD_ID'), 'Staged .next/BUILD_ID missing.');
  assertExists(path.join(stageDir, '.next', 'static'), 'Staged .next/static missing.');
  assertExists(path.join(stageDir, 'node_modules', 'next'), 'Staged node_modules/next missing.');
  assertExists(path.join(stageDir, 'public', 'theme-init.js'), 'Staged public/theme-init.js missing.');

  console.log('Staged clean offline standalone bundle in build-standalone/');
}

main();
