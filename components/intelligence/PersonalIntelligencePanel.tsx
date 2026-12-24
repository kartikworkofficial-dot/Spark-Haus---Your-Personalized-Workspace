'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  BookmarkPlus,
  CheckCircle2,
  Compass,
  Edit3,
  HelpCircle,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  callIntelligenceApi,
  type PersonalAnalyzeResult,
  type PersonalAssessResult,
  type PersonalExplainResult,
} from '@/lib/ai-client';
import { buildWorkspaceEvidence } from '@/lib/intelligence-context-builder';
import type { KnowledgeRecord, KnowledgeStatus } from '@/lib/types';
import { formatRelativeTime, toLocalDateKey } from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

const STATUS_LABELS: Record<KnowledgeStatus, { label: string; colorClass: string }> = {
  demonstrated: { label: 'Demonstrated', colorClass: 'text-teal-700 dark:text-teal-300' },
  learning: { label: 'Learning', colorClass: 'text-[var(--accent-cyan)]' },
  'needs-review': { label: 'Needs review', colorClass: 'text-amber-700 dark:text-amber-300' },
  gap: { label: 'Knowledge gap', colorClass: 'text-red-600 dark:text-red-400' },
};

export function PersonalIntelligencePanel() {
  const {
    activities,
    resources,
    learningPaths,
    studySessions,
    notes,
    knowledgeRecords,
    createKnowledgeRecord,
    updateKnowledgeRecord,
    addKnowledgeAssessment,
    deleteKnowledgeRecord,
    createTask,
    addToReviewQueue,
    notify,
  } = useWorkspace();

  const [scopeActivityId, setScopeActivityId] = useState<string>('');
  const [focusTopic, setFocusTopic] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState('');
  const [analysisResult, setAnalysisResult] = useState<PersonalAnalyzeResult | null>(null);

  // Concept Explainer + Diagnostic Self-Check
  const [conceptInput, setConceptInput] = useState('');
  const [conceptContext, setConceptContext] = useState('');
  const [explaining, setExplaining] = useState(false);
  const [explainError, setExplainError] = useState('');
  const [explainResult, setExplainResult] = useState<PersonalExplainResult | null>(null);

  const [userAnswer, setUserAnswer] = useState('');
  const [assessing, setAssessing] = useState(false);
  const [assessError, setAssessError] = useState('');
  const [assessResult, setAssessResult] = useState<PersonalAssessResult | null>(null);

  // Ledger filtering & manual creation
  const [statusFilter, setStatusFilter] = useState<'all' | KnowledgeStatus>('all');
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualConcept, setManualConcept] = useState('');
  const [manualSubject, setManualSubject] = useState('');
  const [manualStatus, setManualStatus] = useState<KnowledgeStatus>('learning');
  const [manualEvidence, setManualEvidence] = useState('');
  const [manualRelated, setManualRelated] = useState('');
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editEvidenceDraft, setEditEvidenceDraft] = useState('');
  const [editActionDraft, setEditActionDraft] = useState('');

  const evidenceSummaryCounts = useMemo(() => {
    const scopedResources = scopeActivityId
      ? resources.filter((r) => r.activityId === scopeActivityId)
      : resources;
    const scopedSessions = scopeActivityId
      ? studySessions.filter((s) => s.activityId === scopeActivityId)
      : studySessions;
    const scopedNotes = scopeActivityId
      ? notes.filter((n) => n.activityId === scopeActivityId)
      : notes;
    return {
      resources: scopedResources.length,
      sessions: scopedSessions.length,
      notes: scopedNotes.length,
      records: knowledgeRecords.length,
    };
  }, [scopeActivityId, resources, studySessions, notes, knowledgeRecords]);

  const filteredRecords = useMemo(() => {
    if (statusFilter === 'all') return knowledgeRecords;
    return knowledgeRecords.filter((k) => k.status === statusFilter);
  }, [knowledgeRecords, statusFilter]);

  const handleAnalyzeWorkspace = async () => {
    setAnalyzeError('');
    setAnalyzing(true);
    try {
      const evidence = buildWorkspaceEvidence({
        activities,
        resources,
        learningPaths,
        studySessions,
        notes,
        knowledgeRecords,
        activityId: scopeActivityId || undefined,
      });
      const result = await callIntelligenceApi<PersonalAnalyzeResult>('personal_analyze', {
        focusTopic: focusTopic.trim() || undefined,
        evidence,
      });
      setAnalysisResult(result);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Could not analyze learning evidence.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleExplainConcept = async (e: React.FormEvent) => {
    e.preventDefault();
    setExplainError('');
    setAssessError('');
    setAssessResult(null);
    setUserAnswer('');
    if (!conceptInput.trim()) {
      setExplainError('Enter a concept or question from your materials.');
      return;
    }
    setExplaining(true);
    try {
      const evidence = buildWorkspaceEvidence({
        activities,
        resources,
        learningPaths,
        studySessions,
        notes,
        knowledgeRecords,
        activityId: scopeActivityId || undefined,
      });
      const result = await callIntelligenceApi<PersonalExplainResult>('personal_explain', {
        concept: conceptInput.trim(),
        userContext: conceptContext.trim(),
        evidence,
      });
      setExplainResult(result);
    } catch (err) {
      setExplainError(err instanceof Error ? err.message : 'Failed to explain concept.');
    } finally {
      setExplaining(false);
    }
  };

  const handleAssessAnswer = async () => {
    if (!explainResult) return;
    setAssessError('');
    if (!userAnswer.trim()) {
      setAssessError('Write your answer first so it can be evaluated against real evidence.');
      return;
    }
    setAssessing(true);
    try {
      const evidence = buildWorkspaceEvidence({
        activities,
        resources,
        learningPaths,
        studySessions,
        notes,
        knowledgeRecords,
        activityId: scopeActivityId || undefined,
      });
      const result = await callIntelligenceApi<PersonalAssessResult>('personal_assess', {
        concept: explainResult.concept,
        question: explainResult.diagnosticQuestion,
        userAnswer: userAnswer.trim(),
        evidence,
      });
      setAssessResult(result);

      const existing = knowledgeRecords.find(
        (k) => k.concept.toLowerCase() === explainResult.concept.toLowerCase()
      );
      const subjectLabel =
        (scopeActivityId && activities.find((a) => a.id === scopeActivityId)?.name) ||
        'AI Engineering';

      if (existing) {
        await addKnowledgeAssessment(existing.id, {
          question: explainResult.diagnosticQuestion,
          userAnswer: userAnswer.trim(),
          evaluationSummary: result.evaluationSummary,
          outcome: result.outcome,
        });
        await updateKnowledgeRecord(existing.id, {
          recommendedAction: result.recommendedNextAction,
          evidenceSummary:
            existing.evidenceSummary ||
            `Diagnostic check (${result.outcome}): ${result.evaluationSummary}`,
        });
      } else {
        const created = await createKnowledgeRecord({
          concept: explainResult.concept,
          subject: subjectLabel,
          status:
            result.outcome === 'demonstrated'
              ? 'demonstrated'
              : result.outcome === 'gap'
              ? 'gap'
              : 'needs-review',
          evidenceSummary: `Diagnostic check (${result.outcome}): ${result.evaluationSummary}`,
          relatedConcepts: explainResult.connectionsToMaterials.slice(0, 3),
          recommendedAction: result.recommendedNextAction,
          linkedActivityIds: scopeActivityId ? [scopeActivityId] : [],
          source: 'ai-assisted',
        });
        await addKnowledgeAssessment(created.id, {
          question: explainResult.diagnosticQuestion,
          userAnswer: userAnswer.trim(),
          evaluationSummary: result.evaluationSummary,
          outcome: result.outcome,
        });
      }
      notify('success', 'Assessment recorded in your Knowledge Ledger.');
    } catch (err) {
      setAssessError(err instanceof Error ? err.message : 'Failed to evaluate answer.');
    } finally {
      setAssessing(false);
    }
  };

  const handleSaveManualRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualConcept.trim() || !manualEvidence.trim()) {
      notify('error', 'Concept and supporting evidence are both required.');
      return;
    }
    await createKnowledgeRecord({
      concept: manualConcept,
      subject: manualSubject || 'General',
      status: manualStatus,
      evidenceSummary: manualEvidence,
      relatedConcepts: manualRelated
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      linkedActivityIds: scopeActivityId ? [scopeActivityId] : [],
      source: 'user',
    });
    setManualConcept('');
    setManualSubject('');
    setManualEvidence('');
    setManualRelated('');
    setShowManualForm(false);
  };

  const saveSuggestedConcept = async (c: PersonalAnalyzeResult['concepts'][number]) => {
    const exists = knowledgeRecords.some(
      (k) => k.concept.toLowerCase() === c.concept.toLowerCase()
    );
    if (exists) {
      notify('info', `"${c.concept}" is already in your Knowledge Ledger.`);
      return;
    }
    await createKnowledgeRecord({
      concept: c.concept,
      subject: c.subject,
      status: c.status,
      evidenceSummary: c.evidenceSummary,
      relatedConcepts: c.relatedConcepts,
      recommendedAction: c.recommendedAction,
      linkedActivityIds: scopeActivityId ? [scopeActivityId] : [],
      source: 'ai-assisted',
    });
  };

  return (
    <div className="space-y-6">
      {/* Scope & Evidence Inventory Bar */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Evidence-Grounded Learning Intelligence
            </h2>
            <p className="text-xs text-[var(--text-muted)] font-mono-num">
              Available evidence: {evidenceSummaryCounts.resources} resources ·{' '}
              {evidenceSummaryCounts.sessions} study sessions · {evidenceSummaryCounts.notes} notes ·{' '}
              {evidenceSummaryCounts.records} knowledge records
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter evidence by activity"
              value={scopeActivityId}
              onChange={(e) => setScopeActivityId(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="">All Workspace Areas</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={focusTopic}
              onChange={(e) => setFocusTopic(e.target.value)}
              placeholder="Optional focus topic..."
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)] w-48"
            />

            <button
              type="button"
              onClick={handleAnalyzeWorkspace}
              disabled={analyzing}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
            >
              {analyzing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {analyzing ? 'Analyzing Evidence...' : 'Analyze Learning Gaps'}
            </button>
          </div>
        </div>

        {evidenceSummaryCounts.resources === 0 &&
          evidenceSummaryCounts.sessions === 0 &&
          evidenceSummaryCounts.notes === 0 && (
            <p className="text-xs text-amber-600 dark:text-amber-300">
              No courses, study sessions, or notes exist in this scope yet. Add learning materials or log a study session so recommendations can reference real evidence.
            </p>
          )}

        {analyzeError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-600 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{analyzeError}</span>
          </div>
        )}

        {analysisResult && (
          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[var(--text-muted)]">Evidence Overview</div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {analysisResult.evidenceOverview}
              </p>
            </div>

            {analysisResult.concepts.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  Detected Concepts & Knowledge State
                </div>
                <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                  {analysisResult.concepts.map((c, idx) => {
                    const meta = STATUS_LABELS[c.status] ?? STATUS_LABELS.learning;
                    return (
                      <div
                        key={`${c.concept}_${idx}`}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {c.concept}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--text-muted)]">{c.subject}</span>
                            <span aria-hidden="true">·</span>
                            <span className={meta.colorClass}>{meta.label}</span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            Evidence: {c.evidenceSummary}
                          </p>
                          {c.relatedConcepts.length > 0 && (
                            <p className="text-xs text-[var(--text-muted)]">
                              Connects to: {c.relatedConcepts.join(', ')}
                            </p>
                          )}
                          <p className="text-xs text-[var(--accent-primary)]">
                            Recommended: {c.recommendedAction}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => saveSuggestedConcept(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                          Save to Ledger
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {analysisResult.crossSubjectConnections.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  Cross-Subject Connections
                </div>
                <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                  {analysisResult.crossSubjectConnections.map((conn, idx) => (
                    <div key={idx} className="p-3 text-xs space-y-0.5">
                      <div className="font-medium text-[var(--text-primary)]">
                        {conn.fromConcept} → {conn.toConcept}
                      </div>
                      <p className="text-[var(--text-secondary)]">{conn.relationship}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analysisResult.recommendedActions.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  Recommended Practice & Revision
                </div>
                <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                  {analysisResult.recommendedActions.map((actItem, idx) => (
                    <div
                      key={idx}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs font-medium text-[var(--text-primary)]">
                          {actItem.title}{' '}
                          <span className="text-[var(--text-muted)] font-normal">
                            · {actItem.kind}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">{actItem.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          createTask({
                            title: actItem.title,
                            activityId: scopeActivityId || undefined,
                            plannedDay: toLocalDateKey(),
                            priority: actItem.kind === 'revision' ? 'high' : 'medium',
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:opacity-90 shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        Add to Today&apos;s Plan
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analysisResult.insufficientEvidenceNotes.length > 0 && (
              <div className="space-y-1 text-xs text-[var(--text-muted)]">
                <div className="font-medium text-amber-600 dark:text-amber-300">
                  Where Evidence Is Insufficient
                </div>
                <ul className="list-disc pl-4 space-y-1">
                  {analysisResult.insufficientEvidenceNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Concept Explainer & Diagnostic Check */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Concept Deep-Dive & Diagnostic Check
            </h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Ask about a concept from your courses or notes, then answer a diagnostic prompt to record verified understanding or surface gaps.
          </p>
        </div>

        <form onSubmit={handleExplainConcept} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <input
              type="text"
              value={conceptInput}
              onChange={(e) => setConceptInput(e.target.value)}
              placeholder="Concept or question (e.g., Backpropagation through attention layers, PID anti-windup)"
              className="md:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={conceptContext}
              onChange={(e) => setConceptContext(e.target.value)}
              placeholder="Optional: what confused you or what material you are reading"
              className="md:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={explaining}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 disabled:opacity-50"
            >
              {explaining ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Compass className="w-3.5 h-3.5" />
              )}
              {explaining ? 'Synthesizing...' : 'Explain from My Materials'}
            </button>
          </div>
        </form>

        {explainError && (
          <p className="text-xs text-red-600 dark:text-red-300">{explainError}</p>
        )}

        {explainResult && (
          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {explainResult.concept}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                {explainResult.explanation}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <div className="font-medium text-[var(--text-muted)]">
                  Connections to Your Materials
                </div>
                {explainResult.connectionsToMaterials.length === 0 ? (
                  <p className="text-[var(--text-muted)]">No direct material links found.</p>
                ) : (
                  <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                    {explainResult.connectionsToMaterials.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="font-medium text-[var(--text-muted)]">Common Pitfalls</div>
                <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                  {explainResult.commonMisconceptions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            {explainResult.evidenceUsed.length > 0 && (
              <div className="text-xs text-[var(--text-muted)]">
                Context referenced: {explainResult.evidenceUsed.join(' · ')}
              </div>
            )}

            {/* Interactive Diagnostic Assessment */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
              <div className="flex items-start gap-2">
                <HelpCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-xs font-medium text-[var(--text-primary)]">
                    Diagnostic Understanding Check
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {explainResult.diagnosticQuestion}
                  </p>
                </div>
              </div>

              <textarea
                rows={3}
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                placeholder="Write your own explanation in plain words (used as real assessment evidence)..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />

              {assessError && (
                <p className="text-xs text-red-600 dark:text-red-300">{assessError}</p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAssessAnswer}
                  disabled={assessing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-secondary)] text-white hover:opacity-90 disabled:opacity-50"
                >
                  {assessing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {assessing ? 'Evaluating Answer...' : 'Evaluate & Record Assessment'}
                </button>
              </div>

              {assessResult && (
                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2 text-xs">
                  <div className="font-semibold text-[var(--text-primary)]">
                    Assessment Outcome:{' '}
                    <span
                      className={
                        assessResult.outcome === 'demonstrated'
                          ? 'text-teal-600 dark:text-teal-300'
                          : assessResult.outcome === 'gap'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-600 dark:text-amber-300'
                      }
                    >
                      {assessResult.outcome}
                    </span>
                  </div>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    {assessResult.evaluationSummary}
                  </p>
                  {assessResult.gapsOrCorrections.length > 0 && (
                    <ul className="list-disc pl-4 space-y-0.5 text-[var(--text-muted)]">
                      {assessResult.gapsOrCorrections.map((g, i) => (
                        <li key={i}>{g}</li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[var(--accent-primary)]">
                    Next step: {assessResult.recommendedNextAction}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Persistent Knowledge Ledger */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Knowledge Ledger ({knowledgeRecords.length})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Persistent record of demonstrated understanding, active learning areas, and identified gaps backed by evidence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {(['all', 'demonstrated', 'learning', 'needs-review', 'gap'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {st === 'all' ? 'All' : STATUS_LABELS[st].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowManualForm((prev) => !prev)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Concept
            </button>
          </div>
        </div>

        {showManualForm && (
          <form
            onSubmit={handleSaveManualRecord}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={manualConcept}
                onChange={(e) => setManualConcept(e.target.value)}
                placeholder="Concept name *"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={manualSubject}
                onChange={(e) => setManualSubject(e.target.value)}
                placeholder="Subject (e.g., ML Systems)"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
              <select
                value={manualStatus}
                onChange={(e) => setManualStatus(e.target.value as KnowledgeStatus)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              >
                <option value="learning">Learning</option>
                <option value="needs-review">Needs review</option>
                <option value="demonstrated">Demonstrated</option>
                <option value="gap">Knowledge gap</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={manualEvidence}
              onChange={(e) => setManualEvidence(e.target.value)}
              placeholder="Supporting evidence (course completed, problem solved, build outcome, or where you got stuck) *"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <input
                type="text"
                value={manualRelated}
                onChange={(e) => setManualRelated(e.target.value)}
                placeholder="Related concepts (comma separated)"
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualForm(false)}
                  className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white"
                >
                  Save Concept
                </button>
              </div>
            </div>
          </form>
        )}

        {filteredRecords.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-4">
            {knowledgeRecords.length === 0
              ? 'No knowledge records saved yet. Run an evidence analysis, take a diagnostic check, or add a concept manually.'
              : 'No concepts match the selected filter.'}
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredRecords.map((rec: KnowledgeRecord) => {
              const meta = STATUS_LABELS[rec.status];
              const isEditing = editingRecordId === rec.id;
              return (
                <div key={rec.id} className="py-4 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {rec.concept}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--text-muted)]">{rec.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span className={meta.colorClass}>{meta.label}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-[var(--text-muted)]">
                        {rec.assessments.length}{' '}
                        {rec.assessments.length === 1 ? 'check' : 'checks'} · updated{' '}
                        {formatRelativeTime(rec.updatedAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Status for ${rec.concept}`}
                        value={rec.status}
                        onChange={(e) =>
                          updateKnowledgeRecord(rec.id, {
                            status: e.target.value as KnowledgeStatus,
                          })
                        }
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-secondary)]"
                      >
                        <option value="learning">Learning</option>
                        <option value="needs-review">Needs review</option>
                        <option value="demonstrated">Demonstrated</option>
                        <option value="gap">Knowledge gap</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingRecordId(null);
                          } else {
                            setEditingRecordId(rec.id);
                            setEditEvidenceDraft(rec.evidenceSummary);
                            setEditActionDraft(rec.recommendedAction ?? '');
                          }
                        }}
                        aria-label={`Edit ${rec.concept}`}
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteKnowledgeRecord(rec.id)}
                        aria-label={`Delete ${rec.concept}`}
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-red-500 hover:bg-[var(--bg-surface-hover)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={2}
                        value={editEvidenceDraft}
                        onChange={(e) => setEditEvidenceDraft(e.target.value)}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                      <input
                        type="text"
                        value={editActionDraft}
                        onChange={(e) => setEditActionDraft(e.target.value)}
                        placeholder="Recommended revision or practice action"
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingRecordId(null)}
                          className="px-3 py-1 rounded-md text-xs border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateKnowledgeRecord(rec.id, {
                              evidenceSummary: editEvidenceDraft.trim(),
                              recommendedAction: editActionDraft.trim() || undefined,
                            });
                            setEditingRecordId(null);
                            notify('success', 'Knowledge record updated.');
                          }}
                          className="px-3 py-1 rounded-md text-xs font-medium bg-[var(--accent-primary)] text-white"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        Evidence: {rec.evidenceSummary}
                      </p>
                      {rec.relatedConcepts.length > 0 && (
                        <p className="text-xs text-[var(--text-muted)]">
                          Related: {rec.relatedConcepts.join(' · ')}
                        </p>
                      )}
                      {rec.recommendedAction && (
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span className="text-[var(--accent-primary)]">
                            Next: {rec.recommendedAction}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              createTask({
                                title: rec.recommendedAction!,
                                activityId: rec.linkedActivityIds[0],
                                plannedDay: toLocalDateKey(),
                                priority: rec.status === 'gap' ? 'high' : 'medium',
                              })
                            }
                            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
                          >
                            <BookmarkPlus className="w-3 h-3" />
                            Plan task
                          </button>
                          {rec.linkedResourceIds[0] && (
                            <button
                              type="button"
                              onClick={() =>
                                addToReviewQueue({
                                  targetType: 'resource',
                                  resourceId: rec.linkedResourceIds[0],
                                  reason: `Review for ${rec.concept}`,
                                })
                              }
                              className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
                            >
                              Queue linked resource
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
