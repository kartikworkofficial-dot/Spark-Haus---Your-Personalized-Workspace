'use client';

import React, { useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  Laptop,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useOnlineStatus, usePWAInstall } from '@/hooks/use-pwa-install';
import { validateWorkspaceImport } from '@/lib/db';
import { getSparkDesktop } from '@/lib/desktop-bridge';
import { MAX_BACKUP_IMPORT_BYTES } from '@/lib/security';
import type { AccentChoice, WorkspaceExportPayload } from '@/lib/types';
import { useWorkspace } from '@/lib/workspace-context';

const ACCENT_OPTIONS: { id: AccentChoice; label: string; swatch: string }[] = [
  { id: 'cyan', label: 'Blue & Cyan', swatch: '#2E7CF6' },
  { id: 'teal', label: 'Precision Teal', swatch: '#14B8A6' },
  { id: 'indigo', label: 'Cobalt Indigo', swatch: '#5C7CFA' },
  { id: 'amber', label: 'Signal Amber', swatch: '#F59E0B' },
];

export function SettingsView() {
  const {
    activities,
    resources,
    projects,
    tasks,
    notes,
    learningPaths,
    milestones,
    studySessions,
    reviewQueue,
    knowledgeRecords,
    engineeringSpecs,
    projectIntelligence,
    technicalDecisions,
    engineeringReviews,
    settings,
    cloud,
    setTheme,
    setAccent,
    updateSettings,
    signInGoogleCloudNotes,
    signOutGoogleCloudNotes,
    syncAllNotesNow,
    exportBackup,
    importBackup,
    resetWorkspace,
    notify,
  } = useWorkspace();

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pendingImport, setPendingImport] = useState<WorkspaceExportPayload | null>(null);
  const [importError, setImportError] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleExport = async () => {
    const payload = await exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.download = `spark-haus-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    notify('success', 'Workspace backup exported to JSON.');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_BACKUP_IMPORT_BYTES) {
      setImportError('Backup file exceeds the 10 MB safety limit.');
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = validateWorkspaceImport(parsed);
      if (!result.valid || !result.payload) {
        setImportError(result.error || 'Invalid backup file.');
        return;
      }
      setPendingImport(result.payload);
    } catch {
      setImportError('Could not parse JSON file. Ensure you selected a valid Spark Haus backup.');
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <header className="space-y-1 pb-5 border-b border-[var(--border-subtle)]">
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Settings</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Personalize your Spark Haus workspace, manage cloud notes sync, and back up local data.
        </p>
      </header>

      <div className="divide-y divide-[var(--border-subtle)]">
        {/* Appearance & Workspace Layout */}
        <section className="pb-8 grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-4 space-y-1">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Appearance & Layout
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Tune contrast, accent color, and sidebar behavior for comfortable long working sessions.
            </p>
          </div>

          <div className="md:col-span-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Workspace Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                      settings.theme === 'dark'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    Dark Tech
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                      settings.theme === 'light'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    Light Tech
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Accent Palette
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAccent(opt.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                        settings.accent === opt.id
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
              <label className="flex items-center justify-between gap-4 py-3 first:pt-0 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[var(--text-primary)]">
                    Show Active Areas in Sidebar
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    List active activities directly under main navigation.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showActivitiesInSidebar}
                  onChange={(e) =>
                    updateSettings({ showActivitiesInSidebar: e.target.checked })
                  }
                  className="w-4 h-4 accent-[var(--accent-primary)] shrink-0"
                />
              </label>

              <label className="flex items-center justify-between gap-4 py-3 last:pb-0 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[var(--text-primary)]">
                    Compact Sidebar by Default
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Collapse sidebar labels into icons on desktop.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.sidebarCollapsed}
                  onChange={(e) => updateSettings({ sidebarCollapsed: e.target.checked })}
                  className="w-4 h-4 accent-[var(--accent-primary)] shrink-0"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Cloud Notes Sync (Firebase) */}
        <section className="py-8 grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-4 space-y-1">
            <div className="flex items-center gap-2">
              {cloud.user ? (
                <Cloud className="w-4 h-4 text-teal-500" />
              ) : (
                <CloudOff className="w-4 h-4 text-[var(--text-muted)]" />
              )}
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Cloud Notes Sync
              </h2>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Activities, resources, projects, and weekly tasks stay local-first in IndexedDB. Connect Google to sync notes via Firebase Firestore.
            </p>
          </div>

          <div className="md:col-span-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  {cloud.user ? cloud.user.email : 'Not connected'}
                </div>
                <div className="text-xs text-[var(--text-muted)] font-mono-num">
                  {cloud.user
                    ? `${notes.filter((n) => n.cloudSynced).length}/${notes.length} notes synced`
                    : 'Local IndexedDB storage only'}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {cloud.user ? (
                  <>
                    <button
                      type="button"
                      onClick={syncAllNotesNow}
                      disabled={!isOnline}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${cloud.syncing ? 'animate-spin' : ''}`}
                      />
                      {isOnline ? 'Sync Now' : 'Offline'}
                    </button>
                    <button
                      type="button"
                      onClick={signOutGoogleCloudNotes}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-red-500"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={signInGoogleCloudNotes}
                    disabled={!isOnline}
                    title={isOnline ? 'Sign in with Google to sync notes' : 'Cloud sign-in requires internet access; local IndexedDB works offline'}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    {isOnline ? 'Connect Google Account' : 'Offline (Local Only)'}
                  </button>
                )}
              </div>
            </div>

            {!isOnline && (
              <p className="text-xs text-amber-600 dark:text-amber-300">
                Offline mode: all local activities, courses, projects, tasks, notes, and IndexedDB storage work normally without internet.
              </p>
            )}

            {cloud.error && (
              <p className="text-xs text-red-600 dark:text-red-400">
                Sync notice: {cloud.error}
              </p>
            )}
          </div>
        </section>

        {/* Windows Desktop App (Electron / PWA) */}
        <section className="py-8 grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-4 space-y-1">
            <div className="flex items-center gap-2">
              <Laptop className="w-4 h-4 text-[var(--accent-cyan)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Desktop App
              </h2>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Run Spark Haus as a standalone Windows desktop app via Electron or browser PWA.
            </p>
          </div>

          <div className="md:col-span-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {getSparkDesktop()
                ? 'Running inside the isolated Spark Haus Electron desktop runtime (sandboxed renderer, loopback-bound local server, session-scoped API authentication).'
                : isInstalled
                ? 'Spark Haus is currently running as an installed standalone PWA application.'
                : isInstallable
                ? 'Ready to install directly onto your Windows desktop or taskbar.'
                : isIOS
                ? 'Use Safari Share → Add to Home Screen to install Spark Haus.'
                : 'Use your browser menu (Edge/Chrome → Apps → Install Spark Haus) or package the Electron Windows build via npm run desktop:build.'}
            </p>

            {!getSparkDesktop() && !isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 shrink-0 self-start sm:self-auto"
              >
                <Download className="w-3.5 h-3.5" />
                Install App
              </button>
            )}
          </div>
        </section>

        {/* Data Backup & Restore */}
        <section className="pt-8 grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-4 space-y-1">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Backup & Data Reset
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Export your complete local workspace to JSON, restore from a backup file, or clear stored browser data.
            </p>
          </div>

          <div className="md:col-span-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="text-xs text-[var(--text-muted)] font-mono-num leading-relaxed">
              Stored locally: {activities.length} activities · {resources.length} resources ·{' '}
              {projects.length} projects · {tasks.length} tasks · {notes.length} notes ·{' '}
              {learningPaths.length} learning paths · {milestones.length} milestones ·{' '}
              {studySessions.length} sessions · {reviewQueue.length} review items ·{' '}
              {knowledgeRecords.length} concepts · {engineeringSpecs.length} specs ·{' '}
              {projectIntelligence.length} project dossiers · {technicalDecisions.length} decisions ·{' '}
              {engineeringReviews.length} engineering reviews
            </div>

            {importError && (
              <p className="text-sm text-red-600 dark:text-red-400">{importError}</p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
              >
                <Download className="w-3.5 h-3.5" />
                Export Workspace JSON
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <Upload className="w-3.5 h-3.5" />
                Import Backup JSON
              </button>

              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 sm:ml-auto"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Workspace Data
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Import Confirmation Modal */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Confirm Workspace Import
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Validated Spark Haus backup exported on{' '}
              <span className="font-mono-num">
                {new Date(pendingImport.exportedAt).toLocaleString()}
              </span>
              :
            </p>
            <ul className="text-xs font-mono-num text-[var(--text-muted)] space-y-1 bg-[var(--bg-canvas)] p-3 rounded-lg border border-[var(--border-subtle)]">
              <li>{pendingImport.activities.length} activities</li>
              <li>{pendingImport.resources.length} courses / resources</li>
              <li>{pendingImport.projects.length} projects</li>
              <li>{pendingImport.tasks.length} tasks</li>
              <li>{pendingImport.notes.length} notes</li>
              <li>{(pendingImport.learningPaths ?? []).length} learning paths</li>
              <li>{(pendingImport.milestones ?? []).length} project milestones</li>
              <li>{(pendingImport.studySessions ?? []).length} study sessions</li>
              <li>{(pendingImport.reviewQueue ?? []).length} review queue items</li>
              <li>{(pendingImport.knowledgeRecords ?? []).length} knowledge records</li>
              <li>{(pendingImport.engineeringSpecs ?? []).length} engineering specs</li>
              <li>{(pendingImport.projectIntelligence ?? []).length} project dossiers</li>
              <li>{(pendingImport.technicalDecisions ?? []).length} technical decisions</li>
              <li>{(pendingImport.engineeringReviews ?? []).length} engineering reviews</li>
            </ul>
            <p className="text-xs text-[var(--text-muted)]">
              Choose whether to replace your current workspace or merge these records with your existing data.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await importBackup(pendingImport, 'merge');
                  setPendingImport(null);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]"
              >
                Merge with Existing
              </button>
              <button
                type="button"
                onClick={async () => {
                  await importBackup(pendingImport, 'replace');
                  setPendingImport(null);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
              >
                Replace Workspace
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear All Local Workspace Data"
        description="This permanently removes all activities, courses, resources, projects, tasks, notes, and history stored in this browser's IndexedDB. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Clear Everything"
        onConfirm={async () => {
          await resetWorkspace();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
