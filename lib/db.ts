import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  MAX_BACKUP_COLLECTION_LENGTH,
  assertNoDangerousKeys,
  isAllowedAccent,
  isAllowedHomeSection,
  isAllowedTheme,
  sanitizeHttpUrlOrEmpty,
} from './security';
import type {
  Activity,
  EngineeringReview,
  EngineeringSpec,
  KnowledgeRecord,
  LearningPath,
  Note,
  Project,
  ProjectIntelligenceRecord,
  ProjectMilestone,
  RecentEntry,
  Resource,
  ReviewQueueItem,
  StudySession,
  Task,
  TechnicalDecision,
  WorkspaceExportPayload,
  WorkspaceSettings,
} from './types';

interface SparkHausDB extends DBSchema {
  activities: {
    key: string;
    value: Activity;
  };
  resources: {
    key: string;
    value: Resource;
  };
  projects: {
    key: string;
    value: Project;
  };
  tasks: {
    key: string;
    value: Task;
  };
  notes: {
    key: string;
    value: Note;
  };
  recentEntries: {
    key: string;
    value: RecentEntry;
  };
  settings: {
    key: string;
    value: WorkspaceSettings;
  };
  fileHandles: {
    key: string;
    value: { id: string; handle: FileSystemHandle; kind: 'file' | 'directory'; savedAt: string };
  };
  deletedNotes: {
    key: string;
    value: { id: string; deletedAt: string };
  };
  learningPaths: {
    key: string;
    value: LearningPath;
  };
  milestones: {
    key: string;
    value: ProjectMilestone;
  };
  studySessions: {
    key: string;
    value: StudySession;
  };
  reviewQueue: {
    key: string;
    value: ReviewQueueItem;
  };
  knowledgeRecords: {
    key: string;
    value: KnowledgeRecord;
  };
  engineeringSpecs: {
    key: string;
    value: EngineeringSpec;
  };
  projectIntelligence: {
    key: string;
    value: ProjectIntelligenceRecord;
  };
  technicalDecisions: {
    key: string;
    value: TechnicalDecision;
  };
  engineeringReviews: {
    key: string;
    value: EngineeringReview;
  };
}

const DB_NAME = 'spark-haus-db';
const DB_VERSION = 3;
const LOCAL_PREFS_KEY = 'spark-haus-prefs';

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  id: 'workspace-settings',
  theme: 'dark',
  accent: 'cyan',
  sidebarCollapsed: false,
  showActivitiesInSidebar: true,
  defaultHomeSection: 'continue',
  updatedAt: new Date().toISOString(),
};

let dbPromise: Promise<IDBPDatabase<SparkHausDB>> | null = null;

function getDB(): Promise<IDBPDatabase<SparkHausDB>> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('IndexedDB is only available in the browser.'));
  }
  if (!dbPromise) {
    dbPromise = openDB<SparkHausDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('activities')) {
          db.createObjectStore('activities', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('resources')) {
          db.createObjectStore('resources', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('tasks')) {
          db.createObjectStore('tasks', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('notes')) {
          db.createObjectStore('notes', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('recentEntries')) {
          db.createObjectStore('recentEntries', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('fileHandles')) {
          db.createObjectStore('fileHandles', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('deletedNotes')) {
          db.createObjectStore('deletedNotes', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('learningPaths')) {
          db.createObjectStore('learningPaths', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('milestones')) {
          db.createObjectStore('milestones', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('studySessions')) {
          db.createObjectStore('studySessions', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('reviewQueue')) {
          db.createObjectStore('reviewQueue', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('knowledgeRecords')) {
          db.createObjectStore('knowledgeRecords', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('engineeringSpecs')) {
          db.createObjectStore('engineeringSpecs', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('projectIntelligence')) {
          db.createObjectStore('projectIntelligence', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('technicalDecisions')) {
          db.createObjectStore('technicalDecisions', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('engineeringReviews')) {
          db.createObjectStore('engineeringReviews', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export function mirrorPrefsToLocalStorage(settings: WorkspaceSettings) {
  if (typeof window === 'undefined') return;
  try {
    const safeTheme = isAllowedTheme(settings.theme) ? settings.theme : 'dark';
    const safeAccent = isAllowedAccent(settings.accent) ? settings.accent : 'cyan';
    localStorage.setItem(
      LOCAL_PREFS_KEY,
      JSON.stringify({
        theme: safeTheme,
        accent: safeAccent,
        sidebarCollapsed: Boolean(settings.sidebarCollapsed),
      })
    );
  } catch {
    // Ignore quota errors on localStorage
  }
}

export async function loadFullWorkspace(): Promise<{
  activities: Activity[];
  resources: Resource[];
  projects: Project[];
  tasks: Task[];
  notes: Note[];
  recentEntries: RecentEntry[];
  settings: WorkspaceSettings;
  deletedNoteIds: string[];
  learningPaths: LearningPath[];
  milestones: ProjectMilestone[];
  studySessions: StudySession[];
  reviewQueue: ReviewQueueItem[];
  knowledgeRecords: KnowledgeRecord[];
  engineeringSpecs: EngineeringSpec[];
  projectIntelligence: ProjectIntelligenceRecord[];
  technicalDecisions: TechnicalDecision[];
  engineeringReviews: EngineeringReview[];
}> {
  const db = await getDB();
  const [
    activities,
    resources,
    projects,
    tasks,
    notes,
    recentEntries,
    storedSettings,
    deletedNotes,
    learningPaths,
    milestones,
    studySessions,
    reviewQueue,
    knowledgeRecords,
    engineeringSpecs,
    projectIntelligence,
    technicalDecisions,
    engineeringReviews,
  ] = await Promise.all([
    db.getAll('activities'),
    db.getAll('resources'),
    db.getAll('projects'),
    db.getAll('tasks'),
    db.getAll('notes'),
    db.getAll('recentEntries'),
    db.get('settings', 'workspace-settings'),
    db.getAll('deletedNotes'),
    db.getAll('learningPaths'),
    db.getAll('milestones'),
    db.getAll('studySessions'),
    db.getAll('reviewQueue'),
    db.getAll('knowledgeRecords'),
    db.getAll('engineeringSpecs'),
    db.getAll('projectIntelligence'),
    db.getAll('technicalDecisions'),
    db.getAll('engineeringReviews'),
  ]);

  const settings: WorkspaceSettings = storedSettings ?? {
    ...DEFAULT_SETTINGS,
    updatedAt: new Date().toISOString(),
  };

  if (!storedSettings) {
    await db.put('settings', settings);
  }
  mirrorPrefsToLocalStorage(settings);

  return {
    activities: activities.sort((a, b) => a.sortOrder - b.sortOrder),
    resources: resources.sort((a, b) => a.sortOrder - b.sortOrder),
    projects: projects.sort((a, b) => b.lastAccessedAt.localeCompare(a.lastAccessedAt)),
    tasks: tasks.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    notes: notes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    recentEntries: recentEntries.sort((a, b) => b.openedAt.localeCompare(a.openedAt)),
    settings,
    deletedNoteIds: deletedNotes.map((d) => d.id),
    learningPaths: learningPaths.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    milestones: milestones.sort((a, b) => a.sortOrder - b.sortOrder),
    studySessions: studySessions.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt);
    }),
    reviewQueue: reviewQueue.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    knowledgeRecords: knowledgeRecords.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    engineeringSpecs: engineeringSpecs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    projectIntelligence: projectIntelligence.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    technicalDecisions: technicalDecisions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    engineeringReviews: engineeringReviews.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  };
}

export async function putActivity(activity: Activity): Promise<void> {
  const db = await getDB();
  await db.put('activities', activity);
}

export async function putActivitiesBatch(items: Activity[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('activities', 'readwrite');
  await Promise.all([...items.map((item) => tx.store.put(item)), tx.done]);
}

export async function deleteActivityById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('activities', id);
}

export async function putResource(resource: Resource): Promise<void> {
  const db = await getDB();
  await db.put('resources', resource);
}

export async function putResourcesBatch(items: Resource[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('resources', 'readwrite');
  await Promise.all([...items.map((item) => tx.store.put(item)), tx.done]);
}

export async function deleteResourceById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('resources', id);
  await db.delete('fileHandles', id);
}

export async function putProject(project: Project): Promise<void> {
  const db = await getDB();
  await db.put('projects', project);
}

export async function deleteProjectById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('projects', id);
}

export async function putTask(task: Task): Promise<void> {
  const db = await getDB();
  await db.put('tasks', task);
}

export async function putTasksBatch(items: Task[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('tasks', 'readwrite');
  await Promise.all([...items.map((item) => tx.store.put(item)), tx.done]);
}

export async function deleteTaskById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('tasks', id);
}

export async function putNote(note: Note): Promise<void> {
  const db = await getDB();
  await db.put('notes', note);
}

export async function deleteNoteById(id: string, recordTombstone = true): Promise<void> {
  const db = await getDB();
  await db.delete('notes', id);
  if (recordTombstone) {
    await db.put('deletedNotes', { id, deletedAt: new Date().toISOString() });
  }
}

export async function clearDeletedNoteTombstone(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('deletedNotes', id);
}

export async function putRecentEntry(entry: RecentEntry): Promise<void> {
  const db = await getDB();
  await db.put('recentEntries', entry);
}

export async function clearAllRecentEntries(): Promise<void> {
  const db = await getDB();
  await db.clear('recentEntries');
}

export async function putSettings(settings: WorkspaceSettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', settings);
  mirrorPrefsToLocalStorage(settings);
}

export async function saveFileHandle(
  resourceId: string,
  handle: FileSystemHandle,
  kind: 'file' | 'directory'
): Promise<void> {
  const db = await getDB();
  await db.put('fileHandles', {
    id: resourceId,
    handle,
    kind,
    savedAt: new Date().toISOString(),
  });
}

export async function getFileHandleRecord(resourceId: string) {
  const db = await getDB();
  return db.get('fileHandles', resourceId);
}

// Version 3 Persistence Helpers
export async function putLearningPath(path: LearningPath): Promise<void> {
  const db = await getDB();
  await db.put('learningPaths', path);
}

export async function deleteLearningPathById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('learningPaths', id);
}

export async function putMilestone(milestone: ProjectMilestone): Promise<void> {
  const db = await getDB();
  await db.put('milestones', milestone);
}

export async function putMilestonesBatch(items: ProjectMilestone[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('milestones', 'readwrite');
  await Promise.all([...items.map((item) => tx.store.put(item)), tx.done]);
}

export async function deleteMilestoneById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('milestones', id);
}

export async function putStudySession(session: StudySession): Promise<void> {
  const db = await getDB();
  await db.put('studySessions', session);
}

export async function deleteStudySessionById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('studySessions', id);
}

export async function putReviewQueueItem(item: ReviewQueueItem): Promise<void> {
  const db = await getDB();
  await db.put('reviewQueue', item);
}

export async function deleteReviewQueueItemById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('reviewQueue', id);
}

// Phase 4 Persistence Helpers
export async function putKnowledgeRecord(record: KnowledgeRecord): Promise<void> {
  const db = await getDB();
  await db.put('knowledgeRecords', record);
}

export async function deleteKnowledgeRecordById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('knowledgeRecords', id);
}

export async function putEngineeringSpec(spec: EngineeringSpec): Promise<void> {
  const db = await getDB();
  await db.put('engineeringSpecs', spec);
}

export async function deleteEngineeringSpecById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('engineeringSpecs', id);
}

export async function putProjectIntelligence(record: ProjectIntelligenceRecord): Promise<void> {
  const db = await getDB();
  await db.put('projectIntelligence', record);
}

export async function deleteProjectIntelligenceById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('projectIntelligence', id);
}

export async function putTechnicalDecision(decision: TechnicalDecision): Promise<void> {
  const db = await getDB();
  await db.put('technicalDecisions', decision);
}

export async function deleteTechnicalDecisionById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('technicalDecisions', id);
}

export async function putEngineeringReview(review: EngineeringReview): Promise<void> {
  const db = await getDB();
  await db.put('engineeringReviews', review);
}

export async function deleteEngineeringReviewById(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('engineeringReviews', id);
}

export async function exportWorkspaceJSON(): Promise<WorkspaceExportPayload> {
  const data = await loadFullWorkspace();
  return {
    schemaVersion: 4,
    app: 'Spark Haus',
    exportedAt: new Date().toISOString(),
    activities: data.activities,
    resources: data.resources,
    projects: data.projects,
    tasks: data.tasks,
    notes: data.notes,
    recentEntries: data.recentEntries,
    settings: data.settings,
    learningPaths: data.learningPaths,
    milestones: data.milestones,
    studySessions: data.studySessions,
    reviewQueue: data.reviewQueue,
    knowledgeRecords: data.knowledgeRecords,
    engineeringSpecs: data.engineeringSpecs,
    projectIntelligence: data.projectIntelligence,
    technicalDecisions: data.technicalDecisions,
    engineeringReviews: data.engineeringReviews,
  };
}

export function validateWorkspaceImport(raw: unknown): {
  valid: boolean;
  payload?: WorkspaceExportPayload;
  error?: string;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Backup file must contain a valid JSON object.' };
  }
  if (!assertNoDangerousKeys(raw)) {
    return { valid: false, error: 'Backup file contains unsafe object keys.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'Spark Haus') {
    return { valid: false, error: 'This JSON file does not appear to be a Spark Haus workspace backup.' };
  }
  if (
    !Array.isArray(obj.activities) ||
    !Array.isArray(obj.resources) ||
    !Array.isArray(obj.projects) ||
    !Array.isArray(obj.tasks) ||
    !Array.isArray(obj.notes)
  ) {
    return { valid: false, error: 'Backup file is missing required workspace collections.' };
  }

  const arraysToBound: [string, unknown[]][] = [
    ['activities', obj.activities],
    ['resources', obj.resources],
    ['projects', obj.projects],
    ['tasks', obj.tasks],
    ['notes', obj.notes],
    ['recentEntries', Array.isArray(obj.recentEntries) ? obj.recentEntries : []],
    ['learningPaths', Array.isArray(obj.learningPaths) ? obj.learningPaths : []],
    ['milestones', Array.isArray(obj.milestones) ? obj.milestones : []],
    ['studySessions', Array.isArray(obj.studySessions) ? obj.studySessions : []],
    ['reviewQueue', Array.isArray(obj.reviewQueue) ? obj.reviewQueue : []],
    ['knowledgeRecords', Array.isArray(obj.knowledgeRecords) ? obj.knowledgeRecords : []],
    ['engineeringSpecs', Array.isArray(obj.engineeringSpecs) ? obj.engineeringSpecs : []],
    ['projectIntelligence', Array.isArray(obj.projectIntelligence) ? obj.projectIntelligence : []],
    ['technicalDecisions', Array.isArray(obj.technicalDecisions) ? obj.technicalDecisions : []],
    ['engineeringReviews', Array.isArray(obj.engineeringReviews) ? obj.engineeringReviews : []],
  ];

  for (const [label, arr] of arraysToBound) {
    if (arr.length > MAX_BACKUP_COLLECTION_LENGTH) {
      return {
        valid: false,
        error: `Backup collection "${label}" exceeds the maximum allowed size (${MAX_BACKUP_COLLECTION_LENGTH} records).`,
      };
    }
  }

  for (const act of obj.activities) {
    if (!act || typeof act !== 'object' || typeof (act as Activity).id !== 'string' || typeof (act as Activity).name !== 'string') {
      return { valid: false, error: 'Backup contains an invalid activity record.' };
    }
  }
  const sanitizedResources: Resource[] = [];
  for (const res of obj.resources) {
    if (!res || typeof res !== 'object' || typeof (res as Resource).id !== 'string' || typeof (res as Resource).title !== 'string') {
      return { valid: false, error: 'Backup contains an invalid resource record.' };
    }
    const r = res as Resource;
    sanitizedResources.push({
      ...r,
      url: r.url ? sanitizeHttpUrlOrEmpty(r.url) : undefined,
    });
  }
  for (const proj of obj.projects) {
    if (!proj || typeof proj !== 'object' || typeof (proj as Project).id !== 'string' || typeof (proj as Project).name !== 'string') {
      return { valid: false, error: 'Backup contains an invalid project record.' };
    }
  }
  for (const t of obj.tasks) {
    if (!t || typeof t !== 'object' || typeof (t as Task).id !== 'string' || typeof (t as Task).title !== 'string') {
      return { valid: false, error: 'Backup contains an invalid task record.' };
    }
  }
  for (const n of obj.notes) {
    if (!n || typeof n !== 'object' || typeof (n as Note).id !== 'string' || typeof (n as Note).title !== 'string') {
      return { valid: false, error: 'Backup contains an invalid note record.' };
    }
  }

  const learningPaths = Array.isArray(obj.learningPaths) ? obj.learningPaths : [];
  for (const lp of learningPaths) {
    if (!lp || typeof lp !== 'object' || typeof (lp as LearningPath).id !== 'string' || typeof (lp as LearningPath).title !== 'string') {
      return { valid: false, error: 'Backup contains an invalid learning path record.' };
    }
  }

  const milestones = Array.isArray(obj.milestones) ? obj.milestones : [];
  for (const m of milestones) {
    if (!m || typeof m !== 'object' || typeof (m as ProjectMilestone).id !== 'string' || typeof (m as ProjectMilestone).title !== 'string') {
      return { valid: false, error: 'Backup contains an invalid milestone record.' };
    }
  }

  const studySessions = Array.isArray(obj.studySessions) ? obj.studySessions : [];
  for (const s of studySessions) {
    if (!s || typeof s !== 'object' || typeof (s as StudySession).id !== 'string' || typeof (s as StudySession).workedOn !== 'string') {
      return { valid: false, error: 'Backup contains an invalid study session record.' };
    }
  }

  const reviewQueue = Array.isArray(obj.reviewQueue) ? obj.reviewQueue : [];
  for (const r of reviewQueue) {
    if (!r || typeof r !== 'object' || typeof (r as ReviewQueueItem).id !== 'string' || typeof (r as ReviewQueueItem).targetType !== 'string') {
      return { valid: false, error: 'Backup contains an invalid review queue record.' };
    }
  }

  const knowledgeRecords = Array.isArray(obj.knowledgeRecords) ? obj.knowledgeRecords : [];
  for (const kr of knowledgeRecords) {
    if (!kr || typeof kr !== 'object' || typeof (kr as KnowledgeRecord).id !== 'string' || typeof (kr as KnowledgeRecord).concept !== 'string') {
      return { valid: false, error: 'Backup contains an invalid knowledge record.' };
    }
  }

  const engineeringSpecs = Array.isArray(obj.engineeringSpecs) ? obj.engineeringSpecs : [];
  for (const es of engineeringSpecs) {
    if (!es || typeof es !== 'object' || typeof (es as EngineeringSpec).id !== 'string' || typeof (es as EngineeringSpec).title !== 'string') {
      return { valid: false, error: 'Backup contains an invalid engineering spec record.' };
    }
  }

  const projectIntelligence = Array.isArray(obj.projectIntelligence) ? obj.projectIntelligence : [];
  for (const pi of projectIntelligence) {
    if (!pi || typeof pi !== 'object' || typeof (pi as ProjectIntelligenceRecord).id !== 'string' || typeof (pi as ProjectIntelligenceRecord).projectId !== 'string') {
      return { valid: false, error: 'Backup contains an invalid project intelligence record.' };
    }
  }

  const technicalDecisions = Array.isArray(obj.technicalDecisions) ? obj.technicalDecisions : [];
  for (const td of technicalDecisions) {
    if (!td || typeof td !== 'object' || typeof (td as TechnicalDecision).id !== 'string' || typeof (td as TechnicalDecision).title !== 'string') {
      return { valid: false, error: 'Backup contains an invalid technical decision record.' };
    }
  }

  const engineeringReviews = Array.isArray(obj.engineeringReviews) ? obj.engineeringReviews : [];
  for (const er of engineeringReviews) {
    if (!er || typeof er !== 'object' || typeof (er as EngineeringReview).id !== 'string' || typeof (er as EngineeringReview).title !== 'string') {
      return { valid: false, error: 'Backup contains an invalid engineering review record.' };
    }
  }

  const rawSettings =
    obj.settings && typeof obj.settings === 'object' && !Array.isArray(obj.settings)
      ? (obj.settings as Partial<WorkspaceSettings>)
      : {};

  const normalizedSettings: WorkspaceSettings = {
    ...DEFAULT_SETTINGS,
    theme: isAllowedTheme(rawSettings.theme) ? rawSettings.theme : DEFAULT_SETTINGS.theme,
    accent: isAllowedAccent(rawSettings.accent) ? rawSettings.accent : DEFAULT_SETTINGS.accent,
    sidebarCollapsed:
      typeof rawSettings.sidebarCollapsed === 'boolean'
        ? rawSettings.sidebarCollapsed
        : DEFAULT_SETTINGS.sidebarCollapsed,
    showActivitiesInSidebar:
      typeof rawSettings.showActivitiesInSidebar === 'boolean'
        ? rawSettings.showActivitiesInSidebar
        : DEFAULT_SETTINGS.showActivitiesInSidebar,
    defaultHomeSection: isAllowedHomeSection(rawSettings.defaultHomeSection)
      ? rawSettings.defaultHomeSection
      : DEFAULT_SETTINGS.defaultHomeSection,
    updatedAt: new Date().toISOString(),
    id: 'workspace-settings',
  };

  const recentEntries = Array.isArray(obj.recentEntries)
    ? (obj.recentEntries as RecentEntry[])
        .filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.title === 'string')
        .map((r) => ({ ...r, url: r.url ? sanitizeHttpUrlOrEmpty(r.url) : undefined }))
    : [];

  return {
    valid: true,
    payload: {
      schemaVersion: 4,
      app: 'Spark Haus',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      activities: obj.activities as Activity[],
      resources: sanitizedResources,
      projects: obj.projects as Project[],
      tasks: obj.tasks as Task[],
      notes: obj.notes as Note[],
      recentEntries,
      settings: normalizedSettings,
      learningPaths: (learningPaths as LearningPath[]).map((lp) => ({
        ...lp,
        steps: Array.isArray(lp.steps) ? lp.steps : [],
      })),
      milestones: milestones as ProjectMilestone[],
      studySessions: studySessions as StudySession[],
      reviewQueue: reviewQueue as ReviewQueueItem[],
      knowledgeRecords: knowledgeRecords as KnowledgeRecord[],
      engineeringSpecs: engineeringSpecs as EngineeringSpec[],
      projectIntelligence: projectIntelligence as ProjectIntelligenceRecord[],
      technicalDecisions: technicalDecisions as TechnicalDecision[],
      engineeringReviews: engineeringReviews as EngineeringReview[],
    },
  };
}

export async function importWorkspacePayload(
  payload: WorkspaceExportPayload,
  mode: 'replace' | 'merge'
): Promise<void> {
  const db = await getDB();
  const storeNames = [
    'activities',
    'resources',
    'projects',
    'tasks',
    'notes',
    'recentEntries',
    'settings',
    'learningPaths',
    'milestones',
    'studySessions',
    'reviewQueue',
    'knowledgeRecords',
    'engineeringSpecs',
    'projectIntelligence',
    'technicalDecisions',
    'engineeringReviews',
  ] as const;

  const tx = db.transaction([...storeNames, 'fileHandles', 'deletedNotes'], 'readwrite');
  if (mode === 'replace') {
    await Promise.all([
      ...storeNames.map((s) => tx.objectStore(s).clear()),
      tx.objectStore('fileHandles').clear(),
      tx.objectStore('deletedNotes').clear(),
    ]);
  }

  for (const act of payload.activities) await tx.objectStore('activities').put(act);
  for (const res of payload.resources) await tx.objectStore('resources').put(res);
  for (const proj of payload.projects) await tx.objectStore('projects').put(proj);
  for (const task of payload.tasks) await tx.objectStore('tasks').put(task);
  for (const note of payload.notes) await tx.objectStore('notes').put({ ...note, cloudSynced: false });
  for (const rec of payload.recentEntries) await tx.objectStore('recentEntries').put(rec);
  for (const lp of payload.learningPaths ?? []) await tx.objectStore('learningPaths').put(lp);
  for (const ms of payload.milestones ?? []) await tx.objectStore('milestones').put(ms);
  for (const sess of payload.studySessions ?? []) await tx.objectStore('studySessions').put(sess);
  for (const rq of payload.reviewQueue ?? []) await tx.objectStore('reviewQueue').put(rq);
  for (const kr of payload.knowledgeRecords ?? []) await tx.objectStore('knowledgeRecords').put(kr);
  for (const es of payload.engineeringSpecs ?? []) await tx.objectStore('engineeringSpecs').put(es);
  for (const pi of payload.projectIntelligence ?? []) await tx.objectStore('projectIntelligence').put(pi);
  for (const td of payload.technicalDecisions ?? []) await tx.objectStore('technicalDecisions').put(td);
  for (const er of payload.engineeringReviews ?? []) await tx.objectStore('engineeringReviews').put(er);
  if (mode === 'replace') {
    await tx.objectStore('settings').put(payload.settings);
    mirrorPrefsToLocalStorage(payload.settings);
  }
  await tx.done;
}

export async function clearAllWorkspaceData(): Promise<void> {
  const db = await getDB();
  const stores = [
    'activities',
    'resources',
    'projects',
    'tasks',
    'notes',
    'recentEntries',
    'fileHandles',
    'deletedNotes',
    'learningPaths',
    'milestones',
    'studySessions',
    'reviewQueue',
    'knowledgeRecords',
    'engineeringSpecs',
    'projectIntelligence',
    'technicalDecisions',
    'engineeringReviews',
  ] as const;
  const tx = db.transaction([...stores], 'readwrite');
  await Promise.all(stores.map((s) => tx.objectStore(s).clear()));
  await tx.done;
}
