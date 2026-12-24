'use client';

import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Circle,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  Flag,
  FolderOpen,
  Layers,
  Pin,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ActionMenu } from '@/components/ActionMenu';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EngineeringReviewPanel } from '@/components/intelligence/EngineeringReviewPanel';
import { ProjectIntelligencePanel } from '@/components/intelligence/ProjectIntelligencePanel';
import type { ActivityStatus, MilestoneStatus, Resource } from '@/lib/types';
import {
  ACTIVITY_STATUS_META,
  formatReadableDate,
  formatRelativeTime,
  RESOURCE_TYPE_LABELS,
  toLocalDateKey,
} from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

export function ProjectDetailView({
  activityId,
  projectId,
  onLocalFallback,
}: {
  activityId: string;
  projectId: string;
  onLocalFallback: (resource: Resource, reason: string) => void;
}) {
  const {
    activities,
    projects,
    tasks,
    resources,
    notes,
    milestones,
    settings,
    navigate,
    openModal,
    updateProject,
    deleteProject,
    computeProjectProgress,
    toggleTaskComplete,
    deleteTask,
    updateMilestone,
    reorderMilestone,
    deleteMilestone,
    openResource,
    setFocusTarget,
    notify,
  } = useWorkspace();

  const activity = activities.find((a) => a.id === activityId);
  const project = projects.find((p) => p.id === projectId);

  const [nextAction, setNextAction] = useState(project?.nextAction ?? '');
  const [sessionNote, setSessionNote] = useState(project?.sessionNote ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activeTab, setActiveTab] = useState<'workspace' | 'intelligence' | 'reviews'>('workspace');

  if (!project) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
        <p className="text-sm text-[var(--text-muted)]">Project not found.</p>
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

  const projTasks = tasks.filter((t) => t.projectId === project.id);
  const projResources = resources.filter((r) => r.projectId === project.id);
  const projNotes = notes.filter((n) => n.projectId === project.id);
  const projMilestones = milestones
    .filter((m) => m.projectId === project.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const completedMilestones = projMilestones.filter((m) => m.status === 'completed').length;
  const progress = computeProjectProgress(project);
  const isPinned =
    settings.focusTarget?.type === 'project' && settings.focusTarget.id === project.id;

  return (
    <div className="space-y-8">
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              {activity && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('activity', { activityId: activity.id })}
                    className="text-[var(--accent-primary)] hover:underline"
                  >
                    {activity.name}
                  </button>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className={ACTIVITY_STATUS_META[project.status].colorClass}>
                {ACTIVITY_STATUS_META[project.status].label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{progress}% complete</span>
            </div>
            <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{project.name}</h1>
            {project.description && (
              <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                {project.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Project status"
              value={project.status}
              onChange={(e) =>
                updateProject(project.id, { status: e.target.value as ActivityStatus })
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
                await setFocusTarget({ type: 'project', id: project.id });
                notify('success', `"${project.name}" set as Continue Working focus.`);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                isPinned
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              {isPinned ? 'Current Focus' : 'Set as Focus'}
            </button>

            <ActionMenu
              ariaLabel="Project options"
              items={[
                {
                  label: 'Edit project',
                  icon: <Edit3 className="w-3.5 h-3.5" />,
                  onClick: () => openModal({ type: 'project', editId: project.id }),
                },
                {
                  label: 'Log study session',
                  icon: <Clock className="w-3.5 h-3.5" />,
                  onClick: () =>
                    openModal({
                      type: 'session',
                      defaultSessionTargetType: 'project',
                      defaultProjectId: project.id,
                      defaultActivityId: project.activityId,
                    }),
                },
                {
                  label: 'Delete project',
                  icon: <Trash2 className="w-3.5 h-3.5" />,
                  danger: true,
                  separatorBefore: true,
                  onClick: () => setConfirmDelete(true),
                },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4 border-t border-[var(--border-subtle)]">
          <div className="lg:col-span-5">
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Next Action
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                onBlur={() => {
                  if (nextAction.trim() !== project.nextAction) {
                    updateProject(project.id, { nextAction: nextAction.trim() });
                  }
                }}
                placeholder="Concrete next project step"
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => {
                  updateProject(project.id, { nextAction: nextAction.trim() });
                  notify('success', 'Project next action saved.');
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)]"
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
              value={sessionNote}
              onChange={(e) => setSessionNote(e.target.value)}
              onBlur={() => {
                if (sessionNote.trim() !== project.sessionNote) {
                  updateProject(project.id, { sessionNote: sessionNote.trim() });
                }
              }}
              placeholder="Short context for resuming"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="lg:col-span-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)]">
                Progress ({project.progressMode})
              </span>
              <span className="font-mono-num text-[var(--text-primary)]">{progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent-secondary)]"
                style={{ width: `${progress}%` }}
              />
            </div>
            {project.progressMode === 'manual' && (
              <input
                type="range"
                min={0}
                max={100}
                value={project.manualProgressPercent}
                onChange={(e) =>
                  updateProject(project.id, { manualProgressPercent: Number(e.target.value) })
                }
                className="w-full accent-[var(--accent-primary)]"
              />
            )}
          </div>
        </div>
      </section>

      {/* Project Workspace / Intelligence / Reviews Switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('workspace')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
            activeTab === 'workspace'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Flag className="w-3.5 h-3.5" />
          Tasks & Milestones
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('intelligence')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
            activeTab === 'intelligence'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Project Intelligence
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reviews')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
            activeTab === 'reviews'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Engineering Reviews
        </button>
      </div>

      {activeTab === 'intelligence' && (
        <ProjectIntelligencePanel
          fixedProjectId={project.id}
          onRequestReviewForProject={() => setActiveTab('reviews')}
        />
      )}

      {activeTab === 'reviews' && (
        <EngineeringReviewPanel
          fixedProjectId={project.id}
          prefillTarget={{
            targetKind: 'project',
            targetId: project.id,
            projectId: project.id,
            activityId: project.activityId,
            title: `Project Review: ${project.name}`,
            intendedProblem: project.description || `Review architecture and state of ${project.name}`,
            inputContextNotes: project.nextAction ? `Current next action: ${project.nextAction}` : '',
          }}
        />
      )}

      {activeTab === 'workspace' && (
        <>
      {/* Project Milestones (distinct from weekly tasks) */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Project Milestones
              {projMilestones.length > 0 && (
                <span className="font-mono-num font-normal text-[var(--text-muted)]">
                  {' '}
                  ({completedMilestones}/{projMilestones.length})
                </span>
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={() =>
              openModal({
                type: 'milestone',
                defaultProjectId: project.id,
                defaultActivityId: project.activityId,
              })
            }
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Milestone
          </button>
        </div>

        {projMilestones.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-2">
            No milestones defined yet. Use milestones for major project outcomes separate from smaller weekly tasks.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {projMilestones.map((ms, idx) => (
              <div
                key={ms.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateMilestone(ms.id, {
                        status: ms.status === 'completed' ? 'not-started' : 'completed',
                      })
                    }
                    aria-label={
                      ms.status === 'completed'
                        ? 'Mark milestone incomplete'
                        : 'Mark milestone complete'
                    }
                    className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--accent-secondary)] shrink-0"
                  >
                    {ms.status === 'completed' ? (
                      <Check className="w-4 h-4 text-[var(--accent-secondary)]" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>

                  <div className="min-w-0 space-y-0.5">
                    <div
                      className={`text-sm font-medium ${
                        ms.status === 'completed'
                          ? 'line-through text-[var(--text-muted)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {ms.title}
                    </div>
                    {ms.description && (
                      <p className="text-xs text-[var(--text-secondary)]">{ms.description}</p>
                    )}
                    {ms.targetDate && (
                      <div className="text-xs font-mono-num text-[var(--text-muted)]">
                        Target {formatReadableDate(ms.targetDate) || ms.targetDate}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                  <select
                    aria-label={`Status for milestone ${ms.title}`}
                    value={ms.status}
                    onChange={(e) =>
                      updateMilestone(ms.id, { status: e.target.value as MilestoneStatus })
                    }
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                  >
                    <option value="not-started">Not started</option>
                    <option value="in-progress">In progress</option>
                    <option value="completed">Completed</option>
                  </select>

                  <ActionMenu
                    ariaLabel={`Actions for milestone ${ms.title}`}
                    items={[
                      {
                        label: 'Edit milestone',
                        icon: <Edit3 className="w-3.5 h-3.5" />,
                        onClick: () =>
                          openModal({
                            type: 'milestone',
                            editId: ms.id,
                            defaultProjectId: project.id,
                            defaultActivityId: project.activityId,
                          }),
                      },
                      {
                        label: 'Move up',
                        icon: <ArrowUp className="w-3.5 h-3.5" />,
                        disabled: idx === 0,
                        onClick: () => reorderMilestone(project.id, ms.id, 'up'),
                      },
                      {
                        label: 'Move down',
                        icon: <ArrowDown className="w-3.5 h-3.5" />,
                        disabled: idx === projMilestones.length - 1,
                        onClick: () => reorderMilestone(project.id, ms.id, 'down'),
                      },
                      {
                        label: 'Delete milestone',
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        danger: true,
                        separatorBefore: true,
                        onClick: () => deleteMilestone(ms.id),
                      },
                    ]}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Project Tasks ({projTasks.length})
            </h2>
            <button
              type="button"
              onClick={() =>
                openModal({
                  type: 'task',
                  defaultActivityId: project.activityId,
                  defaultProjectId: project.id,
                  defaultPlannedDay: toLocalDateKey(),
                })
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
          </div>

          {projTasks.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-4">No tasks for this project yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {projTasks.map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(t.id)}
                      className="text-[var(--text-muted)] hover:text-[var(--accent-secondary)] shrink-0"
                    >
                      {t.completed ? (
                        <Check className="w-4 h-4 text-[var(--accent-secondary)]" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div
                        className={`text-sm truncate ${
                          t.completed
                            ? 'line-through text-[var(--text-muted)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {t.title}
                      </div>
                      {t.plannedDay && (
                        <div className="text-xs font-mono-num text-[var(--text-muted)]">
                          Planned {formatReadableDate(t.plannedDay)}
                        </div>
                      )}
                    </div>
                  </div>
                  <ActionMenu
                    ariaLabel={`Actions for ${t.title}`}
                    items={[
                      {
                        label: 'Edit task',
                        icon: <Edit3 className="w-3.5 h-3.5" />,
                        onClick: () => openModal({ type: 'task', editId: t.id }),
                      },
                      {
                        label: 'Delete task',
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        danger: true,
                        onClick: () => deleteTask(t.id),
                      },
                    ]}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Project Resources ({projResources.length})
            </h2>
            <button
              type="button"
              onClick={() =>
                openModal({
                  type: 'resource',
                  defaultActivityId: project.activityId,
                  defaultProjectId: project.id,
                })
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Resource
            </button>
          </div>

          {projResources.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-4">
              No resources linked directly to this project yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {projResources.map((res) => {
                const isLocal = res.type === 'local-file' || res.type === 'local-folder';
                return (
                  <div key={res.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {res.title}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {RESOURCE_TYPE_LABELS[res.type]} · {res.platform}
                      </div>
                    </div>
                    {(res.url || isLocal) && (
                      <button
                        type="button"
                        onClick={() => openResource(res, onLocalFallback)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] shrink-0"
                      >
                        {isLocal ? (
                          <FolderOpen className="w-3.5 h-3.5" />
                        ) : (
                          <ExternalLink className="w-3.5 h-3.5" />
                        )}
                        Open
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Project Notes ({projNotes.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() =>
              openModal({
                type: 'note',
                defaultActivityId: project.activityId,
                defaultProjectId: project.id,
              })
            }
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Note
          </button>
        </div>

        {projNotes.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No notes for this project yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {projNotes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => navigate('notes', { noteId: n.id })}
                className="w-full py-2.5 text-left flex items-center justify-between hover:bg-[var(--bg-surface-hover)] px-2 -mx-2 rounded-md"
              >
                <span className="text-sm font-medium text-[var(--text-primary)]">{n.title}</span>
                <span className="text-xs font-mono-num text-[var(--text-muted)]">
                  {formatRelativeTime(n.updatedAt)}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
        </>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Project"
        description={`Delete project "${project.name}"?`}
        confirmLabel="Delete"
        onConfirm={async () => {
          await deleteProject(project.id);
          setConfirmDelete(false);
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
