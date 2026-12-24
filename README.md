# Spark Haus — Personalized AI Desktop Workspace

Spark Haus is a personal AI workspace originally prototyped with **Next.js 15, React, Firebase, and the Google Gen AI SDK**, then packaged into a standalone **Windows desktop application** using **Electron** and **electron-builder**.

![Spark Haus Screenshot](./public/screenshot.png)
*(Replace with your actual screenshot or demo GIF once added to `public/`.)*

## Key Features & Architecture

* **Local-First Desktop Wrapper (Electron):** Runs Next.js in `output: 'standalone'` mode via a bundled local Node server spawned inside `electron/main.cjs` using `ELECTRON_RUN_AS_NODE=1`.
* **Persistent Origin (`127.0.0.1:47891`):** Locks the local server to a preferred port (`47891`, with fallback) so Chromium/Firebase IndexedDB sessions and workspace data persist across app restarts.
* **Custom `afterPack` Bundling:** Uses `scripts/copy-standalone.cjs` to recursively copy `.next/standalone` (including `node_modules`) into `resources/standalone` after `electron-builder` finishes its default filtering.
* **Clean Secret Isolation:** Audited with **Code Sentinel** prior to publishing. All credentials (`.env.local`, `firebase-applet-config.json`) and compiled binaries (`release/`) are excluded via `.gitignore`.

## Tech Stack

* **Frontend / Framework:** Next.js 15, React, TypeScript, Tailwind CSS
* **AI & Backend Services:** Google Gen AI SDK (`@google/genai`), Firebase (Firestore & Auth)
* **Desktop Runtime:** Electron, `electron-builder` (Windows NSIS installer & portable `.exe`)
* **Security & Tooling:** Custom redaction utilities (`lib/security.ts`), Firestore rules tests (`firestore.rules.test.ts`), audited via Code Sentinel CLI

## Getting Started (Local Setup)

### Prerequisites
* Node.js (v20+)
* A **Gemini API Key** from Google AI Studio
* Your own **Firebase web app config** (`firebase-applet-config.json`)

### 1. Clone & Install Dependencies
```bash
git clone [https://github.com/](https://github.com/)kartikworkofficial-dot/Spark-Haus---Your-Personalized-Workspace
cd spark-haus
npm install