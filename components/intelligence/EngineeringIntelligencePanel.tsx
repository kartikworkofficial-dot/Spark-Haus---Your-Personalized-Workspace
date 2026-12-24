'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  FileText,
  FolderKanban,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { callIntelligenceApi, type EngineeringSpecResult } from '@/lib/ai-client';
import { buildProjectContextPayload } from '@/lib/intelligence-context-builder';
import type { EngineeringLifecycleStage, EngineeringSpec } from '@/lib/types';
import { createId, formatRelativeTime } from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

const STAGE_META: Record<EngineeringLifecycleStage, { label: string; colorClass: string }> = {
  proposed: { label: 'Proposed (Unverified)', colorClass: 'text-amber-700 dark:text-amber-300' },
  implemented: { label: 'Implemented (Awaiting Verification)', colorClass: 'text-[var(--accent-cyan)]' },
  verified: { label: 'Verified by User', colorClass: 'text-teal-700 dark:text-teal-300' },
};

export function EngineeringIntelligencePanel({
  onRequestReviewForSpec,
}: {
  onRequestReviewForSpec?: (spec: EngineeringSpec) => void;
}) {
  const {
    activities,
    projects,
    milestones,
    tasks,
    resources,
    notes,
    studySessions,
    projectIntelligence,
    technicalDecisions,
    engineeringSpecs,
    engineeringReviews,
    createEngineeringSpec,
    updateEngineeringSpec,
    deleteEngineeringSpec,
    promoteSpecTaskToProjectTask,
    createProject,
    createNote,
    navigate,
    notify,
  } = useWorkspace();

  const [rawIdea, setRawIdea] = useState('');
  const [constraints, setConstraints] = useState('');
  const [linkedActivityId, setLinkedActivityId] = useState('');
  const [linkedProjectId, setLinkedProjectId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  const [selectedSpecId, setSelectedSpecId] = useState<string | null>(null);
  const [editingSpec, setEditingSpec] = useState(false);
  const [draftProblem, setDraftProblem] = useState('');
  const [draftSpecBody, setDraftSpecBody] = useState('');
  const [draftTesting, setDraftTesting] = useState('');
  const [draftVerification, setDraftVerification] = useState('');
  const [promoteProjectId, setPromoteProjectId] = useState('');

  const activeSpec = useMemo(
    () =>
      engineeringSpecs.find((s) => s.id === selectedSpecId) ??
      engineeringSpecs[0] ??
      null,
    [engineeringSpecs, selectedSpecId]
  );

  const handleGenerateSpec = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenError('');
    if (!rawIdea.trim()) {
      setGenError('Describe your engineering idea, problem, or feature first.');
      return;
    }
    setGenerating(true);
    try {
      const linkedProj = linkedProjectId
        ? projects.find((p) => p.id === linkedProjectId)
        : undefined;
      const projectContext = linkedProj
        ? buildProjectContextPayload({
            project: linkedProj,
            activity: activities.find((a) => a.id === linkedProj.activityId),
            intelligence: projectIntelligence.find((pi) => pi.projectId === linkedProj.id),
            milestones,
            tasks,
            resources,
            notes,
            studySessions,
            decisions: technicalDecisions,
            specs: engineeringSpecs,
            reviews: engineeringReviews,
          })
        : {
            activity: linkedActivityId
              ? activities.find((a) => a.id === linkedActivityId)?.name
              : undefined,
          };

      const res = await callIntelligenceApi<EngineeringSpecResult>('engineering_spec', {
        rawIdea: rawIdea.trim(),
        constraints: constraints.trim(),
        projectContext,
      });

      const created = await createEngineeringSpec({
        title: res.title,
        rawIdea: rawIdea.trim(),
        activityId: linkedProj?.activityId || linkedActivityId || undefined,
        projectId: linkedProj?.id,
        problemStatement: res.problemStatement,
        technicalSpec: res.technicalSpec,
        approaches: res.approaches.map((a) => ({
          id: createId('app'),
          name: a.name,
          summary: a.summary,
          pros: a.pros,
          cons: a.cons,
          chosen: a.recommended,
        })),
        proposedTasks: res.proposedTasks.map((t) => ({
          id: createId('ptask'),
          title: t.title,
          dependencies: t.dependencies,
          testingNeed: t.testingNeed,
          status: 'proposed',
        })),
        assumptions: res.assumptions,
        missingRequirements: res.missingRequirements,
        risks: res.risks,
        testingStrategy: res.testingStrategy,
        reasoning: res.reasoning,
        lifecycleStage: 'proposed',
      });

      setSelectedSpecId(created.id);
      setRawIdea('');
      setConstraints('');
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Failed to generate technical specification.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateProjectFromSpec = async (spec: EngineeringSpec) => {
    const targetActId = spec.activityId || activities[0]?.id;
    if (!targetActId) {
      notify('error', 'Create at least one Activity first so the project has a home.');
      return;
    }
    const created = await createProject({
      activityId: targetActId,
      name: spec.title,
      description: spec.problemStatement,
      status: 'active',
      nextAction: spec.proposedTasks[0]?.title || 'Review specification and start first task',
    });
    await updateEngineeringSpec(spec.id, { projectId: created.id, activityId: targetActId });
    setPromoteProjectId(created.id);
  };

  const handleSaveSpecAsNote = async (spec: EngineeringSpec) => {
    const content = [
      `# ${spec.title}`,
      `Lifecycle Stage: ${STAGE_META[spec.lifecycleStage].label}`,
      '',
      `## Problem Statement`,
      spec.problemStatement,
      '',
      `## Technical Specification`,
      spec.technicalSpec,
      '',
      `## Reasoning`,
      spec.reasoning,
      '',
      `## Testing Strategy`,
      spec.testingStrategy,
    ].join('\n');

    const note = await createNote({
      title: `Spec: ${spec.title}`,
      content,
      targetType: spec.projectId ? 'project' : spec.activityId ? 'activity' : 'workspace',
      activityId: spec.activityId,
      projectId: spec.projectId,
    });
    navigate('notes', { noteId: note.id });
  };

  return (
    <div className="space-y-6">
      {/* Idea -> Problem Statement & Technical Specification */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Idea to Technical Specification
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Convert an engineering idea into a problem statement, architectural options with tradeoffs, task dependencies, and testing requirements. All outputs begin as proposed until implemented and verified by you.
          </p>
        </div>

        <form onSubmit={handleGenerateSpec} className="space-y-3">
          <textarea
            rows={3}
            value={rawIdea}
            onChange={(e) => setRawIdea(e.target.value)}
            placeholder="Describe what you want to build, solve, or architect (e.g., Local hybrid RAG indexer over my Mechatronics PDFs with citation checks)..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={constraints}
              onChange={(e) => setConstraints(e.target.value)}
              placeholder="Constraints (e.g., offline-capable, Python/FastAPI, <500ms latency)"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />

            <select
              aria-label="Link to Activity"
              value={linkedActivityId}
              onChange={(e) => {
                setLinkedActivityId(e.target.value);
                setLinkedProjectId('');
              }}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="">Activity (Optional)</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Link to Existing Project"
              value={linkedProjectId}
              onChange={(e) => setLinkedProjectId(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="">Project (Optional)</option>
              {(linkedActivityId
                ? projects.filter((p) => p.activityId === linkedActivityId)
                : projects
              ).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {genError && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-600 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{genError}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-[var(--text-muted)]">
              Does not execute code or run tests automatically.
            </span>
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 disabled:opacity-50"
            >
              {generating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {generating ? 'Drafting Specification...' : 'Generate Specification'}
            </button>
          </div>
        </form>
      </section>

      {/* Saved Specifications Split */}
      {engineeringSpecs.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            No engineering specifications yet
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Enter an idea above to produce a structured problem statement, architectural tradeoffs, and task breakdown.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left list */}
          <div className="lg:col-span-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)] self-start">
            <div className="px-4 py-3 text-xs font-medium text-[var(--text-muted)]">
              Saved Specifications ({engineeringSpecs.length})
            </div>
            {engineeringSpecs.map((spec) => {
              const selected = activeSpec?.id === spec.id;
              const stage = STAGE_META[spec.lifecycleStage];
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => {
                    setSelectedSpecId(spec.id);
                    setEditingSpec(false);
                  }}
                  className={`w-full px-4 py-3 text-left transition-colors ${
                    selected
                      ? 'bg-[var(--accent-soft)]'
                      : 'hover:bg-[var(--bg-surface-hover)]'
                  }`}
                >
                  <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {spec.title}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5">
                    <span className={stage.colorClass}>{spec.lifecycleStage}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{spec.proposedTasks.length} tasks</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{formatRelativeTime(spec.updatedAt)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right detail */}
          {activeSpec && (
            <div className="lg:col-span-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={STAGE_META[activeSpec.lifecycleStage].colorClass}>
                      {STAGE_META[activeSpec.lifecycleStage].label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-[var(--text-muted)]">
                      Updated {formatRelativeTime(activeSpec.updatedAt)}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                    {activeSpec.title}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label="Specification lifecycle stage"
                    value={activeSpec.lifecycleStage}
                    onChange={(e) =>
                      updateEngineeringSpec(activeSpec.id, {
                        lifecycleStage: e.target.value as EngineeringLifecycleStage,
                      })
                    }
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="proposed">Proposed</option>
                    <option value="implemented">Implemented</option>
                    <option value="verified">Verified</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      if (editingSpec) {
                        setEditingSpec(false);
                      } else {
                        setDraftProblem(activeSpec.problemStatement);
                        setDraftSpecBody(activeSpec.technicalSpec);
                        setDraftTesting(activeSpec.testingStrategy);
                        setDraftVerification(activeSpec.verificationEvidence ?? '');
                        setEditingSpec(true);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {editingSpec ? 'Cancel' : 'Edit'}
                  </button>

                  {onRequestReviewForSpec && (
                    <button
                      type="button"
                      onClick={() => onRequestReviewForSpec(activeSpec)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:opacity-90"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Review Spec
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => deleteEngineeringSpec(activeSpec.id)}
                    aria-label="Delete specification"
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-[var(--bg-surface-hover)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {editingSpec ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      Problem Statement
                    </label>
                    <textarea
                      rows={3}
                      value={draftProblem}
                      onChange={(e) => setDraftProblem(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      Technical Specification
                    </label>
                    <textarea
                      rows={5}
                      value={draftSpecBody}
                      onChange={(e) => setDraftSpecBody(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      Testing Strategy
                    </label>
                    <textarea
                      rows={2}
                      value={draftTesting}
                      onChange={(e) => setDraftTesting(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      Verification Evidence (record what you actually tested/verified)
                    </label>
                    <input
                      type="text"
                      value={draftVerification}
                      onChange={(e) => setDraftVerification(e.target.value)}
                      placeholder="e.g., Tested FastAPI endpoint with 20 sample PDFs locally"
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingSpec(false)}
                      className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateEngineeringSpec(activeSpec.id, {
                          problemStatement: draftProblem.trim(),
                          technicalSpec: draftSpecBody.trim(),
                          testingStrategy: draftTesting.trim(),
                          verificationEvidence: draftVerification.trim() || undefined,
                        });
                        setEditingSpec(false);
                        notify('success', 'Specification updated.');
                      }}
                      className="px-4 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
                    >
                      Save Edits
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[var(--text-muted)]">
                      Problem Statement
                    </div>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                      {activeSpec.problemStatement}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[var(--text-muted)]">
                      Technical Specification
                    </div>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                      {activeSpec.technicalSpec}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[var(--text-muted)]">
                      Engineering Reasoning
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                      {activeSpec.reasoning}
                    </p>
                  </div>

                  {activeSpec.verificationEvidence && (
                    <div className="text-xs text-teal-700 dark:text-teal-300">
                      User Verification Evidence: {activeSpec.verificationEvidence}
                    </div>
                  )}

                  {/* Approaches */}
                  {activeSpec.approaches.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-[var(--text-muted)]">
                        Architectural Approaches & Tradeoffs
                      </div>
                      <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                        {activeSpec.approaches.map((app) => (
                          <div key={app.id} className="p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-sm font-medium text-[var(--text-primary)]">
                                {app.name}
                                {app.chosen && (
                                  <span className="text-xs text-teal-600 dark:text-teal-300 font-normal">
                                    {' '}
                                    · Selected Approach
                                  </span>
                                )}
                              </div>
                              {!app.chosen && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateEngineeringSpec(activeSpec.id, {
                                      approaches: activeSpec.approaches.map((x) => ({
                                        ...x,
                                        chosen: x.id === app.id,
                                      })),
                                    })
                                  }
                                  className="text-xs text-[var(--accent-primary)] hover:underline"
                                >
                                  Select Approach
                                </button>
                              )}
                            </div>
                            <p className="text-xs text-[var(--text-secondary)]">{app.summary}</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              <div>
                                <span className="text-teal-700 dark:text-teal-300 font-medium">
                                  Pros:{' '}
                                </span>
                                <span className="text-[var(--text-muted)]">
                                  {app.pros.join('; ')}
                                </span>
                              </div>
                              <div>
                                <span className="text-amber-700 dark:text-amber-300 font-medium">
                                  Cons:{' '}
                                </span>
                                <span className="text-[var(--text-muted)]">
                                  {app.cons.join('; ')}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Proposed Implementation Tasks */}
                  {activeSpec.proposedTasks.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-medium text-[var(--text-muted)]">
                          Implementation Task Breakdown & Dependencies
                        </div>
                        {!activeSpec.projectId && (
                          <button
                            type="button"
                            onClick={() => handleCreateProjectFromSpec(activeSpec)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
                          >
                            <FolderKanban className="w-3.5 h-3.5" />
                            Create Project from Spec
                          </button>
                        )}
                      </div>

                      {!activeSpec.projectId && projects.length > 0 && (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-[var(--text-muted)]">Target project for tasks:</span>
                          <select
                            value={promoteProjectId || projects[0]?.id || ''}
                            onChange={(e) => setPromoteProjectId(e.target.value)}
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-primary)]"
                          >
                            {projects.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                        {activeSpec.proposedTasks.map((pt) => {
                          const targetProjId = activeSpec.projectId || promoteProjectId || projects[0]?.id;
                          return (
                            <div
                              key={pt.id}
                              className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="text-xs font-medium text-[var(--text-primary)]">
                                  {pt.title}
                                </div>
                                {pt.dependencies.length > 0 && (
                                  <div className="text-xs text-[var(--text-muted)]">
                                    Depends on: {pt.dependencies.join(', ')}
                                  </div>
                                )}
                                {pt.testingNeed && (
                                  <div className="text-xs text-[var(--text-secondary)]">
                                    Test need: {pt.testingNeed}
                                  </div>
                                )}
                              </div>
                              {pt.status === 'converted' ? (
                                <span className="inline-flex items-center gap-1 text-xs text-teal-600 dark:text-teal-300 shrink-0">
                                  <Check className="w-3.5 h-3.5" />
                                  Added to Project
                                </span>
                              ) : targetProjId ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    promoteSpecTaskToProjectTask(activeSpec.id, pt.id, targetProjId)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] shrink-0"
                                >
                                  <Plus className="w-3 h-3" />
                                  Promote to Task
                                </button>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Risks, Assumptions, Missing Requirements, Testing */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)] text-xs">
                    <div className="space-y-1.5">
                      <div className="font-medium text-[var(--text-muted)]">Assumptions</div>
                      <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                        {activeSpec.assumptions.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-medium text-[var(--text-muted)]">
                        Missing Requirements
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                        {activeSpec.missingRequirements.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-medium text-[var(--text-muted)]">Technical Risks</div>
                      <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                        {activeSpec.risks.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-medium text-[var(--text-muted)]">Testing Strategy</div>
                      <p className="text-[var(--text-secondary)] leading-relaxed">
                        {activeSpec.testingStrategy}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => handleSaveSpecAsNote(activeSpec)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Save Spec as Note
                    </button>
                    {activeSpec.projectId && (
                      <button
                        type="button"
                        onClick={() => {
                          const p = projects.find((x) => x.id === activeSpec.projectId);
                          if (p) {
                            navigate('project', { activityId: p.activityId, projectId: p.id });
                          }
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        <FolderKanban className="w-3.5 h-3.5" />
                        Open Linked Project
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
