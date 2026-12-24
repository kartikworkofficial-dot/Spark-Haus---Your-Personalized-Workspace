'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight, Edit3, ExternalLink, Pin, Play } from 'lucide-react';
import { ActionMenu } from '@/components/ActionMenu';
import { ActivityIcon } from '@/components/ActivityIcon';
import type { Resource } from '@/lib/types';
import {
  ACTIVITY_COLOR_STYLES,
  ACTIVITY_STATUS_META,
  formatRelativeTime,
} from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

export function ContinueWorkingView({
  onLocalFallback,
}: {
  onLocalFallback: (resource: Resource, reason: string) => void;
}) {
  const {
    activities,
    projects,
    resources,
    settings,
    navigate,
    openModal,
    updateActivity,
    updateProject,
    computeActivityProgress,
    computeProjectProgress,
    openResource,
    setFocusTarget,
    recordRecent,
    notify,
  } = useWorkspace();

  const [kindFilter, setKindFilter] = useState<'all' | 'activity' | 'project'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftNextAction, setDraftNextAction] = useState('');

  const continuityItems = useMemo(() => {
    const activeActs = activities
      .filter((a) => a.status === 'active' || a.status === 'paused')
      .map((a) => {
        const res = [...resources]
          .filter((r) => r.activityId === a.id && (r.url || r.type.startsWith('local')))
          .sort((x, y) => (y.lastAccessedAt ?? '').localeCompare(x.lastAccessedAt ?? ''))[0];
        return {
          kind: 'activity' as const,
          id: a.id,
          activityId: a.id,
          title: a.name,
          status: a.status,
          subtitle: ACTIVITY_STATUS_META[a.status].label,
          nextAction: a.nextAction,
          sessionNote: a.sessionNote,
          progress: computeActivityProgress(a),
          lastAccessedAt: a.lastAccessedAt,
          color: a.color,
          icon: a.icon,
          resumeResource: res,
        };
      });

    const activeProjs = projects
      .filter((p) => p.status === 'active' || p.status === 'paused')
      .map((p) => {
        const parent = activities.find((a) => a.id === p.activityId);
        const res = [...resources]
          .filter((r) => r.projectId === p.id && (r.url || r.type.startsWith('local')))
          .sort((x, y) => (y.lastAccessedAt ?? '').localeCompare(x.lastAccessedAt ?? ''))[0];
        return {
          kind: 'project' as const,
          id: p.id,
          activityId: p.activityId,
          title: p.name,
          status: p.status,
          subtitle: `${parent?.name ?? 'Activity'} · ${ACTIVITY_STATUS_META[p.status].label}`,
          nextAction: p.nextAction,
          sessionNote: p.sessionNote,
          progress: computeProjectProgress(p),
          lastAccessedAt: p.lastAccessedAt,
          color: parent?.color ?? ('teal' as const),
          icon: parent?.icon ?? ('layers' as const),
          resumeResource: res,
        };
      });

    return [...activeActs, ...activeProjs].sort((a, b) =>
      b.lastAccessedAt.localeCompare(a.lastAccessedAt)
    );
  }, [activities, projects, resources, computeActivityProgress, computeProjectProgress]);

  const filteredItems = useMemo(() => {
    if (kindFilter === 'all') return continuityItems;
    return continuityItems.filter((item) => item.kind === kindFilter);
  }, [continuityItems, kindFilter]);

  const activeCount = continuityItems.filter((i) => i.status === 'active').length;
  const pausedCount = continuityItems.filter((i) => i.status === 'paused').length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
            Continue Working
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Resume active or paused work streams with your saved next actions and resources.
            {continuityItems.length > 0 && (
              <span className="font-mono-num">
                {' '}
                · {activeCount} active · {pausedCount} paused
              </span>
            )}
          </p>
        </div>

        {continuityItems.length > 0 && (
          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 self-start sm:self-auto">
            {(['all', 'activity', 'project'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setKindFilter(tab)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  kindFilter === tab
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab === 'all' ? 'All' : tab === 'activity' ? 'Activities' : 'Projects'}
              </button>
            ))}
          </div>
        )}
      </header>

      {filteredItems.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-2">
          <p className="text-sm text-[var(--text-muted)]">
            {continuityItems.length === 0
              ? 'No active or paused activities yet. Create an activity to track continuity here.'
              : 'No matching active or paused items in this filter.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {filteredItems.map((item) => {
            const style = ACTIVITY_COLOR_STYLES[item.color];
            const isPinned =
              settings.focusTarget?.type === item.kind && settings.focusTarget.id === item.id;
            const isEditing = editingId === `${item.kind}:${item.id}`;

            const saveInlineNextAction = async () => {
              if (item.kind === 'project') {
                await updateProject(item.id, { nextAction: draftNextAction.trim() });
              } else {
                await updateActivity(item.id, { nextAction: draftNextAction.trim() });
              }
              setEditingId(null);
              notify('success', 'Next action saved.');
            };

            return (
              <div
                key={`${item.kind}_${item.id}`}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${style.bg} ${style.text}`}
                  >
                    <ActivityIcon icon={item.icon} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                      {isPinned && (
                        <>
                          <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                            <Pin className="w-3 h-3" />
                            Primary Focus
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{item.kind === 'project' ? 'Project' : 'Activity'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.subtitle}</span>
                      <span aria-hidden="true">·</span>
                      <span>Accessed {formatRelativeTime(item.lastAccessedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-[var(--text-secondary)]">
                        {item.progress}%
                      </span>
                    </div>

                    <h2 className="text-base font-semibold text-[var(--text-primary)] truncate">
                      {item.title}
                    </h2>

                    {isEditing ? (
                      <div className="flex flex-wrap items-center gap-2 max-w-xl pt-1">
                        <input
                          type="text"
                          value={draftNextAction}
                          onChange={(e) => setDraftNextAction(e.target.value)}
                          placeholder="Define your concrete next action..."
                          className="flex-1 min-w-[200px] rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:outline-none"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveInlineNextAction();
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                        />
                        <button
                          type="button"
                          onClick={saveInlineNextAction}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
                        <span>
                          Next action:{' '}
                          <span className="font-medium text-[var(--text-primary)]">
                            {item.nextAction || 'Not specified'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setDraftNextAction(item.nextAction);
                            setEditingId(`${item.kind}:${item.id}`);
                          }}
                          className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                    )}

                    {item.sessionNote && (
                      <p className="text-xs text-[var(--text-muted)]">
                        Session note: {item.sessionNote}
                      </p>
                    )}

                    <div className="h-1 w-40 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden pt-0">
                      <div
                        className={`h-full rounded-full ${style.bar}`}
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-13 lg:pl-0">
                  {item.resumeResource && (
                    <button
                      type="button"
                      onClick={() => openResource(item.resumeResource!, onLocalFallback)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Resume
                      {item.resumeResource.url && <ExternalLink className="w-3 h-3" />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      await recordRecent({
                        itemType: item.kind,
                        itemId: item.id,
                        title: item.title,
                        subtitle: item.kind === 'project' ? 'Project' : 'Activity',
                        activityId: item.activityId,
                        activityName: item.title,
                      });
                      if (item.kind === 'project') {
                        navigate('project', { activityId: item.activityId, projectId: item.id });
                      } else {
                        navigate('activity', { activityId: item.id });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
                  >
                    Open
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <ActionMenu
                    ariaLabel={`Options for ${item.title}`}
                    items={[
                      {
                        label: isPinned ? 'Already Primary Focus' : 'Pin as Home Focus',
                        icon: <Pin className="w-3.5 h-3.5" />,
                        disabled: isPinned,
                        onClick: async () => {
                          await setFocusTarget({ type: item.kind, id: item.id });
                          notify('success', `"${item.title}" pinned to Home.`);
                        },
                      },
                      {
                        label: 'Edit next action',
                        icon: <Edit3 className="w-3.5 h-3.5" />,
                        onClick: () => {
                          setDraftNextAction(item.nextAction);
                          setEditingId(`${item.kind}:${item.id}`);
                        },
                      },
                      {
                        label: item.kind === 'project' ? 'Edit project' : 'Edit activity',
                        onClick: () =>
                          openModal({
                            type: item.kind === 'project' ? 'project' : 'activity',
                            editId: item.id,
                          }),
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
