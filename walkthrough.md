# Security Summary

Spark Haus was audited and hardened as a hybrid Next.js 15 + Electron Windows desktop application. Because the existing codebase uses Next.js 15 App Router with `output: 'standalone'` and a server-side Gemini route (`/api/intelligence`), the desktop upgrade preserves that architecture rather than rewriting to Vite: Electron launches the compiled standalone server strictly on a loopback address (`127.0.0.1:<ephemeral-port>`) and authenticates local requests with a per-launch cryptographic session token.

## Key Security Improvements Applied

- **Hardened Electron Browser Isolation**: Created `electron/main.ts` and `electron/preload.ts` with `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, `webSecurity: true`, `allowRunningInsecureContent: false`, and `devTools: !app.isPackaged`. Preload exposes only five frozen functions on `window.sparkDesktop` and never exposes `ipcRenderer`, Node APIs, or filesystem handles.
- **Navigation, Popup, Permission, and Desktop Framing Controls**: Blocked arbitrary webview embedding and off-origin `will-navigate` transitions; restricted `setWindowOpenHandler` popups exclusively to HTTPS Google/Firebase Sign-In origins; denied camera, microphone, geolocation, and USB permissions; and injected a strict desktop Content-Security-Policy (`frame-ancestors 'none'`, `object-src 'none'`, no `unsafe-eval`) via `session.defaultSession.webRequest.onHeadersReceived`.
- **IPC Origin and Filesystem Confinement**: Every `ipcMain.handle` route verifies `event.senderFrame.url` against the local loopback origin. File open requests validate paths against user-selected authorized folders using symlink-aware realpath confinement (`electron/security.ts`), block Windows/script executable extensions (`.exe`, `.bat`, `.ps1`, `.vbs`, `.msi`, etc.), reject symlinks/UNC paths, and cap file size at 50 MB.
- **API Key Protection and Request Controls**: `GEMINI_API_KEY` remains strictly server-side (`electron/main.ts` passes it only to the loopback child server process, with an optional Windows DPAPI `safeStorage` helper in `electron/secret-store.ts`). `/api/intelligence` now enforces the per-launch `X-SparkHaus-Token` when running inside Electron, checks `Origin` and `Sec-Fetch-Site`, caps request size at 256 KB (`413`), rejects `__proto__`/`constructor`/`prototype` keys, applies sliding-window per-minute and daily rate limits (`429`), isolates user notes inside `<untrusted_workspace_data>` prompt delimiters, and scrubs error messages before returning them to the UI.
- **XSS, Backup Import, Local Preview, and Log Redaction**: Removed the inline `<script dangerouslySetInnerHTML>` from `app/layout.tsx` in favor of allowlist-validated `/theme-init.js`; added security response headers and `productionBrowserSourceMaps: false` in `next.config.ts`; blocked active web/executable local files (`.html`, `.svg`, `.js`, `.exe`, etc.) from opening as same-origin browser blobs; hardened backup JSON imports against prototype pollution, oversized arrays, unsafe URLs, and invalid theme values; and redacted user emails and UIDs from Firestore error logs in `lib/firebase.ts`.
- **Clean Windows Packaging Configuration**: Added `electron-builder.yml` and `electron/tsconfig.json` excluding `.env*`, test scripts, documentation, source maps, `electron/*.ts`, and development dependencies such as `firebase-tools` from packaged desktop builds.

## Residual Risks and Operational Notes

- **Windows Code Signing**: Packaging is configured (`electron-builder.yml`), but generating and Authenticode-signing a Windows `.exe` installer requires running on Windows (or Wine/signing infrastructure) with a code-signing certificate; unsigned builds will trigger Windows SmartScreen warnings and cannot verify signed auto-updates.
- **Windows DPAPI Threat Boundary**: Electron's `safeStorage` protects stored secrets at rest on disk against offline copying, but does not defend against another malicious process running under the same active Windows user session.
- **Upstream Transitive Advisories**: `bun audit` reports 11 upstream transitive advisories (including `postcss`, `@tailwindcss/typography`, `@google/genai`, `firebase`, and dev-only `firebase-tools` / `eslint` / `electron-builder`). Development tools are excluded from the packaged desktop app; runtime dependencies should be kept updated with `npm update` / `bun audit` before release.

---

## PoC Verification

All checks below were executed locally against the updated TypeScript, Next.js, and Electron codebase.

### 1. Automated Security Boundary Suite (`npm run security:test`)
- Verified `isPathWithinDirectory` rejects `..` traversal, sibling directory prefix bypass (`docs` vs `docs-evil`), UNC paths (`\\evil-server\share`), and null bytes.
- Verified `validateLocalFileForOpen` rejects executables (`.exe`), symbolic links, and files outside authorized folders while allowing regular `.pdf` documents inside an authorized folder.
- Verified `validateIpcSenderUrl` blocks foreign HTTPS and `file://` origins from invoking desktop IPC handlers.
- Verified `validateSafeExternalUrl` rejects `javascript:`, `file://`, credentialed URLs, and cloud metadata IPs (`169.254.169.254`), while allowing `https://coursera.org/...`.
- Verified `validateWorkspaceImport` and `assertNoDangerousKeys` reject `__proto__` payloads, sanitize `javascript:` URLs out of imported resources, and reset invalid theme/accent fields to safe defaults.
- Verified `verifyIntelligenceRequest` rejects missing desktop session tokens (`401`) and cross-site origins (`403`), and `consumeAiRateLimit` enforces per-minute quotas (`MINUTE_RATE_LIMIT`).
- Verified compiled `dist-electron` and `.next/static` outputs contain zero `.map` source map files.

### 2. Compilation and Static Analysis
- `npm run desktop:compile` (`tsc -p electron/tsconfig.json`) completed with exit code `0`.
- `npm run build` (`next build`, producing `.next/standalone/server.js`) and `npm run lint` (`eslint .`) both succeeded with zero errors.
