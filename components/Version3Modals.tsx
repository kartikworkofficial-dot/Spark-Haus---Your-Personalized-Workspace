'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import type {
  LearningStepStatus,
  MilestoneStatus,
  ReviewTargetType,
  StudySessionTargetType,
} from '@/lib/types';
import { toLocalDateKey } from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between pb-4 mb-4 border-b border-[var(--border-subtle)]">
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close modal"
        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function LearningPathForm({
  editId,
  defaultActivityId,
  onClose,
}: {
  editId?: string;
  defaultActivityId?: string;
  onClose: () => void;
}) {
  const { learningPaths, activities, createLearningPath, updateLearningPath } = useWorkspace();
  const existing = editId ? learningPaths.find((p) => p.id === editId) : undefined;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [activityId, setActivityId] = useState(
    existing?.activityId ?? defaultActivityId ?? ''
  );
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Learning path title is required.');
      return;
    }
    if (existing) {
      await updateLearningPath(existing.id, {
        title: title.trim(),
        description: description.trim(),
        activityId: activityId || undefined,
      });
    } else {
      await createLearningPath({
        title,
        description,
        activityId: activityId || undefined,
      });
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ModalHeader
        title={existing ? 'Edit Learning Path' : 'Create Learning Path'}
        onClose={onClose}
      />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Path Title *
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Backend & AI Application Track"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          autoFocus
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Activity (Optional)
        </label>
        <select
          value={activityId}
          onChange={(e) => setActivityId(e.target.value)}
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        >
          <option value="">General (spans multiple or any area)</option>
          {activities.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Description (Optional)
        </label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What progression or skill sequence does this path represent?"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
        >
          {existing ? 'Save Path' : 'Create Path'}
        </button>
      </div>
    </form>
  );
}

export function LearningPathStepForm({
  editId,
  pathId,
  defaultActivityId,
  onClose,
}: {
  editId?: string;
  pathId: string;
  defaultActivityId?: string;
  onClose: () => void;
}) {
  const {
    learningPaths,
    resources,
    projects,
    activities,
    addLearningPathStep,
    updateLearningPathStep,
  } = useWorkspace();

  const path = learningPaths.find((p) => p.id === pathId);
  const existing = editId && path ? path.steps.find((s) => s.id === editId) : undefined;

  const initialLinkKind: 'resource' | 'project' | 'none' = existing?.projectId
    ? 'project'
    : existing?.resourceId
    ? 'resource'
    : 'resource';

  const [linkKind, setLinkKind] = useState<'resource' | 'project' | 'none'>(initialLinkKind);
  const [resourceId, setResourceId] = useState(existing?.resourceId ?? '');
  const [projectId, setProjectId] = useState(existing?.projectId ?? '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [status, setStatus] = useState<LearningStepStatus>(
    existing?.status ?? 'not-started'
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState('');

  const activityScopedResources = defaultActivityId
    ? [...resources].sort((a, b) =>
        a.activityId === defaultActivityId && b.activityId !== defaultActivityId
          ? -1
          : b.activityId === defaultActivityId && a.activityId !== defaultActivityId
          ? 1
          : 0
      )
    : resources;

  const activityNameMap = new Map(activities.map((a) => [a.id, a.name]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Step title is required.');
      return;
    }
    const payload = {
      title: title.trim(),
      resourceId: linkKind === 'resource' ? resourceId || undefined : undefined,
      projectId: linkKind === 'project' ? projectId || undefined : undefined,
      status,
      notes: notes.trim() || undefined,
    };
    if (existing) {
      await updateLearningPathStep(pathId, existing.id, payload);
    } else {
      await addLearningPathStep(pathId, payload);
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ModalHeader
        title={existing ? 'Edit Path Step' : 'Add Step to Learning Path'}
        onClose={onClose}
      />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Link Existing Item
          </label>
          <select
            value={linkKind}
            onChange={(e) => {
              const next = e.target.value as 'resource' | 'project' | 'none';
              setLinkKind(next);
              if (next !== 'resource') setResourceId('');
              if (next !== 'project') setProjectId('');
            }}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="resource">Course / Resource</option>
            <option value="project">Project</option>
            <option value="none">Standalone step (no link)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as LearningStepStatus)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="not-started">Not started</option>
            <option value="in-progress">In progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      {linkKind === 'resource' && (
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Course or Resource
          </label>
          <select
            value={resourceId}
            onChange={(e) => {
              const id = e.target.value;
              setResourceId(id);
              const found = resources.find((r) => r.id === id);
              if (found && !title.trim()) setTitle(found.title);
            }}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="">Select existing course or resource...</option>
            {activityScopedResources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title} ({activityNameMap.get(r.activityId) ?? 'Activity'})
              </option>
            ))}
          </select>
        </div>
      )}

      {linkKind === 'project' && (
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Project
          </label>
          <select
            value={projectId}
            onChange={(e) => {
              const id = e.target.value;
              setProjectId(id);
              const found = projects.find((p) => p.id === id);
              if (found && !title.trim()) setTitle(found.name);
            }}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="">Select existing project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({activityNameMap.get(p.activityId) ?? 'Activity'})
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Step Title *
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Python Foundations"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          autoFocus
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Notes (Optional)
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Focus on modules 1-4 before moving to APIs"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
        >
          {existing ? 'Save Step' : 'Add Step'}
        </button>
      </div>
    </form>
  );
}

export function MilestoneForm({
  editId,
  projectId,
  activityId,
  onClose,
}: {
  editId?: string;
  projectId?: string;
  activityId?: string;
  onClose: () => void;
}) {
  const { milestones, projects, createMilestone, updateMilestone } = useWorkspace();
  const existing = editId ? milestones.find((m) => m.id === editId) : undefined;
  const resolvedProject =
    projects.find((p) => p.id === (existing?.projectId ?? projectId)) ?? projects[0];

  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [targetDate, setTargetDate] = useState(existing?.targetDate ?? '');
  const [status, setStatus] = useState<MilestoneStatus>(
    existing?.status ?? 'not-started'
  );
  const [error, setError] = useState('');

  if (!resolvedProject) {
    return (
      <div className="space-y-4">
        <ModalHeader title="Add Project Milestone" onClose={onClose} />
        <p className="text-sm text-[var(--text-secondary)]">
          Create a project first before adding milestones.
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white"
          >
            OK
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Milestone title is required.');
      return;
    }
    if (existing) {
      await updateMilestone(existing.id, {
        title: title.trim(),
        description: description.trim(),
        targetDate: targetDate || undefined,
        status,
      });
    } else {
      await createMilestone({
        projectId: resolvedProject.id,
        activityId: activityId ?? resolvedProject.activityId,
        title,
        description,
        targetDate: targetDate || undefined,
        status,
      });
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ModalHeader
        title={existing ? 'Edit Milestone' : 'Add Project Milestone'}
        onClose={onClose}
      />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Milestone Outcome *
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Hardware bench test passing at 1kHz"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          autoFocus
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Description (Optional)
        </label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What defines this milestone as complete?"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Target Date (Optional)
          </label>
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-num text-[var(--text-primary)]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as MilestoneStatus)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="not-started">Not started</option>
            <option value="in-progress">In progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
        >
          {existing ? 'Save Milestone' : 'Add Milestone'}
        </button>
      </div>
    </form>
  );
}

export function StudySessionForm({
  editId,
  defaultDurationMinutes,
  defaultTargetType,
  defaultActivityId,
  defaultResourceId,
  defaultProjectId,
  defaultLearningPathId,
  defaultLearningStepId,
  onClose,
}: {
  editId?: string;
  defaultDurationMinutes?: number;
  defaultTargetType?: StudySessionTargetType;
  defaultActivityId?: string;
  defaultResourceId?: string;
  defaultProjectId?: string;
  defaultLearningPathId?: string;
  defaultLearningStepId?: string;
  onClose: () => void;
}) {
  const {
    studySessions,
    activities,
    resources,
    projects,
    learningPaths,
    createStudySession,
    updateStudySession,
  } = useWorkspace();

  const existing = editId ? studySessions.find((s) => s.id === editId) : undefined;

  const [date, setDate] = useState(existing?.date ?? toLocalDateKey());
  const [durationMinutes, setDurationMinutes] = useState<number>(
    existing?.durationMinutes ?? defaultDurationMinutes ?? 45
  );
  const [targetType, setTargetType] = useState<StudySessionTargetType>(
    existing?.targetType ?? defaultTargetType ?? 'general'
  );
  const [activityId, setActivityId] = useState(
    existing?.activityId ?? defaultActivityId ?? activities[0]?.id ?? ''
  );
  const [resourceId, setResourceId] = useState(
    existing?.resourceId ?? defaultResourceId ?? resources[0]?.id ?? ''
  );
  const [projectId, setProjectId] = useState(
    existing?.projectId ?? defaultProjectId ?? projects[0]?.id ?? ''
  );
  const [learningPathId, setLearningPathId] = useState(
    existing?.learningPathId ?? defaultLearningPathId ?? learningPaths[0]?.id ?? ''
  );
  const [learningStepId, setLearningStepId] = useState(
    existing?.learningStepId ??
      defaultLearningStepId ??
      learningPaths[0]?.steps[0]?.id ??
      ''
  );
  const [workedOn, setWorkedOn] = useState(existing?.workedOn ?? '');
  const [outcome, setOutcome] = useState(existing?.outcome ?? '');
  const [error, setError] = useState('');

  const selectedPath = learningPaths.find((lp) => lp.id === learningPathId);
  const selectedPathSteps = selectedPath
    ? [...selectedPath.steps].sort((a, b) => a.sortOrder - b.sortOrder)
    : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workedOn.trim()) {
      setError('Please describe what you worked on.');
      return;
    }
    if (!Number.isFinite(durationMinutes) || durationMinutes < 1) {
      setError('Duration must be at least 1 minute.');
      return;
    }
    const payload = {
      date: date || toLocalDateKey(),
      durationMinutes: Math.round(durationMinutes),
      workedOn: workedOn.trim(),
      outcome: outcome.trim(),
      targetType,
      activityId: targetType === 'activity' ? activityId || undefined : undefined,
      resourceId: targetType === 'resource' ? resourceId || undefined : undefined,
      projectId: targetType === 'project' ? projectId || undefined : undefined,
      learningPathId: targetType === 'path-step' ? learningPathId || undefined : undefined,
      learningStepId: targetType === 'path-step' ? learningStepId || undefined : undefined,
    };

    if (existing) {
      await updateStudySession(existing.id, payload);
    } else {
      await createStudySession(payload);
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ModalHeader
        title={existing ? 'Edit Study Session' : 'Log Study Session'}
        onClose={onClose}
      />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-num text-[var(--text-primary)]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Duration (minutes) *
          </label>
          <input
            type="number"
            min={1}
            max={1440}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Math.max(1, Number(e.target.value) || 1))}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-num text-[var(--text-primary)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Link To (Optional)
          </label>
          <select
            value={targetType}
            onChange={(e) => setTargetType(e.target.value as StudySessionTargetType)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="general">General Study</option>
            <option value="resource">Course / Resource</option>
            <option value="path-step">Learning Path Step</option>
            <option value="project">Project</option>
            <option value="activity">Activity</option>
          </select>
        </div>

        {targetType === 'resource' && (
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Course / Resource
            </label>
            <select
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {resources.length === 0 ? (
                <option value="">No resources yet</option>
              ) : (
                resources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        {targetType === 'project' && (
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Project
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {projects.length === 0 ? (
                <option value="">No projects yet</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        {targetType === 'activity' && (
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Activity
            </label>
            <select
              value={activityId}
              onChange={(e) => setActivityId(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {activities.length === 0 ? (
                <option value="">No activities yet</option>
              ) : (
                activities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))
              )}
            </select>
          </div>
        )}
      </div>

      {targetType === 'path-step' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Learning Path
            </label>
            <select
              value={learningPathId}
              onChange={(e) => {
                const nextPath = learningPaths.find((lp) => lp.id === e.target.value);
                setLearningPathId(e.target.value);
                setLearningStepId(nextPath?.steps[0]?.id ?? '');
              }}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {learningPaths.length === 0 ? (
                <option value="">No learning paths yet</option>
              ) : (
                learningPaths.map((lp) => (
                  <option key={lp.id} value={lp.id}>
                    {lp.title}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Path Step (Optional)
            </label>
            <select
              value={learningStepId}
              onChange={(e) => setLearningStepId(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="">Whole path</option>
              {selectedPathSteps.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          What I worked on *
        </label>
        <input
          type="text"
          value={workedOn}
          onChange={(e) => setWorkedOn(e.target.value)}
          placeholder="e.g., Implemented REST auth endpoints and wrote integration tests"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          autoFocus
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Outcome or takeaway
        </label>
        <textarea
          rows={2}
          value={outcome}
          onChange={(e) => setOutcome(e.target.value)}
          placeholder="Key insight, blocker cleared, or where to pick up next time"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
        >
          {existing ? 'Save Session' : 'Log Session'}
        </button>
      </div>
    </form>
  );
}

export function ReviewQueueForm({
  editId,
  defaultTargetType,
  defaultNoteId,
  defaultResourceId,
  defaultLearningPathId,
  defaultLearningStepId,
  onClose,
}: {
  editId?: string;
  defaultTargetType?: ReviewTargetType;
  defaultNoteId?: string;
  defaultResourceId?: string;
  defaultLearningPathId?: string;
  defaultLearningStepId?: string;
  onClose: () => void;
}) {
  const {
    reviewQueue,
    notes,
    resources,
    learningPaths,
    addToReviewQueue,
    updateReviewQueueItem,
  } = useWorkspace();

  const existing = editId ? reviewQueue.find((r) => r.id === editId) : undefined;

  const [targetType, setTargetType] = useState<ReviewTargetType>(
    existing?.targetType ?? defaultTargetType ?? (notes.length > 0 ? 'note' : 'resource')
  );
  const [noteId, setNoteId] = useState(existing?.noteId ?? defaultNoteId ?? notes[0]?.id ?? '');
  const [resourceId, setResourceId] = useState(
    existing?.resourceId ?? defaultResourceId ?? resources[0]?.id ?? ''
  );
  const [learningPathId, setLearningPathId] = useState(
    existing?.learningPathId ?? defaultLearningPathId ?? learningPaths[0]?.id ?? ''
  );
  const [learningStepId, setLearningStepId] = useState(
    existing?.learningStepId ??
      defaultLearningStepId ??
      learningPaths[0]?.steps[0]?.id ??
      ''
  );
  const [reviewDate, setReviewDate] = useState(existing?.reviewDate ?? '');
  const [reason, setReason] = useState(existing?.reason ?? '');
  const [error, setError] = useState('');

  const selectedPath = learningPaths.find((lp) => lp.id === learningPathId);
  const selectedPathSteps = selectedPath
    ? [...selectedPath.steps].sort((a, b) => a.sortOrder - b.sortOrder)
    : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (targetType === 'note' && !noteId) {
      setError('Select an existing note to add.');
      return;
    }
    if (targetType === 'resource' && !resourceId) {
      setError('Select an existing course or resource to add.');
      return;
    }
    if (targetType === 'path-step' && (!learningPathId || !learningStepId)) {
      setError('Select a learning path and step to add.');
      return;
    }

    if (existing) {
      await updateReviewQueueItem(existing.id, {
        reviewDate: reviewDate || undefined,
        reason: reason.trim() || undefined,
      });
    } else {
      await addToReviewQueue({
        targetType,
        noteId: targetType === 'note' ? noteId : undefined,
        resourceId: targetType === 'resource' ? resourceId : undefined,
        learningPathId: targetType === 'path-step' ? learningPathId : undefined,
        learningStepId: targetType === 'path-step' ? learningStepId : undefined,
        reviewDate: reviewDate || undefined,
        reason: reason.trim() || undefined,
      });
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ModalHeader
        title={existing ? 'Edit Review Item' : 'Add to Review Queue'}
        onClose={onClose}
      />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {!existing && (
        <>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Item Type
            </label>
            <select
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as ReviewTargetType)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="note">Note</option>
              <option value="resource">Course / Resource</option>
              <option value="path-step">Learning Path Step</option>
            </select>
          </div>

          {targetType === 'note' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Note *
              </label>
              <select
                value={noteId}
                onChange={(e) => setNoteId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {notes.length === 0 ? (
                  <option value="">No notes available</option>
                ) : (
                  notes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          {targetType === 'resource' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Course / Resource *
              </label>
              <select
                value={resourceId}
                onChange={(e) => setResourceId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {resources.length === 0 ? (
                  <option value="">No resources available</option>
                ) : (
                  resources.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          {targetType === 'path-step' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Learning Path *
                </label>
                <select
                  value={learningPathId}
                  onChange={(e) => {
                    const nextPath = learningPaths.find((lp) => lp.id === e.target.value);
                    setLearningPathId(e.target.value);
                    setLearningStepId(nextPath?.steps[0]?.id ?? '');
                  }}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                >
                  {learningPaths.length === 0 ? (
                    <option value="">No learning paths available</option>
                  ) : (
                    learningPaths.map((lp) => (
                      <option key={lp.id} value={lp.id}>
                        {lp.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Step *
                </label>
                <select
                  value={learningStepId}
                  onChange={(e) => setLearningStepId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                >
                  {selectedPathSteps.length === 0 ? (
                    <option value="">No steps in path</option>
                  ) : (
                    selectedPathSteps.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          )}
        </>
      )}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Review Date (Optional)
        </label>
        <input
          type="date"
          value={reviewDate}
          onChange={(e) => setReviewDate(e.target.value)}
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-num text-[var(--text-primary)]"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Why revisit? (Optional)
        </label>
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g., Re-test formulas or revisit tricky section"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
        >
          {existing ? 'Save Changes' : 'Add to Queue'}
        </button>
      </div>
    </form>
  );
}
