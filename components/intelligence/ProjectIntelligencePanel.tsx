'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  FolderKanban,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { callIntelligenceApi, type ProjectBriefResult } from '@/lib/ai-client';
import { buildProjectContextPayload } from '@/lib/intelligence-context-builder';
import type {
  Project,
  ProjectIntelligenceRecord,
  ProjectRequirementItem,
  ProjectRiskItem,
  TechnicalDecision,
  TechnicalDecisionStatus,
} from '@/lib/types';
import { createId, formatRelativeTime } from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

const REQ_STATUS_META: Record<
  ProjectRequirementItem['status'],
  { label: string; colorClass: string }
> = {
  proposed: { label: 'Proposed', colorClass: 'text-amber-700 dark:text-amber-300' },
  accepted: { label: 'Accepted', colorClass: 'text-[var(--accent-primary)]' },
  implemented: { label: 'Implemented', colorClass: 'text-[var(--accent-cyan)]' },
  verified: { label: 'Verified', colorClass: 'text-teal-700 dark:text-teal-300' },
};

const DECISION_STATUS_META: Record<TechnicalDecisionStatus, { label: string; colorClass: string }> =
  {
    proposed: { label: 'Proposed', colorClass: 'text-amber-700 dark:text-amber-300' },
    accepted: { label: 'Accepted', colorClass: 'text-[var(--accent-primary)]' },
    verified: { label: 'Verified', colorClass: 'text-teal-700 dark:text-teal-300' },
    superseded: { label: 'Superseded', colorClass: 'text-[var(--text-muted)]' },
  };

const RISK_SEVERITY_COLOR: Record<ProjectRiskItem['severity'], string> = {
  high: 'text-red-600 dark:text-red-400',
  medium: 'text-amber-600 dark:text-amber-300',
  low: 'text-[var(--text-muted)]',
};

export function ProjectIntelligencePanel({
  fixedProjectId,
  onRequestReviewForProject,
}: {
  fixedProjectId?: string;
  onRequestReviewForProject?: (projectId: string) => void;
}) {
  const { projects, openModal } = useWorkspace();
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  const resolvedProject = useMemo(() => {
    if (fixedProjectId) {
      return projects.find((p) => p.id === fixedProjectId) ?? null;
    }
    if (selectedProjectId) {
      return projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;
    }
    return projects[0] ?? null;
  }, [fixedProjectId, projects, selectedProjectId]);

  if (!resolvedProject) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
        <FolderKanban className="w-7 h-7 text-[var(--accent-secondary)] mx-auto" />
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          No projects available yet
        </h3>
        <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
          Create a project to maintain its persistent dossier of objectives, scope, requirements,
          technical decisions, risks, and AI resume briefs.
        </p>
        <button
          type="button"
          onClick={() => openModal({ type: 'project' })}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
        >
          <Plus className="w-3.5 h-3.5" />
          Create Project
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!fixedProjectId && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-[var(--text-primary)]">
              Active Project Dossier
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              Switch projects to inspect persistent objectives, decisions, risks, and resume briefs.
            </div>
          </div>
          <select
            aria-label="Select project dossier"
            value={resolvedProject.id}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] min-w-[220px]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <ProjectDossierContent
        key={resolvedProject.id}
        project={resolvedProject}
        onRequestReviewForProject={onRequestReviewForProject}
      />
    </div>
  );
}

function ProjectDossierContent({
  project,
  onRequestReviewForProject,
}: {
  project: Project;
  onRequestReviewForProject?: (projectId: string) => void;
}) {
  const {
    activities,
    milestones,
    tasks,
    resources,
    notes,
    studySessions,
    projectIntelligence,
    technicalDecisions,
    engineeringSpecs,
    engineeringReviews,
    upsertProjectIntelligence,
    updateProject,
    createTechnicalDecision,
    updateTechnicalDecision,
    deleteTechnicalDecision,
    notify,
  } = useWorkspace();

  const dossier: ProjectIntelligenceRecord | undefined = useMemo(
    () => projectIntelligence.find((pi) => pi.projectId === project.id),
    [projectIntelligence, project.id]
  );

  const projDecisions = useMemo(
    () => technicalDecisions.filter((d) => d.projectId === project.id),
    [technicalDecisions, project.id]
  );

  const projMilestones = milestones.filter((m) => m.projectId === project.id);
  const projTasks = tasks.filter((t) => t.projectId === project.id);
  const projResources = resources.filter((r) => r.projectId === project.id);
  const projNotes = notes.filter((n) => n.projectId === project.id);

  // Brief state
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [briefError, setBriefError] = useState('');

  // Objectives, scope, architecture drafts
  const [objectives, setObjectives] = useState(dossier?.objectives ?? '');
  const [scope, setScope] = useState(dossier?.scope ?? '');
  const [architectureNotes, setArchitectureNotes] = useState(dossier?.architectureNotes ?? '');
  const [savingDossier, setSavingDossier] = useState(false);

  // New requirement
  const [newReqText, setNewReqText] = useState('');
  const [newReqStatus, setNewReqStatus] =
    useState<ProjectRequirementItem['status']>('proposed');

  // New decision form
  const [showDecisionForm, setShowDecisionForm] = useState(false);
  const [editingDecisionId, setEditingDecisionId] = useState<string | null>(null);
  const [decTitle, setDecTitle] = useState('');
  const [decContext, setDecContext] = useState('');
  const [decDecision, setDecDecision] = useState('');
  const [decReasoning, setDecReasoning] = useState('');
  const [decAlternatives, setDecAlternatives] = useState('');
  const [decTradeoffs, setDecTradeoffs] = useState('');
  const [decStatus, setDecStatus] = useState<TechnicalDecisionStatus>('proposed');
  const [decVerification, setDecVerification] = useState('');

  // New risk & unresolved question
  const [newRiskTitle, setNewRiskTitle] = useState('');
  const [newRiskSeverity, setNewRiskSeverity] = useState<ProjectRiskItem['severity']>('medium');
  const [newRiskMitigation, setNewRiskMitigation] = useState('');
  const [newQuestion, setNewQuestion] = useState('');

  const handleGenerateBrief = async () => {
    setBriefError('');
    setGeneratingBrief(true);
    try {
      const payload = buildProjectContextPayload({
        project,
        activity: activities.find((a) => a.id === project.activityId),
        intelligence: dossier,
        milestones,
        tasks,
        resources,
        notes,
        studySessions,
        decisions: technicalDecisions,
        specs: engineeringSpecs,
        reviews: engineeringReviews,
      });

      const res = await callIntelligenceApi<ProjectBriefResult>('project_brief', {
        projectContext: payload,
      });

      await upsertProjectIntelligence(project.id, {
        objectives,
        scope,
        architectureNotes,
        aiStateSummary: {
          summary: res.summary,
          nextRecommendedAction: res.nextRecommendedAction,
          evidenceGaps: res.evidenceGaps,
          generatedAt: new Date().toISOString(),
        },
      });
      notify('success', 'Project resume brief generated and saved.');
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Failed to generate project brief.');
    } finally {
      setGeneratingBrief(false);
    }
  };

  const handleSaveCoreDossier = async () => {
    setSavingDossier(true);
    try {
      await upsertProjectIntelligence(project.id, {
        objectives: objectives.trim(),
        scope: scope.trim(),
        architectureNotes: architectureNotes.trim(),
      });
      notify('success', 'Project dossier saved.');
    } finally {
      setSavingDossier(false);
    }
  };

  const handleAddRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReqText.trim()) return;
    const currentReqs = dossier?.requirements ?? [];
    const nextReqs: ProjectRequirementItem[] = [
      ...currentReqs,
      { id: createId('req'), text: newReqText.trim(), status: newReqStatus },
    ];
    await upsertProjectIntelligence(project.id, { requirements: nextReqs });
    setNewReqText('');
    setNewReqStatus('proposed');
  };

  const handleUpdateReqStatus = async (
    reqId: string,
    status: ProjectRequirementItem['status']
  ) => {
    const nextReqs = (dossier?.requirements ?? []).map((r) =>
      r.id === reqId ? { ...r, status } : r
    );
    await upsertProjectIntelligence(project.id, { requirements: nextReqs });
  };

  const handleRemoveRequirement = async (reqId: string) => {
    const nextReqs = (dossier?.requirements ?? []).filter((r) => r.id !== reqId);
    await upsertProjectIntelligence(project.id, { requirements: nextReqs });
  };

  const resetDecisionForm = () => {
    setShowDecisionForm(false);
    setEditingDecisionId(null);
    setDecTitle('');
    setDecContext('');
    setDecDecision('');
    setDecReasoning('');
    setDecAlternatives('');
    setDecTradeoffs('');
    setDecStatus('proposed');
    setDecVerification('');
  };

  const startEditDecision = (d: TechnicalDecision) => {
    setEditingDecisionId(d.id);
    setDecTitle(d.title);
    setDecContext(d.context);
    setDecDecision(d.decision);
    setDecReasoning(d.reasoning);
    setDecAlternatives(d.alternativesConsidered);
    setDecTradeoffs(d.tradeoffs);
    setDecStatus(d.status);
    setDecVerification(d.verificationNote ?? '');
    setShowDecisionForm(true);
  };

  const handleSaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decTitle.trim() || !decDecision.trim()) {
      notify('error', 'Decision title and chosen decision are required.');
      return;
    }
    if (editingDecisionId) {
      await updateTechnicalDecision(editingDecisionId, {
        title: decTitle.trim(),
        context: decContext.trim(),
        decision: decDecision.trim(),
        reasoning: decReasoning.trim(),
        alternativesConsidered: decAlternatives.trim(),
        tradeoffs: decTradeoffs.trim(),
        status: decStatus,
        verificationNote: decVerification.trim() || undefined,
      });
      notify('success', 'Technical decision updated.');
    } else {
      await createTechnicalDecision({
        projectId: project.id,
        title: decTitle,
        context: decContext,
        decision: decDecision,
        reasoning: decReasoning,
        alternativesConsidered: decAlternatives,
        tradeoffs: decTradeoffs,
        status: decStatus,
        verificationNote: decVerification,
      });
    }
    resetDecisionForm();
  };

  const handleAddRisk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRiskTitle.trim()) return;
    const nextRisks: ProjectRiskItem[] = [
      ...(dossier?.knownRisks ?? []),
      {
        id: createId('risk'),
        title: newRiskTitle.trim(),
        severity: newRiskSeverity,
        mitigation: newRiskMitigation.trim(),
        status: 'open',
      },
    ];
    await upsertProjectIntelligence(project.id, { knownRisks: nextRisks });
    setNewRiskTitle('');
    setNewRiskMitigation('');
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    const nextQuestions = [...(dossier?.unresolvedQuestions ?? []), newQuestion.trim()];
    await upsertProjectIntelligence(project.id, { unresolvedQuestions: nextQuestions });
    setNewQuestion('');
  };

  const aiSummary = dossier?.aiStateSummary;

  return (
    <div className="space-y-6">
      {/* AI Resume Brief & Cross-Entity Snapshot */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Project Resume Brief & State Intelligence
            </h2>
            <p className="text-xs font-mono-num text-[var(--text-muted)]">
              {projMilestones.filter((m) => m.status === 'completed').length}/
              {projMilestones.length} milestones ·{' '}
              {projTasks.filter((t) => t.completed).length}/{projTasks.length} tasks ·{' '}
              {projDecisions.length} decisions · {projResources.length} resources ·{' '}
              {projNotes.length} notes
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onRequestReviewForProject && (
              <button
                type="button"
                onClick={() => onRequestReviewForProject(project.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
                Run Engineering Review
              </button>
            )}
            <button
              type="button"
              onClick={handleGenerateBrief}
              disabled={generatingBrief}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 disabled:opacity-50"
            >
              {generatingBrief ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {generatingBrief ? 'Synthesizing State...' : 'Generate Resume Brief'}
            </button>
          </div>
        </div>

        {briefError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-600 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{briefError}</span>
          </div>
        )}

        {aiSummary ? (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-medium text-[var(--accent-cyan)]">AI Resume Synthesis</span>
              <span className="font-mono-num">
                Generated {formatRelativeTime(aiSummary.generatedAt)}
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {aiSummary.summary}
            </p>
            <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs">
                <span className="font-medium text-[var(--text-muted)]">Recommended next action: </span>
                <span className="text-[var(--text-primary)]">{aiSummary.nextRecommendedAction}</span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await updateProject(project.id, { nextAction: aiSummary.nextRecommendedAction });
                  notify('success', 'Applied to project Next Action.');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] shrink-0"
              >
                <Check className="w-3 h-3" />
                Apply as Project Next Action
              </button>
            </div>
            {aiSummary.evidenceGaps.length > 0 && (
              <div className="text-xs text-amber-700 dark:text-amber-300">
                Missing / unclear state: {aiSummary.evidenceGaps.join(' · ')}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">
            Generate a resume brief whenever you return to this project to summarize current
            state, blockers, and the sharpest next step from real tasks, milestones, decisions, and
            notes.
          </p>
        )}
      </section>

      {/* Objectives, Scope & Architecture Notes */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Objectives, Scope & Architecture Notes
          </h2>
          <button
            type="button"
            onClick={handleSaveCoreDossier}
            disabled={savingDossier}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:opacity-90"
          >
            {savingDossier ? 'Saving...' : 'Save Dossier'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Project Objectives
            </label>
            <textarea
              rows={3}
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
              placeholder="What problem does this project solve, and what does success look like?"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Scope Boundaries (In-Scope / Out-of-Scope)
            </label>
            <textarea
              rows={3}
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              placeholder="Explicit boundaries to prevent scope creep..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
            System Architecture & Integration Notes
          </label>
          <textarea
            rows={3}
            value={architectureNotes}
            onChange={(e) => setArchitectureNotes(e.target.value)}
            placeholder="Components, data flows, hardware/software interfaces, constraints..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>
      </section>

      {/* Requirements Tracker */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Requirements ({dossier?.requirements.length ?? 0})
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            Track proposed vs implemented vs verified
          </span>
        </div>

        <form onSubmit={handleAddRequirement} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newReqText}
            onChange={(e) => setNewReqText(e.target.value)}
            placeholder="Add a functional or non-functional requirement..."
            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
          />
          <select
            aria-label="New requirement status"
            value={newReqStatus}
            onChange={(e) => setNewReqStatus(e.target.value as ProjectRequirementItem['status'])}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="proposed">Proposed</option>
            <option value="accepted">Accepted</option>
            <option value="implemented">Implemented</option>
            <option value="verified">Verified</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </form>

        {(dossier?.requirements.length ?? 0) === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No requirements recorded yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {(dossier?.requirements ?? []).map((req) => (
              <div key={req.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-[var(--text-primary)]">{req.text}</div>
                  <div className={`text-xs ${REQ_STATUS_META[req.status].colorClass}`}>
                    {REQ_STATUS_META[req.status].label}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label={`Status for requirement ${req.text}`}
                    value={req.status}
                    onChange={(e) =>
                      handleUpdateReqStatus(
                        req.id,
                        e.target.value as ProjectRequirementItem['status']
                      )
                    }
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-secondary)]"
                  >
                    <option value="proposed">Proposed</option>
                    <option value="accepted">Accepted</option>
                    <option value="implemented">Implemented</option>
                    <option value="verified">Verified</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRemoveRequirement(req.id)}
                    aria-label="Remove requirement"
                    className="p-1 rounded-md text-[var(--text-muted)] hover:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Technical Decisions (ADRs) */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Technical Decisions & Reasoning ({projDecisions.length})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Record architecture decisions, alternatives rejected, tradeoffs, and verification.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (showDecisionForm) {
                resetDecisionForm();
              } else {
                setShowDecisionForm(true);
              }
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            <Plus className="w-3.5 h-3.5" />
            {showDecisionForm ? 'Close Form' : 'Record Decision'}
          </button>
        </div>

        {showDecisionForm && (
          <form
            onSubmit={handleSaveDecision}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={decTitle}
                onChange={(e) => setDecTitle(e.target.value)}
                placeholder="Decision title (e.g., Use SQLite + FTS5 for local index) *"
                className="sm:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
              <select
                value={decStatus}
                onChange={(e) => setDecStatus(e.target.value as TechnicalDecisionStatus)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              >
                <option value="proposed">Proposed</option>
                <option value="accepted">Accepted</option>
                <option value="verified">Verified</option>
                <option value="superseded">Superseded</option>
              </select>
            </div>
            <input
              type="text"
              value={decContext}
              onChange={(e) => setDecContext(e.target.value)}
              placeholder="Context / constraints prompting this decision"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
            />
            <textarea
              rows={2}
              value={decDecision}
              onChange={(e) => setDecDecision(e.target.value)}
              placeholder="Decision made *"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
            <textarea
              rows={2}
              value={decReasoning}
              onChange={(e) => setDecReasoning(e.target.value)}
              placeholder="Why this option was chosen (first-principles reasoning)"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={decAlternatives}
                onChange={(e) => setDecAlternatives(e.target.value)}
                placeholder="Alternatives considered"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={decTradeoffs}
                onChange={(e) => setDecTradeoffs(e.target.value)}
                placeholder="Known tradeoffs"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </div>
            <input
              type="text"
              value={decVerification}
              onChange={(e) => setDecVerification(e.target.value)}
              placeholder="Verification note (how this decision was tested/validated, if applicable)"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={resetDecisionForm}
                className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
              >
                {editingDecisionId ? 'Update Decision' : 'Save Decision'}
              </button>
            </div>
          </form>
        )}

        {projDecisions.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No technical decisions logged yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {projDecisions.map((d) => (
              <div key={d.id} className="py-3.5 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {d.title}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={DECISION_STATUS_META[d.status].colorClass}>
                        {DECISION_STATUS_META[d.status].label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-[var(--text-muted)]">
                        {formatRelativeTime(d.updatedAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{d.decision}</p>
                    {d.reasoning && (
                      <p className="text-xs text-[var(--text-muted)]">Reasoning: {d.reasoning}</p>
                    )}
                    {d.tradeoffs && (
                      <p className="text-xs text-[var(--text-muted)]">Tradeoffs: {d.tradeoffs}</p>
                    )}
                    {d.verificationNote && (
                      <p className="text-xs text-teal-700 dark:text-teal-300">
                        Verification: {d.verificationNote}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditDecision(d)}
                      aria-label={`Edit ${d.title}`}
                      className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTechnicalDecision(d.id)}
                      aria-label={`Delete ${d.title}`}
                      className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Known Risks & Unresolved Questions */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
            Known Risks & Problems ({dossier?.knownRisks.length ?? 0})
          </h2>

          <form onSubmit={handleAddRisk} className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={newRiskTitle}
                onChange={(e) => setNewRiskTitle(e.target.value)}
                placeholder="Risk or blocker..."
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
              <select
                value={newRiskSeverity}
                onChange={(e) =>
                  setNewRiskSeverity(e.target.value as ProjectRiskItem['severity'])
                }
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newRiskMitigation}
                onChange={(e) => setNewRiskMitigation(e.target.value)}
                placeholder="Mitigation plan (optional)"
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
              >
                Add Risk
              </button>
            </div>
          </form>

          {(dossier?.knownRisks.length ?? 0) === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No risks logged yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {(dossier?.knownRisks ?? []).map((r) => (
                <div key={r.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-medium text-[var(--text-primary)]">
                      {r.title}{' '}
                      <span className={`font-normal ${RISK_SEVERITY_COLOR[r.severity]}`}>
                        · {r.severity}
                      </span>
                    </div>
                    {r.mitigation && (
                      <div className="text-[var(--text-muted)]">Mitigation: {r.mitigation}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      value={r.status}
                      onChange={(e) => {
                        const next = (dossier?.knownRisks ?? []).map((item) =>
                          item.id === r.id
                            ? { ...item, status: e.target.value as ProjectRiskItem['status'] }
                            : item
                        );
                        upsertProjectIntelligence(project.id, { knownRisks: next });
                      }}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-xs text-[var(--text-secondary)]"
                    >
                      <option value="open">Open</option>
                      <option value="mitigated">Mitigated</option>
                      <option value="resolved">Resolved</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const next = (dossier?.knownRisks ?? []).filter(
                          (item) => item.id !== r.id
                        );
                        upsertProjectIntelligence(project.id, { knownRisks: next });
                      }}
                      aria-label="Delete risk"
                      className="p-1 text-[var(--text-muted)] hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
            Unresolved Questions ({dossier?.unresolvedQuestions.length ?? 0})
          </h2>

          <form onSubmit={handleAddQuestion} className="flex gap-2">
            <input
              type="text"
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="Open architectural or research question..."
              className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
            >
              Add
            </button>
          </form>

          {(dossier?.unresolvedQuestions.length ?? 0) === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No open questions.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {(dossier?.unresolvedQuestions ?? []).map((q, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--text-secondary)]">{q}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = (dossier?.unresolvedQuestions ?? []).filter((_, i) => i !== idx);
                      upsertProjectIntelligence(project.id, { unresolvedQuestions: next });
                    }}
                    aria-label="Resolve question"
                    className="p-1 text-[var(--text-muted)] hover:text-teal-500 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
