'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  ExternalLink,
  FileText,
  FolderKanban,
  Layers,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type { RecentEntry, Resource } from '@/lib/types';
import {
  formatReadableDate,
  formatRelativeTime,
  toLocalDateKey,
} from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

function RecentItemIcon({ type }: { type: RecentEntry['itemType'] }) {
  switch (type) {
    case 'activity':
      return <Layers className="w-4 h-4 text-[var(--accent-primary)]" />;
    case 'project':
      return <FolderKanban className="w-4 h-4 text-[var(--accent-secondary)]" />;
    case 'note':
      return <FileText className="w-4 h-4 text-[var(--accent-cyan)]" />;
    default:
      return <BookOpen className="w-4 h-4 text-amber-500" />;
  }
}

export function RecentView({
  onLocalFallback,
}: {
  onLocalFallback: (resource: Resource, reason: string) => void;
}) {
  const {
    recentEntries,
    resources,
    navigate,
    openResource,
    clearRecentHistory,
  } = useWorkspace();
  const [confirmClear, setConfirmClear] = useState(false);

  const groupedEntries = useMemo(() => {
    const now = new Date();
    const todayKey = toLocalDateKey(now);
    const weekAgoDate = new Date(now);
    weekAgoDate.setDate(now.getDate() - 7);
    const weekAgoKey = toLocalDateKey(weekAgoDate);

    const today: RecentEntry[] = [];
    const thisWeek: RecentEntry[] = [];
    const earlier: RecentEntry[] = [];

    recentEntries.forEach((entry) => {
      const openedDate = new Date(entry.openedAt);
      const key = Number.isNaN(openedDate.getTime()) ? '' : toLocalDateKey(openedDate);
      if (key === todayKey) {
        today.push(entry);
      } else if (key >= weekAgoKey) {
        thisWeek.push(entry);
      } else {
        earlier.push(entry);
      }
    });

    const groups: { label: string; entries: RecentEntry[] }[] = [];
    if (today.length > 0) groups.push({ label: 'Today', entries: today });
    if (thisWeek.length > 0) groups.push({ label: 'Past 7 Days', entries: thisWeek });
    if (earlier.length > 0) groups.push({ label: 'Earlier', entries: earlier });
    return groups;
  }, [recentEntries]);

  const handleReopen = (entry: RecentEntry) => {
    if (entry.itemType === 'resource') {
      const res = resources.find((r) => r.id === entry.itemId);
      if (res) {
        openResource(res, onLocalFallback);
        return;
      }
    }
    if (entry.itemType === 'project' && entry.activityId) {
      navigate('project', {
        activityId: entry.activityId,
        projectId: entry.itemId,
      });
      return;
    }
    if (entry.itemType === 'note') {
      navigate('notes', { noteId: entry.itemId });
      return;
    }
    if (entry.activityId) {
      navigate('activity', { activityId: entry.activityId });
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
            Recently Opened
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Persistent history of resources, courses, activities, projects, and notes
            {recentEntries.length > 0 && (
              <span className="font-mono-num"> · {recentEntries.length} items</span>
            )}
            .
          </p>
        </div>

        {recentEntries.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-red-500 hover:border-red-500/40 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear History
          </button>
        )}
      </header>

      {recentEntries.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-2">
          <Clock className="w-7 h-7 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm text-[var(--text-muted)]">
            No recently opened items recorded yet.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedEntries.map((group) => (
            <section key={group.label} className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {group.label}
              </h2>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
                {group.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-md bg-[var(--bg-surface-elevated)] flex items-center justify-center shrink-0 mt-0.5">
                        <RecentItemIcon type={entry.itemType} />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {entry.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                          <span className="capitalize">{entry.itemType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.subtitle}</span>
                          {entry.activityName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[var(--text-secondary)]">
                                {entry.activityName}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">
                            {formatRelativeTime(entry.openedAt)} ({formatReadableDate(entry.openedAt)})
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pl-11 sm:pl-0">
                      {entry.activityId && entry.itemType !== 'activity' && (
                        <button
                          type="button"
                          onClick={() => navigate('activity', { activityId: entry.activityId })}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
                        >
                          View Activity
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleReopen(entry)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:opacity-90"
                      >
                        Reopen
                        {entry.url && <ExternalLink className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear Recently Opened History"
        description="Remove all entries from your Recently Opened log? Your activities, courses, projects, and notes will not be affected."
        confirmLabel="Clear History"
        onConfirm={async () => {
          await clearRecentHistory();
          setConfirmClear(false);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
