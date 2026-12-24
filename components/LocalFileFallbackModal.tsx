'use client';

import React, { useEffect, useState } from 'react';
import { FolderOpen, FileText, RefreshCw, X, AlertCircle } from 'lucide-react';
import { getFileHandleRecord } from '@/lib/db';
import { MAX_LOCAL_PREVIEW_BYTES, isBlockedActiveExtension } from '@/lib/security';
import type { Resource } from '@/lib/types';
import { useWorkspace } from '@/lib/workspace-context';

interface LocalFileFallbackModalProps {
  resource: Resource | null;
  reason: string;
  onClose: () => void;
}

export function LocalFileFallbackModal({
  resource,
  reason,
  onClose,
}: LocalFileFallbackModalProps) {
  if (!resource) return null;
  return <LocalFileFallbackDialog key={resource.id} resource={resource} reason={reason} onClose={onClose} />;
}

function LocalFileFallbackDialog({
  resource,
  reason,
  onClose,
}: {
  resource: Resource;
  reason: string;
  onClose: () => void;
}) {
  const { reselectLocalHandle, notify } = useWorkspace();
  const [folderEntries, setFolderEntries] = useState<{ name: string; kind: 'file' | 'directory' }[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(resource.type === 'local-folder');

  useEffect(() => {
    if (resource.type !== 'local-folder') return;
    let cancelled = false;
    getFileHandleRecord(resource.id)
      .then(async (record) => {
        if (!record || record.kind !== 'directory') return;
        const dirHandle = record.handle as FileSystemDirectoryHandle & {
          values?: () => AsyncIterable<FileSystemHandle>;
          queryPermission?: (d: { mode: string }) => Promise<PermissionState>;
        };
        if (dirHandle.queryPermission) {
          const perm = await dirHandle.queryPermission({ mode: 'read' });
          if (perm !== 'granted') return;
        }
        if (typeof dirHandle.values === 'function') {
          const list: { name: string; kind: 'file' | 'directory' }[] = [];
          for await (const entry of dirHandle.values()) {
            list.push({ name: entry.name, kind: entry.kind });
            if (list.length >= 60) break;
          }
          list.sort((a, b) =>
            a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'directory' ? -1 : 1
          );
          if (!cancelled) setFolderEntries(list);
        }
      })
      .catch(() => {
        // Handle unavailable
      })
      .finally(() => {
        if (!cancelled) setLoadingEntries(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resource.id, resource.type]);

  const handleOpenFolderFile = async (entryName: string) => {
    try {
      if (isBlockedActiveExtension(entryName)) {
        notify(
          'error',
          `Blocked "${entryName}" for security: active scripts, HTML/SVG, and executables cannot be opened inside Spark Haus.`
        );
        return;
      }
      const record = await getFileHandleRecord(resource.id);
      if (!record || record.kind !== 'directory') return;
      const dirHandle = record.handle as FileSystemDirectoryHandle;
      const fileHandle = await dirHandle.getFileHandle(entryName);
      const file = await fileHandle.getFile();
      if (file.size > MAX_LOCAL_PREVIEW_BYTES) {
        notify('error', `"${entryName}" exceeds the 25 MB safe browser preview limit.`);
        return;
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      notify('error', `Could not open "${entryName}" directly in browser.`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {resource.title}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Local path reference: {resource.localName || 'Not yet linked'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{reason}</p>

        {resource.type === 'local-folder' && folderEntries.length > 0 && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] max-h-56 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {folderEntries.map((entry) => (
              <div
                key={entry.name}
                className="flex items-center justify-between px-3 py-2 text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {entry.kind === 'directory' ? (
                    <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                  ) : (
                    <FileText className="w-4 h-4 text-[var(--accent-cyan)] shrink-0" />
                  )}
                  <span className="truncate text-[var(--text-primary)]">{entry.name}</span>
                </div>
                {entry.kind === 'file' && (
                  <button
                    type="button"
                    onClick={() => handleOpenFolderFile(entry.name)}
                    className="text-xs font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap shrink-0 ml-2"
                  >
                    Open File
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {loadingEntries && (
          <p className="text-xs text-[var(--text-muted)]">Reading linked folder contents...</p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap shrink-0"
          >
            Close
          </button>
          <button
            type="button"
            onClick={async () => {
              const ok = await reselectLocalHandle(resource);
              if (ok) onClose();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            Select {resource.type === 'local-folder' ? 'Folder' : 'File'} Again
          </button>
        </div>
      </div>
    </div>
  );
}
