'use client';

import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Cpu,
  Edit3,
  ExternalLink,
  FileText,
  FolderKanban,
  Link2,
  Play,
  Plus,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react';
import { ActionMenu } from '@/components/ActionMenu';
import { ActivityIcon } from '@/components/ActivityIcon';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type { Activity, Resource } from '@/lib/types';
import {
  ACTIVITY_COLOR_STYLES,
  ACTIVITY_STATUS_META,
  formatRelativeTime,
  toLocalDateKey,
} from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

export function HomeView({
  onLocalFallback,
}: {
  onLocalFallback: (resource: Resource, reason: string) => void;
}) {
  const {
    activities,
    resources,
    projects,
    tasks,
    recentEntries,
    settings,
    navigate,
    openModal,
    updateActivity,
    updateProject,
    reorderActivity,
    deleteActivity,
    computeActivityProgress,
    computeProjectProgress,
    toggleTaskComplete,
    openResource,
    recordRecent,
    setFocusTarget,
    notify,
  } = useWorkspace();

  const [editingNextAction, setEditingNextAction] = useState(false);
  const [nextActionDraft, setNextActionDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Activity | null>(null);

  const todayKey = toLocalDateKey();
  const formattedToday = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const activeActivities = useMemo(
    () => activities.filter((a) => a.status !== 'archived'),
    [activities]
  );
  const todayTasks = useMemo(
    () => tasks.filter((t) => t.plannedDay === todayKey),
    [tasks, todayKey]
  );

  const focusContext = useMemo(() => {
    const target = settings.focusTarget;
    if (target?.type === 'project') {
      const proj = projects.find((p) => p.id === target.id);
      if (proj) {
        const parentAct = activities.find((a) => a.id === proj.activityId);
        const projRes = resources.find(
          (r) => r.projectId === proj.id && (r.url || r.type.startsWith('local'))
        );
        return {
          kind: 'project' as const,
          id: proj.id,
          activityId: proj.activityId,
          activityName: parentAct?.name ?? 'Activity',
          subName: proj.name,
          nextAction: proj.nextAction,
          sessionNote: proj.sessionNote,
          progress: computeProjectProgress(proj),
          lastAccessedAt: proj.lastAccessedAt,
          resumeResource: projRes,
        };
      }
    }
    if (target?.type === 'resource') {
      const res = resources.find((r) => r.id === target.id);
      if (res) {
        const parentAct = activities.find((a) => a.id === res.activityId);
        return {
          kind: 'resource' as const,
          id: res.id,
          activityId: res.activityId,
          activityName: parentAct?.name ?? 'Activity',
          subName: res.title,
          nextAction: parentAct?.nextAction ?? '',
          sessionNote: res.notes,
          progress: res.progressPercent,
          lastAccessedAt: res.lastAccessedAt ?? res.updatedAt,
          resumeResource: res,
        };
      }
    }
    const explicitAct =
      target?.type === 'activity' ? activities.find((a) => a.id === target.id) : undefined;
    const fallbackAct =
      explicitAct ??
      [...activities]
        .filter((a) => a.status === 'active')
        .sort((a, b) => b.lastAccessedAt.localeCompare(a.lastAccessedAt))[0] ??
      activities[0];

    if (!fallbackAct) return null;

    const actResources = resources.filter((r) => r.activityId === fallbackAct.id);
    const recentRes = [...actResources]
      .filter((r) => r.url || r.type.startsWith('local'))
      .sort((a, b) => (b.lastAccessedAt ?? '').localeCompare(a.lastAccessedAt ?? ''))[0];

    return {
      kind: 'activity' as const,
      id: fallbackAct.id,
      activityId: fallbackAct.id,
      activityName: fallbackAct.name,
      subName: recentRes ? recentRes.title : undefined,
      nextAction: fallbackAct.nextAction,
      sessionNote: fallbackAct.sessionNote,
      progress: computeActivityProgress(fallbackAct),
      lastAccessedAt: fallbackAct.lastAccessedAt,
      resumeResource: recentRes,
    };
  }, [
    settings.focusTarget,
    activities,
    projects,
    resources,
    computeActivityProgress,
    computeProjectProgress,
  ]);

  const handleSaveNextAction = async () => {
    if (!focusContext) return;
    if (focusContext.kind === 'project') {
      await updateProject(focusContext.id, { nextAction: nextActionDraft.trim() });
    } else {
      await updateActivity(focusContext.activityId, { nextAction: nextActionDraft.trim() });
    }
    setEditingNextAction(false);
    notify('success', 'Next action updated.');
  };

  if (activities.length === 0) {
    return (
      <div className="space-y-8">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
          <div>
            <p className="text-xs font-mono-num text-[var(--text-muted)]">{formattedToday}</p>
            <h1 className="text-2xl font-semibold text-[var(--text-primary)] mt-1">
              Spark Haus
            </h1>
          </div>
          <button
            type="button"
            onClick={() => openModal({ type: 'activity' })}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Create First Activity
          </button>
        </header>

        <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 max-w-3xl space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              One workspace for all your learning and projects
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              Organize courses, documentation, local folders, tasks, and working notes without changing where your external tools live.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-[var(--border-subtle)]">
            <div className="space-y-1">
              <div className="text-xs font-mono-num text-[var(--accent-cyan)]">01</div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Create an Activity
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Define areas like AI Engineering, Mechatronics, or an individual study program.
              </p>
            </div>
            <div className="space-y-1">
              <div className="text-xs font-mono-num text-[var(--accent-cyan)]">02</div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Attach Courses & Folders
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Link Coursera courses, docs, videos, or local directories directly from your laptop.
              </p>
            </div>
            <div className="space-y-1">
              <div className="text-xs font-mono-num text-[var(--accent-cyan)]">03</div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Plan & Continue
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Keep your next action, weekly tasks, and notes ready so you can resume immediately.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openModal({ type: 'activity' })}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              Create Activity
            </button>
            <button
              type="button"
              onClick={() => navigate('settings')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <Upload className="w-4 h-4" />
              Restore Backup JSON
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Calm Header + Quiet Quick-Add Row */}
      <header className="space-y-3 pb-5 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono-num text-[var(--text-muted)]">
              {formattedToday} · {activeActivities.length} active{' '}
              {activeActivities.length === 1 ? 'activity' : 'activities'} ·{' '}
              {todayTasks.filter((t) => !t.completed).length} tasks today
            </p>
            <h1 className="text-2xl font-semibold text-[var(--text-primary)] mt-1">
              Workspace Overview
            </h1>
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

        {/* Restrained Quick Actions Strip */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-muted)]">
          <span>Quick add:</span>
          <button
            type="button"
            onClick={() => openModal({ type: 'resource' })}
            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors"
          >
            <Link2 className="w-3.5 h-3.5" />
            Course / Resource
          </button>
          <button
            type="button"
            onClick={() => openModal({ type: 'project' })}
            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-secondary)] transition-colors"
          >
            <FolderKanban className="w-3.5 h-3.5" />
            Project
          </button>
          <button
            type="button"
            onClick={() => openModal({ type: 'task', defaultPlannedDay: todayKey })}
            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-amber-500 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Task
          </button>
          <button
            type="button"
            onClick={() => openModal({ type: 'note' })}
            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            Note
          </button>
          <button
            type="button"
            onClick={() => openModal({ type: 'session' })}
            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors"
          >
            <Timer className="w-3.5 h-3.5" />
            Study session
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => navigate('command')}
            className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline transition-colors"
          >
            <Cpu className="w-3.5 h-3.5" />
            Command Center
          </button>
        </div>
      </header>

      {/* Primary Focal Anchor: Continue Working */}
      {focusContext && (
        <section className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <span className="font-medium text-amber-600 dark:text-amber-400">
                  Continue Working
                </span>
                <span aria-hidden="true">·</span>
                <span>Active {formatRelativeTime(focusContext.lastAccessedAt)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{focusContext.progress}% complete</span>
              </div>

              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                  {focusContext.activityName}
                </h2>
                {focusContext.subName && (
                  <>
                    <span className="text-[var(--text-muted)]">/</span>
                    <span className="text-base font-medium text-[var(--accent-cyan)]">
                      {focusContext.subName}
                    </span>
                  </>
                )}
              </div>

              {editingNextAction ? (
                <div className="flex items-center gap-2 pt-1 max-w-xl">
                  <input
                    type="text"
                    value={nextActionDraft}
                    onChange={(e) => setNextActionDraft(e.target.value)}
                    placeholder="Define your concrete next action..."
                    className="flex-1 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:outline-none"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveNextAction();
                      if (e.key === 'Escape') setEditingNextAction(false);
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSaveNextAction}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingNextAction(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
                  <span>
                    Next action:{' '}
                    <span className="text-[var(--text-primary)]">
                      {focusContext.nextAction || 'Not specified'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNextActionDraft(focusContext.nextAction);
                      setEditingNextAction(true);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap shrink-0"
                  >
                    <Edit3 className="w-3 h-3" />
                    Edit
                  </button>
                </div>
              )}

              {focusContext.sessionNote && (
                <p className="text-xs text-[var(--text-muted)]">
                  Session note: {focusContext.sessionNote}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <select
                aria-label="Select primary focus"
                value={`${focusContext.kind}:${focusContext.id}`}
                onChange={async (e) => {
                  const [type, id] = e.target.value.split(':') as [
                    'activity' | 'project' | 'resource',
                    string,
                  ];
                  await setFocusTarget({ type, id });
                }}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)] max-w-[190px]"
              >
                {activities.map((a) => (
                  <option key={a.id} value={`activity:${a.id}`}>
                    Focus: {a.name}
                  </option>
                ))}
                {projects.map((p) => (
                  <option key={p.id} value={`project:${p.id}`}>
                    Project: {p.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={async () => {
                  await recordRecent({
                    itemType: 'activity',
                    itemId: focusContext.activityId,
                    title: focusContext.activityName,
                    subtitle: 'Activity',
                    activityId: focusContext.activityId,
                    activityName: focusContext.activityName,
                  });
                  if (focusContext.kind === 'project') {
                    navigate('project', {
                      activityId: focusContext.activityId,
                      projectId: focusContext.id,
                    });
                  } else {
                    navigate('activity', { activityId: focusContext.activityId });
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap shrink-0"
              >
                Open
                <ArrowRight className="w-4 h-4" />
              </button>

              {focusContext.resumeResource && (
                <button
                  type="button"
                  onClick={() => openResource(focusContext.resumeResource!, onLocalFallback)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4" />
                  Resume
                  {focusContext.resumeResource.url && <ExternalLink className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* My Activities Grid */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            My Activities
          </h2>
          <div className="flex items-center gap-3">
            {activities.length > activeActivities.length && (
              <button
                type="button"
                onClick={() => navigate('activities')}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {activities.length - activeActivities.length} archived
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('activities')}
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              View all ({activities.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeActivities.map((act, idx) => {
            const style = ACTIVITY_COLOR_STYLES[act.color];
            const statusMeta = ACTIVITY_STATUS_META[act.status];
            const progress = computeActivityProgress(act);
            const resCount = resources.filter((r) => r.activityId === act.id).length;
            const projCount = projects.filter((p) => p.activityId === act.id).length;

            return (
              <div
                key={act.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4.5 flex flex-col justify-between gap-4 hover:border-[var(--border-strong)] transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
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
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${style.bg} ${style.text}`}
                      >
                        <ActivityIcon icon={act.icon} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors truncate">
                          {act.name}
                        </h3>
                        <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] mt-0.5">
                          <span className={statusMeta.colorClass}>{statusMeta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{resCount} resources</span>
                          {projCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num">{projCount} projects</span>
                            </>
                          )}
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
                          label: 'Move earlier',
                          icon: <ArrowUp className="w-3.5 h-3.5" />,
                          disabled: idx === 0,
                          onClick: () => reorderActivity(act.id, 'up'),
                        },
                        {
                          label: 'Move later',
                          icon: <ArrowDown className="w-3.5 h-3.5" />,
                          disabled: idx === activeActivities.length - 1,
                          onClick: () => reorderActivity(act.id, 'down'),
                        },
                        {
                          label: 'Archive activity',
                          icon: <Archive className="w-3.5 h-3.5" />,
                          separatorBefore: true,
                          onClick: () => updateActivity(act.id, { status: 'archived' }),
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
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {act.description}
                    </p>
                  )}

                  {act.nextAction && (
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      Next: <span className="text-[var(--text-primary)]">{act.nextAction}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 pt-2.5 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-muted)]">Progress</span>
                    <span className="font-mono-num text-[var(--text-secondary)]">{progress}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${style.bar} transition-all duration-200`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Balanced 2-Column Split: Today's Focus + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-secondary)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Today&apos;s Focus
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('weekly')}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Weekly plan
              </button>
              <button
                type="button"
                onClick={() => openModal({ type: 'task', defaultPlannedDay: todayKey })}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add task
              </button>
            </div>
          </div>

          {todayTasks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center space-y-2">
              <p className="text-sm text-[var(--text-muted)]">No tasks scheduled for today.</p>
              <button
                type="button"
                onClick={() => openModal({ type: 'task', defaultPlannedDay: todayKey })}
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                Add a focus task for today
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {todayTasks.map((task) => {
                const act = task.activityId
                  ? activities.find((a) => a.id === task.activityId)
                  : undefined;
                return (
                  <div key={task.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleTaskComplete(task.id)}
                        aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                        className="text-[var(--text-muted)] hover:text-[var(--accent-secondary)] shrink-0"
                      >
                        {task.completed ? (
                          <Check className="w-4 h-4 text-[var(--accent-secondary)]" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`text-sm truncate ${
                            task.completed
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                          {act && <span className="truncate">{act.name}</span>}
                          {act && task.priority === 'high' && <span aria-hidden="true">·</span>}
                          {task.priority === 'high' && (
                            <span className="text-amber-600 dark:text-amber-400">High priority</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {act && (
                      <button
                        type="button"
                        onClick={() => navigate('activity', { activityId: act.id })}
                        className="text-xs text-[var(--accent-primary)] hover:underline whitespace-nowrap shrink-0"
                      >
                        Open
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--accent-cyan)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Recent Activity
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('recent')}
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              View all
            </button>
          </div>

          {recentEntries.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-center">
              <p className="text-sm text-[var(--text-muted)]">
                Activities, courses, and projects you open will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {recentEntries.slice(0, 6).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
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
                  }}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-hover)] px-2 -mx-2 rounded-md transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {entry.title}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] truncate">
                      {entry.subtitle}
                      {entry.activityName ? ` · ${entry.activityName}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono-num text-[var(--text-muted)] shrink-0">
                    <span>{formatRelativeTime(entry.openedAt)}</span>
                    {entry.url && <ExternalLink className="w-3 h-3 text-[var(--accent-cyan)]" />}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Activity"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}" along with its linked courses, resources, projects, and tasks? Notes linked to it will be kept under Workspace.`
            : ''
        }
        confirmLabel="Delete Activity"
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
