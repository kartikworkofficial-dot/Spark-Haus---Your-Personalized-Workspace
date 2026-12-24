'use client';

import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ActionMenu } from '@/components/ActionMenu';
import { ActivityIcon } from '@/components/ActivityIcon';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type { Activity, ActivityStatus } from '@/lib/types';
import {
  ACTIVITY_COLOR_STYLES,
  ACTIVITY_STATUS_META,
  formatRelativeTime,
} from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

export function ActivitiesView() {
  const {
    activities,
    resources,
    projects,
    openModal,
    navigate,
    updateActivity,
    reorderActivity,
    deleteActivity,
    computeActivityProgress,
    recordRecent,
  } = useWorkspace();

  const [statusFilter, setStatusFilter] = useState<'all' | ActivityStatus>('all');
  const [searchText, setSearchText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Activity | null>(null);

  const counts = useMemo(() => {
    const map: Record<'all' | ActivityStatus, number> = {
      all: activities.length,
      active: 0,
      paused: 0,
      completed: 0,
      archived: 0,
    };
    for (const a of activities) {
      map[a.status] += 1;
    }
    return map;
  }, [activities]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return activities.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (q && !`${a.name} ${a.description} ${a.nextAction}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [activities, statusFilter, searchText]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">My Activities</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Organize your learning tracks, engineering domains, and personal focus areas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal({ type: 'activity' })}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          New Activity
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto">
          {(['all', 'active', 'paused', 'completed', 'archived'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {st === 'all' ? 'All' : ACTIVITY_STATUS_META[st].label}{' '}
              <span className="font-mono-num opacity-70">({counts[st]})</span>
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Filter activities..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-9 pr-3 py-1.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
          <p className="text-sm text-[var(--text-muted)]">
            {activities.length === 0
              ? 'No activities created yet. Create your first activity to begin organizing courses and projects.'
              : 'No activities match the current filter.'}
          </p>
          {activities.length === 0 && (
            <button
              type="button"
              onClick={() => openModal({ type: 'activity' })}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white"
            >
              <Plus className="w-4 h-4" />
              Create First Activity
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((act, idx) => {
            const style = ACTIVITY_COLOR_STYLES[act.color];
            const statusMeta = ACTIVITY_STATUS_META[act.status];
            const progress = computeActivityProgress(act);
            const resCount = resources.filter((r) => r.activityId === act.id).length;
            const projCount = projects.filter((p) => p.activityId === act.id).length;

            return (
              <div
                key={act.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4 hover:border-[var(--border-strong)] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        await recordRecent({
                          itemType: 'activity',
                          itemId: act.id,
                          title: act.name,
                          subtitle: 'Activity',
                          activityId: act.id,
                          activityName: act.name,
                        });
                        navigate('activity', { activityId: act.id });
                      }}
                      className="flex items-start gap-3 text-left min-w-0 flex-1 group"
                    >
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${style.bg} ${style.text}`}
                      >
                        <ActivityIcon icon={act.icon} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] truncate transition-colors">
                          {act.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)] mt-0.5">
                          <span className={statusMeta.colorClass}>{statusMeta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{resCount} resources</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{projCount} projects</span>
                          <span aria-hidden="true">·</span>
                          <span>Opened {formatRelativeTime(act.lastAccessedAt)}</span>
                        </div>
                      </div>
                    </button>

                    <ActionMenu
                      ariaLabel={`Actions for ${act.name}`}
                      items={[
                        {
                          label: 'Edit activity',
                          icon: <Edit3 className="w-3.5 h-3.5" />,
                          onClick: () => openModal({ type: 'activity', editId: act.id }),
                        },
                        {
                          label: 'Move up',
                          icon: <ArrowUp className="w-3.5 h-3.5" />,
                          disabled: idx === 0,
                          onClick: () => reorderActivity(act.id, 'up'),
                        },
                        {
                          label: 'Move down',
                          icon: <ArrowDown className="w-3.5 h-3.5" />,
                          disabled: idx === filtered.length - 1,
                          onClick: () => reorderActivity(act.id, 'down'),
                        },
                        {
                          label: act.status === 'archived' ? 'Restore to active' : 'Archive',
                          icon: <Archive className="w-3.5 h-3.5" />,
                          separatorBefore: true,
                          onClick: () =>
                            updateActivity(act.id, {
                              status: act.status === 'archived' ? 'active' : 'archived',
                            }),
                        },
                        {
                          label: 'Delete activity',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          danger: true,
                          onClick: () => setDeleteTarget(act),
                        },
                      ]}
                    />
                  </div>

                  {act.description && (
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                      {act.description}
                    </p>
                  )}

                  {act.nextAction && (
                    <p className="text-xs text-[var(--text-muted)]">
                      Next action:{' '}
                      <span className="text-[var(--text-primary)]">{act.nextAction}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-muted)]">Overall progress</span>
                    <span className="font-mono-num text-[var(--text-primary)]">{progress}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${style.bar}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Activity"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}" and all linked courses, resources, projects, and tasks?`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteActivity(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
