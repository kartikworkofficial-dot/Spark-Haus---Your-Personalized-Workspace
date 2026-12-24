'use client';

import React, { useState } from 'react';
import { BookOpen, Cpu, FolderKanban, Layers, ShieldCheck } from 'lucide-react';
import { EngineeringIntelligencePanel } from '@/components/intelligence/EngineeringIntelligencePanel';
import {
  EngineeringReviewPanel,
  type ReviewPrefillTarget,
} from '@/components/intelligence/EngineeringReviewPanel';
import { PersonalIntelligencePanel } from '@/components/intelligence/PersonalIntelligencePanel';
import { ProjectIntelligencePanel } from '@/components/intelligence/ProjectIntelligencePanel';
import { useWorkspace } from '@/lib/workspace-context';

type CommandTab = 'personal' | 'engineering' | 'projects' | 'reviews';

const TABS: {
  id: CommandTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'personal', label: 'Personal Intelligence', icon: BookOpen },
  { id: 'engineering', label: 'Engineering Lab', icon: Layers },
  { id: 'projects', label: 'Project Intelligence', icon: FolderKanban },
  { id: 'reviews', label: 'Engineering Reviews', icon: ShieldCheck },
];

export function CommandCenterView() {
  const {
    knowledgeRecords,
    engineeringSpecs,
    technicalDecisions,
    engineeringReviews,
    projects,
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<CommandTab>('personal');
  const [reviewPrefill, setReviewPrefill] = useState<ReviewPrefillTarget | null>(null);

  return (
    <div className="space-y-6">
      <header className="space-y-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[var(--accent-cyan)] font-medium">
              <Cpu className="w-3.5 h-3.5" />
              <span>AI Engineering Command Center</span>
            </div>
            <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
              Intelligence & Engineering Systems
            </h1>
            <p className="text-sm text-[var(--text-muted)] max-w-2xl">
              Grounded learning diagnostics, technical specification architecture, persistent project
              dossiers, and structured engineering reviews connected to your real workspace.
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Privacy note: Workspace records remain local unless you explicitly trigger an AI analysis,
              explanation, specification, brief, or review request.
            </p>
          </div>

          <div className="text-xs font-mono-num text-[var(--text-muted)] shrink-0">
            {knowledgeRecords.length} concepts · {engineeringSpecs.length} specs ·{' '}
            {technicalDecisions.length} decisions · {engineeringReviews.length} reviews
          </div>
        </div>

        {/* Clean Segmented Switcher */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] w-fit">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  selected
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {activeTab === 'personal' && <PersonalIntelligencePanel />}

      {activeTab === 'engineering' && (
        <EngineeringIntelligencePanel
          onRequestReviewForSpec={(spec) => {
            setReviewPrefill({
              targetKind: 'spec',
              targetId: spec.id,
              projectId: spec.projectId,
              activityId: spec.activityId,
              title: `Spec Review: ${spec.title}`,
              intendedProblem: spec.problemStatement,
              inputContextNotes: `${spec.technicalSpec}\n\nTesting Strategy:\n${spec.testingStrategy}`,
            });
            setActiveTab('reviews');
          }}
        />
      )}

      {activeTab === 'projects' && (
        <ProjectIntelligencePanel
          onRequestReviewForProject={(projId) => {
            const proj = projects.find((p) => p.id === projId);
            setReviewPrefill({
              targetKind: 'project',
              targetId: projId,
              projectId: projId,
              activityId: proj?.activityId,
              title: proj ? `Project Review: ${proj.name}` : 'Project Review',
              intendedProblem: proj?.description || 'Review current project architecture and risks',
              inputContextNotes: proj?.nextAction ? `Current next action: ${proj.nextAction}` : '',
            });
            setActiveTab('reviews');
          }}
        />
      )}

      {activeTab === 'reviews' && (
        <EngineeringReviewPanel
          prefillTarget={reviewPrefill}
          onClearPrefill={() => setReviewPrefill(null)}
        />
      )}
    </div>
  );
}
