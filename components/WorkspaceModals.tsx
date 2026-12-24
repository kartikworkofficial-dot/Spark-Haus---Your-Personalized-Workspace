'use client';

import React, { useEffect, useState } from 'react';
import { FolderOpen, FileUp, X } from 'lucide-react';
import { ACTIVITY_ICON_OPTIONS, ActivityIcon } from './ActivityIcon';
import {
  LearningPathForm,
  LearningPathStepForm,
  MilestoneForm,
  ReviewQueueForm,
  StudySessionForm,
} from './Version3Modals';
import {
  NOTE_LIMITS,
  type ActivityColor,
  type ActivityIconKey,
  type ActivityStatus,
  type NoteTargetType,
  type ResourceStatus,
  type ResourceType,
  type TaskPriority,
} from '@/lib/types';
import {
  ACTIVITY_COLOR_STYLES,
  RESOURCE_TYPE_LABELS,
  supportsFileSystemAccess,
  toLocalDateKey,
  validateExternalUrl,
} from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

export function WorkspaceModals() {
  const {
    modalRequest,
    closeModal,
    activities,
    projects,
    resources,
    tasks,
    createActivity,
    updateActivity,
    createResource,
    updateResource,
    createProject,
    updateProject,
    createTask,
    updateTask,
    createNote,
    navigate,
  } = useWorkspace();

  if (!modalRequest.type) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        {modalRequest.type === 'activity' && (
          <ActivityForm
            editId={modalRequest.editId}
            activities={activities}
            onClose={closeModal}
            onSave={async (data, editId) => {
              if (editId) {
                await updateActivity(editId, data);
              } else {
                const created = await createActivity(data);
                navigate('activity', { activityId: created.id });
              }
              closeModal();
            }}
          />
        )}

        {modalRequest.type === 'resource' && (
          <ResourceForm
            editId={modalRequest.editId}
            defaultActivityId={modalRequest.defaultActivityId}
            defaultProjectId={modalRequest.defaultProjectId}
            activities={activities}
            projects={projects}
            resources={resources}
            onClose={closeModal}
            onSave={async (data, editId, handle) => {
              if (editId) {
                await updateResource(editId, data, handle);
              } else {
                await createResource({ ...data, fileHandle: handle });
              }
              closeModal();
            }}
          />
        )}

        {modalRequest.type === 'project' && (
          <ProjectForm
            editId={modalRequest.editId}
            defaultActivityId={modalRequest.defaultActivityId}
            activities={activities}
            projects={projects}
            onClose={closeModal}
            onSave={async (data, editId) => {
              if (editId) {
                await updateProject(editId, data);
              } else {
                const created = await createProject(data);
                navigate('project', { activityId: created.activityId, projectId: created.id });
              }
              closeModal();
            }}
          />
        )}

        {modalRequest.type === 'task' && (
          <TaskForm
            editId={modalRequest.editId}
            defaultActivityId={modalRequest.defaultActivityId}
            defaultProjectId={modalRequest.defaultProjectId}
            defaultPlannedDay={modalRequest.defaultPlannedDay}
            activities={activities}
            projects={projects}
            tasks={tasks}
            onClose={closeModal}
            onSave={async (data, editId) => {
              if (editId) {
                await updateTask(editId, data);
              } else {
                await createTask(data);
              }
              closeModal();
            }}
          />
        )}

        {modalRequest.type === 'note' && (
          <NoteQuickForm
            defaultActivityId={modalRequest.defaultActivityId}
            defaultProjectId={modalRequest.defaultProjectId}
            activities={activities}
            projects={projects}
            resources={resources}
            onClose={closeModal}
            onSave={async (data) => {
              const created = await createNote(data);
              closeModal();
              navigate('notes', { noteId: created.id });
            }}
          />
        )}

        {modalRequest.type === 'path' && (
          <LearningPathForm
            editId={modalRequest.editId}
            defaultActivityId={modalRequest.defaultActivityId}
            onClose={closeModal}
          />
        )}

        {modalRequest.type === 'path-step' && modalRequest.defaultLearningPathId && (
          <LearningPathStepForm
            editId={modalRequest.editId}
            pathId={modalRequest.defaultLearningPathId}
            defaultActivityId={modalRequest.defaultActivityId}
            onClose={closeModal}
          />
        )}

        {modalRequest.type === 'milestone' && (
          <MilestoneForm
            editId={modalRequest.editId}
            projectId={modalRequest.defaultProjectId}
            activityId={modalRequest.defaultActivityId}
            onClose={closeModal}
          />
        )}

        {modalRequest.type === 'session' && (
          <StudySessionForm
            editId={modalRequest.editId}
            defaultDurationMinutes={modalRequest.defaultDurationMinutes}
            defaultTargetType={modalRequest.defaultSessionTargetType}
            defaultActivityId={modalRequest.defaultActivityId}
            defaultResourceId={modalRequest.defaultResourceId}
            defaultProjectId={modalRequest.defaultProjectId}
            defaultLearningPathId={modalRequest.defaultLearningPathId}
            defaultLearningStepId={modalRequest.defaultLearningStepId}
            onClose={closeModal}
          />
        )}

        {modalRequest.type === 'review' && (
          <ReviewQueueForm
            editId={modalRequest.editId}
            defaultTargetType={modalRequest.defaultReviewTargetType}
            defaultNoteId={modalRequest.defaultNoteId}
            defaultResourceId={modalRequest.defaultResourceId}
            defaultLearningPathId={modalRequest.defaultLearningPathId}
            defaultLearningStepId={modalRequest.defaultLearningStepId}
            onClose={closeModal}
          />
        )}
      </div>
    </div>
  );
}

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

function ActivityForm({
  editId,
  activities,
  onClose,
  onSave,
}: {
  editId?: string;
  activities: ReturnType<typeof useWorkspace>['activities'];
  onClose: () => void;
  onSave: (
    data: {
      name: string;
      description: string;
      color: ActivityColor;
      icon: ActivityIconKey;
      status: ActivityStatus;
      nextAction: string;
      progressMode: 'manual' | 'tasks' | 'lessons';
      progressPercent: number;
    },
    editId?: string
  ) => Promise<void>;
}) {
  const existing = editId ? activities.find((a) => a.id === editId) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [color, setColor] = useState<ActivityColor>(existing?.color ?? 'cyan');
  const [icon, setIcon] = useState<ActivityIconKey>(existing?.icon ?? 'cpu');
  const [status, setStatus] = useState<ActivityStatus>(existing?.status ?? 'active');
  const [nextAction, setNextAction] = useState(existing?.nextAction ?? '');
  const [progressMode, setProgressMode] = useState<'manual' | 'tasks' | 'lessons'>(
    existing?.progressMode ?? 'manual'
  );
  const [progressPercent, setProgressPercent] = useState<number>(existing?.progressPercent ?? 0);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Activity name is required.');
      return;
    }
    setSubmitting(true);
    try {
      await onSave(
        {
          name,
          description,
          color,
          icon,
          status,
          nextAction,
          progressMode,
          progressPercent,
        },
        editId
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ModalHeader title={existing ? 'Edit Activity' : 'Create Activity'} onClose={onClose} />
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Activity Name *
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., AI Engineering, Mechatronics Systems, Robotics Lab"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          autoFocus
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Description
        </label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What are you learning, building, or organizing here?"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Color Identity
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(ACTIVITY_COLOR_STYLES) as ActivityColor[]).map((c) => {
              const style = ACTIVITY_COLOR_STYLES[c];
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border text-left transition-colors ${
                    color === c
                      ? `${style.bg} ${style.text} ${style.border}`
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {style.label.split(' ')[1] || style.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Icon
          </label>
          <div className="grid grid-cols-5 gap-1.5">
            {ACTIVITY_ICON_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                title={opt.label}
                onClick={() => setIcon(opt.key)}
                className={`h-9 rounded-lg border flex items-center justify-center transition-colors ${
                  icon === opt.key
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <ActivityIcon icon={opt.key} className="w-4 h-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ActivityStatus)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Progress Tracking Mode
          </label>
          <select
            value={progressMode}
            onChange={(e) =>
              setProgressMode(e.target.value as 'manual' | 'tasks' | 'lessons')
            }
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="manual">Manual percentage</option>
            <option value="lessons">Average of resources/courses</option>
            <option value="tasks">Completed linked tasks</option>
          </select>
        </div>
      </div>

      {progressMode === 'manual' && (
        <div>
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
            <span>Current Progress</span>
            <span className="font-mono-num">{progressPercent}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={progressPercent}
            onChange={(e) => setProgressPercent(Number(e.target.value))}
            className="w-full accent-[var(--accent-primary)]"
          />
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Next Action
        </label>
        <input
          type="text"
          value={nextAction}
          onChange={(e) => setNextAction(e.target.value)}
          placeholder="Concrete next step when you return to this activity"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 disabled:opacity-50"
        >
          {existing ? 'Save Changes' : 'Create Activity'}
        </button>
      </div>
    </form>
  );
}

function ResourceForm({
  editId,
  defaultActivityId,
  defaultProjectId,
  activities,
  projects,
  resources,
  onClose,
  onSave,
}: {
  editId?: string;
  defaultActivityId?: string;
  defaultProjectId?: string;
  activities: ReturnType<typeof useWorkspace>['activities'];
  projects: ReturnType<typeof useWorkspace>['projects'];
  resources: ReturnType<typeof useWorkspace>['resources'];
  onClose: () => void;
  onSave: (
    data: {
      activityId: string;
      projectId?: string;
      title: string;
      type: ResourceType;
      platform: string;
      url?: string;
      localName?: string;
      description: string;
      status: ResourceStatus;
      progressType: 'percent' | 'lessons';
      progressPercent: number;
      completedLessons: number;
      totalLessons: number;
      notes: string;
    },
    editId?: string,
    handle?: FileSystemHandle
  ) => Promise<void>;
}) {
  const existing = editId ? resources.find((r) => r.id === editId) : undefined;
  const [activityId, setActivityId] = useState(
    existing?.activityId ?? defaultActivityId ?? activities[0]?.id ?? ''
  );
  const [projectId, setProjectId] = useState(existing?.projectId ?? defaultProjectId ?? '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [type, setType] = useState<ResourceType>(existing?.type ?? 'course');
  const [platform, setPlatform] = useState(existing?.platform ?? '');
  const [url, setUrl] = useState(existing?.url ?? '');
  const [localName, setLocalName] = useState(existing?.localName ?? '');
  const [pickedHandle, setPickedHandle] = useState<FileSystemHandle | undefined>(undefined);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [status, setStatus] = useState<ResourceStatus>(existing?.status ?? 'not-started');
  const [progressType, setProgressType] = useState<'percent' | 'lessons'>(
    existing?.progressType ?? 'percent'
  );
  const [progressPercent, setProgressPercent] = useState<number>(existing?.progressPercent ?? 0);
  const [completedLessons, setCompletedLessons] = useState<number>(
    existing?.completedLessons ?? 0
  );
  const [totalLessons, setTotalLessons] = useState<number>(existing?.totalLessons ?? 10);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const availableProjects = projects.filter((p) => p.activityId === activityId);
  const isLocalType = type === 'local-file' || type === 'local-folder';
  const fsSupported = supportsFileSystemAccess();

  const handlePickLocal = async () => {
    setError('');
    if (!fsSupported) {
      setError('This browser does not support File System Access API. You can still enter a label for your local path.');
      return;
    }
    try {
      if (type === 'local-folder') {
        const handle = await (
          window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }
        ).showDirectoryPicker();
        setPickedHandle(handle);
        setLocalName(handle.name);
        if (!title.trim()) setTitle(handle.name);
        if (!platform.trim()) setPlatform('Local Folder');
      } else {
        const [handle] = await (
          window as unknown as { showOpenFilePicker: () => Promise<FileSystemFileHandle[]> }
        ).showOpenFilePicker();
        setPickedHandle(handle);
        setLocalName(handle.name);
        if (!title.trim()) setTitle(handle.name);
        if (!platform.trim()) setPlatform('Local File');
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setError('Could not access selected local file or folder.');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!activityId) {
      setError('Create or select an activity first.');
      return;
    }
    if (!title.trim()) {
      setError('Resource title is required.');
      return;
    }
    let normalizedUrl: string | undefined;
    if (!isLocalType && url.trim()) {
      const check = validateExternalUrl(url);
      if (!check.valid) {
        setError(check.error || 'Enter a valid external URL.');
        return;
      }
      normalizedUrl = check.normalized;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          activityId,
          projectId: projectId || undefined,
          title,
          type,
          platform: platform || (isLocalType ? 'Local Device' : 'Web'),
          url: normalizedUrl,
          localName: isLocalType ? localName || title.trim() : undefined,
          description,
          status,
          progressType,
          progressPercent,
          completedLessons,
          totalLessons,
          notes,
        },
        editId,
        pickedHandle
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (activities.length === 0) {
    return (
      <div className="space-y-4">
        <ModalHeader title="Add Course or Resource" onClose={onClose} />
        <p className="text-sm text-[var(--text-secondary)]">
          Please create an Activity first so your course or resource has a home in your workspace.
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

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ModalHeader
        title={existing ? 'Edit Course / Resource' : 'Add Course or Resource'}
        onClose={onClose}
      />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Activity *
          </label>
          <select
            value={activityId}
            onChange={(e) => {
              setActivityId(e.target.value);
              setProjectId('');
            }}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            {activities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Project (Optional)
          </label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="">None (Activity-level)</option>
            {availableProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Resource Type
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as ResourceType)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            {(Object.keys(RESOURCE_TYPE_LABELS) as ResourceType[]).map((t) => (
              <option key={t} value={t}>
                {RESOURCE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Platform or Source
          </label>
          <input
            type="text"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            placeholder="e.g., Coursera, YouTube, MDN, Local Drive"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Title *
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Machine Learning Specialization or Kinematics Notes PDF"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      {isLocalType ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-[var(--text-primary)]">
                Local {type === 'local-folder' ? 'Folder' : 'File'} Reference
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {localName ? `Selected: ${localName}` : 'No local item linked yet'}
              </div>
            </div>
            <button
              type="button"
              onClick={handlePickLocal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap shrink-0"
            >
              {type === 'local-folder' ? (
                <FolderOpen className="w-3.5 h-3.5" />
              ) : (
                <FileUp className="w-3.5 h-3.5" />
              )}
              Browse {type === 'local-folder' ? 'Folder' : 'File'}
            </button>
          </div>
          <input
            type="text"
            value={localName}
            onChange={(e) => setLocalName(e.target.value)}
            placeholder="Optional local path or filename reminder (e.g. D:\\Mechatronics\\Labs)"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          />
        </div>
      ) : (
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            External URL
          </label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.coursera.org/..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Opens externally in a new tab without leaving or altering the original platform.
          </p>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Description
        </label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What does this resource cover?"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ResourceStatus)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="not-started">Not started</option>
            <option value="in-progress">In progress</option>
            <option value="paused">Paused</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Progress Format
          </label>
          <select
            value={progressType}
            onChange={(e) => setProgressType(e.target.value as 'percent' | 'lessons')}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="percent">Percentage (%)</option>
            <option value="lessons">Completed lessons count</option>
          </select>
        </div>
      </div>

      {progressType === 'percent' ? (
        <div>
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
            <span>Progress</span>
            <span className="font-mono-num">{progressPercent}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={progressPercent}
            onChange={(e) => setProgressPercent(Number(e.target.value))}
            className="w-full accent-[var(--accent-primary)]"
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Completed Lessons
            </label>
            <input
              type="number"
              min={0}
              value={completedLessons}
              onChange={(e) => setCompletedLessons(Math.max(0, Number(e.target.value)))}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-num text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Total Lessons
            </label>
            <input
              type="number"
              min={1}
              value={totalLessons}
              onChange={(e) => setTotalLessons(Math.max(1, Number(e.target.value)))}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-num text-[var(--text-primary)]"
            />
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Quick Notes
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional bookmark note (e.g., Left off at Week 3 Lecture 4)"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 disabled:opacity-50"
        >
          {existing ? 'Save Resource' : 'Add Resource'}
        </button>
      </div>
    </form>
  );
}

function ProjectForm({
  editId,
  defaultActivityId,
  activities,
  projects,
  onClose,
  onSave,
}: {
  editId?: string;
  defaultActivityId?: string;
  activities: ReturnType<typeof useWorkspace>['activities'];
  projects: ReturnType<typeof useWorkspace>['projects'];
  onClose: () => void;
  onSave: (
    data: {
      activityId: string;
      name: string;
      description: string;
      status: ActivityStatus;
      nextAction: string;
      progressMode: 'tasks' | 'manual';
      manualProgressPercent: number;
    },
    editId?: string
  ) => Promise<void>;
}) {
  const existing = editId ? projects.find((p) => p.id === editId) : undefined;
  const [activityId, setActivityId] = useState(
    existing?.activityId ?? defaultActivityId ?? activities[0]?.id ?? ''
  );
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [status, setStatus] = useState<ActivityStatus>(existing?.status ?? 'active');
  const [nextAction, setNextAction] = useState(existing?.nextAction ?? '');
  const [progressMode, setProgressMode] = useState<'tasks' | 'manual'>(
    existing?.progressMode ?? 'tasks'
  );
  const [manualProgressPercent, setManualProgressPercent] = useState<number>(
    existing?.manualProgressPercent ?? 0
  );
  const [error, setError] = useState('');

  if (activities.length === 0) {
    return (
      <div className="space-y-4">
        <ModalHeader title="Create Project" onClose={onClose} />
        <p className="text-sm text-[var(--text-secondary)]">
          Create an Activity first before creating a Project under it.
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
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }
    await onSave(
      {
        activityId,
        name,
        description,
        status,
        nextAction,
        progressMode,
        manualProgressPercent,
      },
      editId
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ModalHeader title={existing ? 'Edit Project' : 'Create Project'} onClose={onClose} />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Parent Activity *
        </label>
        <select
          value={activityId}
          onChange={(e) => setActivityId(e.target.value)}
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        >
          {activities.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Project Name *
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., PID Motor Controller Prototype"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          autoFocus
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Description
        </label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Scope and goal of this project"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ActivityStatus)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Progress Tracking
          </label>
          <select
            value={progressMode}
            onChange={(e) => setProgressMode(e.target.value as 'tasks' | 'manual')}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="tasks">Completed project tasks</option>
            <option value="manual">Manual percentage</option>
          </select>
        </div>
      </div>

      {progressMode === 'manual' && (
        <div>
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
            <span>Progress</span>
            <span className="font-mono-num">{manualProgressPercent}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={manualProgressPercent}
            onChange={(e) => setManualProgressPercent(Number(e.target.value))}
            className="w-full accent-[var(--accent-primary)]"
          />
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Next Action
        </label>
        <input
          type="text"
          value={nextAction}
          onChange={(e) => setNextAction(e.target.value)}
          placeholder="Next concrete step for this project"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
        >
          {existing ? 'Save Project' : 'Create Project'}
        </button>
      </div>
    </form>
  );
}

function TaskForm({
  editId,
  defaultActivityId,
  defaultProjectId,
  defaultPlannedDay,
  activities,
  projects,
  tasks,
  onClose,
  onSave,
}: {
  editId?: string;
  defaultActivityId?: string;
  defaultProjectId?: string;
  defaultPlannedDay?: string;
  activities: ReturnType<typeof useWorkspace>['activities'];
  projects: ReturnType<typeof useWorkspace>['projects'];
  tasks: ReturnType<typeof useWorkspace>['tasks'];
  onClose: () => void;
  onSave: (
    data: {
      title: string;
      activityId?: string;
      projectId?: string;
      plannedDay: string;
      dueDate?: string;
      priority: TaskPriority;
    },
    editId?: string
  ) => Promise<void>;
}) {
  const existing = editId ? tasks.find((t) => t.id === editId) : undefined;
  const [title, setTitle] = useState(existing?.title ?? '');
  const [activityId, setActivityId] = useState(existing?.activityId ?? defaultActivityId ?? '');
  const [projectId, setProjectId] = useState(existing?.projectId ?? defaultProjectId ?? '');
  const [plannedDay, setPlannedDay] = useState(
    existing?.plannedDay ?? defaultPlannedDay ?? toLocalDateKey()
  );
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? '');
  const [priority, setPriority] = useState<TaskPriority>(existing?.priority ?? 'medium');
  const [error, setError] = useState('');

  const availableProjects = activityId
    ? projects.filter((p) => p.activityId === activityId)
    : projects;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }
    await onSave(
      {
        title,
        activityId: activityId || undefined,
        projectId: projectId || undefined,
        plannedDay,
        dueDate: dueDate || undefined,
        priority,
      },
      editId
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ModalHeader title={existing ? 'Edit Task' : 'Add Task'} onClose={onClose} />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Task Title *
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What do you intend to work on?"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          autoFocus
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Activity (Optional)
          </label>
          <select
            value={activityId}
            onChange={(e) => {
              setActivityId(e.target.value);
              setProjectId('');
            }}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="">General Workspace</option>
            {activities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Project (Optional)
          </label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="">None</option>
            {availableProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Planned Day
          </label>
          <input
            type="date"
            value={plannedDay}
            onChange={(e) => setPlannedDay(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-num text-[var(--text-primary)]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Due Date (Optional)
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-num text-[var(--text-primary)]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Priority
          </label>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
        >
          {existing ? 'Save Task' : 'Add Task'}
        </button>
      </div>
    </form>
  );
}

function NoteQuickForm({
  defaultActivityId,
  defaultProjectId,
  activities,
  projects,
  resources,
  onClose,
  onSave,
}: {
  defaultActivityId?: string;
  defaultProjectId?: string;
  activities: ReturnType<typeof useWorkspace>['activities'];
  projects: ReturnType<typeof useWorkspace>['projects'];
  resources: ReturnType<typeof useWorkspace>['resources'];
  onClose: () => void;
  onSave: (data: {
    title: string;
    content: string;
    targetType: NoteTargetType;
    activityId?: string;
    projectId?: string;
    resourceId?: string;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [targetType, setTargetType] = useState<NoteTargetType>(
    defaultProjectId ? 'project' : defaultActivityId ? 'activity' : 'workspace'
  );
  const [activityId, setActivityId] = useState(defaultActivityId ?? activities[0]?.id ?? '');
  const [projectId, setProjectId] = useState(defaultProjectId ?? '');
  const [resourceId, setResourceId] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');

  const handleTargetTypeChange = (nextType: NoteTargetType) => {
    setTargetType(nextType);
    if (nextType === 'project' && !projectId && projects.length > 0) {
      setProjectId(projects[0].id);
      setActivityId(projects[0].activityId);
    }
    if ((nextType === 'course' || nextType === 'resource') && !resourceId && resources.length > 0) {
      setResourceId(resources[0].id);
      setActivityId(resources[0].activityId);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Note title is required.');
      return;
    }
    if (title.trim().length > NOTE_LIMITS.TITLE_MAX_LENGTH) {
      setError(`Title must be under ${NOTE_LIMITS.TITLE_MAX_LENGTH} characters.`);
      return;
    }
    await onSave({
      title,
      content,
      targetType,
      activityId: targetType === 'workspace' ? undefined : activityId || undefined,
      projectId: targetType === 'project' ? projectId || undefined : undefined,
      resourceId:
        targetType === 'course' || targetType === 'resource' ? resourceId || undefined : undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ModalHeader title="Create Note" onClose={onClose} />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Note Title *
        </label>
        <input
          type="text"
          maxLength={NOTE_LIMITS.TITLE_MAX_LENGTH}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Transformer Attention Notes"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          autoFocus
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Attach To
          </label>
          <select
            value={targetType}
            onChange={(e) => handleTargetTypeChange(e.target.value as NoteTargetType)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="workspace">Workspace (General)</option>
            <option value="activity">Activity</option>
            <option value="project">Project</option>
            <option value="course">Course</option>
            <option value="resource">Resource</option>
          </select>
        </div>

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

        {targetType === 'project' && (
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Project
            </label>
            <select
              value={projectId}
              onChange={(e) => {
                const p = projects.find((item) => item.id === e.target.value);
                setProjectId(e.target.value);
                if (p) setActivityId(p.activityId);
              }}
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

        {(targetType === 'course' || targetType === 'resource') && (
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Course / Resource
            </label>
            <select
              value={resourceId}
              onChange={(e) => {
                const r = resources.find((item) => item.id === e.target.value);
                setResourceId(e.target.value);
                if (r) setActivityId(r.activityId);
              }}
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
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Content (supports # Headings, - Lists, [Link](url))
        </label>
        <textarea
          rows={5}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="# Key Takeaways&#10;- First insight&#10;- [Reference doc](https://...)"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
        >
          Save Note
        </button>
      </div>
    </form>
  );
}
