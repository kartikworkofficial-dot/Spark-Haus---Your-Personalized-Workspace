'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  BookOpen,
  Calendar,
  Check,
  Circle,
  Edit3,
  ExternalLink,
  FileText,
  FolderOpen,
  GitBranch,
  Plus,
  Trash2,
} from 'lucide-react';
import { ActionMenu } from '@/components/ActionMenu';
import type { Resource, ReviewQueueItem } from '@/lib/types';
import {
  formatReadableDate,
  formatRelativeTime,
  toLocalDateKey,
} from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

export function ReviewQueueView({
  onLocalFallback,
}: {
  onLocalFallback: (resource: Resource, reason: string) => void;
}) {
  const {
    reviewQueue,
    notes,
    resources,
    learningPaths,
    activities,
    openModal,
    toggleReviewItemReviewed,
    removeFromReviewQueue,
    openResource,
    navigate,
  } = useWorkspace();

  const [tab, setTab] = useState<'pending' | 'reviewed'>('pending');
  const todayKey = toLocalDateKey();

  const pendingItems = useMemo(() => {
    return reviewQueue
      .filter((r) => !r.reviewed)
      .sort((a, b) => {
        if (a.reviewDate && b.reviewDate) return a.reviewDate.localeCompare(b.reviewDate);
        if (a.reviewDate) return -1;
        if (b.reviewDate) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [reviewQueue]);

  const reviewedItems = useMemo(() => {
    return reviewQueue
      .filter((r) => r.reviewed)
      .sort((a, b) => (b.reviewedAt ?? b.updatedAt).localeCompare(a.reviewedAt ?? a.updatedAt));
  }, [reviewQueue]);

  const visibleItems = tab === 'pending' ? pendingItems : reviewedItems;

  const resolveItem = (item: ReviewQueueItem) => {
    if (item.targetType === 'note') {
      const note = item.noteId ? notes.find((n) => n.id === item.noteId) : undefined;
      if (!note) {
        return {
          title: 'Original note removed',
          meta: 'Note',
          missing: true,
        };
      }
      const act = note.activityId ? activities.find((a) => a.id === note.activityId) : undefined;
      return {
        title: note.title,
        meta: `Note${act ? ` · ${act.name}` : ' · Workspace'}`,
        missing: false,
        onOpen: () => navigate('notes', { noteId: note.id }),
      };
    }

    if (item.targetType === 'resource') {
      const res = item.resourceId ? resources.find((r) => r.id === item.resourceId) : undefined;
      if (!res) {
        return {
          title: 'Original resource removed',
          meta: 'Resource',
          missing: true,
        };
      }
      const act = activities.find((a) => a.id === res.activityId);
      const isLocal = res.type === 'local-file' || res.type === 'local-folder';
      return {
        title: res.title,
        meta: `${res.platform}${act ? ` · ${act.name}` : ''}`,
        missing: false,
        isExternal: Boolean(res.url),
        isLocal,
        onOpen: () => {
          if (res.url || isLocal) {
            openResource(res, onLocalFallback);
          } else {
            navigate('activity', { activityId: res.activityId });
          }
        },
      };
    }

    const path = item.learningPathId
      ? learningPaths.find((lp) => lp.id === item.learningPathId)
      : undefined;
    const step =
      path && item.learningStepId
        ? path.steps.find((s) => s.id === item.learningStepId)
        : undefined;
    if (!path || !step) {
      return {
        title: 'Original learning-path step removed',
        meta: 'Path Step',
        missing: true,
      };
    }
    return {
      title: step.title,
      meta: `Path: ${path.title}`,
      missing: false,
      onOpen: () => navigate('paths'),
    };
  };

  const renderTypeIcon = (type: ReviewQueueItem['targetType']) => {
    switch (type) {
      case 'note':
        return <FileText className="w-4 h-4 text-[var(--accent-primary)]" />;
      case 'resource':
        return <BookOpen className="w-4 h-4 text-[var(--accent-cyan)]" />;
      case 'path-step':
        return <GitBranch className="w-4 h-4 text-[var(--accent-secondary)]" />;
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
            Review Queue
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            A lightweight list of existing notes, resources, and learning-path steps you want to revisit later.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => setTab('pending')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                tab === 'pending'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              To Review <span className="font-mono-num opacity-75">({pendingItems.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('reviewed')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                tab === 'reviewed'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Reviewed <span className="font-mono-num opacity-75">({reviewedItems.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => openModal({ type: 'review' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Item
          </button>
        </div>
      </header>

      {visibleItems.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
          <BookmarkCheck className="w-7 h-7 text-[var(--text-muted)] mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {tab === 'pending' ? 'Nothing waiting for review' : 'No reviewed items yet'}
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
              {tab === 'pending'
                ? 'Queue any note, course, resource, or learning-path step you want to revisit later without duplicating it.'
                : 'Items you mark as reviewed will be listed here so you can requeue or clear them anytime.'}
            </p>
          </div>
          {tab === 'pending' && (
            <button
              type="button"
              onClick={() => openModal({ type: 'review' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Item to Review
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
          {visibleItems.map((item) => {
            const resolved = resolveItem(item);
            const isDue = Boolean(
              !item.reviewed && item.reviewDate && item.reviewDate <= todayKey
            );

            return (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleReviewItemReviewed(item.id)}
                    aria-label={item.reviewed ? 'Move back to review queue' : 'Mark as reviewed'}
                    className="mt-1 text-[var(--text-muted)] hover:text-[var(--accent-secondary)] shrink-0"
                  >
                    {item.reviewed ? (
                      <Check className="w-4 h-4 text-[var(--accent-secondary)]" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>

                  <div className="w-8 h-8 rounded-md bg-[var(--bg-surface-elevated)] flex items-center justify-center shrink-0 mt-0.5">
                    {renderTypeIcon(item.targetType)}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div
                      className={`text-sm font-semibold truncate ${
                        resolved.missing
                          ? 'text-amber-600 dark:text-amber-400'
                          : item.reviewed
                          ? 'line-through text-[var(--text-muted)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {resolved.title}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                      <span>{resolved.meta}</span>
                      {item.reviewDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`inline-flex items-center gap-1 font-mono-num ${
                              isDue
                                ? 'text-amber-600 dark:text-amber-400 font-medium'
                                : ''
                            }`}
                          >
                            <Calendar className="w-3 h-3" />
                            {formatReadableDate(item.reviewDate) || item.reviewDate}
                          </span>
                        </>
                      )}
                      {item.reviewed && item.reviewedAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Reviewed {formatRelativeTime(item.reviewedAt)}</span>
                        </>
                      )}
                    </div>

                    {item.reason && (
                      <p className="text-xs text-[var(--text-secondary)] pt-0.5">
                        {item.reason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-11 sm:pl-0">
                  {resolved.onOpen && (
                    <button
                      type="button"
                      onClick={resolved.onOpen}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:opacity-90 whitespace-nowrap"
                    >
                      {resolved.isLocal ? (
                        <>
                          <FolderOpen className="w-3.5 h-3.5" />
                          Open Local
                        </>
                      ) : resolved.isExternal ? (
                        <>
                          Open External
                          <ExternalLink className="w-3 h-3" />
                        </>
                      ) : (
                        <>
                          Open Original
                          <ArrowRight className="w-3 h-3" />
                        </>
                      )}
                    </button>
                  )}

                  <ActionMenu
                    ariaLabel={`Actions for ${resolved.title}`}
                    items={[
                      {
                        label: item.reviewed ? 'Mark for review again' : 'Mark reviewed',
                        icon: <Check className="w-3.5 h-3.5" />,
                        onClick: () => toggleReviewItemReviewed(item.id),
                      },
                      {
                        label: 'Edit review date / note',
                        icon: <Edit3 className="w-3.5 h-3.5" />,
                        onClick: () => openModal({ type: 'review', editId: item.id }),
                      },
                      {
                        label: 'Remove from queue',
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        danger: true,
                        separatorBefore: true,
                        onClick: () => removeFromReviewQueue(item.id),
                      },
                    ]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
