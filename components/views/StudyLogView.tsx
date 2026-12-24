'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Edit3,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';
import { ActionMenu } from '@/components/ActionMenu';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type { StudySession } from '@/lib/types';
import { formatReadableDate } from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

interface TimerState {
  running: boolean;
  startedAtMs: number | null;
  accumulatedMs: number;
}

const TIMER_STORAGE_KEY = 'spark-haus-session-timer';

function readInitialTimerState(): TimerState {
  if (typeof window === 'undefined') {
    return { running: false, startedAtMs: null, accumulatedMs: 0 };
  }
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return { running: false, startedAtMs: null, accumulatedMs: 0 };
    const parsed = JSON.parse(raw) as Partial<TimerState>;
    return {
      running: Boolean(parsed.running),
      startedAtMs: typeof parsed.startedAtMs === 'number' ? parsed.startedAtMs : null,
      accumulatedMs: typeof parsed.accumulatedMs === 'number' ? parsed.accumulatedMs : 0,
    };
  } catch {
    return { running: false, startedAtMs: null, accumulatedMs: 0 };
  }
}

function writeTimerState(state: TimerState) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

function formatDurationMinutes(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function StudyLogView() {
  const {
    studySessions,
    activities,
    resources,
    projects,
    learningPaths,
    openModal,
    deleteStudySession,
    navigate,
  } = useWorkspace();

  const [timer, setTimer] = useState<TimerState>(readInitialTimerState);
  const [tickNow, setTickNow] = useState<number>(() => Date.now());
  const [targetFilter, setTargetFilter] = useState<string>('all');
  const [deleteTarget, setDeleteTarget] = useState<StudySession | null>(null);

  useEffect(() => {
    if (!timer.running) return;
    const interval = setInterval(() => {
      setTickNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [timer.running]);

  const elapsedMs = useMemo(() => {
    if (!timer.running || timer.startedAtMs === null) return timer.accumulatedMs;
    return timer.accumulatedMs + Math.max(0, tickNow - timer.startedAtMs);
  }, [timer, tickNow]);

  const startTimer = () => {
    const now = Date.now();
    const next: TimerState = {
      running: true,
      startedAtMs: now,
      accumulatedMs: timer.accumulatedMs,
    };
    setTickNow(now);
    setTimer(next);
    writeTimerState(next);
  };

  const pauseTimer = () => {
    const now = Date.now();
    const extra = timer.startedAtMs !== null ? Math.max(0, now - timer.startedAtMs) : 0;
    const next: TimerState = {
      running: false,
      startedAtMs: null,
      accumulatedMs: timer.accumulatedMs + extra,
    };
    setTimer(next);
    writeTimerState(next);
  };

  const resetTimer = () => {
    const next: TimerState = { running: false, startedAtMs: null, accumulatedMs: 0 };
    setTimer(next);
    writeTimerState(next);
  };

  const stopAndLogTimer = () => {
    const now = Date.now();
    const totalMs =
      timer.accumulatedMs +
      (timer.running && timer.startedAtMs !== null ? Math.max(0, now - timer.startedAtMs) : 0);
    const roundedMins = Math.max(1, Math.round(totalMs / 60000));
    resetTimer();
    openModal({ type: 'session', defaultDurationMinutes: roundedMins });
  };

  const filteredSessions = useMemo(() => {
    if (targetFilter === 'all') return studySessions;
    return studySessions.filter((s) => s.targetType === targetFilter);
  }, [studySessions, targetFilter]);

  const totalMinutesLogged = useMemo(
    () => studySessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0),
    [studySessions]
  );

  const resolveLinkInfo = (session: StudySession): {
    label: string;
    missing?: boolean;
    onOpen?: () => void;
  } => {
    if (session.targetType === 'general') {
      return { label: 'General Study' };
    }
    if (session.targetType === 'project') {
      const p = session.projectId ? projects.find((x) => x.id === session.projectId) : undefined;
      if (!p) return { label: 'Linked project removed', missing: true };
      const act = activities.find((a) => a.id === p.activityId);
      return {
        label: `Project: ${p.name}${act ? ` (${act.name})` : ''}`,
        onOpen: () => navigate('project', { activityId: p.activityId, projectId: p.id }),
      };
    }
    if (session.targetType === 'resource') {
      const r = session.resourceId ? resources.find((x) => x.id === session.resourceId) : undefined;
      if (!r) return { label: 'Linked resource removed', missing: true };
      const act = activities.find((a) => a.id === r.activityId);
      return {
        label: `${r.title}${act ? ` (${act.name})` : ''}`,
        onOpen: () => navigate('activity', { activityId: r.activityId }),
      };
    }
    if (session.targetType === 'path-step') {
      const path = session.learningPathId
        ? learningPaths.find((lp) => lp.id === session.learningPathId)
        : undefined;
      if (!path) return { label: 'Linked learning path removed', missing: true };
      const step = session.learningStepId
        ? path.steps.find((st) => st.id === session.learningStepId)
        : undefined;
      return {
        label: step ? `${path.title} → ${step.title}` : path.title,
        onOpen: () => navigate('paths'),
      };
    }
    if (session.targetType === 'activity') {
      const act = session.activityId
        ? activities.find((a) => a.id === session.activityId)
        : undefined;
      if (!act) return { label: 'Linked activity removed', missing: true };
      return {
        label: act.name,
        onOpen: () => navigate('activity', { activityId: act.id }),
      };
    }
    return { label: 'Workspace' };
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Study Log</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Record completed learning and project sessions with what you worked on and your takeaway.
            {studySessions.length > 0 && (
              <span className="font-mono-num">
                {' '}
                · {studySessions.length} {studySessions.length === 1 ? 'session' : 'sessions'} ·{' '}
                {formatDurationMinutes(totalMinutesLogged)} logged
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Optional unobtrusive session timer */}
          <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5">
            <Clock className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
            <span className="text-xs font-mono-num text-[var(--text-primary)] min-w-[46px]">
              {formatClock(elapsedMs)}
            </span>

            {!timer.running ? (
              <button
                type="button"
                onClick={startTimer}
                aria-label="Start session timer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                <Play className="w-3 h-3" />
                {elapsedMs > 0 ? 'Resume' : 'Start Timer'}
              </button>
            ) : (
              <button
                type="button"
                onClick={pauseTimer}
                aria-label="Pause session timer"
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline"
              >
                <Pause className="w-3 h-3" />
                Pause
              </button>
            )}

            {elapsedMs > 0 && (
              <>
                <button
                  type="button"
                  onClick={stopAndLogTimer}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-secondary)] hover:underline pl-1 border-l border-[var(--border-subtle)]"
                >
                  <Square className="w-3 h-3" />
                  Stop & Log
                </button>
                <button
                  type="button"
                  onClick={resetTimer}
                  aria-label="Reset session timer"
                  className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => openModal({ type: 'session' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Session
          </button>
        </div>
      </header>

      {studySessions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'resource', label: 'Courses / Resources' },
                { id: 'path-step', label: 'Path Steps' },
                { id: 'project', label: 'Projects' },
                { id: 'activity', label: 'Activities' },
                { id: 'general', label: 'General' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTargetFilter(tab.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  targetFilter === tab.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {filteredSessions.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
          <Clock className="w-7 h-7 text-[var(--text-muted)] mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {studySessions.length === 0
                ? 'No study sessions recorded yet'
                : 'No sessions match this filter'}
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
              Log completed study or build sessions manually or with the timer to keep an honest record of what you worked on and learned.
            </p>
          </div>
          {studySessions.length === 0 && (
            <button
              type="button"
              onClick={() => openModal({ type: 'session' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              Log First Session
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
          {filteredSessions.map((session) => {
            const linkInfo = resolveLinkInfo(session);
            return (
              <div
                key={session.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      {formatReadableDate(session.date) || session.date}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-[var(--accent-cyan)]">
                      {formatDurationMinutes(session.durationMinutes)}
                    </span>
                    <span aria-hidden="true">·</span>
                    {linkInfo.onOpen ? (
                      <button
                        type="button"
                        onClick={linkInfo.onOpen}
                        className="text-[var(--accent-primary)] hover:underline truncate max-w-[280px]"
                      >
                        {linkInfo.label}
                      </button>
                    ) : (
                      <span
                        className={
                          linkInfo.missing
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-[var(--text-secondary)]'
                        }
                      >
                        {linkInfo.label}
                      </span>
                    )}
                  </div>

                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    {session.workedOn}
                  </div>

                  {session.outcome && (
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      Outcome: {session.outcome}
                    </p>
                  )}
                </div>

                <div className="shrink-0 self-end sm:self-start">
                  <ActionMenu
                    ariaLabel={`Actions for session ${session.workedOn}`}
                    items={[
                      {
                        label: 'Edit session',
                        icon: <Edit3 className="w-3.5 h-3.5" />,
                        onClick: () => openModal({ type: 'session', editId: session.id }),
                      },
                      {
                        label: 'Delete session',
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        danger: true,
                        onClick: () => setDeleteTarget(session),
                      },
                    ]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Study Session"
        description={
          deleteTarget
            ? `Delete the session "${deleteTarget.workedOn}" logged on ${formatReadableDate(deleteTarget.date)}?`
            : ''
        }
        confirmLabel="Delete Session"
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteStudySession(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
