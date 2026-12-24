'use client';

import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkPlus,
  BookOpen,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  FolderKanban,
  FolderOpen,
  GitBranch,
  Globe,
  Link2,
  Minus,
  Pin,
  PlayCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { ActionMenu } from '@/components/ActionMenu';
import { ActivityIcon } from '@/components/ActivityIcon';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type { ActivityStatus, Project, Resource, ResourceType } from '@/lib/types';
import {
  ACTIVITY_COLOR_STYLES,
  ACTIVITY_STATUS_META,
  formatRelativeTime,
  RESOURCE_STATUS_META,
  RESOURCE_TYPE_LABELS,
} from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

function ResourceTypeIcon({ type }: { type: ResourceType }) {
  switch (type) {
    case 'course':
      return <BookOpen className="w-4 h-4 text-[var(--accent-primary)]" />;
    case 'video':
      return <PlayCircle className="w-4 h-4 text-[var(--accent-cyan)]" />;
    case 'docs':
      return <FileText className="w-4 h-4 text-[var(--accent-secondary)]" />;
    case 'local-file':
    case 'local-folder':
      return <FolderOpen className="w-4 h-4 text-amber-500" />;
    case 'website':
      return <Globe className="w-4 h-4 text-[var(--accent-cyan)]" />;
    default:
      return <Link2 className="w-4 h-4 text-[var(--text-muted)]" />;
  }
}

export function ActivityDetailView({
  activityId,
  onLocalFallback,
}: {
  activityId: string;
  onLocalFallback: (resource: Resource, reason: string) => void;
}) {
  const {
    activities,
    resources,
    projects,
    notes,
    learningPaths,
    milestones,
    settings,
    navigate,
    openModal,
    updateActivity,
    deleteActivity,
    computeActivityProgress,
    updateResource,
    reorderResource,
    deleteResource,
    openResource,
    deleteProject,
    computeProjectProgress,
    setFocusTarget,
    recordRecent,
    notify,
  } = useWorkspace();

  const activity = activities.find((a) => a.id === activityId);

  const [nextActionInput, setNextActionInput] = useState(activity?.nextAction ?? '');
  const [sessionNoteInput, setSessionNoteInput] = useState(activity?.sessionNote ?? '');
  const [deleteResourceTarget, setDeleteResourceTarget] = useState<Resource | null>(null);
  const [deleteProjectTarget, setDeleteProjectTarget] = useState<Project | null>(null);
  const [confirmDeleteActivity, setConfirmDeleteActivity] = useState(false);

  if (!activity) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
        <p className="text-sm text-[var(--text-muted)]">Activity not found.</p>
        <button
          type="button"
          onClick={() => navigate('activities')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Activities
        </button>
      </div>
    );
  }

  const style = ACTIVITY_COLOR_STYLES[activity.color];
  const progress = computeActivityProgress(activity);
  const actResources = resources
    .filter((r) => r.activityId === activity.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const actProjects = projects.filter((p) => p.activityId === activity.id);
  const actNotes = notes.filter((n) => n.activityId === activity.id);
  const actPaths = learningPaths.filter((lp) => lp.activityId === activity.id);
  const isPinnedFocus =
    settings.focusTarget?.type === 'activity' && settings.focusTarget.id === activity.id;

  return (
    <div className="space-y-8">
      {/* Overview */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${style.bg} ${style.text}`}
            >
              <ActivityIcon icon={activity.icon} className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <span className={ACTIVITY_STATUS_META[activity.status].colorClass}>
                  {ACTIVITY_STATUS_META[activity.status].label}
                </span>
                <span aria-hidden="true">·</span>
                <span>Opened {formatRelativeTime(activity.lastAccessedAt)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{progress}% complete</span>
              </div>
              <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{activity.name}</h1>
              {activity.description && (
                <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                  {activity.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Activity status"
              value={activity.status}
              onChange={(e) =>
                updateActivity(activity.id, { status: e.target.value as ActivityStatus })
              }
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>

            <button
              type="button"
              onClick={async () => {
                await setFocusTarget({ type: 'activity', id: activity.id });
                notify('success', `"${activity.name}" pinned to Continue Working.`);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                isPinnedFocus
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              {isPinnedFocus ? 'Current Focus' : 'Set as Focus'}
            </button>

            <ActionMenu
              ariaLabel="Activity options"
              items={[
                {
                  label: 'Edit activity details',
                  icon: <Edit3 className="w-3.5 h-3.5" />,
                  onClick: () => openModal({ type: 'activity', editId: activity.id }),
                },
                {
                  label: 'Delete activity',
                  icon: <Trash2 className="w-3.5 h-3.5" />,
                  danger: true,
                  separatorBefore: true,
                  onClick: () => setConfirmDeleteActivity(true),
                },
              ]}
            />
          </div>
        </div>

        {/* Next Action, Session Note & Progress */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4 border-t border-[var(--border-subtle)]">
          <div className="lg:col-span-5">
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Next Action
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={nextActionInput}
                onChange={(e) => setNextActionInput(e.target.value)}
                onBlur={() => {
                  if (nextActionInput.trim() !== activity.nextAction) {
                    updateActivity(activity.id, { nextAction: nextActionInput.trim() });
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    updateActivity(activity.id, { nextAction: nextActionInput.trim() });
                    notify('success', 'Next action saved.');
                  }
                }}
                placeholder="What is the very next step?"
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="button"
                onClick={() => {
                  updateActivity(activity.id, { nextAction: nextActionInput.trim() });
                  notify('success', 'Next action saved.');
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:opacity-90 shrink-0"
              >
                Save
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Session Note
            </label>
            <input
              type="text"
              value={sessionNoteInput}
              onChange={(e) => setSessionNoteInput(e.target.value)}
              onBlur={() => {
                if (sessionNoteInput.trim() !== activity.sessionNote) {
                  updateActivity(activity.id, { sessionNote: sessionNoteInput.trim() });
                }
              }}
              placeholder="Where did you leave off?"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="lg:col-span-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-muted)]">
                Progress ({activity.progressMode})
              </span>
              <span className="font-mono-num text-[var(--text-primary)]">{progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
              <div
                className={`h-full rounded-full ${style.bar} transition-all duration-200`}
                style={{ width: `${progress}%` }}
              />
            </div>
            {activity.progressMode === 'manual' && (
              <input
                type="range"
                min={0}
                max={100}
                value={activity.progressPercent}
                onChange={(e) =>
                  updateActivity(activity.id, { progressPercent: Number(e.target.value) })
                }
                aria-label="Manual progress percentage"
                className="w-full accent-[var(--accent-primary)]"
              />
            )}
          </div>
        </div>
      </section>

      {/* Courses & Learning Resources */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Courses & Learning Resources ({actResources.length})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              External courses, docs, videos, and local files linked to {activity.name}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModal({ type: 'resource', defaultActivityId: activity.id })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Resource
          </button>
        </div>

        {actResources.length === 0 ? (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
            <p className="text-sm text-[var(--text-muted)]">
              No courses or resources linked yet.
            </p>
            <button
              type="button"
              onClick={() => openModal({ type: 'resource', defaultActivityId: activity.id })}
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              Add your first course, website, or local folder
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {actResources.map((res, idx) => {
              const resStatus = RESOURCE_STATUS_META[res.status];
              const isLocal = res.type === 'local-file' || res.type === 'local-folder';
              return (
                <div
                  key={res.id}
                  className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-8 h-8 rounded-md bg-[var(--bg-surface-elevated)] flex items-center justify-center shrink-0 mt-0.5">
                      <ResourceTypeIcon type={res.type} />
                    </div>
                    <div className="space-y-1 min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {res.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        <span>{RESOURCE_TYPE_LABELS[res.type]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--text-secondary)]">{res.platform}</span>
                        <span aria-hidden="true">·</span>
                        <span className={resStatus.colorClass}>{resStatus.label}</span>
                        {res.lastAccessedAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Opened {formatRelativeTime(res.lastAccessedAt)}</span>
                          </>
                        )}
                      </div>
                      {res.description && (
                        <p className="text-xs text-[var(--text-secondary)]">{res.description}</p>
                      )}
                      {res.notes && (
                        <p className="text-xs text-[var(--text-muted)]">Bookmark: {res.notes}</p>
                      )}
                    </div>
                  </div>

                  {/* Clean Progress + Primary Open + Action Menu */}
                  <div className="flex flex-wrap items-center gap-3 shrink-0 pl-11 lg:pl-0">
                    {res.progressType === 'lessons' ? (
                      <div className="flex items-center gap-1.5 text-xs font-mono-num">
                        <button
                          type="button"
                          onClick={() =>
                            updateResource(res.id, {
                              completedLessons: Math.max(0, res.completedLessons - 1),
                            })
                          }
                          aria-label="Decrease completed lessons"
                          className="p-1 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-1.5 text-[var(--text-primary)]">
                          {res.completedLessons}/{res.totalLessons}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateResource(res.id, {
                              completedLessons: Math.min(res.totalLessons, res.completedLessons + 1),
                            })
                          }
                          aria-label="Increase completed lessons"
                          className="p-1 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={res.progressPercent}
                          onChange={(e) =>
                            updateResource(res.id, { progressPercent: Number(e.target.value) })
                          }
                          aria-label={`Progress for ${res.title}`}
                          className="w-20 accent-[var(--accent-primary)]"
                        />
                        <span className="text-xs font-mono-num text-[var(--text-secondary)] w-8 text-right">
                          {res.progressPercent}%
                        </span>
                      </div>
                    )}

                    {(res.url || isLocal) && (
                      <button
                        type="button"
                        onClick={() => openResource(res, onLocalFallback)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:opacity-90 whitespace-nowrap"
                      >
                        {isLocal ? (
                          <>
                            <FolderOpen className="w-3.5 h-3.5" />
                            Open Local
                          </>
                        ) : (
                          <>
                            Open External
                            <ExternalLink className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    )}

                    <ActionMenu
                      ariaLabel={`Actions for ${res.title}`}
                      items={[
                        {
                          label: 'Edit resource',
                          icon: <Edit3 className="w-3.5 h-3.5" />,
                          onClick: () => openModal({ type: 'resource', editId: res.id }),
                        },
                        {
                          label: 'Log study session',
                          icon: <Clock className="w-3.5 h-3.5" />,
                          onClick: () =>
                            openModal({
                              type: 'session',
                              defaultSessionTargetType: 'resource',
                              defaultResourceId: res.id,
                              defaultActivityId: activity.id,
                            }),
                        },
                        {
                          label: 'Add to review queue',
                          icon: <BookmarkPlus className="w-3.5 h-3.5" />,
                          onClick: () =>
                            openModal({
                              type: 'review',
                              defaultReviewTargetType: 'resource',
                              defaultResourceId: res.id,
                            }),
                        },
                        {
                          label: 'Mark In Progress',
                          separatorBefore: true,
                          onClick: () => updateResource(res.id, { status: 'in-progress' }),
                        },
                        {
                          label: 'Mark Completed',
                          onClick: () =>
                            updateResource(res.id, { status: 'completed', progressPercent: 100 }),
                        },
                        {
                          label: 'Mark Paused',
                          onClick: () => updateResource(res.id, { status: 'paused' }),
                        },
                        {
                          label: 'Move up',
                          icon: <ArrowUp className="w-3.5 h-3.5" />,
                          separatorBefore: true,
                          disabled: idx === 0,
                          onClick: () => reorderResource(activity.id, res.id, 'up'),
                        },
                        {
                          label: 'Move down',
                          icon: <ArrowDown className="w-3.5 h-3.5" />,
                          disabled: idx === actResources.length - 1,
                          onClick: () => reorderResource(activity.id, res.id, 'down'),
                        },
                        {
                          label: 'Remove resource',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          danger: true,
                          separatorBefore: true,
                          onClick: () => setDeleteResourceTarget(res),
                        },
                      ]}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Projects & Notes Split */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-[var(--accent-secondary)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Projects ({actProjects.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openModal({ type: 'project', defaultActivityId: activity.id })}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Project
            </button>
          </div>

          {actProjects.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-4">
              No projects associated with {activity.name} yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {actProjects.map((proj) => {
                const projPct = computeProjectProgress(proj);
                const projMs = milestones.filter((m) => m.projectId === proj.id);
                const doneMs = projMs.filter((m) => m.status === 'completed').length;
                return (
                  <div key={proj.id} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        await recordRecent({
                          itemType: 'project',
                          itemId: proj.id,
                          title: proj.name,
                          subtitle: 'Project',
                          activityId: activity.id,
                          activityName: activity.name,
                        });
                        navigate('project', { activityId: activity.id, projectId: proj.id });
                      }}
                      className="text-left min-w-0 flex-1 group"
                    >
                      <div className="text-sm font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] truncate">
                        {proj.name}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                        {ACTIVITY_STATUS_META[proj.status].label} ·{' '}
                        <span className="font-mono-num">{projPct}%</span>
                        {projMs.length > 0 && (
                          <span className="font-mono-num">
                            {' '}
                            · {doneMs}/{projMs.length} milestones
                          </span>
                        )}
                        {proj.nextAction ? ` · Next: ${proj.nextAction}` : ''}
                      </div>
                    </button>
                    <ActionMenu
                      ariaLabel={`Actions for ${proj.name}`}
                      items={[
                        {
                          label: 'Edit project',
                          icon: <Edit3 className="w-3.5 h-3.5" />,
                          onClick: () => openModal({ type: 'project', editId: proj.id }),
                        },
                        {
                          label: 'Delete project',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          danger: true,
                          onClick: () => setDeleteProjectTarget(proj),
                        },
                      ]}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--accent-cyan)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Activity Notes ({actNotes.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openModal({ type: 'note', defaultActivityId: activity.id })}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              New Note
            </button>
          </div>

          {actNotes.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-4">
              No working notes attached to {activity.name} yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {actNotes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => navigate('notes', { noteId: n.id })}
                  className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-[var(--bg-surface-hover)] px-2 -mx-2 rounded-md transition-colors"
                >
                  <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {n.title}
                  </span>
                  <span className="text-xs font-mono-num text-[var(--text-muted)] shrink-0">
                    {formatRelativeTime(n.updatedAt)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Learning Paths linked to this activity */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Learning Paths ({actPaths.length})
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {actPaths.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('paths')}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Open Learning Paths
              </button>
            )}
            <button
              type="button"
              onClick={() => openModal({ type: 'path', defaultActivityId: activity.id })}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              New Path
            </button>
          </div>
        </div>

        {actPaths.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            No learning paths created for {activity.name} yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {actPaths.map((lp) => {
              const done = lp.steps.filter((s) => s.status === 'completed').length;
              return (
                <button
                  key={lp.id}
                  type="button"
                  onClick={() => navigate('paths')}
                  className="w-full py-2.5 text-left flex items-center justify-between gap-3 hover:bg-[var(--bg-surface-hover)] px-2 -mx-2 rounded-md transition-colors"
                >
                  <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {lp.title}
                  </span>
                  <span className="text-xs font-mono-num text-[var(--text-muted)] shrink-0">
                    {done}/{lp.steps.length} steps
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteResourceTarget)}
        title="Remove Resource"
        description={
          deleteResourceTarget
            ? `Remove "${deleteResourceTarget.title}" from ${activity.name}?`
            : ''
        }
        confirmLabel="Remove"
        onConfirm={async () => {
          if (deleteResourceTarget) {
            await deleteResource(deleteResourceTarget.id);
            setDeleteResourceTarget(null);
          }
        }}
        onCancel={() => setDeleteResourceTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteProjectTarget)}
        title="Delete Project"
        description={
          deleteProjectTarget ? `Delete project "${deleteProjectTarget.name}"?` : ''
        }
        confirmLabel="Delete"
        onConfirm={async () => {
          if (deleteProjectTarget) {
            await deleteProject(deleteProjectTarget.id);
            setDeleteProjectTarget(null);
          }
        }}
        onCancel={() => setDeleteProjectTarget(null)}
      />

      <ConfirmDialog
        open={confirmDeleteActivity}
        title="Delete Activity"
        description={`Delete "${activity.name}" and all linked resources, projects, and tasks?`}
        confirmLabel="Delete Activity"
        onConfirm={async () => {
          await deleteActivity(activity.id);
          setConfirmDeleteActivity(false);
        }}
        onCancel={() => setConfirmDeleteActivity(false)}
      />
    </div>
  );
}
