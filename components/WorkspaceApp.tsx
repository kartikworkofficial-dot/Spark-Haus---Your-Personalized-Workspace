'use client';

import React, { useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';
import { LocalFileFallbackModal } from '@/components/LocalFileFallbackModal';
import { WorkspaceModals } from '@/components/WorkspaceModals';
import { ActivitiesView } from '@/components/views/ActivitiesView';
import { ActivityDetailView } from '@/components/views/ActivityDetailView';
import { CommandCenterView } from '@/components/views/CommandCenterView';
import { ContinueWorkingView } from '@/components/views/ContinueWorkingView';
import { HomeView } from '@/components/views/HomeView';
import { LearningPathsView } from '@/components/views/LearningPathsView';
import { NotesView } from '@/components/views/NotesView';
import { ProjectDetailView } from '@/components/views/ProjectDetailView';
import { RecentView } from '@/components/views/RecentView';
import { ReviewQueueView } from '@/components/views/ReviewQueueView';
import { SettingsView } from '@/components/views/SettingsView';
import { StudyLogView } from '@/components/views/StudyLogView';
import { WeeklyPlanView } from '@/components/views/WeeklyPlanView';
import type { Resource } from '@/lib/types';
import { useWorkspace, WorkspaceProvider } from '@/lib/workspace-context';

function WorkspaceContent() {
  const {
    loaded,
    loadError,
    section,
    selectedActivityId,
    selectedProjectId,
  } = useWorkspace();

  const [fallbackState, setFallbackState] = useState<{
    resource: Resource | null;
    reason: string;
  }>({ resource: null, reason: '' });

  const handleLocalFallback = (resource: Resource, reason: string) => {
    setFallbackState({ resource, reason });
  };

  if (!loaded) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 w-72 rounded-lg bg-[var(--bg-surface)]" />
        <div className="h-36 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-40 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]" />
          <div className="h-40 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]" />
          <div className="h-40 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-red-500/40 bg-[var(--bg-surface)] p-6 space-y-2">
        <h2 className="text-base font-semibold text-red-500">Local Database Error</h2>
        <p className="text-sm text-[var(--text-secondary)]">{loadError}</p>
      </div>
    );
  }

  return (
    <>
      {section === 'home' && <HomeView onLocalFallback={handleLocalFallback} />}
      {section === 'activities' && <ActivitiesView />}
      {section === 'activity' &&
        (selectedActivityId ? (
          <ActivityDetailView
            key={selectedActivityId}
            activityId={selectedActivityId}
            onLocalFallback={handleLocalFallback}
          />
        ) : (
          <ActivitiesView />
        ))}
      {section === 'project' &&
        (selectedActivityId && selectedProjectId ? (
          <ProjectDetailView
            key={selectedProjectId}
            activityId={selectedActivityId}
            projectId={selectedProjectId}
            onLocalFallback={handleLocalFallback}
          />
        ) : (
          <ActivitiesView />
        ))}
      {section === 'continue' && (
        <ContinueWorkingView onLocalFallback={handleLocalFallback} />
      )}
      {section === 'weekly' && <WeeklyPlanView />}
      {section === 'paths' && <LearningPathsView onLocalFallback={handleLocalFallback} />}
      {section === 'sessions' && <StudyLogView />}
      {section === 'review' && <ReviewQueueView onLocalFallback={handleLocalFallback} />}
      {section === 'notes' && <NotesView />}
      {section === 'recent' && <RecentView onLocalFallback={handleLocalFallback} />}
      {section === 'command' && <CommandCenterView />}
      {section === 'settings' && <SettingsView />}

      <GlobalSearchModal onLocalFallback={handleLocalFallback} />
      <WorkspaceModals />
      <LocalFileFallbackModal
        resource={fallbackState.resource}
        reason={fallbackState.reason}
        onClose={() => setFallbackState({ resource: null, reason: '' })}
      />
    </>
  );
}

export function WorkspaceApp() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <AppShell>
          <WorkspaceContent />
        </AppShell>
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
