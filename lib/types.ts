export type ActivityStatus = 'active' | 'paused' | 'completed' | 'archived';

export type ActivityColor = 'blue' | 'teal' | 'cyan' | 'amber' | 'indigo' | 'emerald';

export type ActivityIconKey =
  | 'cpu'
  | 'code'
  | 'book'
  | 'compass'
  | 'layers'
  | 'wrench'
  | 'globe'
  | 'flask'
  | 'terminal'
  | 'target';

export type ResourceType =
  | 'course'
  | 'website'
  | 'video'
  | 'docs'
  | 'local-file'
  | 'local-folder'
  | 'other';

export type ResourceStatus = 'not-started' | 'in-progress' | 'completed' | 'paused';

export type TaskPriority = 'low' | 'medium' | 'high';

export type NoteTargetType = 'workspace' | 'activity' | 'course' | 'project' | 'resource';

export type ThemeMode = 'dark' | 'light';
export type AccentChoice = 'cyan' | 'teal' | 'indigo' | 'amber';

export type NavSection =
  | 'home'
  | 'activities'
  | 'activity'
  | 'project'
  | 'continue'
  | 'weekly'
  | 'paths'
  | 'sessions'
  | 'review'
  | 'notes'
  | 'recent'
  | 'command'
  | 'settings';

export type LearningStepStatus = 'not-started' | 'in-progress' | 'completed';

export interface LearningPathStep {
  id: string;
  title: string;
  resourceId?: string;
  projectId?: string;
  notes?: string;
  status: LearningStepStatus;
  sortOrder: number;
}

export interface LearningPath {
  id: string;
  activityId?: string;
  title: string;
  description: string;
  steps: LearningPathStep[];
  createdAt: string;
  updatedAt: string;
}

export type MilestoneStatus = 'not-started' | 'in-progress' | 'completed';

export interface ProjectMilestone {
  id: string;
  projectId: string;
  activityId: string;
  title: string;
  description: string;
  targetDate?: string; // YYYY-MM-DD
  status: MilestoneStatus;
  sortOrder: number;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type StudySessionTargetType =
  | 'general'
  | 'activity'
  | 'resource'
  | 'path-step'
  | 'project';

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  workedOn: string;
  outcome: string;
  targetType: StudySessionTargetType;
  activityId?: string;
  resourceId?: string;
  projectId?: string;
  learningPathId?: string;
  learningStepId?: string;
  createdAt: string;
  updatedAt: string;
}

export type ReviewTargetType = 'note' | 'resource' | 'path-step';

export interface ReviewQueueItem {
  id: string;
  targetType: ReviewTargetType;
  noteId?: string;
  resourceId?: string;
  learningPathId?: string;
  learningStepId?: string;
  reviewDate?: string; // YYYY-MM-DD
  reason?: string;
  reviewed: boolean;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  name: string;
  description: string;
  status: ActivityStatus;
  color: ActivityColor;
  icon: ActivityIconKey;
  nextAction: string;
  sessionNote: string;
  progressMode: 'manual' | 'tasks' | 'lessons';
  progressPercent: number;
  sortOrder: number;
  lastAccessedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface Resource {
  id: string;
  activityId: string;
  projectId?: string;
  title: string;
  type: ResourceType;
  platform: string;
  url?: string;
  localName?: string;
  hasLocalHandle?: boolean;
  description: string;
  status: ResourceStatus;
  progressType: 'percent' | 'lessons';
  progressPercent: number;
  completedLessons: number;
  totalLessons: number;
  notes: string;
  sortOrder: number;
  lastAccessedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  activityId: string;
  name: string;
  description: string;
  status: ActivityStatus;
  nextAction: string;
  sessionNote: string;
  progressMode: 'tasks' | 'manual';
  manualProgressPercent: number;
  lastAccessedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  activityId?: string;
  projectId?: string;
  title: string;
  plannedDay: string; // YYYY-MM-DD or '' if unscheduled
  dueDate?: string; // YYYY-MM-DD
  priority: TaskPriority;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  targetType: NoteTargetType;
  activityId?: string;
  projectId?: string;
  resourceId?: string;
  cloudSynced?: boolean;
  lastSyncedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecentEntry {
  id: string;
  itemType: 'activity' | 'resource' | 'project' | 'note';
  itemId: string;
  title: string;
  subtitle: string;
  activityId?: string;
  activityName?: string;
  url?: string;
  openedAt: string;
}

export interface FocusTarget {
  type: 'activity' | 'project' | 'resource';
  id: string;
}

export interface WorkspaceSettings {
  id: 'workspace-settings';
  theme: ThemeMode;
  accent: AccentChoice;
  sidebarCollapsed: boolean;
  showActivitiesInSidebar: boolean;
  defaultHomeSection: 'continue' | 'activities' | 'today';
  focusTarget?: FocusTarget;
  updatedAt: string;
}

// Phase 4: AI Engineering Command Center Types
export type KnowledgeStatus = 'learning' | 'needs-review' | 'demonstrated' | 'gap';

export interface KnowledgeAssessment {
  id: string;
  question: string;
  userAnswer: string;
  evaluationSummary: string;
  outcome: 'demonstrated' | 'partial' | 'gap';
  assessedAt: string;
}

export interface KnowledgeRecord {
  id: string;
  concept: string;
  subject: string;
  status: KnowledgeStatus;
  evidenceSummary: string;
  relatedConcepts: string[];
  recommendedAction?: string;
  linkedActivityIds: string[];
  linkedResourceIds: string[];
  linkedNoteIds: string[];
  assessments: KnowledgeAssessment[];
  source: 'user' | 'ai-assisted';
  createdAt: string;
  updatedAt: string;
}

export type EngineeringLifecycleStage = 'proposed' | 'implemented' | 'verified';

export interface EngineeringApproach {
  id: string;
  name: string;
  summary: string;
  pros: string[];
  cons: string[];
  chosen: boolean;
}

export interface EngineeringProposedTask {
  id: string;
  title: string;
  dependencies: string[];
  testingNeed?: string;
  status: 'proposed' | 'converted';
  convertedTaskId?: string;
}

export interface EngineeringSpec {
  id: string;
  title: string;
  rawIdea: string;
  activityId?: string;
  projectId?: string;
  problemStatement: string;
  technicalSpec: string;
  approaches: EngineeringApproach[];
  proposedTasks: EngineeringProposedTask[];
  assumptions: string[];
  missingRequirements: string[];
  risks: string[];
  testingStrategy: string;
  reasoning: string;
  lifecycleStage: EngineeringLifecycleStage;
  verificationEvidence?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRequirementItem {
  id: string;
  text: string;
  status: 'proposed' | 'accepted' | 'implemented' | 'verified';
}

export interface ProjectRiskItem {
  id: string;
  title: string;
  severity: 'low' | 'medium' | 'high';
  mitigation: string;
  status: 'open' | 'mitigated' | 'resolved';
}

export interface ProjectIntelligenceRecord {
  id: string; // matches projectId
  projectId: string;
  objectives: string;
  scope: string;
  requirements: ProjectRequirementItem[];
  architectureNotes: string;
  assumptions: string[];
  knownRisks: ProjectRiskItem[];
  unresolvedQuestions: string[];
  aiStateSummary?: {
    summary: string;
    nextRecommendedAction: string;
    evidenceGaps: string[];
    generatedAt: string;
  };
  updatedAt: string;
}

export type TechnicalDecisionStatus = 'proposed' | 'accepted' | 'superseded' | 'verified';

export interface TechnicalDecision {
  id: string;
  projectId: string;
  title: string;
  context: string;
  decision: string;
  reasoning: string;
  alternativesConsidered: string;
  tradeoffs: string;
  status: TechnicalDecisionStatus;
  verificationNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewFinding {
  id: string;
  text: string;
  evidenceRef?: string;
}

export interface ReviewRecommendation {
  id: string;
  title: string;
  reasoning: string;
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'accepted' | 'rejected';
  userNote?: string;
  convertedTaskId?: string;
}

export interface EngineeringReview {
  id: string;
  projectId?: string;
  activityId?: string;
  targetKind: 'project' | 'spec' | 'decision' | 'code-or-design';
  targetId?: string;
  title: string;
  intendedProblem: string;
  expectedOutcome: string;
  inputContextNotes: string;
  contextSnapshotSummary: string;
  confirmedFindings: ReviewFinding[];
  assumptions: ReviewFinding[];
  missingInformation: string[];
  risks: {
    id: string;
    title: string;
    severity: 'low' | 'medium' | 'high';
    detail: string;
  }[];
  recommendations: ReviewRecommendation[];
  nextSteps: string[];
  outcomeNote: string;
  reviewStatus: 'draft' | 'finalized';
  source: 'ai' | 'manual';
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceExportPayload {
  schemaVersion: 2 | 3 | 4;
  app: 'Spark Haus';
  exportedAt: string;
  activities: Activity[];
  resources: Resource[];
  projects: Project[];
  tasks: Task[];
  notes: Note[];
  recentEntries: RecentEntry[];
  settings: WorkspaceSettings;
  learningPaths?: LearningPath[];
  milestones?: ProjectMilestone[];
  studySessions?: StudySession[];
  reviewQueue?: ReviewQueueItem[];
  knowledgeRecords?: KnowledgeRecord[];
  engineeringSpecs?: EngineeringSpec[];
  projectIntelligence?: ProjectIntelligenceRecord[];
  technicalDecisions?: TechnicalDecision[];
  engineeringReviews?: EngineeringReview[];
}

// Synchronized validation bounds from firebase-blueprint.json
export const NOTE_LIMITS = {
  ID_MAX_LENGTH: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  TITLE_MIN_LENGTH: 1,
  TITLE_MAX_LENGTH: 200,
  CONTENT_MAX_LENGTH: 50000,
} as const;
