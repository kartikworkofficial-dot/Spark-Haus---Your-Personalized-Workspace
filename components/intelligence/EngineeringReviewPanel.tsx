'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  FileText,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { callIntelligenceApi, type EngineeringReviewResult } from '@/lib/ai-client';
import {
  buildProjectContextPayload,
  buildWorkspaceEvidence,
} from '@/lib/intelligence-context-builder';
import type { EngineeringReview, ReviewRecommendation } from '@/lib/types';
import { createId, formatRelativeTime } from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

export interface ReviewPrefillTarget {
  targetKind: EngineeringReview['targetKind'];
  targetId?: string;
  projectId?: string;
  activityId?: string;
  title: string;
  intendedProblem: string;
  inputContextNotes?: string;
}

const PRIORITY_COLOR: Record<ReviewRecommendation['priority'], string> = {
  high: 'text-red-600 dark:text-red-400',
  medium: 'text-amber-600 dark:text-amber-300',
  low: 'text-[var(--text-muted)]',
};

export function EngineeringReviewPanel({
  fixedProjectId,
  prefillTarget,
  onClearPrefill,
}: {
  fixedProjectId?: string;
  prefillTarget?: ReviewPrefillTarget | null;
  onClearPrefill?: () => void;
}) {
  const { engineeringReviews } = useWorkspace();

  const scopedReviews = useMemo(
    () =>
      fixedProjectId
        ? engineeringReviews.filter((r) => r.projectId === fixedProjectId)
        : engineeringReviews,
    [engineeringReviews, fixedProjectId]
  );

  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);

  const activeReview = useMemo(
    () =>
      scopedReviews.find((r) => r.id === selectedReviewId) ?? scopedReviews[0] ?? null,
    [scopedReviews, selectedReviewId]
  );

  const formKey = prefillTarget
    ? `${prefillTarget.targetKind}_${prefillTarget.targetId ?? prefillTarget.projectId ?? prefillTarget.title}`
    : fixedProjectId ?? 'default';

  return (
    <div className="space-y-6">
      <ReviewComposer
        key={formKey}
        fixedProjectId={fixedProjectId}
        prefillTarget={prefillTarget}
        onClearPrefill={onClearPrefill}
        onCreated={(reviewId) => setSelectedReviewId(reviewId)}
      />

      <ReviewHistorySplit
        reviews={scopedReviews}
        activeReview={activeReview}
        onSelectReview={setSelectedReviewId}
      />
    </div>
  );
}

function ReviewComposer({
  fixedProjectId,
  prefillTarget,
  onClearPrefill,
  onCreated,
}: {
  fixedProjectId?: string;
  prefillTarget?: ReviewPrefillTarget | null;
  onClearPrefill?: () => void;
  onCreated: (reviewId: string) => void;
}) {
  const {
    activities,
    projects,
    milestones,
    tasks,
    resources,
    notes,
    learningPaths,
    studySessions,
    knowledgeRecords,
    projectIntelligence,
    technicalDecisions,
    engineeringSpecs,
    engineeringReviews,
    createEngineeringReview,
    notify,
  } = useWorkspace();

  const [targetKind, setTargetKind] = useState<EngineeringReview['targetKind']>(
    prefillTarget?.targetKind ?? (fixedProjectId ? 'project' : 'code-or-design')
  );
  const [projectId, setProjectId] = useState<string>(
    fixedProjectId ?? prefillTarget?.projectId ?? ''
  );
  const [title, setTitle] = useState(prefillTarget?.title ?? '');
  const [intendedProblem, setIntendedProblem] = useState(
    prefillTarget?.intendedProblem ?? ''
  );
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [inputContextNotes, setInputContextNotes] = useState(
    prefillTarget?.inputContextNotes ?? ''
  );

  const [runningAi, setRunningAi] = useState(false);
  const [formError, setFormError] = useState('');

  const handleRunAiReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!intendedProblem.trim()) {
      setFormError('Describe the intended problem being solved before running a review.');
      return;
    }

    setRunningAi(true);
    try {
      const targetProj = projectId ? projects.find((p) => p.id === projectId) : undefined;
      const projectContext = targetProj
        ? buildProjectContextPayload({
            project: targetProj,
            activity: activities.find((a) => a.id === targetProj.activityId),
            intelligence: projectIntelligence.find((pi) => pi.projectId === targetProj.id),
            milestones,
            tasks,
            resources,
            notes,
            studySessions,
            decisions: technicalDecisions,
            specs: engineeringSpecs,
            reviews: engineeringReviews,
          })
        : null;

      const workspaceEvidence = buildWorkspaceEvidence({
        activities,
        resources,
        learningPaths,
        studySessions,
        notes,
        knowledgeRecords,
        activityId: targetProj?.activityId || prefillTarget?.activityId,
      });

      const res = await callIntelligenceApi<EngineeringReviewResult>('engineering_review', {
        targetKind,
        title: title.trim() || targetProj?.name || 'Engineering Review',
        intendedProblem: intendedProblem.trim(),
        expectedOutcome: expectedOutcome.trim(),
        inputContextNotes: inputContextNotes.trim(),
        projectContext,
        workspaceEvidence,
      });

      const created = await createEngineeringReview({
        projectId: targetProj?.id,
        activityId: targetProj?.activityId || prefillTarget?.activityId,
        targetKind,
        targetId: prefillTarget?.targetId,
        title: title.trim() || res.title,
        intendedProblem: intendedProblem.trim(),
        expectedOutcome: expectedOutcome.trim(),
        inputContextNotes: inputContextNotes.trim(),
        contextSnapshotSummary: res.contextSnapshotSummary,
        confirmedFindings: res.confirmedFindings.map((f) => ({
          id: createId('find'),
          text: f.text,
          evidenceRef: f.evidenceRef,
        })),
        assumptions: res.assumptions.map((a) => ({
          id: createId('assump'),
          text: a.text,
        })),
        missingInformation: res.missingInformation,
        risks: res.risks.map((r) => ({
          id: createId('rrisk'),
          title: r.title,
          severity: r.severity,
          detail: r.detail,
        })),
        recommendations: res.recommendations.map((rec) => ({
          id: createId('rec'),
          title: rec.title,
          reasoning: rec.reasoning,
          priority: rec.priority,
          status: 'pending',
        })),
        nextSteps: res.nextSteps,
        outcomeNote: '',
        reviewStatus: 'draft',
        source: 'ai',
      });

      onCreated(created.id);
      onClearPrefill?.();
      setTitle('');
      setIntendedProblem('');
      setExpectedOutcome('');
      setInputContextNotes('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Engineering review failed.');
    } finally {
      setRunningAi(false);
    }
  };

  const handleCreateManualReview = async () => {
    setFormError('');
    if (!intendedProblem.trim()) {
      setFormError('Describe the intended problem being solved.');
      return;
    }
    const targetProj = projectId ? projects.find((p) => p.id === projectId) : undefined;
    const created = await createEngineeringReview({
      projectId: targetProj?.id,
      activityId: targetProj?.activityId || prefillTarget?.activityId,
      targetKind,
      targetId: prefillTarget?.targetId,
      title: title.trim() || (targetProj ? `${targetProj.name} Review` : 'Manual Engineering Review'),
      intendedProblem: intendedProblem.trim(),
      expectedOutcome: expectedOutcome.trim(),
      inputContextNotes: inputContextNotes.trim(),
      contextSnapshotSummary: targetProj
        ? `Manual review linked to project "${targetProj.name}".`
        : 'Manual engineering review.',
      confirmedFindings: [],
      assumptions: [],
      missingInformation: [],
      risks: [],
      recommendations: [],
      nextSteps: [],
      outcomeNote: '',
      reviewStatus: 'draft',
      source: 'manual',
    });
    onCreated(created.id);
    onClearPrefill?.();
    setTitle('');
    setIntendedProblem('');
    setExpectedOutcome('');
    setInputContextNotes('');
    notify('success', 'Manual engineering review created.');
  };

  return (
    <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Central AI Engineering Review
            </h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Connects your project state, technical designs, and learning evidence to separate
            confirmed findings from assumptions, surface risks, and generate editable recommendations.
          </p>
        </div>
        {prefillTarget && onClearPrefill && (
          <button
            type="button"
            onClick={onClearPrefill}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] self-start"
          >
            Clear prefill
          </button>
        )}
      </div>

      <form onSubmit={handleRunAiReview} className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            aria-label="Review target type"
            value={targetKind}
            onChange={(e) =>
              setTargetKind(e.target.value as EngineeringReview['targetKind'])
            }
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="project">Project Architecture / State</option>
            <option value="spec">Engineering Specification</option>
            <option value="decision">Technical Decision</option>
            <option value="code-or-design">Code / Design Notes</option>
          </select>

          {!fixedProjectId && (
            <select
              aria-label="Link review to project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="">No linked project (Standalone)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  Project: {p.name}
                </option>
              ))}
            </select>
          )}

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Review title (e.g., Auth & Offline Sync Design Review)"
            className={`${
              fixedProjectId ? 'md:col-span-2' : ''
            } rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]`}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              1. Intended Problem *
            </label>
            <textarea
              rows={2}
              value={intendedProblem}
              onChange={(e) => setIntendedProblem(e.target.value)}
              placeholder="What problem are you trying to solve?"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Expected Outcome / Verification Target
            </label>
            <textarea
              rows={2}
              value={expectedOutcome}
              onChange={(e) => setExpectedOutcome(e.target.value)}
              placeholder="What outcome, latency, reliability, or learning milestone must hold?"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
            2. Technical Context, Code Excerpt, or Design Notes to Inspect
          </label>
          <textarea
            rows={3}
            value={inputContextNotes}
            onChange={(e) => setInputContextNotes(e.target.value)}
            placeholder="Paste relevant design details, code structure, constraints, or what currently feels brittle..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>

        {formError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-600 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[var(--text-muted)]">
            Reviews never execute code or claim verification without recorded evidence.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCreateManualReview}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              Create Manual Review
            </button>
            <button
              type="submit"
              disabled={runningAi}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 disabled:opacity-50"
            >
              {runningAi ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {runningAi ? 'Running Review...' : 'Run AI Engineering Review'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

function ReviewHistorySplit({
  reviews,
  activeReview,
  onSelectReview,
}: {
  reviews: EngineeringReview[];
  activeReview: EngineeringReview | null;
  onSelectReview: (id: string) => void;
}) {
  if (reviews.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-1.5">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          No engineering reviews recorded yet
        </p>
        <p className="text-xs text-[var(--text-muted)]">
          Run an AI-assisted review or create a manual review above to build a traceable review
          history.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)] self-start">
        <div className="px-4 py-3 text-xs font-medium text-[var(--text-muted)]">
          Review History ({reviews.length})
        </div>
        {reviews.map((rev) => {
          const selected = activeReview?.id === rev.id;
          const acceptedCount = rev.recommendations.filter((r) => r.status === 'accepted').length;
          return (
            <button
              key={rev.id}
              type="button"
              onClick={() => onSelectReview(rev.id)}
              className={`w-full px-4 py-3 text-left transition-colors ${
                selected ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                {rev.title}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-0.5 flex flex-wrap items-center gap-1.5">
                <span
                  className={
                    rev.reviewStatus === 'finalized'
                      ? 'text-teal-600 dark:text-teal-300'
                      : 'text-amber-600 dark:text-amber-300'
                  }
                >
                  {rev.reviewStatus}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {acceptedCount}/{rev.recommendations.length} accepted
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{formatRelativeTime(rev.updatedAt)}</span>
              </div>
            </button>
          );
        })}
      </div>

      {activeReview && (
        <ReviewDetailCard key={activeReview.id} review={activeReview} />
      )}
    </div>
  );
}

function ReviewDetailCard({ review }: { review: EngineeringReview }) {
  const {
    projects,
    updateEngineeringReview,
    deleteEngineeringReview,
    convertReviewRecommendationToTask,
    createNote,
    navigate,
    notify,
  } = useWorkspace();

  const [newFinding, setNewFinding] = useState('');
  const [newFindingRef, setNewFindingRef] = useState('');
  const [newAssumption, setNewAssumption] = useState('');
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [recTitleDraft, setRecTitleDraft] = useState('');
  const [recReasonDraft, setRecReasonDraft] = useState('');
  const [recNoteDraft, setRecNoteDraft] = useState('');
  const [outcomeDraft, setOutcomeDraft] = useState(review.outcomeNote);

  const linkedProject = review.projectId
    ? projects.find((p) => p.id === review.projectId)
    : undefined;

  const handleSaveAsNote = async () => {
    const content = [
      `# Review: ${review.title}`,
      `Status: ${review.reviewStatus} | Target: ${review.targetKind}`,
      '',
      `## Intended Problem`,
      review.intendedProblem,
      '',
      `## Context Snapshot`,
      review.contextSnapshotSummary,
      '',
      `## Confirmed Findings (Evidence-Backed)`,
      ...review.confirmedFindings.map(
        (f) => `- ${f.text}${f.evidenceRef ? ` (${f.evidenceRef})` : ''}`
      ),
      '',
      `## Assumptions (Unverified)`,
      ...review.assumptions.map((a) => `- ${a.text}`),
      '',
      `## Recommendations`,
      ...review.recommendations.map(
        (r) => `- [${r.status.toUpperCase()}] ${r.title} — ${r.reasoning}`
      ),
      '',
      `## Outcome / Follow-up Notes`,
      review.outcomeNote || 'None recorded yet.',
    ].join('\n');

    const note = await createNote({
      title: `Review: ${review.title}`,
      content,
      targetType: review.projectId ? 'project' : review.activityId ? 'activity' : 'workspace',
      projectId: review.projectId,
      activityId: review.activityId,
    });
    navigate('notes', { noteId: note.id });
  };

  return (
    <div className="lg:col-span-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span>{review.targetKind}</span>
            {linkedProject && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--accent-cyan)]">{linkedProject.name}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{review.source === 'ai' ? 'AI-assisted' : 'Manual'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{formatRelativeTime(review.updatedAt)}</span>
          </div>
          <h3 className="text-lg font-semibold text-[var(--text-primary)]">{review.title}</h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Review status"
            value={review.reviewStatus}
            onChange={(e) =>
              updateEngineeringReview(review.id, {
                reviewStatus: e.target.value as EngineeringReview['reviewStatus'],
              })
            }
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="draft">Draft</option>
            <option value="finalized">Finalized</option>
          </select>

          <button
            type="button"
            onClick={handleSaveAsNote}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <FileText className="w-3.5 h-3.5" />
            Save Note
          </button>

          <button
            type="button"
            onClick={() => deleteEngineeringReview(review.id)}
            aria-label="Delete review"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Step 1 & 2: Problem & Context Snapshot */}
      <div className="space-y-2 text-xs">
        <div>
          <span className="font-medium text-[var(--text-muted)]">Intended Problem: </span>
          <span className="text-[var(--text-primary)]">{review.intendedProblem}</span>
        </div>
        {review.expectedOutcome && (
          <div>
            <span className="font-medium text-[var(--text-muted)]">Expected Outcome: </span>
            <span className="text-[var(--text-secondary)]">{review.expectedOutcome}</span>
          </div>
        )}
        <div>
          <span className="font-medium text-[var(--text-muted)]">Context & Evidence Snapshot: </span>
          <span className="text-[var(--text-secondary)]">{review.contextSnapshotSummary}</span>
        </div>
      </div>

      {/* Strict Separation: Confirmed Findings vs Assumptions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-teal-700 dark:text-teal-300">
            Confirmed Findings (Evidence-Backed)
          </div>
          {review.confirmedFindings.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No confirmed findings added yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {review.confirmedFindings.map((f) => (
                <li key={f.id} className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[var(--text-primary)]">{f.text}</div>
                    {f.evidenceRef && (
                      <div className="text-[var(--text-muted)]">Source: {f.evidenceRef}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateEngineeringReview(review.id, {
                        confirmedFindings: review.confirmedFindings.filter((x) => x.id !== f.id),
                      })
                    }
                    className="text-[var(--text-muted)] hover:text-red-500 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
            <input
              type="text"
              value={newFinding}
              onChange={(e) => setNewFinding(e.target.value)}
              placeholder="Add confirmed finding..."
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newFindingRef}
                onChange={(e) => setNewFindingRef(e.target.value)}
                placeholder="Evidence reference"
                className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newFinding.trim()) return;
                  updateEngineeringReview(review.id, {
                    confirmedFindings: [
                      ...review.confirmedFindings,
                      {
                        id: createId('find'),
                        text: newFinding.trim(),
                        evidenceRef: newFindingRef.trim() || undefined,
                      },
                    ],
                  });
                  setNewFinding('');
                  setNewFindingRef('');
                }}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)]"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">
            Assumptions (Unverified / Inferred)
          </div>
          {review.assumptions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No assumptions recorded.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {review.assumptions.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">{a.text}</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateEngineeringReview(review.id, {
                        assumptions: review.assumptions.filter((x) => x.id !== a.id),
                      })
                    }
                    className="text-[var(--text-muted)] hover:text-red-500 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="pt-2 border-t border-[var(--border-subtle)] flex gap-1.5">
            <input
              type="text"
              value={newAssumption}
              onChange={(e) => setNewAssumption(e.target.value)}
              placeholder="Add assumption to verify..."
              className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => {
                if (!newAssumption.trim()) return;
                updateEngineeringReview(review.id, {
                  assumptions: [
                    ...review.assumptions,
                    { id: createId('assump'), text: newAssumption.trim() },
                  ],
                });
                setNewAssumption('');
              }}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)]"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      {/* Step 3: Missing Info & Risks */}
      {(review.missingInformation.length > 0 || review.risks.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {review.missingInformation.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-medium text-[var(--text-muted)]">Missing Information</div>
              <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                {review.missingInformation.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          {review.risks.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-medium text-[var(--text-muted)]">Identified Risks</div>
              <div className="space-y-1.5">
                {review.risks.map((r) => (
                  <div key={r.id}>
                    <span className="font-medium text-[var(--text-primary)]">{r.title}</span>{' '}
                    <span className={PRIORITY_COLOR[r.severity]}>· {r.severity}</span>
                    <p className="text-[var(--text-muted)]">{r.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 4 & 5: Editable Recommendations (Accept / Reject / Convert to Task) */}
      <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Recommendations (Edit, Accept, Reject, or Convert to Task)
          </div>
          <button
            type="button"
            onClick={() => {
              const newRec: ReviewRecommendation = {
                id: createId('rec'),
                title: 'New manual recommendation',
                reasoning: 'Record rationale here',
                priority: 'medium',
                status: 'pending',
              };
              updateEngineeringReview(review.id, {
                recommendations: [...review.recommendations, newRec],
              });
              setEditingRecId(newRec.id);
              setRecTitleDraft(newRec.title);
              setRecReasonDraft(newRec.reasoning);
              setRecNoteDraft('');
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            <Plus className="w-3 h-3" />
            Add Recommendation
          </button>
        </div>

        {review.recommendations.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No recommendations yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            {review.recommendations.map((rec) => {
              const isEditingRec = editingRecId === rec.id;
              return (
                <div key={rec.id} className="p-3.5 space-y-2">
                  {isEditingRec ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={recTitleDraft}
                        onChange={(e) => setRecTitleDraft(e.target.value)}
                        className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                      <textarea
                        rows={2}
                        value={recReasonDraft}
                        onChange={(e) => setRecReasonDraft(e.target.value)}
                        className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                      <input
                        type="text"
                        value={recNoteDraft}
                        onChange={(e) => setRecNoteDraft(e.target.value)}
                        placeholder="Your decision note (optional)"
                        className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingRecId(null)}
                          className="px-2.5 py-1 rounded-md text-xs border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateEngineeringReview(review.id, {
                              recommendations: review.recommendations.map((item) =>
                                item.id === rec.id
                                  ? {
                                      ...item,
                                      title: recTitleDraft.trim() || item.title,
                                      reasoning: recReasonDraft.trim(),
                                      userNote: recNoteDraft.trim() || undefined,
                                    }
                                  : item
                              ),
                            });
                            setEditingRecId(null);
                          }}
                          className="px-3 py-1 rounded-md text-xs font-medium bg-[var(--accent-primary)] text-white"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-primary)]">
                            {rec.title}{' '}
                            <span className={`font-normal ${PRIORITY_COLOR[rec.priority]}`}>
                              · {rec.priority}
                            </span>{' '}
                            <span className="font-normal text-[var(--text-muted)]">
                              · {rec.status}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)]">{rec.reasoning}</p>
                          {rec.userNote && (
                            <p className="text-xs text-[var(--accent-cyan)]">
                              Your note: {rec.userNote}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRecId(rec.id);
                              setRecTitleDraft(rec.title);
                              setRecReasonDraft(rec.reasoning);
                              setRecNoteDraft(rec.userNote ?? '');
                            }}
                            aria-label="Edit recommendation"
                            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              updateEngineeringReview(review.id, {
                                recommendations: review.recommendations.map((item) =>
                                  item.id === rec.id
                                    ? {
                                        ...item,
                                        status: item.status === 'accepted' ? 'pending' : 'accepted',
                                      }
                                    : item
                                ),
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium border ${
                              rec.status === 'accepted'
                                ? 'border-teal-500/40 bg-teal-500/10 text-teal-600 dark:text-teal-300'
                                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                            Accept
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              updateEngineeringReview(review.id, {
                                recommendations: review.recommendations.map((item) =>
                                  item.id === rec.id
                                    ? {
                                        ...item,
                                        status: item.status === 'rejected' ? 'pending' : 'rejected',
                                      }
                                    : item
                                ),
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium border ${
                              rec.status === 'rejected'
                                ? 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300'
                                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <X className="w-3 h-3" />
                            Reject
                          </button>

                          {rec.convertedTaskId ? (
                            <span className="text-xs text-teal-600 dark:text-teal-300">
                              Task added
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                convertReviewRecommendationToTask(review.id, rec.id)
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                            >
                              <Plus className="w-3 h-3" />
                              To Task
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Step 6: Outcome / History Notes */}
      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
        <label className="block text-xs font-medium text-[var(--text-muted)]">
          Review Outcome & Follow-up Log
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={outcomeDraft}
            onChange={(e) => setOutcomeDraft(e.target.value)}
            placeholder="Record what you decided, changed, or verified after this review..."
            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          />
          <button
            type="button"
            onClick={async () => {
              await updateEngineeringReview(review.id, { outcomeNote: outcomeDraft.trim() });
              notify('success', 'Review outcome saved.');
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)]"
          >
            Save Outcome
          </button>
        </div>
      </div>
    </div>
  );
}
