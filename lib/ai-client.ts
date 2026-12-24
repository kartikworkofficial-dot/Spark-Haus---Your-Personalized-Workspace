import { getSparkDesktop } from './desktop-bridge';

export type IntelligenceAction =
  | 'personal_analyze'
  | 'personal_explain'
  | 'personal_assess'
  | 'engineering_spec'
  | 'project_brief'
  | 'engineering_review';

export interface WorkspaceEvidencePayload {
  activities: { id: string; name: string; status: string; nextAction: string; progressPercent: number }[];
  resources: {
    id: string;
    activityId: string;
    projectId?: string;
    title: string;
    type: string;
    platform: string;
    status: string;
    progressPercent: number;
    completedLessons: number;
    totalLessons: number;
    notes: string;
  }[];
  learningPaths: {
    id: string;
    title: string;
    activityId?: string;
    steps: { id: string; title: string; status: string; notes?: string }[];
  }[];
  studySessions: {
    id: string;
    date: string;
    durationMinutes: number;
    workedOn: string;
    outcome: string;
    targetType: string;
    activityId?: string;
    projectId?: string;
    resourceId?: string;
  }[];
  notes: {
    id: string;
    title: string;
    targetType: string;
    activityId?: string;
    projectId?: string;
    resourceId?: string;
    contentExcerpt: string;
  }[];
  knowledgeRecords: {
    id: string;
    concept: string;
    subject: string;
    status: string;
    evidenceSummary: string;
    assessmentsCount: number;
    latestOutcome?: string;
  }[];
}

export interface PersonalAnalyzeResult {
  evidenceOverview: string;
  concepts: {
    concept: string;
    subject: string;
    status: 'learning' | 'needs-review' | 'demonstrated' | 'gap';
    evidenceSummary: string;
    relatedConcepts: string[];
    recommendedAction: string;
  }[];
  crossSubjectConnections: {
    fromConcept: string;
    toConcept: string;
    relationship: string;
  }[];
  recommendedActions: {
    title: string;
    reason: string;
    kind: 'revision' | 'practice' | 'study';
  }[];
  insufficientEvidenceNotes: string[];
}

export interface PersonalExplainResult {
  concept: string;
  explanation: string;
  connectionsToMaterials: string[];
  commonMisconceptions: string[];
  diagnosticQuestion: string;
  evidenceUsed: string[];
}

export interface PersonalAssessResult {
  outcome: 'demonstrated' | 'partial' | 'gap';
  evaluationSummary: string;
  strengths: string[];
  gapsOrCorrections: string[];
  recommendedNextAction: string;
}

export interface EngineeringSpecResult {
  title: string;
  problemStatement: string;
  technicalSpec: string;
  approaches: {
    name: string;
    summary: string;
    pros: string[];
    cons: string[];
    recommended: boolean;
  }[];
  proposedTasks: {
    title: string;
    dependencies: string[];
    testingNeed: string;
  }[];
  assumptions: string[];
  missingRequirements: string[];
  risks: string[];
  testingStrategy: string;
  reasoning: string;
}

export interface ProjectBriefResult {
  summary: string;
  nextRecommendedAction: string;
  evidenceGaps: string[];
}

export interface EngineeringReviewResult {
  title: string;
  contextSnapshotSummary: string;
  confirmedFindings: {
    text: string;
    evidenceRef: string;
  }[];
  assumptions: {
    text: string;
  }[];
  missingInformation: string[];
  risks: {
    title: string;
    severity: 'low' | 'medium' | 'high';
    detail: string;
  }[];
  recommendations: {
    title: string;
    reasoning: string;
    priority: 'high' | 'medium' | 'low';
  }[];
  nextSteps: string[];
}

export async function callIntelligenceApi<TResult>(
  action: IntelligenceAction,
  payload: Record<string, unknown>
): Promise<TResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error(
      'You are currently offline. All local workspace features (IndexedDB) work offline, while AI synthesis requires an internet connection.'
    );
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const desktop = getSparkDesktop();
  if (desktop) {
    try {
      const token = await desktop.getApiToken();
      if (token) {
        headers['X-SparkHaus-Token'] = token;
      }
    } catch {
      // Proceed; server will enforce token if configured
    }
  }

  const res = await fetch('/api/intelligence', {
    method: 'POST',
    headers,
    body: JSON.stringify({ action, payload }),
  });

  let body: { ok?: boolean; data?: TResult; error?: string; code?: string } = {};
  try {
    body = (await res.json()) as { ok?: boolean; data?: TResult; error?: string; code?: string };
  } catch {
    throw new Error(`Intelligence service returned an unreadable response (HTTP ${res.status}).`);
  }

  if (!res.ok || !body.ok || body.data === undefined) {
    throw new Error(body.error || `Intelligence request failed (HTTP ${res.status}).`);
  }

  return body.data;
}
