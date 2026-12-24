import type { WorkspaceEvidencePayload } from './ai-client';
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
  Resource,
  StudySession,
  Task,
  TechnicalDecision,
} from './types';

export function buildWorkspaceEvidence(params: {
  activities: Activity[];
  resources: Resource[];
  learningPaths: LearningPath[];
  studySessions: StudySession[];
  notes: Note[];
  knowledgeRecords: KnowledgeRecord[];
  activityId?: string;
}): WorkspaceEvidencePayload {
  const { activities, resources, learningPaths, studySessions, notes, knowledgeRecords, activityId } =
    params;

  const filteredActivities = activityId
    ? activities.filter((a) => a.id === activityId)
    : activities;
  const filteredResources = activityId
    ? resources.filter((r) => r.activityId === activityId)
    : resources;
  const filteredPaths = activityId
    ? learningPaths.filter((lp) => lp.activityId === activityId)
    : learningPaths;
  const filteredSessions = activityId
    ? studySessions.filter((s) => s.activityId === activityId)
    : studySessions;
  const filteredNotes = activityId
    ? notes.filter((n) => n.activityId === activityId)
    : notes;

  return {
    activities: filteredActivities.slice(0, 20).map((a) => ({
      id: a.id,
      name: a.name,
      status: a.status,
      nextAction: a.nextAction,
      progressPercent: a.progressPercent,
    })),
    resources: filteredResources.slice(0, 40).map((r) => ({
      id: r.id,
      activityId: r.activityId,
      projectId: r.projectId,
      title: r.title,
      type: r.type,
      platform: r.platform,
      status: r.status,
      progressPercent: r.progressPercent,
      completedLessons: r.completedLessons,
      totalLessons: r.totalLessons,
      notes: r.notes.slice(0, 240),
    })),
    learningPaths: filteredPaths.slice(0, 15).map((lp) => ({
      id: lp.id,
      title: lp.title,
      activityId: lp.activityId,
      steps: lp.steps.slice(0, 20).map((s) => ({
        id: s.id,
        title: s.title,
        status: s.status,
        notes: s.notes?.slice(0, 160),
      })),
    })),
    studySessions: filteredSessions.slice(0, 30).map((s) => ({
      id: s.id,
      date: s.date,
      durationMinutes: s.durationMinutes,
      workedOn: s.workedOn,
      outcome: s.outcome.slice(0, 280),
      targetType: s.targetType,
      activityId: s.activityId,
      projectId: s.projectId,
      resourceId: s.resourceId,
    })),
    notes: filteredNotes.slice(0, 25).map((n) => ({
      id: n.id,
      title: n.title,
      targetType: n.targetType,
      activityId: n.activityId,
      projectId: n.projectId,
      resourceId: n.resourceId,
      contentExcerpt: n.content.slice(0, 600),
    })),
    knowledgeRecords: knowledgeRecords.slice(0, 30).map((k) => ({
      id: k.id,
      concept: k.concept,
      subject: k.subject,
      status: k.status,
      evidenceSummary: k.evidenceSummary.slice(0, 260),
      assessmentsCount: k.assessments.length,
      latestOutcome: k.assessments[0]?.outcome,
    })),
  };
}

export function buildProjectContextPayload(params: {
  project: Project;
  activity?: Activity;
  intelligence?: ProjectIntelligenceRecord;
  milestones: ProjectMilestone[];
  tasks: Task[];
  resources: Resource[];
  notes: Note[];
  studySessions: StudySession[];
  decisions: TechnicalDecision[];
  specs: EngineeringSpec[];
  reviews: EngineeringReview[];
}) {
  const {
    project,
    activity,
    intelligence,
    milestones,
    tasks,
    resources,
    notes,
    studySessions,
    decisions,
    specs,
    reviews,
  } = params;

  return {
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      status: project.status,
      nextAction: project.nextAction,
      sessionNote: project.sessionNote,
      progressMode: project.progressMode,
      lastAccessedAt: project.lastAccessedAt,
    },
    parentActivity: activity ? { id: activity.id, name: activity.name } : null,
    intelligenceDossier: intelligence
      ? {
          objectives: intelligence.objectives,
          scope: intelligence.scope,
          requirements: intelligence.requirements,
          architectureNotes: intelligence.architectureNotes,
          assumptions: intelligence.assumptions,
          knownRisks: intelligence.knownRisks,
          unresolvedQuestions: intelligence.unresolvedQuestions,
        }
      : null,
    milestones: milestones
      .filter((m) => m.projectId === project.id)
      .map((m) => ({
        title: m.title,
        description: m.description,
        targetDate: m.targetDate,
        status: m.status,
      })),
    tasks: tasks
      .filter((t) => t.projectId === project.id)
      .slice(0, 30)
      .map((t) => ({
        title: t.title,
        completed: t.completed,
        priority: t.priority,
        plannedDay: t.plannedDay,
        dueDate: t.dueDate,
      })),
    linkedResources: resources
      .filter((r) => r.projectId === project.id)
      .map((r) => ({ title: r.title, type: r.type, platform: r.platform, status: r.status })),
    projectNotes: notes
      .filter((n) => n.projectId === project.id)
      .slice(0, 12)
      .map((n) => ({ title: n.title, excerpt: n.content.slice(0, 450) })),
    recentSessions: studySessions
      .filter((s) => s.projectId === project.id)
      .slice(0, 12)
      .map((s) => ({
        date: s.date,
        durationMinutes: s.durationMinutes,
        workedOn: s.workedOn,
        outcome: s.outcome,
      })),
    technicalDecisions: decisions
      .filter((d) => d.projectId === project.id)
      .map((d) => ({
        title: d.title,
        status: d.status,
        decision: d.decision,
        reasoning: d.reasoning,
        tradeoffs: d.tradeoffs,
      })),
    linkedSpecs: specs
      .filter((s) => s.projectId === project.id)
      .map((s) => ({
        title: s.title,
        lifecycleStage: s.lifecycleStage,
        problemStatement: s.problemStatement,
      })),
    pastReviews: reviews
      .filter((r) => r.projectId === project.id)
      .slice(0, 5)
      .map((r) => ({
        title: r.title,
        reviewStatus: r.reviewStatus,
        createdAt: r.createdAt,
        outcomeNote: r.outcomeNote,
        acceptedRecommendations: r.recommendations
          .filter((rec) => rec.status === 'accepted')
          .map((rec) => rec.title),
      })),
  };
}
