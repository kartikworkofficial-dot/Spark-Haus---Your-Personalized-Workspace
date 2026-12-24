'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookmarkPlus,
  BookOpen,
  Clock,
  Edit3,
  ExternalLink,
  FolderKanban,
  FolderOpen,
  GitBranch,
  Plus,
  Trash2,
} from 'lucide-react';
import { ActionMenu } from '@/components/ActionMenu';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type {
  LearningPath,
  LearningPathStep,
  LearningStepStatus,
  Resource,
} from '@/lib/types';
import { formatRelativeTime, RESOURCE_TYPE_LABELS } from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

const STEP_STATUS_META: Record<
  LearningStepStatus,
  { label: string; colorClass: string }
> = {
  'not-started': { label: 'Not started', colorClass: 'text-[var(--text-muted)]' },
  'in-progress': { label: 'In progress', colorClass: 'text-cyan-700 dark:text-cyan-300' },
  completed: { label: 'Completed', colorClass: 'text-teal-700 dark:text-teal-300' },
};

export function LearningPathsView({
  onLocalFallback,
}: {
  onLocalFallback: (resource: Resource, reason: string) => void;
}) {
  const {
    learningPaths,
    activities,
    resources,
    projects,
    openModal,
    deleteLearningPath,
    updateLearningPathStep,
    reorderLearningPathStep,
    removeLearningPathStep,
    openResource,
    navigate,
  } = useWorkspace();

  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [deletePathTarget, setDeletePathTarget] = useState<LearningPath | null>(null);
  const [removeStepTarget, setRemoveStepTarget] = useState<{
    pathId: string;
    step: LearningPathStep;
  } | null>(null);

  const filteredPaths = useMemo(() => {
    if (activityFilter === 'all') return learningPaths;
    if (activityFilter === 'general') {
      return learningPaths.filter((lp) => !lp.activityId);
    }
    return learningPaths.filter((lp) => lp.activityId === activityFilter);
  }, [learningPaths, activityFilter]);

  const handleOpenStepTarget = (step: LearningPathStep) => {
    if (step.resourceId) {
      const res = resources.find((r) => r.id === step.resourceId);
      if (!res) return;
      if (res.url || res.type.startsWith('local')) {
        openResource(res, onLocalFallback);
      } else {
        navigate('activity', { activityId: res.activityId });
      }
      return;
    }
    if (step.projectId) {
      const proj = projects.find((p) => p.id === step.projectId);
      if (proj) {
        navigate('project', { activityId: proj.activityId, projectId: proj.id });
      }
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
            Learning Paths
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Organize existing courses, resources, and projects into an ordered sequence without duplicating them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activities.length > 0 && learningPaths.length > 0 && (
            <select
              aria-label="Filter learning paths by activity"
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
            >
              <option value="all">All areas ({learningPaths.length})</option>
              <option value="general">General paths</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => openModal({ type: 'path' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Learning Path
          </button>
        </div>
      </header>

      {filteredPaths.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
          <GitBranch className="w-7 h-7 text-[var(--text-muted)] mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {learningPaths.length === 0
                ? 'No learning paths yet'
                : 'No learning paths match this filter'}
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
              Sequence existing courses, documentation, local folders, or projects into a clear progression whenever a topic spans multiple resources.
            </p>
          </div>
          {learningPaths.length === 0 && (
            <button
              type="button"
              onClick={() => openModal({ type: 'path' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Learning Path
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {filteredPaths.map((path) => {
            const parentActivity = path.activityId
              ? activities.find((a) => a.id === path.activityId)
              : undefined;
            const sortedSteps = [...path.steps].sort((a, b) => a.sortOrder - b.sortOrder);
            const completedSteps = sortedSteps.filter((s) => s.status === 'completed').length;
            const pct =
              sortedSteps.length > 0
                ? Math.round((completedSteps / sortedSteps.length) * 100)
                : 0;

            return (
              <section
                key={path.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden"
              >
                <div className="p-5 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      {parentActivity ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate('activity', { activityId: parentActivity.id })
                          }
                          className="text-[var(--accent-primary)] hover:underline"
                        >
                          {parentActivity.name}
                        </button>
                      ) : (
                        <span>General Path</span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {completedSteps}/{sortedSteps.length} steps completed ({pct}%)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Updated {formatRelativeTime(path.updatedAt)}</span>
                    </div>

                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      {path.title}
                    </h2>
                    {path.description && (
                      <p className="text-xs text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                        {path.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        openModal({
                          type: 'path-step',
                          defaultLearningPathId: path.id,
                          defaultActivityId: path.activityId,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:opacity-90 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Step
                    </button>

                    <ActionMenu
                      ariaLabel={`Options for ${path.title}`}
                      items={[
                        {
                          label: 'Edit path details',
                          icon: <Edit3 className="w-3.5 h-3.5" />,
                          onClick: () => openModal({ type: 'path', editId: path.id }),
                        },
                        {
                          label: 'Delete learning path',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          danger: true,
                          separatorBefore: true,
                          onClick: () => setDeletePathTarget(path),
                        },
                      ]}
                    />
                  </div>
                </div>

                {sortedSteps.length === 0 ? (
                  <div className="p-6 text-center space-y-2">
                    <p className="text-xs text-[var(--text-muted)]">
                      No steps added yet. Link an existing course, resource, or project as the first step.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        openModal({
                          type: 'path-step',
                          defaultLearningPathId: path.id,
                          defaultActivityId: path.activityId,
                        })
                      }
                      className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                    >
                      + Add Step 01
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {sortedSteps.map((step, idx) => {
                      const linkedResource = step.resourceId
                        ? resources.find((r) => r.id === step.resourceId)
                        : undefined;
                      const linkedProject = step.projectId
                        ? projects.find((p) => p.id === step.projectId)
                        : undefined;
                      const missingResource = Boolean(step.resourceId && !linkedResource);
                      const missingProject = Boolean(step.projectId && !linkedProject);
                      const isLocal =
                        linkedResource?.type === 'local-file' ||
                        linkedResource?.type === 'local-folder';
                      const stepMeta = STEP_STATUS_META[step.status];

                      return (
                        <div
                          key={step.id}
                          className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            <span className="text-xs font-mono-num text-[var(--text-muted)] w-6 pt-0.5 shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="text-sm font-medium text-[var(--text-primary)]">
                                {step.title}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                                <span className={stepMeta.colorClass}>{stepMeta.label}</span>

                                {linkedResource && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                                      <BookOpen className="w-3 h-3 text-[var(--accent-cyan)]" />
                                      {linkedResource.title} ({RESOURCE_TYPE_LABELS[linkedResource.type]})
                                    </span>
                                  </>
                                )}

                                {linkedProject && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                                      <FolderKanban className="w-3 h-3 text-[var(--accent-secondary)]" />
                                      Project: {linkedProject.name}
                                    </span>
                                  </>
                                )}

                                {(missingResource || missingProject) && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-amber-600 dark:text-amber-400">
                                      Linked {missingResource ? 'resource' : 'project'} was removed
                                    </span>
                                  </>
                                )}
                              </div>

                              {step.notes && (
                                <p className="text-xs text-[var(--text-muted)]">{step.notes}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0 pl-9 lg:pl-0">
                            <select
                              aria-label={`Status for ${step.title}`}
                              value={step.status}
                              onChange={(e) =>
                                updateLearningPathStep(path.id, step.id, {
                                  status: e.target.value as LearningStepStatus,
                                })
                              }
                              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                            >
                              <option value="not-started">Not started</option>
                              <option value="in-progress">In progress</option>
                              <option value="completed">Completed</option>
                            </select>

                            {(linkedResource || linkedProject) && (
                              <button
                                type="button"
                                onClick={() => handleOpenStepTarget(step)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:opacity-90 whitespace-nowrap"
                              >
                                {linkedProject ? (
                                  <>
                                    Open Project
                                    <ArrowRight className="w-3 h-3" />
                                  </>
                                ) : isLocal ? (
                                  <>
                                    <FolderOpen className="w-3 h-3" />
                                    Open Local
                                  </>
                                ) : linkedResource?.url ? (
                                  <>
                                    Open External
                                    <ExternalLink className="w-3 h-3" />
                                  </>
                                ) : (
                                  <>
                                    Open Activity
                                    <ArrowRight className="w-3 h-3" />
                                  </>
                                )}
                              </button>
                            )}

                            <ActionMenu
                              ariaLabel={`Actions for step ${step.title}`}
                              items={[
                                {
                                  label: 'Edit step',
                                  icon: <Edit3 className="w-3.5 h-3.5" />,
                                  onClick: () =>
                                    openModal({
                                      type: 'path-step',
                                      editId: step.id,
                                      defaultLearningPathId: path.id,
                                      defaultActivityId: path.activityId,
                                    }),
                                },
                                {
                                  label: 'Log study session',
                                  icon: <Clock className="w-3.5 h-3.5" />,
                                  onClick: () =>
                                    openModal({
                                      type: 'session',
                                      defaultSessionTargetType: 'path-step',
                                      defaultLearningPathId: path.id,
                                      defaultLearningStepId: step.id,
                                      defaultActivityId: path.activityId,
                                    }),
                                },
                                {
                                  label: 'Add to review queue',
                                  icon: <BookmarkPlus className="w-3.5 h-3.5" />,
                                  onClick: () =>
                                    openModal({
                                      type: 'review',
                                      defaultReviewTargetType: 'path-step',
                                      defaultLearningPathId: path.id,
                                      defaultLearningStepId: step.id,
                                    }),
                                },
                                {
                                  label: 'Move step up',
                                  icon: <ArrowUp className="w-3.5 h-3.5" />,
                                  separatorBefore: true,
                                  disabled: idx === 0,
                                  onClick: () =>
                                    reorderLearningPathStep(path.id, step.id, 'up'),
                                },
                                {
                                  label: 'Move step down',
                                  icon: <ArrowDown className="w-3.5 h-3.5" />,
                                  disabled: idx === sortedSteps.length - 1,
                                  onClick: () =>
                                    reorderLearningPathStep(path.id, step.id, 'down'),
                                },
                                {
                                  label: 'Remove step',
                                  icon: <Trash2 className="w-3.5 h-3.5" />,
                                  danger: true,
                                  separatorBefore: true,
                                  onClick: () => setRemoveStepTarget({ pathId: path.id, step }),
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
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletePathTarget)}
        title="Delete Learning Path"
        description={
          deletePathTarget
            ? `Delete "${deletePathTarget.title}"? Your linked courses, resources, and projects will remain untouched in your workspace.`
            : ''
        }
        confirmLabel="Delete Path"
        onConfirm={async () => {
          if (deletePathTarget) {
            await deleteLearningPath(deletePathTarget.id);
            setDeletePathTarget(null);
          }
        }}
        onCancel={() => setDeletePathTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(removeStepTarget)}
        title="Remove Step"
        description={
          removeStepTarget
            ? `Remove step "${removeStepTarget.step.title}" from this learning path? The underlying resource or project will not be deleted.`
            : ''
        }
        confirmLabel="Remove Step"
        onConfirm={async () => {
          if (removeStepTarget) {
            await removeLearningPathStep(
              removeStepTarget.pathId,
              removeStepTarget.step.id
            );
            setRemoveStepTarget(null);
          }
        }}
        onCancel={() => setRemoveStepTarget(null)}
      />
    </div>
  );
}
