'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Cloud,
  CloudOff,
  ExternalLink,
  Eye,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { NOTE_LIMITS, type Note, type NoteTargetType } from '@/lib/types';
import { formatRelativeTime, openSafeExternalUrl } from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

function renderFormattedMarkdown(content: string): React.ReactNode {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    elements.push(
      <ul
        key={`${keyPrefix}_ul`}
        className="list-disc pl-5 space-y-1.5 my-2.5 text-sm text-[var(--text-secondary)]"
      >
        {listItems.map((item, i) => (
          <li key={i} className="leading-relaxed">
            {renderInlineLinks(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      listItems.push(trimmed.slice(2));
      return;
    }
    flushList(`line_${idx}`);

    if (trimmed.startsWith('### ')) {
      elements.push(
        <h4 key={idx} className="text-sm font-semibold text-[var(--text-primary)] mt-5 mb-1.5">
          {trimmed.slice(4)}
        </h4>
      );
    } else if (trimmed.startsWith('## ')) {
      elements.push(
        <h3 key={idx} className="text-base font-semibold text-[var(--text-primary)] mt-5 mb-2">
          {trimmed.slice(3)}
        </h3>
      );
    } else if (trimmed.startsWith('# ')) {
      elements.push(
        <h2 key={idx} className="text-xl font-semibold text-[var(--text-primary)] mt-5 mb-2.5">
          {trimmed.slice(2)}
        </h2>
      );
    } else if (!trimmed) {
      elements.push(<div key={idx} className="h-2.5" />);
    } else {
      elements.push(
        <p key={idx} className="text-sm text-[var(--text-secondary)] leading-relaxed">
          {renderInlineLinks(line)}
        </p>
      );
    }
  });

  flushList('end');
  return elements;
}

function renderInlineLinks(text: string): React.ReactNode[] {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, idx) => {
    const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!match) return <React.Fragment key={idx}>{part}</React.Fragment>;
    const [, label, href] = match;
    return (
      <button
        key={idx}
        type="button"
        onClick={() => openSafeExternalUrl(href)}
        className="inline-flex items-center gap-1 text-[var(--accent-cyan)] underline hover:opacity-80"
      >
        <span>{label}</span>
        <ExternalLink className="w-3 h-3 inline" />
      </button>
    );
  });
}

export function NotesView() {
  const {
    notes,
    activities,
    projects,
    resources,
    selectedNoteId,
    cloud,
    openModal,
    deleteNote,
    signInGoogleCloudNotes,
    syncAllNotesNow,
  } = useWorkspace();

  const [manualSelectedId, setManualSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTarget, setFilterTarget] = useState<'all' | NoteTargetType>('all');
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);

  const resolvedNoteId = manualSelectedId ?? selectedNoteId ?? notes[0]?.id ?? null;
  const activeNote = useMemo(
    () => notes.find((n) => n.id === resolvedNoteId) ?? notes[0] ?? null,
    [notes, resolvedNoteId]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (filterTarget !== 'all' && n.targetType !== filterTarget) return false;
      if (q && !`${n.title} ${n.content}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [notes, filterTarget, searchQuery]);

  const getAssociationLabel = (note: Note) => {
    if (note.targetType === 'workspace') return 'Workspace';
    if (note.projectId) {
      const p = projects.find((x) => x.id === note.projectId);
      if (p) return `Project: ${p.name}`;
    }
    if (note.resourceId) {
      const r = resources.find((x) => x.id === note.resourceId);
      if (r) return `Resource: ${r.title}`;
    }
    if (note.activityId) {
      const a = activities.find((x) => x.id === note.activityId);
      if (a) return `Activity: ${a.name}`;
    }
    return note.targetType;
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Notes</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Working notes stored locally in IndexedDB with optional Google Cloud sync
            {notes.length > 0 && (
              <span className="font-mono-num"> · {notes.length} total</span>
            )}
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cloud.user ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-teal-500/30 bg-teal-500/10 text-xs text-teal-700 dark:text-teal-300">
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              <span>Synced ({cloud.user.email})</span>
              <button
                type="button"
                onClick={syncAllNotesNow}
                aria-label="Sync notes now"
                className="p-0.5 hover:opacity-80"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cloud.syncing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={signInGoogleCloudNotes}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <CloudOff className="w-3.5 h-3.5" />
              Connect Cloud Sync
            </button>
          )}

          <button
            type="button"
            onClick={() => openModal({ type: 'note' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            New Note
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[560px]">
        {/* Left: Notes List */}
        <div className="lg:col-span-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col overflow-hidden">
          <div className="p-3.5 border-b border-[var(--border-subtle)] space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(['all', 'workspace', 'activity', 'project', 'course', 'resource'] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterTarget(t)}
                    className={`px-2 py-1 rounded-md text-xs capitalize whitespace-nowrap shrink-0 transition-colors ${
                      filterTarget === t
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)] font-medium'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {t}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {filteredNotes.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                {notes.length === 0 ? 'No notes created yet.' : 'No matching notes.'}
              </div>
            ) : (
              filteredNotes.map((n) => {
                const isSelected = activeNote?.id === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setManualSelectedId(n.id)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-soft)]'
                        : 'hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-medium truncate ${
                          isSelected
                            ? 'text-[var(--accent-primary)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {n.title}
                      </span>
                      {n.cloudSynced && (
                        <Cloud
                          className="w-3 h-3 text-teal-500 shrink-0"
                          aria-label="Synced to cloud"
                        />
                      )}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                      {getAssociationLabel(n)} ·{' '}
                      <span className="font-mono-num">{formatRelativeTime(n.updatedAt)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Editor */}
        <div className="lg:col-span-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col overflow-hidden">
          {!activeNote ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
              <FileText className="w-7 h-7 text-[var(--text-muted)]" />
              <p className="text-sm text-[var(--text-muted)]">
                Select a note on the left or create a new working note.
              </p>
              <button
                type="button"
                onClick={() => openModal({ type: 'note' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Note
              </button>
            </div>
          ) : (
            <NoteEditorPanel
              key={activeNote.id}
              note={activeNote}
              onRequestDelete={() => setDeleteTarget(activeNote)}
            />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Note"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}" from this device${cloud.user ? ' and cloud storage' : ''}?`
            : ''
        }
        confirmLabel="Delete Note"
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteNote(deleteTarget.id);
            setManualSelectedId(null);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function NoteEditorPanel({
  note,
  onRequestDelete,
}: {
  note: Note;
  onRequestDelete: () => void;
}) {
  const { activities, projects, resources, updateNote, openModal } = useWorkspace();

  const [previewMode, setPreviewMode] = useState(false);
  const [draftTitle, setDraftTitle] = useState(note.title);
  const [draftContent, setDraftContent] = useState(note.content);
  const [draftTargetType, setDraftTargetType] = useState<NoteTargetType>(note.targetType);
  const [draftActivityId, setDraftActivityId] = useState(note.activityId ?? '');
  const [draftProjectId, setDraftProjectId] = useState(note.projectId ?? '');
  const [draftResourceId, setDraftResourceId] = useState(note.resourceId ?? '');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleAutoSave = (patch: Partial<Note>) => {
    setSaveState('saving');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    const noteId = note.id;
    saveTimerRef.current = setTimeout(async () => {
      await updateNote(noteId, patch);
      setSaveState('saved');
    }, 350);
  };

  return (
    <>
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <input
            type="text"
            maxLength={NOTE_LIMITS.TITLE_MAX_LENGTH}
            value={draftTitle}
            onChange={(e) => {
              const v = e.target.value;
              setDraftTitle(v);
              scheduleAutoSave({ title: v.trim() || 'Untitled Note' });
            }}
            placeholder="Note title"
            className="flex-1 text-lg font-semibold bg-transparent text-[var(--text-primary)] focus:outline-none"
          />

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-[var(--text-muted)]">
              {saveState === 'saving'
                ? 'Saving...'
                : note.cloudSynced
                ? 'Saved & Synced'
                : 'Saved locally'}
            </span>

            <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
              <button
                type="button"
                onClick={() => setPreviewMode(false)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  !previewMode
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Pencil className="w-3 h-3" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode(true)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  previewMode
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Eye className="w-3 h-3" />
                Preview
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                openModal({
                  type: 'review',
                  defaultReviewTargetType: 'note',
                  defaultNoteId: note.id,
                })
              }
              title="Add this note to Review Queue"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Review later</span>
            </button>

            <button
              type="button"
              onClick={onRequestDelete}
              aria-label="Delete note"
              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-red-500 hover:bg-[var(--bg-surface-hover)] transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">Linked to:</span>
          <select
            aria-label="Note target type"
            value={draftTargetType}
            onChange={(e) => {
              const next = e.target.value as NoteTargetType;
              setDraftTargetType(next);
              scheduleAutoSave({
                targetType: next,
                activityId: next === 'workspace' ? undefined : draftActivityId || undefined,
                projectId: next === 'project' ? draftProjectId || undefined : undefined,
                resourceId:
                  next === 'course' || next === 'resource'
                    ? draftResourceId || undefined
                    : undefined,
              });
            }}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[var(--text-secondary)]"
          >
            <option value="workspace">Workspace</option>
            <option value="activity">Activity</option>
            <option value="project">Project</option>
            <option value="course">Course</option>
            <option value="resource">Resource</option>
          </select>

          {draftTargetType === 'activity' && (
            <select
              aria-label="Linked activity"
              value={draftActivityId}
              onChange={(e) => {
                setDraftActivityId(e.target.value);
                scheduleAutoSave({ activityId: e.target.value || undefined });
              }}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[var(--text-secondary)]"
            >
              <option value="">Select activity...</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}

          {draftTargetType === 'project' && (
            <select
              aria-label="Linked project"
              value={draftProjectId}
              onChange={(e) => {
                const p = projects.find((x) => x.id === e.target.value);
                setDraftProjectId(e.target.value);
                if (p) setDraftActivityId(p.activityId);
                scheduleAutoSave({
                  projectId: e.target.value || undefined,
                  activityId: p?.activityId,
                });
              }}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[var(--text-secondary)]"
            >
              <option value="">Select project...</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {(draftTargetType === 'course' || draftTargetType === 'resource') && (
            <select
              aria-label="Linked resource"
              value={draftResourceId}
              onChange={(e) => {
                const r = resources.find((x) => x.id === e.target.value);
                setDraftResourceId(e.target.value);
                if (r) setDraftActivityId(r.activityId);
                scheduleAutoSave({
                  resourceId: e.target.value || undefined,
                  activityId: r?.activityId,
                });
              }}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[var(--text-secondary)]"
            >
              <option value="">Select resource...</option>
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          )}

          <span className="text-[var(--text-muted)] ml-auto font-mono-num">
            Updated {formatRelativeTime(note.updatedAt)}
          </span>
        </div>
      </div>

      {previewMode ? (
        <div className="flex-1 px-6 py-5 overflow-y-auto">
          <div className="max-w-3xl">
            {draftContent.trim() ? (
              renderFormattedMarkdown(draftContent)
            ) : (
              <p className="text-sm text-[var(--text-muted)]">Note is empty.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden px-6 py-5">
          <textarea
            value={draftContent}
            maxLength={NOTE_LIMITS.CONTENT_MAX_LENGTH}
            onChange={(e) => {
              const v = e.target.value;
              setDraftContent(v);
              scheduleAutoSave({ content: v });
            }}
            placeholder="Write working notes here. Supports # Headings, - Lists, and [Links](https://...)."
            className="flex-1 w-full max-w-3xl bg-transparent text-sm text-[var(--text-primary)] leading-relaxed resize-none focus:outline-none"
          />
        </div>
      )}
    </>
  );
}
