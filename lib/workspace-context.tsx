'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from './firebase';
import { MAX_LOCAL_PREVIEW_BYTES, isBlockedActiveExtension } from './security';
import {
  deleteNoteFromCloud,
  pushNoteToCloud,
  subscribeToCloudNotes,
} from './cloud-notes';
import {
  clearAllRecentEntries,
  clearAllWorkspaceData,
  clearDeletedNoteTombstone,
  DEFAULT_SETTINGS,
  deleteActivityById,
  deleteEngineeringReviewById,
  deleteEngineeringSpecById,
  deleteKnowledgeRecordById,
  deleteLearningPathById,
  deleteMilestoneById,
  deleteNoteById,
  deleteProjectById,
  deleteProjectIntelligenceById,
  deleteResourceById,
  deleteReviewQueueItemById,
  deleteStudySessionById,
  deleteTaskById,
  deleteTechnicalDecisionById,
  exportWorkspaceJSON,
  getFileHandleRecord,
  importWorkspacePayload,
  loadFullWorkspace,
  putActivitiesBatch,
  putActivity,
  putEngineeringReview,
  putEngineeringSpec,
  putKnowledgeRecord,
  putLearningPath,
  putMilestone,
  putMilestonesBatch,
  putNote,
  putProject,
  putProjectIntelligence,
  putRecentEntry,
  putResource,
  putResourcesBatch,
  putReviewQueueItem,
  putSettings,
  putStudySession,
  putTask,
  putTechnicalDecision,
  saveFileHandle,
} from './db';
import type {
  AccentChoice,
  Activity,
  ActivityColor,
  ActivityIconKey,
  ActivityStatus,
  EngineeringLifecycleStage,
  EngineeringReview,
  EngineeringSpec,
  FocusTarget,
  KnowledgeAssessment,
  KnowledgeRecord,
  KnowledgeStatus,
  LearningPath,
  LearningPathStep,
  LearningStepStatus,
  MilestoneStatus,
  NavSection,
  Note,
  NoteTargetType,
  Project,
  ProjectIntelligenceRecord,
  ProjectMilestone,
  RecentEntry,
  Resource,
  ResourceStatus,
  ResourceType,
  ReviewQueueItem,
  ReviewTargetType,
  StudySession,
  StudySessionTargetType,
  Task,
  TaskPriority,
  TechnicalDecision,
  TechnicalDecisionStatus,
  ThemeMode,
  WorkspaceExportPayload,
  WorkspaceSettings,
} from './types';
import {
  createId,
  openSafeExternalUrl,
  supportsFileSystemAccess,
  toLocalDateKey,
  validateExternalUrl,
} from './utils-workspace';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export interface CloudSyncState {
  user: User | null;
  authReady: boolean;
  syncing: boolean;
  lastSyncedAt: string | null;
  error: string | null;
}

export interface ModalRequest {
  type:
    | 'activity'
    | 'resource'
    | 'project'
    | 'task'
    | 'note'
    | 'path'
    | 'path-step'
    | 'milestone'
    | 'session'
    | 'review'
    | null;
  editId?: string;
  defaultActivityId?: string;
  defaultProjectId?: string;
  defaultResourceId?: string;
  defaultNoteId?: string;
  defaultLearningPathId?: string;
  defaultLearningStepId?: string;
  defaultPlannedDay?: string;
  defaultDurationMinutes?: number;
  defaultSessionTargetType?: StudySessionTargetType;
  defaultReviewTargetType?: ReviewTargetType;
}

interface WorkspaceContextValue {
  loaded: boolean;
  loadError: string | null;
  activities: Activity[];
  resources: Resource[];
  projects: Project[];
  tasks: Task[];
  notes: Note[];
  recentEntries: RecentEntry[];
  learningPaths: LearningPath[];
  milestones: ProjectMilestone[];
  studySessions: StudySession[];
  reviewQueue: ReviewQueueItem[];
  knowledgeRecords: KnowledgeRecord[];
  engineeringSpecs: EngineeringSpec[];
  projectIntelligence: ProjectIntelligenceRecord[];
  technicalDecisions: TechnicalDecision[];
  engineeringReviews: EngineeringReview[];
  settings: WorkspaceSettings;
  cloud: CloudSyncState;

  // Navigation
  section: NavSection;
  selectedActivityId: string | null;
  selectedProjectId: string | null;
  selectedNoteId: string | null;
  navigate: (
    section: NavSection,
    opts?: { activityId?: string | null; projectId?: string | null; noteId?: string | null }
  ) => void;

  // Global search & quick modals
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  modalRequest: ModalRequest;
  openModal: (req: ModalRequest) => void;
  closeModal: () => void;

  // Toasts
  toasts: ToastMessage[];
  notify: (kind: ToastMessage['kind'], text: string) => void;
  dismissToast: (id: string) => void;

  // Activities
  createActivity: (input: {
    name: string;
    description: string;
    color: ActivityColor;
    icon: ActivityIconKey;
    status?: ActivityStatus;
    nextAction?: string;
    progressMode?: Activity['progressMode'];
    progressPercent?: number;
  }) => Promise<Activity>;
  updateActivity: (id: string, patch: Partial<Activity>) => Promise<void>;
  reorderActivity: (id: string, direction: 'up' | 'down') => Promise<void>;
  deleteActivity: (id: string) => Promise<void>;
  computeActivityProgress: (activity: Activity) => number;

  // Resources
  createResource: (input: {
    activityId: string;
    projectId?: string;
    title: string;
    type: ResourceType;
    platform: string;
    url?: string;
    localName?: string;
    fileHandle?: FileSystemHandle;
    description?: string;
    status?: ResourceStatus;
    progressType?: 'percent' | 'lessons';
    progressPercent?: number;
    completedLessons?: number;
    totalLessons?: number;
    notes?: string;
  }) => Promise<Resource>;
  updateResource: (id: string, patch: Partial<Resource>, newHandle?: FileSystemHandle) => Promise<void>;
  reorderResource: (activityId: string, resourceId: string, direction: 'up' | 'down') => Promise<void>;
  deleteResource: (id: string) => Promise<void>;
  openResource: (
    resource: Resource,
    onFallbackNeeded?: (resource: Resource, reason: string) => void
  ) => Promise<void>;
  reselectLocalHandle: (resource: Resource) => Promise<boolean>;

  // Projects
  createProject: (input: {
    activityId: string;
    name: string;
    description: string;
    status?: ActivityStatus;
    nextAction?: string;
    progressMode?: 'tasks' | 'manual';
    manualProgressPercent?: number;
  }) => Promise<Project>;
  updateProject: (id: string, patch: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  computeProjectProgress: (project: Project) => number;

  // Tasks
  createTask: (input: {
    title: string;
    activityId?: string;
    projectId?: string;
    plannedDay: string;
    dueDate?: string;
    priority: TaskPriority;
  }) => Promise<Task>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  toggleTaskComplete: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  // Notes (Local IndexedDB + Firestore Cloud Sync)
  createNote: (input: {
    title: string;
    content: string;
    targetType: NoteTargetType;
    activityId?: string;
    projectId?: string;
    resourceId?: string;
  }) => Promise<Note>;
  updateNote: (id: string, patch: Partial<Note>) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  signInGoogleCloudNotes: () => Promise<void>;
  signOutGoogleCloudNotes: () => Promise<void>;
  syncAllNotesNow: () => Promise<void>;

  // Continuity & Recent
  recordRecent: (entry: Omit<RecentEntry, 'id' | 'openedAt'>) => Promise<void>;
  clearRecentHistory: () => Promise<void>;
  setFocusTarget: (target: FocusTarget | undefined) => Promise<void>;

  // Settings & Backup
  updateSettings: (patch: Partial<WorkspaceSettings>) => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setAccent: (accent: AccentChoice) => Promise<void>;
  exportBackup: () => Promise<WorkspaceExportPayload>;
  importBackup: (payload: WorkspaceExportPayload, mode: 'replace' | 'merge') => Promise<void>;
  resetWorkspace: () => Promise<void>;

  // Version 3: Learning Paths
  createLearningPath: (input: {
    title: string;
    description: string;
    activityId?: string;
  }) => Promise<LearningPath>;
  updateLearningPath: (id: string, patch: Partial<LearningPath>) => Promise<void>;
  deleteLearningPath: (id: string) => Promise<void>;
  addLearningPathStep: (
    pathId: string,
    input: {
      title: string;
      resourceId?: string;
      projectId?: string;
      notes?: string;
      status?: LearningStepStatus;
    }
  ) => Promise<void>;
  updateLearningPathStep: (
    pathId: string,
    stepId: string,
    patch: Partial<LearningPathStep>
  ) => Promise<void>;
  reorderLearningPathStep: (
    pathId: string,
    stepId: string,
    direction: 'up' | 'down'
  ) => Promise<void>;
  removeLearningPathStep: (pathId: string, stepId: string) => Promise<void>;

  // Version 3: Project Milestones
  createMilestone: (input: {
    projectId: string;
    activityId: string;
    title: string;
    description?: string;
    targetDate?: string;
    status?: MilestoneStatus;
  }) => Promise<ProjectMilestone>;
  updateMilestone: (id: string, patch: Partial<ProjectMilestone>) => Promise<void>;
  reorderMilestone: (projectId: string, milestoneId: string, direction: 'up' | 'down') => Promise<void>;
  deleteMilestone: (id: string) => Promise<void>;

  // Version 3: Study Sessions
  createStudySession: (input: {
    date: string;
    durationMinutes: number;
    workedOn: string;
    outcome: string;
    targetType: StudySessionTargetType;
    activityId?: string;
    resourceId?: string;
    projectId?: string;
    learningPathId?: string;
    learningStepId?: string;
  }) => Promise<StudySession>;
  updateStudySession: (id: string, patch: Partial<StudySession>) => Promise<void>;
  deleteStudySession: (id: string) => Promise<void>;

  // Version 3: Review Queue
  addToReviewQueue: (input: {
    targetType: ReviewTargetType;
    noteId?: string;
    resourceId?: string;
    learningPathId?: string;
    learningStepId?: string;
    reviewDate?: string;
    reason?: string;
  }) => Promise<ReviewQueueItem>;
  updateReviewQueueItem: (id: string, patch: Partial<ReviewQueueItem>) => Promise<void>;
  toggleReviewItemReviewed: (id: string) => Promise<void>;
  removeFromReviewQueue: (id: string) => Promise<void>;

  // Phase 4: Personal Intelligence
  createKnowledgeRecord: (input: {
    concept: string;
    subject: string;
    status: KnowledgeStatus;
    evidenceSummary: string;
    relatedConcepts?: string[];
    recommendedAction?: string;
    linkedActivityIds?: string[];
    linkedResourceIds?: string[];
    linkedNoteIds?: string[];
    source?: 'user' | 'ai-assisted';
  }) => Promise<KnowledgeRecord>;
  updateKnowledgeRecord: (id: string, patch: Partial<KnowledgeRecord>) => Promise<void>;
  addKnowledgeAssessment: (
    recordId: string,
    assessment: Omit<KnowledgeAssessment, 'id' | 'assessedAt'>
  ) => Promise<void>;
  deleteKnowledgeRecord: (id: string) => Promise<void>;

  // Phase 4: Engineering Intelligence
  createEngineeringSpec: (input: Omit<EngineeringSpec, 'id' | 'createdAt' | 'updatedAt'>) => Promise<EngineeringSpec>;
  updateEngineeringSpec: (id: string, patch: Partial<EngineeringSpec>) => Promise<void>;
  deleteEngineeringSpec: (id: string) => Promise<void>;
  promoteSpecTaskToProjectTask: (
    specId: string,
    proposedTaskId: string,
    projectId: string,
    activityId?: string
  ) => Promise<Task | null>;

  // Phase 4: Project Intelligence & Technical Decisions
  upsertProjectIntelligence: (
    projectId: string,
    patch: Partial<Omit<ProjectIntelligenceRecord, 'id' | 'projectId' | 'updatedAt'>>
  ) => Promise<ProjectIntelligenceRecord>;
  createTechnicalDecision: (input: {
    projectId: string;
    title: string;
    context: string;
    decision: string;
    reasoning: string;
    alternativesConsidered?: string;
    tradeoffs?: string;
    status?: TechnicalDecisionStatus;
    verificationNote?: string;
  }) => Promise<TechnicalDecision>;
  updateTechnicalDecision: (id: string, patch: Partial<TechnicalDecision>) => Promise<void>;
  deleteTechnicalDecision: (id: string) => Promise<void>;

  // Phase 4: AI Engineering Review System
  createEngineeringReview: (
    input: Omit<EngineeringReview, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<EngineeringReview>;
  updateEngineeringReview: (id: string, patch: Partial<EngineeringReview>) => Promise<void>;
  deleteEngineeringReview: (id: string) => Promise<void>;
  convertReviewRecommendationToTask: (
    reviewId: string,
    recommendationId: string,
    projectId?: string,
    activityId?: string
  ) => Promise<Task | null>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const VALID_SECTIONS: NavSection[] = [
  'home',
  'activities',
  'activity',
  'project',
  'continue',
  'weekly',
  'paths',
  'sessions',
  'review',
  'notes',
  'recent',
  'command',
  'settings',
];

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [recentEntries, setRecentEntries] = useState<RecentEntry[]>([]);
  const [learningPaths, setLearningPaths] = useState<LearningPath[]>([]);
  const [milestones, setMilestones] = useState<ProjectMilestone[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [reviewQueue, setReviewQueue] = useState<ReviewQueueItem[]>([]);
  const [knowledgeRecords, setKnowledgeRecords] = useState<KnowledgeRecord[]>([]);
  const [engineeringSpecs, setEngineeringSpecs] = useState<EngineeringSpec[]>([]);
  const [projectIntelligence, setProjectIntelligence] = useState<ProjectIntelligenceRecord[]>([]);
  const [technicalDecisions, setTechnicalDecisions] = useState<TechnicalDecision[]>([]);
  const [engineeringReviews, setEngineeringReviews] = useState<EngineeringReview[]>([]);
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS);

  const [section, setSection] = useState<NavSection>('home');
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [modalRequest, setModalRequest] = useState<ModalRequest>({ type: null });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [cloud, setCloud] = useState<CloudSyncState>({
    user: null,
    authReady: false,
    syncing: false,
    lastSyncedAt: null,
    error: null,
  });

  const notesRef = useRef<Note[]>([]);
  notesRef.current = notes;
  const deletedNoteIdsRef = useRef<Set<string>>(new Set());

  const notify = useCallback((kind: ToastMessage['kind'], text: string) => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applyThemeAttributes = useCallback((nextSettings: WorkspaceSettings) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (nextSettings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-accent', nextSettings.accent);
  }, []);

  // Load workspace from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    const timeoutId = setTimeout(() => {
      if (!cancelled) {
        setLoaded(true);
      }
    }, 4500);

    loadFullWorkspace()
      .then((data) => {
        if (cancelled) return;
        clearTimeout(timeoutId);
        setActivities(data.activities);
        setResources(data.resources);
        setProjects(data.projects);
        setTasks(data.tasks);
        setNotes(data.notes);
        setRecentEntries(data.recentEntries);
        setLearningPaths(data.learningPaths);
        setMilestones(data.milestones);
        setStudySessions(data.studySessions);
        setReviewQueue(data.reviewQueue);
        setKnowledgeRecords(data.knowledgeRecords);
        setEngineeringSpecs(data.engineeringSpecs);
        setProjectIntelligence(data.projectIntelligence);
        setTechnicalDecisions(data.technicalDecisions);
        setEngineeringReviews(data.engineeringReviews);
        setSettings(data.settings);
        deletedNoteIdsRef.current = new Set(data.deletedNoteIds);
        applyThemeAttributes(data.settings);
        setLoaded(true);
      })
      .catch((err) => {
        if (cancelled) return;
        clearTimeout(timeoutId);
        setLoadError(err instanceof Error ? err.message : 'Failed to open local workspace database.');
        setLoaded(true);
      });
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [applyThemeAttributes]);

  // Sync URL query parameters with navigation state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const view = params.get('view') as NavSection | null;
      const actId = params.get('activityId');
      const projId = params.get('projectId');
      const noteId = params.get('noteId');
      if (view && VALID_SECTIONS.includes(view)) {
        setSection(view);
      } else {
        setSection('home');
      }
      setSelectedActivityId(actId);
      setSelectedProjectId(projId);
      setSelectedNoteId(noteId);
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const navigate = useCallback(
    (
      nextSection: NavSection,
      opts?: { activityId?: string | null; projectId?: string | null; noteId?: string | null }
    ) => {
      setSection(nextSection);
      const nextActId = opts && 'activityId' in opts ? (opts.activityId ?? null) : null;
      const nextProjId = opts && 'projectId' in opts ? (opts.projectId ?? null) : null;
      const nextNoteId = opts && 'noteId' in opts ? (opts.noteId ?? null) : null;
      setSelectedActivityId(nextActId);
      setSelectedProjectId(nextProjId);
      setSelectedNoteId(nextNoteId);

      if (typeof window !== 'undefined') {
        const params = new URLSearchParams();
        if (nextSection !== 'home') params.set('view', nextSection);
        if (nextActId) params.set('activityId', nextActId);
        if (nextProjId) params.set('projectId', nextProjId);
        if (nextNoteId) params.set('noteId', nextNoteId);
        const query = params.toString();
        const url = query ? `/?${query}` : '/';
        window.history.pushState({}, '', url);
      }
    },
    []
  );

  // Global Cmd/Ctrl + K search shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Firebase Auth & Cloud Notes Subscription
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
    let unsubSnapshot: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      if (!user) {
        setCloud({
          user: null,
          authReady: true,
          syncing: false,
          lastSyncedAt: null,
          error: null,
        });
        return;
      }

      setCloud((prev) => ({
        ...prev,
        user,
        authReady: true,
        syncing: true,
        error: null,
      }));

      // Delete any notes deleted offline while signed out
      const deletedIds = Array.from(deletedNoteIdsRef.current);
      for (const delId of deletedIds) {
        try {
          await deleteNoteFromCloud(delId, user.uid);
          await clearDeletedNoteTombstone(delId);
          deletedNoteIdsRef.current.delete(delId);
        } catch {
          // Will retry on next sync
        }
      }

      // Push local unsynced notes up to Firestore
      for (const localNote of notesRef.current) {
        if (!localNote.cloudSynced) {
          try {
            await pushNoteToCloud(localNote, user.uid);
            const syncedNote: Note = {
              ...localNote,
              cloudSynced: true,
              lastSyncedAt: new Date().toISOString(),
            };
            await putNote(syncedNote);
          } catch {
            // Leave unsynced for retry
          }
        }
      }

      unsubSnapshot = subscribeToCloudNotes(
        user.uid,
        async (remoteNotes) => {
          const localMap = new Map<string, Note>(notesRef.current.map((n) => [n.id, n]));
          let changed = false;

          for (const remote of remoteNotes) {
            if (deletedNoteIdsRef.current.has(remote.id)) continue;
            const local = localMap.get(remote.id);
            if (!local || remote.updatedAt >= local.updatedAt) {
              if (
                !local ||
                local.title !== remote.title ||
                local.content !== remote.content ||
                local.targetType !== remote.targetType ||
                local.activityId !== remote.activityId ||
                local.projectId !== remote.projectId ||
                local.resourceId !== remote.resourceId ||
                !local.cloudSynced
              ) {
                localMap.set(remote.id, remote);
                await putNote(remote);
                changed = true;
              }
            }
          }

          if (changed) {
            const merged = Array.from(localMap.values()).sort((a, b) =>
              b.updatedAt.localeCompare(a.updatedAt)
            );
            setNotes(merged);
          }

          setCloud((prev) => ({
            ...prev,
            user,
            authReady: true,
            syncing: false,
            lastSyncedAt: new Date().toISOString(),
            error: null,
          }));
        },
        (err) => {
          setCloud((prev) => ({
            ...prev,
            syncing: false,
            error: err.message,
          }));
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubSnapshot) unsubSnapshot();
    };
  }, []);

  const openModal = useCallback((req: ModalRequest) => setModalRequest(req), []);
  const closeModal = useCallback(() => setModalRequest({ type: null }), []);

  const recordRecent = useCallback(async (entry: Omit<RecentEntry, 'id' | 'openedAt'>) => {
    const now = new Date().toISOString();
    const record: RecentEntry = {
      ...entry,
      id: `${entry.itemType}_${entry.itemId}`,
      openedAt: now,
    };
    await putRecentEntry(record);
    setRecentEntries((prev) => {
      const filtered = prev.filter((r) => r.id !== record.id);
      return [record, ...filtered].slice(0, 40);
    });
  }, []);

  const clearRecentHistory = useCallback(async () => {
    await clearAllRecentEntries();
    setRecentEntries([]);
    notify('info', 'Recently opened history cleared.');
  }, [notify]);

  const updateSettings = useCallback(
    async (patch: Partial<WorkspaceSettings>) => {
      const next: WorkspaceSettings = {
        ...settings,
        ...patch,
        id: 'workspace-settings',
        updatedAt: new Date().toISOString(),
      };
      await putSettings(next);
      setSettings(next);
      applyThemeAttributes(next);
    },
    [settings, applyThemeAttributes]
  );

  const setTheme = useCallback(
    async (theme: ThemeMode) => {
      await updateSettings({ theme });
    },
    [updateSettings]
  );

  const setAccent = useCallback(
    async (accent: AccentChoice) => {
      await updateSettings({ accent });
    },
    [updateSettings]
  );

  const setFocusTarget = useCallback(
    async (target: FocusTarget | undefined) => {
      await updateSettings({ focusTarget: target });
    },
    [updateSettings]
  );

  // Activities CRUD
  const createActivity = useCallback(
    async (input: {
      name: string;
      description: string;
      color: ActivityColor;
      icon: ActivityIconKey;
      status?: ActivityStatus;
      nextAction?: string;
      progressMode?: Activity['progressMode'];
      progressPercent?: number;
    }): Promise<Activity> => {
      const now = new Date().toISOString();
      const maxSort = activities.reduce((acc, a) => Math.max(acc, a.sortOrder), -1);
      const activity: Activity = {
        id: createId('act'),
        name: input.name.trim(),
        description: input.description.trim(),
        status: input.status ?? 'active',
        color: input.color,
        icon: input.icon,
        nextAction: input.nextAction?.trim() ?? '',
        sessionNote: '',
        progressMode: input.progressMode ?? 'manual',
        progressPercent: Math.max(0, Math.min(100, input.progressPercent ?? 0)),
        sortOrder: maxSort + 1,
        lastAccessedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      await putActivity(activity);
      setActivities((prev) => [...prev, activity].sort((a, b) => a.sortOrder - b.sortOrder));
      if (!settings.focusTarget) {
        await updateSettings({ focusTarget: { type: 'activity', id: activity.id } });
      }
      notify('success', `Activity "${activity.name}" created.`);
      return activity;
    },
    [activities, settings.focusTarget, updateSettings, notify]
  );

  const updateActivity = useCallback(
    async (id: string, patch: Partial<Activity>) => {
      const current = activities.find((a) => a.id === id);
      if (!current) return;
      const updated: Activity = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await putActivity(updated);
      setActivities((prev) =>
        prev.map((a) => (a.id === id ? updated : a)).sort((a, b) => a.sortOrder - b.sortOrder)
      );
    },
    [activities]
  );

  const reorderActivity = useCallback(
    async (id: string, direction: 'up' | 'down') => {
      const sorted = [...activities].sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = sorted.findIndex((a) => a.id === id);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= sorted.length) return;
      const copy = [...sorted];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      const renumbered = copy.map((item, i) => ({ ...item, sortOrder: i }));
      await putActivitiesBatch(renumbered);
      setActivities(renumbered);
    },
    [activities]
  );

  const deleteActivity = useCallback(
    async (id: string) => {
      const target = activities.find((a) => a.id === id);
      if (!target) return;
      await deleteActivityById(id);
      const childResources = resources.filter((r) => r.activityId === id);
      for (const r of childResources) await deleteResourceById(r.id);
      const childProjects = projects.filter((p) => p.activityId === id);
      for (const p of childProjects) await deleteProjectById(p.id);
      const childTasks = tasks.filter((t) => t.activityId === id);
      for (const t of childTasks) await deleteTaskById(t.id);
      const childMilestones = milestones.filter((m) => m.activityId === id);
      for (const m of childMilestones) await deleteMilestoneById(m.id);
      for (const p of childProjects) {
        await deleteProjectIntelligenceById(p.id);
        const projDecisions = technicalDecisions.filter((d) => d.projectId === p.id);
        for (const d of projDecisions) await deleteTechnicalDecisionById(d.id);
      }

      setActivities((prev) => prev.filter((a) => a.id !== id));
      setResources((prev) => prev.filter((r) => r.activityId !== id));
      setProjects((prev) => prev.filter((p) => p.activityId !== id));
      setTasks((prev) => prev.filter((t) => t.activityId !== id));
      setMilestones((prev) => prev.filter((m) => m.activityId !== id));
      const deletedProjectIds = new Set(childProjects.map((p) => p.id));
      setProjectIntelligence((prev) => prev.filter((pi) => !deletedProjectIds.has(pi.projectId)));
      setTechnicalDecisions((prev) => prev.filter((td) => !deletedProjectIds.has(td.projectId)));

      if (settings.focusTarget?.id === id) {
        await updateSettings({ focusTarget: undefined });
      }
      if (selectedActivityId === id) {
        navigate('activities');
      }
      notify('info', `Deleted "${target.name}" and its linked items.`);
    },
    [
      activities,
      resources,
      projects,
      tasks,
      milestones,
      technicalDecisions,
      settings.focusTarget,
      selectedActivityId,
      updateSettings,
      navigate,
      notify,
    ]
  );

  const computeActivityProgress = useCallback(
    (activity: Activity): number => {
      if (activity.progressMode === 'tasks') {
        const actTasks = tasks.filter((t) => t.activityId === activity.id);
        if (actTasks.length === 0) return activity.progressPercent;
        const done = actTasks.filter((t) => t.completed).length;
        return Math.round((done / actTasks.length) * 100);
      }
      if (activity.progressMode === 'lessons') {
        const actRes = resources.filter((r) => r.activityId === activity.id);
        if (actRes.length === 0) return activity.progressPercent;
        const sum = actRes.reduce((acc, r) => {
          if (r.progressType === 'lessons' && r.totalLessons > 0) {
            return acc + Math.min(100, (r.completedLessons / r.totalLessons) * 100);
          }
          return acc + r.progressPercent;
        }, 0);
        return Math.round(sum / actRes.length);
      }
      return activity.progressPercent;
    },
    [tasks, resources]
  );

  // Resources CRUD
  const createResource = useCallback(
    async (input: {
      activityId: string;
      projectId?: string;
      title: string;
      type: ResourceType;
      platform: string;
      url?: string;
      localName?: string;
      fileHandle?: FileSystemHandle;
      description?: string;
      status?: ResourceStatus;
      progressType?: 'percent' | 'lessons';
      progressPercent?: number;
      completedLessons?: number;
      totalLessons?: number;
      notes?: string;
    }): Promise<Resource> => {
      const now = new Date().toISOString();
      const siblings = resources.filter((r) => r.activityId === input.activityId);
      const maxSort = siblings.reduce((acc, r) => Math.max(acc, r.sortOrder), -1);
      const id = createId('res');

      let normalizedUrl = input.url?.trim() || undefined;
      if (normalizedUrl) {
        const check = validateExternalUrl(normalizedUrl);
        if (check.valid && check.normalized) normalizedUrl = check.normalized;
      }

      if (input.fileHandle) {
        await saveFileHandle(
          id,
          input.fileHandle,
          input.type === 'local-folder' ? 'directory' : 'file'
        );
      }

      const completedLessons = Math.max(0, input.completedLessons ?? 0);
      const totalLessons = Math.max(0, input.totalLessons ?? 0);
      const progressPercent =
        input.progressType === 'lessons' && totalLessons > 0
          ? Math.min(100, Math.round((completedLessons / totalLessons) * 100))
          : Math.max(0, Math.min(100, input.progressPercent ?? 0));

      const resource: Resource = {
        id,
        activityId: input.activityId,
        projectId: input.projectId || undefined,
        title: input.title.trim(),
        type: input.type,
        platform: input.platform.trim() || (input.type.startsWith('local') ? 'Local Device' : 'Web'),
        url: normalizedUrl,
        localName: input.localName || input.fileHandle?.name,
        hasLocalHandle: Boolean(input.fileHandle),
        description: input.description?.trim() ?? '',
        status: input.status ?? 'not-started',
        progressType: input.progressType ?? 'percent',
        progressPercent,
        completedLessons,
        totalLessons,
        notes: input.notes?.trim() ?? '',
        sortOrder: maxSort + 1,
        createdAt: now,
        updatedAt: now,
      };
      await putResource(resource);
      setResources((prev) => [...prev, resource].sort((a, b) => a.sortOrder - b.sortOrder));
      notify('success', `Resource "${resource.title}" added.`);
      return resource;
    },
    [resources, notify]
  );

  const updateResource = useCallback(
    async (id: string, patch: Partial<Resource>, newHandle?: FileSystemHandle) => {
      const current = resources.find((r) => r.id === id);
      if (!current) return;
      if (newHandle) {
        const targetType = patch.type ?? current.type;
        await saveFileHandle(id, newHandle, targetType === 'local-folder' ? 'directory' : 'file');
      }
      const nextLessonsDone = patch.completedLessons ?? current.completedLessons;
      const nextLessonsTotal = patch.totalLessons ?? current.totalLessons;
      const nextProgressType = patch.progressType ?? current.progressType;
      const computedPct =
        nextProgressType === 'lessons' && nextLessonsTotal > 0
          ? Math.min(100, Math.round((nextLessonsDone / nextLessonsTotal) * 100))
          : patch.progressPercent ?? current.progressPercent;

      const updated: Resource = {
        ...current,
        ...patch,
        progressPercent: Math.max(0, Math.min(100, computedPct)),
        hasLocalHandle: newHandle ? true : patch.hasLocalHandle ?? current.hasLocalHandle,
        updatedAt: new Date().toISOString(),
      };
      await putResource(updated);
      setResources((prev) =>
        prev.map((r) => (r.id === id ? updated : r)).sort((a, b) => a.sortOrder - b.sortOrder)
      );
    },
    [resources]
  );

  const reorderResource = useCallback(
    async (activityId: string, resourceId: string, direction: 'up' | 'down') => {
      const actRes = resources
        .filter((r) => r.activityId === activityId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = actRes.findIndex((r) => r.id === resourceId);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= actRes.length) return;
      const copy = [...actRes];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      const renumbered = copy.map((item, i) => ({ ...item, sortOrder: i }));
      await putResourcesBatch(renumbered);
      setResources((prev) => {
        const map = new Map(renumbered.map((r) => [r.id, r]));
        return prev.map((r) => map.get(r.id) ?? r).sort((a, b) => a.sortOrder - b.sortOrder);
      });
    },
    [resources]
  );

  const deleteResource = useCallback(
    async (id: string) => {
      const target = resources.find((r) => r.id === id);
      if (!target) return;
      await deleteResourceById(id);
      setResources((prev) => prev.filter((r) => r.id !== id));
      if (settings.focusTarget?.id === id) {
        await updateSettings({ focusTarget: undefined });
      }
      notify('info', `Removed "${target.title}".`);
    },
    [resources, settings.focusTarget, updateSettings, notify]
  );

  const reselectLocalHandle = useCallback(
    async (resource: Resource): Promise<boolean> => {
      if (!supportsFileSystemAccess()) {
        notify(
          'error',
          'Direct file handle access is not supported in this browser. Use Chromium/Edge on Windows or attach a URL.'
        );
        return false;
      }
      try {
        if (resource.type === 'local-folder') {
          const dirHandle = await (window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker();
          await updateResource(resource.id, { localName: dirHandle.name, hasLocalHandle: true }, dirHandle);
          notify('success', `Linked local folder "${dirHandle.name}".`);
          return true;
        } else {
          const [fileHandle] = await (window as unknown as { showOpenFilePicker: () => Promise<FileSystemFileHandle[]> }).showOpenFilePicker();
          await updateResource(resource.id, { localName: fileHandle.name, hasLocalHandle: true }, fileHandle);
          notify('success', `Linked local file "${fileHandle.name}".`);
          return true;
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return false;
        notify('error', 'Could not link local file or folder.');
        return false;
      }
    },
    [updateResource, notify]
  );

  const openResource = useCallback(
    async (
      resource: Resource,
      onFallbackNeeded?: (resource: Resource, reason: string) => void
    ) => {
      const now = new Date().toISOString();
      const act = activities.find((a) => a.id === resource.activityId);

      // Update timestamps & recent log
      await updateResource(resource.id, { lastAccessedAt: now });
      if (act) {
        await updateActivity(act.id, { lastAccessedAt: now });
      }
      await recordRecent({
        itemType: 'resource',
        itemId: resource.id,
        title: resource.title,
        subtitle: resource.platform,
        activityId: act?.id,
        activityName: act?.name,
        url: resource.url,
      });

      if (resource.type === 'local-file' || resource.type === 'local-folder') {
        const record = await getFileHandleRecord(resource.id);
        if (!record) {
          onFallbackNeeded?.(
            resource,
            'No active browser file handle is saved for this local resource. Please re-select the file or folder to open it.'
          );
          return;
        }
        try {
          const handle = record.handle as FileSystemHandle & {
            queryPermission?: (desc: { mode: string }) => Promise<PermissionState>;
            requestPermission?: (desc: { mode: string }) => Promise<PermissionState>;
          };
          if (handle.queryPermission && handle.requestPermission) {
            let perm = await handle.queryPermission({ mode: 'read' });
            if (perm !== 'granted') {
              perm = await handle.requestPermission({ mode: 'read' });
            }
            if (perm !== 'granted') {
              onFallbackNeeded?.(
                resource,
                'Browser permission to read this local item was declined. You can re-select it below.'
              );
              return;
            }
          }
          if (handle.kind === 'file') {
            const file = await (handle as FileSystemFileHandle).getFile();
            if (isBlockedActiveExtension(file.name)) {
              onFallbackNeeded?.(
                resource,
                `Blocked "${file.name}" from browser preview: active scripts, HTML/SVG, and executables cannot run inside Spark Haus.`
              );
              return;
            }
            if (file.size > MAX_LOCAL_PREVIEW_BYTES) {
              onFallbackNeeded?.(
                resource,
                `"${file.name}" exceeds the 25 MB browser preview limit. Open it directly in Windows Explorer or your local editor.`
              );
              return;
            }
            const blobUrl = URL.createObjectURL(file);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
            notify('success', `Opened local file "${file.name}".`);
            return;
          } else {
            onFallbackNeeded?.(
              resource,
              `Folder "${handle.name}" is verified and linked. Browsers cannot launch Windows Explorer directly, so you can inspect its contents below.`
            );
            return;
          }
        } catch {
          onFallbackNeeded?.(
            resource,
            'The browser could not reopen the stored local path (it may have moved or permissions expired). Please re-select it.'
          );
          return;
        }
      }

      if (resource.url) {
        const opened = openSafeExternalUrl(resource.url);
        if (!opened) {
          notify('error', 'The saved URL is invalid. Edit this resource to fix the link.');
        }
      } else {
        notify('info', 'No external URL attached to this resource.');
      }
    },
    [activities, updateResource, updateActivity, recordRecent, notify]
  );

  // Projects CRUD
  const createProject = useCallback(
    async (input: {
      activityId: string;
      name: string;
      description: string;
      status?: ActivityStatus;
      nextAction?: string;
      progressMode?: 'tasks' | 'manual';
      manualProgressPercent?: number;
    }): Promise<Project> => {
      const now = new Date().toISOString();
      const project: Project = {
        id: createId('proj'),
        activityId: input.activityId,
        name: input.name.trim(),
        description: input.description.trim(),
        status: input.status ?? 'active',
        nextAction: input.nextAction?.trim() ?? '',
        sessionNote: '',
        progressMode: input.progressMode ?? 'tasks',
        manualProgressPercent: Math.max(0, Math.min(100, input.manualProgressPercent ?? 0)),
        lastAccessedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      await putProject(project);
      setProjects((prev) => [project, ...prev]);
      notify('success', `Project "${project.name}" created.`);
      return project;
    },
    [notify]
  );

  const updateProject = useCallback(
    async (id: string, patch: Partial<Project>) => {
      const current = projects.find((p) => p.id === id);
      if (!current) return;
      const updated: Project = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await putProject(updated);
      setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
    },
    [projects]
  );

  const deleteProject = useCallback(
    async (id: string) => {
      const target = projects.find((p) => p.id === id);
      if (!target) return;
      await deleteProjectById(id);
      const childMilestones = milestones.filter((m) => m.projectId === id);
      for (const m of childMilestones) await deleteMilestoneById(m.id);
      await deleteProjectIntelligenceById(id);
      const childDecisions = technicalDecisions.filter((d) => d.projectId === id);
      for (const d of childDecisions) await deleteTechnicalDecisionById(d.id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setMilestones((prev) => prev.filter((m) => m.projectId !== id));
      setProjectIntelligence((prev) => prev.filter((pi) => pi.projectId !== id));
      setTechnicalDecisions((prev) => prev.filter((td) => td.projectId !== id));
      if (settings.focusTarget?.id === id) {
        await updateSettings({ focusTarget: undefined });
      }
      if (selectedProjectId === id) {
        navigate('activity', { activityId: target.activityId });
      }
      notify('info', `Project "${target.name}" deleted.`);
    },
    [
      projects,
      milestones,
      technicalDecisions,
      settings.focusTarget,
      selectedProjectId,
      updateSettings,
      navigate,
      notify,
    ]
  );

  const computeProjectProgress = useCallback(
    (project: Project): number => {
      if (project.progressMode === 'tasks') {
        const projTasks = tasks.filter((t) => t.projectId === project.id);
        if (projTasks.length === 0) return project.manualProgressPercent;
        const done = projTasks.filter((t) => t.completed).length;
        return Math.round((done / projTasks.length) * 100);
      }
      return project.manualProgressPercent;
    },
    [tasks]
  );

  // Tasks CRUD
  const createTask = useCallback(
    async (input: {
      title: string;
      activityId?: string;
      projectId?: string;
      plannedDay: string;
      dueDate?: string;
      priority: TaskPriority;
    }): Promise<Task> => {
      const now = new Date().toISOString();
      const task: Task = {
        id: createId('task'),
        title: input.title.trim(),
        activityId: input.activityId || undefined,
        projectId: input.projectId || undefined,
        plannedDay: input.plannedDay,
        dueDate: input.dueDate || undefined,
        priority: input.priority,
        completed: false,
        createdAt: now,
        updatedAt: now,
      };
      await putTask(task);
      setTasks((prev) => [...prev, task]);
      notify('success', 'Task added to plan.');
      return task;
    },
    [notify]
  );

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
      const current = tasks.find((t) => t.id === id);
      if (!current) return;
      const updated: Task = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await putTask(updated);
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
    },
    [tasks]
  );

  const toggleTaskComplete = useCallback(
    async (id: string) => {
      const current = tasks.find((t) => t.id === id);
      if (!current) return;
      const nextCompleted = !current.completed;
      await updateTask(id, {
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date().toISOString() : undefined,
      });
    },
    [tasks, updateTask]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      await deleteTaskById(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      notify('info', 'Task removed.');
    },
    [notify]
  );

  // Notes CRUD + Cloud Sync
  const createNote = useCallback(
    async (input: {
      title: string;
      content: string;
      targetType: NoteTargetType;
      activityId?: string;
      projectId?: string;
      resourceId?: string;
    }): Promise<Note> => {
      const now = new Date().toISOString();
      const note: Note = {
        id: createId('note'),
        title: input.title.trim() || 'Untitled Note',
        content: input.content,
        targetType: input.targetType,
        activityId: input.activityId || undefined,
        projectId: input.projectId || undefined,
        resourceId: input.resourceId || undefined,
        cloudSynced: false,
        createdAt: now,
        updatedAt: now,
      };
      await putNote(note);
      setNotes((prev) => [note, ...prev]);

      if (cloud.user) {
        try {
          await pushNoteToCloud(note, cloud.user.uid);
          const synced: Note = { ...note, cloudSynced: true, lastSyncedAt: new Date().toISOString() };
          await putNote(synced);
          setNotes((prev) => prev.map((n) => (n.id === synced.id ? synced : n)));
        } catch (err) {
          setCloud((prev) => ({
            ...prev,
            error: err instanceof Error ? err.message : 'Cloud sync failed',
          }));
        }
      }
      notify('success', `Note "${note.title}" created.`);
      return note;
    },
    [cloud.user, notify]
  );

  const updateNote = useCallback(
    async (id: string, patch: Partial<Note>) => {
      const current = notesRef.current.find((n) => n.id === id);
      if (!current) return;
      const now = new Date().toISOString();
      const updated: Note = {
        ...current,
        ...patch,
        cloudSynced: false,
        updatedAt: now,
      };
      await putNote(updated);
      setNotes((prev) =>
        prev.map((n) => (n.id === id ? updated : n)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      );

      if (cloud.user) {
        try {
          await pushNoteToCloud(updated, cloud.user.uid);
          const synced: Note = {
            ...updated,
            cloudSynced: true,
            lastSyncedAt: new Date().toISOString(),
          };
          await putNote(synced);
          setNotes((prev) => prev.map((n) => (n.id === id ? synced : n)));
        } catch (err) {
          setCloud((prev) => ({
            ...prev,
            error: err instanceof Error ? err.message : 'Cloud sync failed',
          }));
        }
      }
    },
    [cloud.user]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      await deleteNoteById(id, Boolean(cloud.user) || true);
      deletedNoteIdsRef.current.add(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));

      if (cloud.user) {
        try {
          await deleteNoteFromCloud(id, cloud.user.uid);
          await clearDeletedNoteTombstone(id);
          deletedNoteIdsRef.current.delete(id);
        } catch {
          // Will retry on next reconnect
        }
      }
      if (selectedNoteId === id) {
        setSelectedNoteId(null);
      }
      notify('info', 'Note deleted.');
    },
    [cloud.user, selectedNoteId, notify]
  );

  const signInGoogleCloudNotes = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('success', 'Connected Google account for cloud note sync.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in cancelled or failed.';
      notify('error', message);
    }
  }, [notify]);

  const signOutGoogleCloudNotes = useCallback(async () => {
    try {
      await signOut(auth);
      notify('info', 'Signed out of cloud notes sync. Local notes remain on this device.');
    } catch {
      notify('error', 'Could not sign out.');
    }
  }, [notify]);

  const syncAllNotesNow = useCallback(async () => {
    if (!cloud.user) return;
    setCloud((prev) => ({ ...prev, syncing: true, error: null }));
    try {
      for (const note of notesRef.current) {
        await pushNoteToCloud(note, cloud.user.uid);
        const synced: Note = {
          ...note,
          cloudSynced: true,
          lastSyncedAt: new Date().toISOString(),
        };
        await putNote(synced);
      }
      const refreshed = await loadFullWorkspace();
      setNotes(refreshed.notes);
      setCloud((prev) => ({
        ...prev,
        syncing: false,
        lastSyncedAt: new Date().toISOString(),
      }));
      notify('success', 'All notes synced to cloud storage.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to sync notes.';
      setCloud((prev) => ({ ...prev, syncing: false, error: msg }));
      notify('error', 'Failed to sync some notes to cloud storage.');
    }
  }, [cloud.user, notify]);

  // Version 3: Learning Paths CRUD
  const createLearningPath = useCallback(
    async (input: {
      title: string;
      description: string;
      activityId?: string;
    }): Promise<LearningPath> => {
      const now = new Date().toISOString();
      const path: LearningPath = {
        id: createId('path'),
        title: input.title.trim(),
        description: input.description.trim(),
        activityId: input.activityId || undefined,
        steps: [],
        createdAt: now,
        updatedAt: now,
      };
      await putLearningPath(path);
      setLearningPaths((prev) => [path, ...prev]);
      notify('success', `Learning path "${path.title}" created.`);
      return path;
    },
    [notify]
  );

  const updateLearningPath = useCallback(
    async (id: string, patch: Partial<LearningPath>) => {
      const current = learningPaths.find((p) => p.id === id);
      if (!current) return;
      const updated: LearningPath = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await putLearningPath(updated);
      setLearningPaths((prev) =>
        prev.map((p) => (p.id === id ? updated : p)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      );
    },
    [learningPaths]
  );

  const deleteLearningPath = useCallback(
    async (id: string) => {
      const target = learningPaths.find((p) => p.id === id);
      if (!target) return;
      await deleteLearningPathById(id);
      setLearningPaths((prev) => prev.filter((p) => p.id !== id));
      notify('info', `Learning path "${target.title}" deleted.`);
    },
    [learningPaths, notify]
  );

  const addLearningPathStep = useCallback(
    async (
      pathId: string,
      input: {
        title: string;
        resourceId?: string;
        projectId?: string;
        notes?: string;
        status?: LearningStepStatus;
      }
    ) => {
      const path = learningPaths.find((p) => p.id === pathId);
      if (!path) return;
      const sorted = [...path.steps].sort((a, b) => a.sortOrder - b.sortOrder);
      const maxSort = sorted.reduce((acc, s) => Math.max(acc, s.sortOrder), -1);
      const step: LearningPathStep = {
        id: createId('step'),
        title: input.title.trim(),
        resourceId: input.resourceId || undefined,
        projectId: input.projectId || undefined,
        notes: input.notes?.trim() || undefined,
        status: input.status ?? 'not-started',
        sortOrder: maxSort + 1,
      };
      const updated: LearningPath = {
        ...path,
        steps: [...sorted, step],
        updatedAt: new Date().toISOString(),
      };
      await putLearningPath(updated);
      setLearningPaths((prev) => prev.map((p) => (p.id === pathId ? updated : p)));
      notify('success', `Step "${step.title}" added to path.`);
    },
    [learningPaths, notify]
  );

  const updateLearningPathStep = useCallback(
    async (pathId: string, stepId: string, patch: Partial<LearningPathStep>) => {
      const path = learningPaths.find((p) => p.id === pathId);
      if (!path) return;
      const updatedSteps = path.steps
        .map((s) => (s.id === stepId ? { ...s, ...patch } : s))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const updated: LearningPath = {
        ...path,
        steps: updatedSteps,
        updatedAt: new Date().toISOString(),
      };
      await putLearningPath(updated);
      setLearningPaths((prev) => prev.map((p) => (p.id === pathId ? updated : p)));
    },
    [learningPaths]
  );

  const reorderLearningPathStep = useCallback(
    async (pathId: string, stepId: string, direction: 'up' | 'down') => {
      const path = learningPaths.find((p) => p.id === pathId);
      if (!path) return;
      const sorted = [...path.steps].sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = sorted.findIndex((s) => s.id === stepId);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= sorted.length) return;
      const copy = [...sorted];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      const renumbered = copy.map((s, i) => ({ ...s, sortOrder: i }));
      const updated: LearningPath = {
        ...path,
        steps: renumbered,
        updatedAt: new Date().toISOString(),
      };
      await putLearningPath(updated);
      setLearningPaths((prev) => prev.map((p) => (p.id === pathId ? updated : p)));
    },
    [learningPaths]
  );

  const removeLearningPathStep = useCallback(
    async (pathId: string, stepId: string) => {
      const path = learningPaths.find((p) => p.id === pathId);
      if (!path) return;
      const filtered = path.steps
        .filter((s) => s.id !== stepId)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((s, i) => ({ ...s, sortOrder: i }));
      const updated: LearningPath = {
        ...path,
        steps: filtered,
        updatedAt: new Date().toISOString(),
      };
      await putLearningPath(updated);
      setLearningPaths((prev) => prev.map((p) => (p.id === pathId ? updated : p)));
      notify('info', 'Step removed from learning path.');
    },
    [learningPaths, notify]
  );

  // Version 3: Project Milestones CRUD
  const createMilestone = useCallback(
    async (input: {
      projectId: string;
      activityId: string;
      title: string;
      description?: string;
      targetDate?: string;
      status?: MilestoneStatus;
    }): Promise<ProjectMilestone> => {
      const now = new Date().toISOString();
      const siblings = milestones.filter((m) => m.projectId === input.projectId);
      const maxSort = siblings.reduce((acc, m) => Math.max(acc, m.sortOrder), -1);
      const status = input.status ?? 'not-started';
      const milestone: ProjectMilestone = {
        id: createId('ms'),
        projectId: input.projectId,
        activityId: input.activityId,
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        targetDate: input.targetDate || undefined,
        status,
        sortOrder: maxSort + 1,
        completedAt: status === 'completed' ? now : undefined,
        createdAt: now,
        updatedAt: now,
      };
      await putMilestone(milestone);
      setMilestones((prev) => [...prev, milestone].sort((a, b) => a.sortOrder - b.sortOrder));
      notify('success', `Milestone "${milestone.title}" added.`);
      return milestone;
    },
    [milestones, notify]
  );

  const updateMilestone = useCallback(
    async (id: string, patch: Partial<ProjectMilestone>) => {
      const current = milestones.find((m) => m.id === id);
      if (!current) return;
      const nextStatus = patch.status ?? current.status;
      const now = new Date().toISOString();
      const updated: ProjectMilestone = {
        ...current,
        ...patch,
        completedAt:
          nextStatus === 'completed'
            ? patch.completedAt ?? current.completedAt ?? now
            : undefined,
        updatedAt: now,
      };
      await putMilestone(updated);
      setMilestones((prev) =>
        prev.map((m) => (m.id === id ? updated : m)).sort((a, b) => a.sortOrder - b.sortOrder)
      );
    },
    [milestones]
  );

  const reorderMilestone = useCallback(
    async (projectId: string, milestoneId: string, direction: 'up' | 'down') => {
      const projMs = milestones
        .filter((m) => m.projectId === projectId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = projMs.findIndex((m) => m.id === milestoneId);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= projMs.length) return;
      const copy = [...projMs];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      const renumbered = copy.map((m, i) => ({ ...m, sortOrder: i }));
      await putMilestonesBatch(renumbered);
      setMilestones((prev) => {
        const map = new Map(renumbered.map((m) => [m.id, m]));
        return prev.map((m) => map.get(m.id) ?? m).sort((a, b) => a.sortOrder - b.sortOrder);
      });
    },
    [milestones]
  );

  const deleteMilestone = useCallback(
    async (id: string) => {
      await deleteMilestoneById(id);
      setMilestones((prev) => prev.filter((m) => m.id !== id));
      notify('info', 'Milestone removed.');
    },
    [notify]
  );

  // Version 3: Study Sessions CRUD
  const createStudySession = useCallback(
    async (input: {
      date: string;
      durationMinutes: number;
      workedOn: string;
      outcome: string;
      targetType: StudySessionTargetType;
      activityId?: string;
      resourceId?: string;
      projectId?: string;
      learningPathId?: string;
      learningStepId?: string;
    }): Promise<StudySession> => {
      const now = new Date().toISOString();
      const session: StudySession = {
        id: createId('sess'),
        date: input.date || toLocalDateKey(),
        durationMinutes: Math.max(1, Math.round(input.durationMinutes)),
        workedOn: input.workedOn.trim(),
        outcome: input.outcome.trim(),
        targetType: input.targetType,
        activityId: input.activityId || undefined,
        resourceId: input.resourceId || undefined,
        projectId: input.projectId || undefined,
        learningPathId: input.learningPathId || undefined,
        learningStepId: input.learningStepId || undefined,
        createdAt: now,
        updatedAt: now,
      };
      await putStudySession(session);
      setStudySessions((prev) =>
        [session, ...prev].sort((a, b) => {
          const d = b.date.localeCompare(a.date);
          return d !== 0 ? d : b.createdAt.localeCompare(a.createdAt);
        })
      );
      notify('success', 'Study session logged.');
      return session;
    },
    [notify]
  );

  const updateStudySession = useCallback(
    async (id: string, patch: Partial<StudySession>) => {
      const current = studySessions.find((s) => s.id === id);
      if (!current) return;
      const updated: StudySession = {
        ...current,
        ...patch,
        durationMinutes: Math.max(1, Math.round(patch.durationMinutes ?? current.durationMinutes)),
        updatedAt: new Date().toISOString(),
      };
      await putStudySession(updated);
      setStudySessions((prev) =>
        prev
          .map((s) => (s.id === id ? updated : s))
          .sort((a, b) => {
            const d = b.date.localeCompare(a.date);
            return d !== 0 ? d : b.createdAt.localeCompare(a.createdAt);
          })
      );
    },
    [studySessions]
  );

  const deleteStudySession = useCallback(
    async (id: string) => {
      await deleteStudySessionById(id);
      setStudySessions((prev) => prev.filter((s) => s.id !== id));
      notify('info', 'Study session deleted.');
    },
    [notify]
  );

  // Version 3: Review Queue CRUD
  const addToReviewQueue = useCallback(
    async (input: {
      targetType: ReviewTargetType;
      noteId?: string;
      resourceId?: string;
      learningPathId?: string;
      learningStepId?: string;
      reviewDate?: string;
      reason?: string;
    }): Promise<ReviewQueueItem> => {
      const now = new Date().toISOString();
      const item: ReviewQueueItem = {
        id: createId('rev'),
        targetType: input.targetType,
        noteId: input.noteId || undefined,
        resourceId: input.resourceId || undefined,
        learningPathId: input.learningPathId || undefined,
        learningStepId: input.learningStepId || undefined,
        reviewDate: input.reviewDate || undefined,
        reason: input.reason?.trim() || undefined,
        reviewed: false,
        createdAt: now,
        updatedAt: now,
      };
      await putReviewQueueItem(item);
      setReviewQueue((prev) => [item, ...prev]);
      notify('success', 'Added to review queue.');
      return item;
    },
    [notify]
  );

  const updateReviewQueueItem = useCallback(
    async (id: string, patch: Partial<ReviewQueueItem>) => {
      const current = reviewQueue.find((r) => r.id === id);
      if (!current) return;
      const updated: ReviewQueueItem = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await putReviewQueueItem(updated);
      setReviewQueue((prev) => prev.map((r) => (r.id === id ? updated : r)));
    },
    [reviewQueue]
  );

  const toggleReviewItemReviewed = useCallback(
    async (id: string) => {
      const current = reviewQueue.find((r) => r.id === id);
      if (!current) return;
      const nextReviewed = !current.reviewed;
      await updateReviewQueueItem(id, {
        reviewed: nextReviewed,
        reviewedAt: nextReviewed ? new Date().toISOString() : undefined,
      });
    },
    [reviewQueue, updateReviewQueueItem]
  );

  const removeFromReviewQueue = useCallback(
    async (id: string) => {
      await deleteReviewQueueItemById(id);
      setReviewQueue((prev) => prev.filter((r) => r.id !== id));
      notify('info', 'Removed from review queue.');
    },
    [notify]
  );

  // Phase 4: Personal Intelligence CRUD
  const createKnowledgeRecord = useCallback(
    async (input: {
      concept: string;
      subject: string;
      status: KnowledgeStatus;
      evidenceSummary: string;
      relatedConcepts?: string[];
      recommendedAction?: string;
      linkedActivityIds?: string[];
      linkedResourceIds?: string[];
      linkedNoteIds?: string[];
      source?: 'user' | 'ai-assisted';
    }): Promise<KnowledgeRecord> => {
      const now = new Date().toISOString();
      const record: KnowledgeRecord = {
        id: createId('know'),
        concept: input.concept.trim(),
        subject: input.subject.trim() || 'General',
        status: input.status,
        evidenceSummary: input.evidenceSummary.trim(),
        relatedConcepts: (input.relatedConcepts ?? []).map((c) => c.trim()).filter(Boolean),
        recommendedAction: input.recommendedAction?.trim() || undefined,
        linkedActivityIds: input.linkedActivityIds ?? [],
        linkedResourceIds: input.linkedResourceIds ?? [],
        linkedNoteIds: input.linkedNoteIds ?? [],
        assessments: [],
        source: input.source ?? 'user',
        createdAt: now,
        updatedAt: now,
      };
      await putKnowledgeRecord(record);
      setKnowledgeRecords((prev) => [record, ...prev]);
      notify('success', `Saved knowledge record "${record.concept}".`);
      return record;
    },
    [notify]
  );

  const updateKnowledgeRecord = useCallback(
    async (id: string, patch: Partial<KnowledgeRecord>) => {
      const current = knowledgeRecords.find((k) => k.id === id);
      if (!current) return;
      const updated: KnowledgeRecord = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await putKnowledgeRecord(updated);
      setKnowledgeRecords((prev) => prev.map((k) => (k.id === id ? updated : k)));
    },
    [knowledgeRecords]
  );

  const addKnowledgeAssessment = useCallback(
    async (
      recordId: string,
      assessment: Omit<KnowledgeAssessment, 'id' | 'assessedAt'>
    ) => {
      const current = knowledgeRecords.find((k) => k.id === recordId);
      if (!current) return;
      const now = new Date().toISOString();
      const entry: KnowledgeAssessment = {
        ...assessment,
        id: createId('assess'),
        assessedAt: now,
      };
      const nextStatus: KnowledgeStatus =
        assessment.outcome === 'demonstrated'
          ? 'demonstrated'
          : assessment.outcome === 'gap'
          ? 'gap'
          : 'needs-review';
      const updated: KnowledgeRecord = {
        ...current,
        status: nextStatus,
        assessments: [entry, ...current.assessments],
        updatedAt: now,
      };
      await putKnowledgeRecord(updated);
      setKnowledgeRecords((prev) => prev.map((k) => (k.id === recordId ? updated : k)));
    },
    [knowledgeRecords]
  );

  const deleteKnowledgeRecord = useCallback(
    async (id: string) => {
      await deleteKnowledgeRecordById(id);
      setKnowledgeRecords((prev) => prev.filter((k) => k.id !== id));
      notify('info', 'Knowledge record removed.');
    },
    [notify]
  );

  // Phase 4: Engineering Intelligence Specs CRUD
  const createEngineeringSpec = useCallback(
    async (
      input: Omit<EngineeringSpec, 'id' | 'createdAt' | 'updatedAt'>
    ): Promise<EngineeringSpec> => {
      const now = new Date().toISOString();
      const spec: EngineeringSpec = {
        ...input,
        id: createId('spec'),
        title: input.title.trim() || 'Untitled Engineering Spec',
        lifecycleStage: (input.lifecycleStage ?? 'proposed') as EngineeringLifecycleStage,
        createdAt: now,
        updatedAt: now,
      };
      await putEngineeringSpec(spec);
      setEngineeringSpecs((prev) => [spec, ...prev]);
      notify('success', `Saved engineering spec "${spec.title}".`);
      return spec;
    },
    [notify]
  );

  const updateEngineeringSpec = useCallback(
    async (id: string, patch: Partial<EngineeringSpec>) => {
      const current = engineeringSpecs.find((s) => s.id === id);
      if (!current) return;
      const updated: EngineeringSpec = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await putEngineeringSpec(updated);
      setEngineeringSpecs((prev) => prev.map((s) => (s.id === id ? updated : s)));
    },
    [engineeringSpecs]
  );

  const deleteEngineeringSpec = useCallback(
    async (id: string) => {
      await deleteEngineeringSpecById(id);
      setEngineeringSpecs((prev) => prev.filter((s) => s.id !== id));
      notify('info', 'Engineering spec deleted.');
    },
    [notify]
  );

  const promoteSpecTaskToProjectTask = useCallback(
    async (
      specId: string,
      proposedTaskId: string,
      projectId: string,
      activityId?: string
    ): Promise<Task | null> => {
      const spec = engineeringSpecs.find((s) => s.id === specId);
      if (!spec) return null;
      const prop = spec.proposedTasks.find((t) => t.id === proposedTaskId);
      if (!prop) return null;
      const proj = projects.find((p) => p.id === projectId);
      const resolvedActivityId = activityId || proj?.activityId || spec.activityId;
      const created = await createTask({
        title: prop.title,
        projectId,
        activityId: resolvedActivityId,
        plannedDay: toLocalDateKey(),
        priority: 'medium',
      });
      const updatedTasks = spec.proposedTasks.map((t) =>
        t.id === proposedTaskId
          ? { ...t, status: 'converted' as const, convertedTaskId: created.id }
          : t
      );
      await updateEngineeringSpec(specId, { proposedTasks: updatedTasks });
      return created;
    },
    [engineeringSpecs, projects, createTask, updateEngineeringSpec]
  );

  // Phase 4: Project Intelligence & Technical Decisions CRUD
  const upsertProjectIntelligence = useCallback(
    async (
      projectId: string,
      patch: Partial<Omit<ProjectIntelligenceRecord, 'id' | 'projectId' | 'updatedAt'>>
    ): Promise<ProjectIntelligenceRecord> => {
      const current = projectIntelligence.find((pi) => pi.projectId === projectId);
      const base: ProjectIntelligenceRecord = current ?? {
        id: projectId,
        projectId,
        objectives: '',
        scope: '',
        requirements: [],
        architectureNotes: '',
        assumptions: [],
        knownRisks: [],
        unresolvedQuestions: [],
        updatedAt: new Date().toISOString(),
      };
      const updated: ProjectIntelligenceRecord = {
        ...base,
        ...patch,
        id: projectId,
        projectId,
        updatedAt: new Date().toISOString(),
      };
      await putProjectIntelligence(updated);
      setProjectIntelligence((prev) => {
        const exists = prev.some((pi) => pi.projectId === projectId);
        return exists
          ? prev.map((pi) => (pi.projectId === projectId ? updated : pi))
          : [updated, ...prev];
      });
      return updated;
    },
    [projectIntelligence]
  );

  const createTechnicalDecision = useCallback(
    async (input: {
      projectId: string;
      title: string;
      context: string;
      decision: string;
      reasoning: string;
      alternativesConsidered?: string;
      tradeoffs?: string;
      status?: TechnicalDecisionStatus;
      verificationNote?: string;
    }): Promise<TechnicalDecision> => {
      const now = new Date().toISOString();
      const record: TechnicalDecision = {
        id: createId('adr'),
        projectId: input.projectId,
        title: input.title.trim(),
        context: input.context.trim(),
        decision: input.decision.trim(),
        reasoning: input.reasoning.trim(),
        alternativesConsidered: input.alternativesConsidered?.trim() ?? '',
        tradeoffs: input.tradeoffs?.trim() ?? '',
        status: input.status ?? 'proposed',
        verificationNote: input.verificationNote?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      await putTechnicalDecision(record);
      setTechnicalDecisions((prev) => [record, ...prev]);
      notify('success', `Recorded decision "${record.title}".`);
      return record;
    },
    [notify]
  );

  const updateTechnicalDecision = useCallback(
    async (id: string, patch: Partial<TechnicalDecision>) => {
      const current = technicalDecisions.find((d) => d.id === id);
      if (!current) return;
      const updated: TechnicalDecision = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await putTechnicalDecision(updated);
      setTechnicalDecisions((prev) => prev.map((d) => (d.id === id ? updated : d)));
    },
    [technicalDecisions]
  );

  const deleteTechnicalDecision = useCallback(
    async (id: string) => {
      await deleteTechnicalDecisionById(id);
      setTechnicalDecisions((prev) => prev.filter((d) => d.id !== id));
      notify('info', 'Technical decision deleted.');
    },
    [notify]
  );

  // Phase 4: AI Engineering Review System CRUD
  const createEngineeringReview = useCallback(
    async (
      input: Omit<EngineeringReview, 'id' | 'createdAt' | 'updatedAt'>
    ): Promise<EngineeringReview> => {
      const now = new Date().toISOString();
      const review: EngineeringReview = {
        ...input,
        id: createId('revw'),
        title: input.title.trim() || 'Engineering Review',
        createdAt: now,
        updatedAt: now,
      };
      await putEngineeringReview(review);
      setEngineeringReviews((prev) => [review, ...prev]);
      notify('success', `Saved engineering review "${review.title}".`);
      return review;
    },
    [notify]
  );

  const updateEngineeringReview = useCallback(
    async (id: string, patch: Partial<EngineeringReview>) => {
      const current = engineeringReviews.find((r) => r.id === id);
      if (!current) return;
      const updated: EngineeringReview = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await putEngineeringReview(updated);
      setEngineeringReviews((prev) => prev.map((r) => (r.id === id ? updated : r)));
    },
    [engineeringReviews]
  );

  const deleteEngineeringReview = useCallback(
    async (id: string) => {
      await deleteEngineeringReviewById(id);
      setEngineeringReviews((prev) => prev.filter((r) => r.id !== id));
      notify('info', 'Engineering review deleted.');
    },
    [notify]
  );

  const convertReviewRecommendationToTask = useCallback(
    async (
      reviewId: string,
      recommendationId: string,
      projectId?: string,
      activityId?: string
    ): Promise<Task | null> => {
      const review = engineeringReviews.find((r) => r.id === reviewId);
      if (!review) return null;
      const rec = review.recommendations.find((item) => item.id === recommendationId);
      if (!rec) return null;
      const resolvedProjectId = projectId || review.projectId;
      const proj = resolvedProjectId ? projects.find((p) => p.id === resolvedProjectId) : undefined;
      const resolvedActivityId = activityId || proj?.activityId || review.activityId;
      const created = await createTask({
        title: rec.title,
        projectId: resolvedProjectId,
        activityId: resolvedActivityId,
        plannedDay: toLocalDateKey(),
        priority: rec.priority,
      });
      const updatedRecs = review.recommendations.map((item) =>
        item.id === recommendationId
          ? { ...item, status: 'accepted' as const, convertedTaskId: created.id }
          : item
      );
      await updateEngineeringReview(reviewId, { recommendations: updatedRecs });
      return created;
    },
    [engineeringReviews, projects, createTask, updateEngineeringReview]
  );

  const exportBackup = useCallback(async () => {
    return exportWorkspaceJSON();
  }, []);

  const importBackup = useCallback(
    async (payload: WorkspaceExportPayload, mode: 'replace' | 'merge') => {
      await importWorkspacePayload(payload, mode);
      const reloaded = await loadFullWorkspace();
      setActivities(reloaded.activities);
      setResources(reloaded.resources);
      setProjects(reloaded.projects);
      setTasks(reloaded.tasks);
      setNotes(reloaded.notes);
      setRecentEntries(reloaded.recentEntries);
      setLearningPaths(reloaded.learningPaths);
      setMilestones(reloaded.milestones);
      setStudySessions(reloaded.studySessions);
      setReviewQueue(reloaded.reviewQueue);
      setKnowledgeRecords(reloaded.knowledgeRecords);
      setEngineeringSpecs(reloaded.engineeringSpecs);
      setProjectIntelligence(reloaded.projectIntelligence);
      setTechnicalDecisions(reloaded.technicalDecisions);
      setEngineeringReviews(reloaded.engineeringReviews);
      setSettings(reloaded.settings);
      applyThemeAttributes(reloaded.settings);
      notify(
        'success',
        mode === 'replace'
          ? 'Workspace restored from backup.'
          : 'Backup merged into your workspace.'
      );
    },
    [applyThemeAttributes, notify]
  );

  const resetWorkspace = useCallback(async () => {
    await clearAllWorkspaceData();
    setActivities([]);
    setResources([]);
    setProjects([]);
    setTasks([]);
    setNotes([]);
    setRecentEntries([]);
    setLearningPaths([]);
    setMilestones([]);
    setStudySessions([]);
    setReviewQueue([]);
    setKnowledgeRecords([]);
    setEngineeringSpecs([]);
    setProjectIntelligence([]);
    setTechnicalDecisions([]);
    setEngineeringReviews([]);
    const freshSettings: WorkspaceSettings = {
      ...DEFAULT_SETTINGS,
      theme: settings.theme,
      accent: settings.accent,
      updatedAt: new Date().toISOString(),
    };
    await putSettings(freshSettings);
    setSettings(freshSettings);
    navigate('home');
    notify('info', 'All local workspace data cleared.');
  }, [settings.theme, settings.accent, navigate, notify]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      loaded,
      loadError,
      activities,
      resources,
      projects,
      tasks,
      notes,
      recentEntries,
      learningPaths,
      milestones,
      studySessions,
      reviewQueue,
      knowledgeRecords,
      engineeringSpecs,
      projectIntelligence,
      technicalDecisions,
      engineeringReviews,
      settings,
      cloud,
      section,
      selectedActivityId,
      selectedProjectId,
      selectedNoteId,
      navigate,
      searchOpen,
      setSearchOpen,
      modalRequest,
      openModal,
      closeModal,
      toasts,
      notify,
      dismissToast,
      createActivity,
      updateActivity,
      reorderActivity,
      deleteActivity,
      computeActivityProgress,
      createResource,
      updateResource,
      reorderResource,
      deleteResource,
      openResource,
      reselectLocalHandle,
      createProject,
      updateProject,
      deleteProject,
      computeProjectProgress,
      createTask,
      updateTask,
      toggleTaskComplete,
      deleteTask,
      createNote,
      updateNote,
      deleteNote,
      signInGoogleCloudNotes,
      signOutGoogleCloudNotes,
      syncAllNotesNow,
      recordRecent,
      clearRecentHistory,
      setFocusTarget,
      updateSettings,
      setTheme,
      setAccent,
      exportBackup,
      importBackup,
      resetWorkspace,
      createLearningPath,
      updateLearningPath,
      deleteLearningPath,
      addLearningPathStep,
      updateLearningPathStep,
      reorderLearningPathStep,
      removeLearningPathStep,
      createMilestone,
      updateMilestone,
      reorderMilestone,
      deleteMilestone,
      createStudySession,
      updateStudySession,
      deleteStudySession,
      addToReviewQueue,
      updateReviewQueueItem,
      toggleReviewItemReviewed,
      removeFromReviewQueue,
      createKnowledgeRecord,
      updateKnowledgeRecord,
      addKnowledgeAssessment,
      deleteKnowledgeRecord,
      createEngineeringSpec,
      updateEngineeringSpec,
      deleteEngineeringSpec,
      promoteSpecTaskToProjectTask,
      upsertProjectIntelligence,
      createTechnicalDecision,
      updateTechnicalDecision,
      deleteTechnicalDecision,
      createEngineeringReview,
      updateEngineeringReview,
      deleteEngineeringReview,
      convertReviewRecommendationToTask,
    }),
    [
      loaded,
      loadError,
      activities,
      resources,
      projects,
      tasks,
      notes,
      recentEntries,
      learningPaths,
      milestones,
      studySessions,
      reviewQueue,
      knowledgeRecords,
      engineeringSpecs,
      projectIntelligence,
      technicalDecisions,
      engineeringReviews,
      settings,
      cloud,
      section,
      selectedActivityId,
      selectedProjectId,
      selectedNoteId,
      navigate,
      searchOpen,
      modalRequest,
      openModal,
      closeModal,
      toasts,
      notify,
      dismissToast,
      createActivity,
      updateActivity,
      reorderActivity,
      deleteActivity,
      computeActivityProgress,
      createResource,
      updateResource,
      reorderResource,
      deleteResource,
      openResource,
      reselectLocalHandle,
      createProject,
      updateProject,
      deleteProject,
      computeProjectProgress,
      createTask,
      updateTask,
      toggleTaskComplete,
      deleteTask,
      createNote,
      updateNote,
      deleteNote,
      signInGoogleCloudNotes,
      signOutGoogleCloudNotes,
      syncAllNotesNow,
      recordRecent,
      clearRecentHistory,
      setFocusTarget,
      updateSettings,
      setTheme,
      setAccent,
      exportBackup,
      importBackup,
      resetWorkspace,
      createLearningPath,
      updateLearningPath,
      deleteLearningPath,
      addLearningPathStep,
      updateLearningPathStep,
      reorderLearningPathStep,
      removeLearningPathStep,
      createMilestone,
      updateMilestone,
      reorderMilestone,
      deleteMilestone,
      createStudySession,
      updateStudySession,
      deleteStudySession,
      addToReviewQueue,
      updateReviewQueueItem,
      toggleReviewItemReviewed,
      removeFromReviewQueue,
      createKnowledgeRecord,
      updateKnowledgeRecord,
      addKnowledgeAssessment,
      deleteKnowledgeRecord,
      createEngineeringSpec,
      updateEngineeringSpec,
      deleteEngineeringSpec,
      promoteSpecTaskToProjectTask,
      upsertProjectIntelligence,
      createTechnicalDecision,
      updateTechnicalDecision,
      deleteTechnicalDecision,
      createEngineeringReview,
      updateEngineeringReview,
      deleteEngineeringReview,
      convertReviewRecommendationToTask,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider.');
  return ctx;
}
