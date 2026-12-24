'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  ExternalLink,
  FileText,
  Flag,
  FolderKanban,
  GitBranch,
  Layers,
  Link2,
  Search,
  ShieldCheck,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { useWorkspace } from '@/lib/workspace-context';
import type { Resource } from '@/lib/types';

interface SearchItem {
  id: string;
  kind:
    | 'activity'
    | 'resource'
    | 'project'
    | 'task'
    | 'note'
    | 'path'
    | 'milestone'
    | 'session'
    | 'knowledge'
    | 'spec'
    | 'decision'
    | 'eng-review';
  title: string;
  contextLabel: string;
  searchBlob: string;
  activityId?: string;
  projectId?: string;
  resource?: Resource;
}

export function GlobalSearchModal({
  onLocalFallback,
}: {
  onLocalFallback: (resource: Resource, reason: string) => void;
}) {
  const { searchOpen } = useWorkspace();
  if (!searchOpen) return null;
  return <GlobalSearchDialog onLocalFallback={onLocalFallback} />;
}

function GlobalSearchDialog({
  onLocalFallback,
}: {
  onLocalFallback: (resource: Resource, reason: string) => void;
}) {
  const {
    setSearchOpen,
    activities,
    resources,
    projects,
    tasks,
    notes,
    learningPaths,
    milestones,
    studySessions,
    knowledgeRecords,
    engineeringSpecs,
    technicalDecisions,
    engineeringReviews,
    navigate,
    openResource,
    recordRecent,
  } = useWorkspace();

  const [queryText, setQueryText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(timer);
  }, []);

  const activityNameMap = useMemo(
    () => new Map(activities.map((a) => [a.id, a.name])),
    [activities]
  );

  const allItems = useMemo<SearchItem[]>(() => {
    const items: SearchItem[] = [];

    for (const act of activities) {
      items.push({
        id: act.id,
        kind: 'activity',
        title: act.name,
        contextLabel: `Activity · ${act.status}`,
        searchBlob: `${act.name} ${act.description} ${act.nextAction}`.toLowerCase(),
        activityId: act.id,
      });
    }

    for (const res of resources) {
      const actName = activityNameMap.get(res.activityId) || 'Unassigned';
      items.push({
        id: res.id,
        kind: 'resource',
        title: res.title,
        contextLabel: `${res.type === 'course' ? 'Course' : 'Resource'} · ${res.platform} · ${actName}`,
        searchBlob: `${res.title} ${res.platform} ${res.description} ${res.notes} ${actName}`.toLowerCase(),
        activityId: res.activityId,
        resource: res,
      });
    }

    for (const proj of projects) {
      const actName = activityNameMap.get(proj.activityId) || 'Unassigned';
      items.push({
        id: proj.id,
        kind: 'project',
        title: proj.name,
        contextLabel: `Project · ${actName} · ${proj.status}`,
        searchBlob: `${proj.name} ${proj.description} ${proj.nextAction} ${actName}`.toLowerCase(),
        activityId: proj.activityId,
        projectId: proj.id,
      });
    }

    for (const task of tasks) {
      const actName = task.activityId ? activityNameMap.get(task.activityId) : undefined;
      items.push({
        id: task.id,
        kind: 'task',
        title: task.title,
        contextLabel: `Task · ${task.completed ? 'Completed' : 'Open'}${actName ? ` · ${actName}` : ''}`,
        searchBlob: `${task.title} ${actName ?? ''}`.toLowerCase(),
        activityId: task.activityId,
        projectId: task.projectId,
      });
    }

    for (const note of notes) {
      const actName = note.activityId ? activityNameMap.get(note.activityId) : undefined;
      items.push({
        id: note.id,
        kind: 'note',
        title: note.title,
        contextLabel: `Note${actName ? ` · ${actName}` : ' · Workspace'}`,
        searchBlob: `${note.title} ${note.content} ${actName ?? ''}`.toLowerCase(),
        activityId: note.activityId,
      });
    }

    for (const path of learningPaths) {
      const actName = path.activityId ? activityNameMap.get(path.activityId) : undefined;
      const stepTitles = path.steps.map((s) => s.title).join(' ');
      items.push({
        id: path.id,
        kind: 'path',
        title: path.title,
        contextLabel: `Learning Path · ${path.steps.length} steps${actName ? ` · ${actName}` : ''}`,
        searchBlob: `${path.title} ${path.description} ${stepTitles} ${actName ?? ''}`.toLowerCase(),
        activityId: path.activityId,
      });
    }

    for (const ms of milestones) {
      const proj = projects.find((p) => p.id === ms.projectId);
      items.push({
        id: ms.id,
        kind: 'milestone',
        title: ms.title,
        contextLabel: `Milestone${proj ? ` · ${proj.name}` : ''} · ${ms.status}`,
        searchBlob: `${ms.title} ${ms.description} ${proj?.name ?? ''}`.toLowerCase(),
        activityId: ms.activityId,
        projectId: ms.projectId,
      });
    }

    for (const sess of studySessions) {
      items.push({
        id: sess.id,
        kind: 'session',
        title: sess.workedOn,
        contextLabel: `Study Session · ${sess.date} · ${sess.durationMinutes} min`,
        searchBlob: `${sess.workedOn} ${sess.outcome} ${sess.date}`.toLowerCase(),
      });
    }

    for (const kr of knowledgeRecords) {
      items.push({
        id: kr.id,
        kind: 'knowledge',
        title: kr.concept,
        contextLabel: `Knowledge Record · ${kr.subject} · ${kr.status}`,
        searchBlob: `${kr.concept} ${kr.subject} ${kr.evidenceSummary} ${kr.relatedConcepts.join(' ')}`.toLowerCase(),
      });
    }

    for (const spec of engineeringSpecs) {
      items.push({
        id: spec.id,
        kind: 'spec',
        title: spec.title,
        contextLabel: `Engineering Spec · ${spec.lifecycleStage}`,
        searchBlob: `${spec.title} ${spec.problemStatement} ${spec.technicalSpec}`.toLowerCase(),
        projectId: spec.projectId,
      });
    }

    for (const dec of technicalDecisions) {
      const proj = projects.find((p) => p.id === dec.projectId);
      items.push({
        id: dec.id,
        kind: 'decision',
        title: dec.title,
        contextLabel: `Technical Decision${proj ? ` · ${proj.name}` : ''} · ${dec.status}`,
        searchBlob: `${dec.title} ${dec.decision} ${dec.reasoning} ${proj?.name ?? ''}`.toLowerCase(),
        activityId: proj?.activityId,
        projectId: dec.projectId,
      });
    }

    for (const rev of engineeringReviews) {
      items.push({
        id: rev.id,
        kind: 'eng-review',
        title: rev.title,
        contextLabel: `Engineering Review · ${rev.reviewStatus} · ${rev.targetKind}`,
        searchBlob: `${rev.title} ${rev.intendedProblem} ${rev.contextSnapshotSummary}`.toLowerCase(),
        projectId: rev.projectId,
      });
    }

    return items;
  }, [
    activities,
    resources,
    projects,
    tasks,
    notes,
    learningPaths,
    milestones,
    studySessions,
    knowledgeRecords,
    engineeringSpecs,
    technicalDecisions,
    engineeringReviews,
    activityNameMap,
  ]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return allItems.slice(0, 12);
    return allItems.filter((item) => item.searchBlob.includes(q)).slice(0, 24);
  }, [allItems, queryText]);

  const handleSelect = async (item: SearchItem) => {
    setSearchOpen(false);
    if (item.kind === 'activity' && item.activityId) {
      await recordRecent({
        itemType: 'activity',
        itemId: item.activityId,
        title: item.title,
        subtitle: 'Activity',
        activityId: item.activityId,
        activityName: item.title,
      });
      navigate('activity', { activityId: item.activityId });
      return;
    }
    if (item.kind === 'project' && item.projectId && item.activityId) {
      navigate('project', { activityId: item.activityId, projectId: item.projectId });
      return;
    }
    if (item.kind === 'resource' && item.resource) {
      if (item.resource.url || item.resource.type.startsWith('local')) {
        await openResource(item.resource, onLocalFallback);
      } else {
        navigate('activity', { activityId: item.resource.activityId });
      }
      return;
    }
    if (item.kind === 'note') {
      navigate('notes', { noteId: item.id });
      return;
    }
    if (item.kind === 'task') {
      if (item.projectId && item.activityId) {
        navigate('project', { activityId: item.activityId, projectId: item.projectId });
      } else if (item.activityId) {
        navigate('activity', { activityId: item.activityId });
      } else {
        navigate('weekly');
      }
      return;
    }
    if (item.kind === 'path') {
      navigate('paths');
      return;
    }
    if (item.kind === 'milestone' && item.projectId && item.activityId) {
      navigate('project', { activityId: item.activityId, projectId: item.projectId });
      return;
    }
    if (item.kind === 'session') {
      navigate('sessions');
      return;
    }
    if (item.kind === 'decision' && item.projectId && item.activityId) {
      navigate('project', { activityId: item.activityId, projectId: item.projectId });
      return;
    }
    if (item.kind === 'knowledge' || item.kind === 'spec' || item.kind === 'eng-review' || item.kind === 'decision') {
      navigate('command');
    }
  };

  const renderIcon = (kind: SearchItem['kind']) => {
    switch (kind) {
      case 'activity':
        return <Layers className="w-4 h-4 text-[var(--accent-primary)]" />;
      case 'resource':
        return <Link2 className="w-4 h-4 text-[var(--accent-cyan)]" />;
      case 'project':
        return <FolderKanban className="w-4 h-4 text-[var(--accent-secondary)]" />;
      case 'task':
        return <CheckSquare className="w-4 h-4 text-amber-500" />;
      case 'note':
        return <FileText className="w-4 h-4 text-[var(--text-secondary)]" />;
      case 'path':
        return <GitBranch className="w-4 h-4 text-[var(--accent-cyan)]" />;
      case 'milestone':
        return <Flag className="w-4 h-4 text-amber-500" />;
      case 'session':
        return <Timer className="w-4 h-4 text-[var(--accent-secondary)]" />;
      case 'knowledge':
      case 'spec':
        return <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />;
      case 'decision':
      case 'eng-review':
        return <ShieldCheck className="w-4 h-4 text-[var(--accent-cyan)]" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global workspace search"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSearchOpen(false);
      }}
    >
      <div className="w-full max-w-2xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setSearchOpen(false);
              if (e.key === 'Enter' && filtered.length > 0) {
                handleSelect(filtered[0]);
              }
            }}
            placeholder="Search activities, courses, projects, tasks, or notes..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            aria-label="Close search"
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto divide-y divide-[var(--border-subtle)]">
          {allItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
              Your workspace is empty. Create an activity, resource, task, or note to search it here.
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
              No matching workspace items found for &ldquo;{queryText}&rdquo;.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={`${item.kind}_${item.id}`}
                type="button"
                onClick={() => handleSelect(item)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--bg-surface-hover)] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[var(--bg-surface-elevated)] flex items-center justify-center shrink-0">
                    {renderIcon(item.kind)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] truncate">
                      {item.contextLabel}
                    </div>
                  </div>
                </div>
                {item.resource?.url && (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--accent-cyan)] shrink-0">
                    External
                    <ExternalLink className="w-3 h-3" />
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
