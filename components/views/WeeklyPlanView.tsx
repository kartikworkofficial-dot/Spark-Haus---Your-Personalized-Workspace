'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ActionMenu } from '@/components/ActionMenu';
import type { Task } from '@/lib/types';
import {
  ACTIVITY_COLOR_STYLES,
  formatReadableDate,
  getWeekDates,
  toLocalDateKey,
} from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const next = new Date(y, m - 1, d + deltaDays);
  return toLocalDateKey(next);
}

function formatWeekRangeTitle(firstKey: string, lastKey: string): string {
  const [fy, fm, fd] = firstKey.split('-').map(Number);
  const [ly, lm, ld] = lastKey.split('-').map(Number);
  const start = new Date(fy, fm - 1, fd);
  const end = new Date(ly, lm - 1, ld);
  const sameYear = fy === ly;
  const sameMonth = sameYear && fm === lm;
  if (sameMonth) {
    return `${start.toLocaleDateString(undefined, { month: 'short' })} ${fd} – ${ld}, ${ly}`;
  }
  if (sameYear) {
    return `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${ly}`;
  }
  return `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} – ${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

export function WeeklyPlanView() {
  const {
    tasks,
    activities,
    projects,
    openModal,
    toggleTaskComplete,
    updateTask,
    deleteTask,
    navigate,
    notify,
  } = useWorkspace();

  const [weekOffset, setWeekOffset] = useState(0);
  const [todayOnly, setTodayOnly] = useState(false);
  const [focusedDayKey, setFocusedDayKey] = useState<string | null>(null);
  const [reschedulingTaskId, setReschedulingTaskId] = useState<string | null>(null);

  const weekDays = useMemo(() => getWeekDates(weekOffset), [weekOffset]);
  const todayKey = toLocalDateKey();
  const tomorrowKey = shiftDateKey(todayKey, 1);

  const weekRangeLabel = useMemo(
    () => formatWeekRangeTitle(weekDays[0].key, weekDays[6].key),
    [weekDays]
  );

  const visibleDays = useMemo(() => {
    if (todayOnly) {
      return weekDays.filter((d) => d.key === todayKey);
    }
    if (focusedDayKey) {
      const match = weekDays.filter((d) => d.key === focusedDayKey);
      if (match.length > 0) return match;
    }
    return weekDays;
  }, [weekDays, todayOnly, focusedDayKey, todayKey]);

  const weekTasks = useMemo(() => {
    const keys = new Set(weekDays.map((d) => d.key));
    return tasks.filter((t) => keys.has(t.plannedDay));
  }, [tasks, weekDays]);

  const completedCount = weekTasks.filter((t) => t.completed).length;
  const remainingCount = weekTasks.length - completedCount;
  const completionPct =
    weekTasks.length > 0 ? Math.round((completedCount / weekTasks.length) * 100) : 0;

  const unscheduledTasks = useMemo(
    () => tasks.filter((t) => !t.plannedDay),
    [tasks]
  );

  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter((t) => !t.completed && Boolean(t.dueDate))
      .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
      .slice(0, 8);
  }, [tasks]);

  const activityBreakdown = useMemo(() => {
    const groups = new Map<
      string,
      { id: string; name: string; colorBar: string; total: number; completed: number }
    >();

    weekTasks.forEach((t) => {
      const act = t.activityId ? activities.find((a) => a.id === t.activityId) : undefined;
      const key = act ? act.id : '__general__';
      const existing = groups.get(key) ?? {
        id: key,
        name: act ? act.name : 'General Tasks',
        colorBar: act ? ACTIVITY_COLOR_STYLES[act.color].bar : 'bg-[var(--text-muted)]',
        total: 0,
        completed: 0,
      };
      existing.total += 1;
      if (t.completed) existing.completed += 1;
      groups.set(key, existing);
    });

    return Array.from(groups.values()).sort((a, b) => b.total - a.total);
  }, [weekTasks, activities]);

  const moveIncompleteToNextWeek = async () => {
    const incompleteInWeek = weekTasks.filter((t) => !t.completed);
    if (incompleteInWeek.length === 0) {
      notify('info', 'No incomplete tasks in this week to move.');
      return;
    }
    for (const t of incompleteInWeek) {
      await updateTask(t.id, { plannedDay: shiftDateKey(t.plannedDay, 7) });
    }
    notify('success', `Moved ${incompleteInWeek.length} incomplete task(s) forward by 1 week.`);
  };

  const quickPlanTargetDay =
    todayOnly ? todayKey : focusedDayKey ?? todayKey;

  const renderTaskRow = (task: Task) => {
    const act = task.activityId
      ? activities.find((a) => a.id === task.activityId)
      : undefined;
    const proj = task.projectId
      ? projects.find((p) => p.id === task.projectId)
      : undefined;
    const isDueUrgent = Boolean(task.dueDate && !task.completed && task.dueDate <= todayKey);
    const isRescheduling = reschedulingTaskId === task.id;
    const actDotClass = act ? ACTIVITY_COLOR_STYLES[act.color].bar : 'bg-[var(--border-strong)]';

    return (
      <div key={task.id} className="py-3 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => toggleTaskComplete(task.id)}
              aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
              className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--accent-secondary)] shrink-0"
            >
              {task.completed ? (
                <Check className="w-4 h-4 text-[var(--accent-secondary)]" />
              ) : (
                <Circle className="w-4 h-4" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div
                className={`text-sm leading-snug ${
                  task.completed
                    ? 'line-through text-[var(--text-muted)]'
                    : 'text-[var(--text-primary)] font-medium'
                }`}
              >
                {task.title}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)] mt-1">
                {act && (
                  <button
                    type="button"
                    onClick={() => navigate('activity', { activityId: act.id })}
                    className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${actDotClass}`} />
                    <span className="truncate max-w-[180px]">{act.name}</span>
                  </button>
                )}

                {proj && (
                  <>
                    {act && <span aria-hidden="true">·</span>}
                    <button
                      type="button"
                      onClick={() =>
                        navigate('project', {
                          activityId: proj.activityId,
                          projectId: proj.id,
                        })
                      }
                      className="hover:text-[var(--accent-primary)] hover:underline truncate max-w-[180px]"
                    >
                      {proj.name}
                    </button>
                  </>
                )}

                {task.priority === 'high' && (
                  <>
                    {(act || proj) && <span aria-hidden="true">·</span>}
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      High priority
                    </span>
                  </>
                )}

                {task.dueDate && (
                  <>
                    {(act || proj || task.priority === 'high') && (
                      <span aria-hidden="true">·</span>
                    )}
                    <span
                      className={`font-mono-num ${
                        isDueUrgent
                          ? 'text-amber-600 dark:text-amber-400 font-medium'
                          : ''
                      }`}
                    >
                      Due {formatReadableDate(task.dueDate)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                setReschedulingTaskId((prev) => (prev === task.id ? null : task.id))
              }
              aria-label={`Schedule date for ${task.title}`}
              title="Reschedule"
              className={`p-1.5 rounded-md transition-colors ${
                isRescheduling
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
            </button>

            <ActionMenu
              ariaLabel={`Actions for ${task.title}`}
              items={[
                {
                  label: 'Reschedule date',
                  icon: <Calendar className="w-3.5 h-3.5" />,
                  onClick: () => setReschedulingTaskId(task.id),
                },
                {
                  label: 'Move to Today',
                  disabled: task.plannedDay === todayKey,
                  onClick: () => updateTask(task.id, { plannedDay: todayKey }),
                },
                {
                  label: 'Move +1 week',
                  icon: <ArrowRight className="w-3.5 h-3.5" />,
                  disabled: !task.plannedDay,
                  onClick: () =>
                    updateTask(task.id, {
                      plannedDay: shiftDateKey(task.plannedDay, 7),
                    }),
                },
                {
                  label: 'Move to unscheduled',
                  disabled: !task.plannedDay,
                  onClick: () => updateTask(task.id, { plannedDay: '' }),
                },
                {
                  label: 'Edit task',
                  icon: <Edit3 className="w-3.5 h-3.5" />,
                  separatorBefore: true,
                  onClick: () => openModal({ type: 'task', editId: task.id }),
                },
                {
                  label: 'Delete task',
                  icon: <Trash2 className="w-3.5 h-3.5" />,
                  danger: true,
                  onClick: () => deleteTask(task.id),
                },
              ]}
            />
          </div>
        </div>

        {isRescheduling && (
          <div className="ml-6 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
            <span className="text-xs text-[var(--text-muted)]">Schedule for:</span>
            <button
              type="button"
              onClick={async () => {
                await updateTask(task.id, { plannedDay: todayKey });
                setReschedulingTaskId(null);
              }}
              className="px-2 py-1 rounded text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={async () => {
                await updateTask(task.id, { plannedDay: tomorrowKey });
                setReschedulingTaskId(null);
              }}
              className="px-2 py-1 rounded text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
            >
              Tomorrow
            </button>
            {task.plannedDay && (
              <button
                type="button"
                onClick={async () => {
                  await updateTask(task.id, {
                    plannedDay: shiftDateKey(task.plannedDay, 7),
                  });
                  setReschedulingTaskId(null);
                }}
                className="px-2 py-1 rounded text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
              >
                +1 Week
              </button>
            )}
            <input
              type="date"
              aria-label={`Choose date for ${task.title}`}
              value={task.plannedDay}
              onChange={async (e) => {
                await updateTask(task.id, { plannedDay: e.target.value });
                setReschedulingTaskId(null);
              }}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-mono-num text-[var(--text-primary)]"
            />
            {task.plannedDay && (
              <button
                type="button"
                onClick={async () => {
                  await updateTask(task.id, { plannedDay: '' });
                  setReschedulingTaskId(null);
                }}
                className="px-2 py-1 rounded text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Unschedule
              </button>
            )}
            <button
              type="button"
              onClick={() => setReschedulingTaskId(null)}
              aria-label="Close reschedule picker"
              className="ml-auto p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Clean Header & Week Navigation */}
      <header className="space-y-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono-num text-[var(--text-muted)]">{weekRangeLabel}</p>
            <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Weekly Plan</h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] pt-0.5">
              <span className="font-mono-num">
                {completedCount} completed · {remainingCount} remaining
              </span>
              {weekTasks.length > 0 && (
                <div className="flex items-center gap-2">
                  <div className="w-24 h-1.5 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent-secondary)] transition-all duration-200"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[var(--text-secondary)]">
                    {completionPct}%
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Week Switcher */}
            <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setTodayOnly(false);
                  setFocusedDayKey(null);
                  setWeekOffset((w) => w - 1);
                }}
                aria-label="Previous week"
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setTodayOnly(false);
                  setFocusedDayKey(null);
                  setWeekOffset(0);
                }}
                className="px-3 py-1 text-xs font-medium text-[var(--text-primary)] whitespace-nowrap hover:text-[var(--accent-primary)] transition-colors"
              >
                {weekOffset === 0
                  ? 'This Week'
                  : `${weekDays[0].shortDay} ${weekDays[0].dayNum} – ${weekDays[6].shortDay} ${weekDays[6].dayNum}`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTodayOnly(false);
                  setFocusedDayKey(null);
                  setWeekOffset((w) => w + 1);
                }}
                aria-label="Next week"
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Segmented View Toggle */}
            <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setTodayOnly(false);
                  setFocusedDayKey(null);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  !todayOnly && !focusedDayKey
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Full Week
              </button>
              <button
                type="button"
                onClick={() => {
                  setWeekOffset(0);
                  setFocusedDayKey(null);
                  setTodayOnly(true);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  todayOnly
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Today
              </button>
            </div>

            {remainingCount > 0 && (
              <button
                type="button"
                onClick={moveIncompleteToNextWeek}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
              >
                Move incomplete forward
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => openModal({ type: 'task', defaultPlannedDay: quickPlanTargetDay })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
          </div>
        </div>

        {/* Interactive 7-Day Week Strip */}
        <div className="grid grid-cols-7 gap-1.5 overflow-x-auto">
          {weekDays.map((day) => {
            const count = tasks.filter((t) => t.plannedDay === day.key);
            const openCount = count.filter((t) => !t.completed).length;
            const isSelected =
              (todayOnly && day.key === todayKey) || focusedDayKey === day.key;

            return (
              <button
                key={day.key}
                type="button"
                onClick={() => {
                  setTodayOnly(false);
                  setFocusedDayKey((prev) => (prev === day.key ? null : day.key));
                }}
                className={`rounded-lg border px-2.5 py-2 text-left transition-colors min-w-[78px] ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : day.isToday
                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-medium ${
                      day.isToday
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {day.shortDay}
                  </span>
                  {day.isToday && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-amber-500"
                      title="Today"
                    />
                  )}
                </div>
                <div className="flex items-baseline justify-between gap-1 mt-1">
                  <span className="text-sm font-semibold font-mono-num text-[var(--text-primary)]">
                    {day.dayNum}
                  </span>
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                    {count.length === 0 ? '—' : `${openCount}/${count.length}`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main 2-Column Structured Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Structured Day-by-Day Agenda */}
        <section className="lg:col-span-8 space-y-3.5">
          {focusedDayKey && !todayOnly && (
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)] px-1">
              <span>
                Filtered to{' '}
                <strong className="font-medium text-[var(--text-primary)]">
                  {weekDays.find((d) => d.key === focusedDayKey)?.label}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setFocusedDayKey(null)}
                className="text-[var(--accent-primary)] hover:underline"
              >
                Show all 7 days
              </button>
            </div>
          )}

          {visibleDays.map((day) => {
            const dayTasks = tasks.filter((t) => t.plannedDay === day.key);
            const openInDay = dayTasks.filter((t) => !t.completed).length;

            return (
              <div
                key={day.key}
                className={`rounded-lg border bg-[var(--bg-surface)] px-5 py-4 ${
                  day.isToday
                    ? 'border-[var(--border-strong)]'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      {day.label}
                    </h2>
                    {day.isToday && (
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        · Today
                      </span>
                    )}
                    {dayTasks.length > 0 && (
                      <span className="text-xs font-mono-num text-[var(--text-muted)]">
                        · {openInDay === 0 ? 'All done' : `${openInDay} remaining`}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openModal({ type: 'task', defaultPlannedDay: day.key })}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>

                {dayTasks.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] pt-3">
                    No tasks scheduled for this day.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] pt-0.5">
                    {dayTasks.map((task) => renderTaskRow(task))}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Right: Deadlines, Unscheduled Backlog & Activity Breakdown */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Unscheduled Backlog */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <CalendarPlus className="w-4 h-4 text-[var(--accent-cyan)]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Unscheduled ({unscheduledTasks.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openModal({ type: 'task', defaultPlannedDay: '' })}
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                + Add
              </button>
            </div>

            {unscheduledTasks.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-2">
                All tasks currently have a planned day.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {unscheduledTasks.map((task) => {
                  const act = task.activityId
                    ? activities.find((a) => a.id === task.activityId)
                    : undefined;
                  return (
                    <div key={task.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleTaskComplete(task.id)}
                          aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                          className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--accent-secondary)] shrink-0"
                        >
                          {task.completed ? (
                            <Check className="w-4 h-4 text-[var(--accent-secondary)]" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div
                            className={`text-sm truncate ${
                              task.completed
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {task.title}
                          </div>
                          {act && (
                            <div className="text-xs text-[var(--text-muted)] truncate">
                              {act.name}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            updateTask(task.id, { plannedDay: quickPlanTargetDay })
                          }
                          className="text-xs font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap"
                        >
                          {focusedDayKey ? 'Plan Day' : 'Plan Today'}
                        </button>
                        <ActionMenu
                          ariaLabel={`Actions for ${task.title}`}
                          items={[
                            {
                              label: 'Edit task',
                              icon: <Edit3 className="w-3.5 h-3.5" />,
                              onClick: () => openModal({ type: 'task', editId: task.id }),
                            },
                            {
                              label: 'Delete task',
                              icon: <Trash2 className="w-3.5 h-3.5" />,
                              danger: true,
                              onClick: () => deleteTask(task.id),
                            },
                          ]}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming Deadlines */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
              <Clock className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Upcoming Deadlines
              </h2>
            </div>

            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-2">
                Tasks with a due date will surface here automatically.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {upcomingDeadlines.map((task) => {
                  const act = task.activityId
                    ? activities.find((a) => a.id === task.activityId)
                    : undefined;
                  const isUrgent = Boolean(task.dueDate && task.dueDate <= todayKey);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => openModal({ type: 'task', editId: task.id })}
                      className="w-full py-2.5 text-left flex items-start justify-between gap-2 hover:bg-[var(--bg-surface-hover)] px-2 -mx-2 rounded-md transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm text-[var(--text-primary)] truncate">
                          {task.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {act ? act.name : 'General'}
                          {task.plannedDay
                            ? ` · Planned ${formatReadableDate(task.plannedDay)}`
                            : ' · Unscheduled'}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono-num shrink-0 ${
                          isUrgent
                            ? 'text-amber-600 dark:text-amber-400 font-medium'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {formatReadableDate(task.dueDate)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Week Breakdown by Activity */}
          {activityBreakdown.length > 0 && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] pb-2.5 border-b border-[var(--border-subtle)]">
                This Week by Activity
              </h2>
              <div className="space-y-3">
                {activityBreakdown.map((item) => {
                  const pct = Math.round((item.completed / item.total) * 100);
                  return (
                    <div key={item.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        {item.id !== '__general__' ? (
                          <button
                            type="button"
                            onClick={() => navigate('activity', { activityId: item.id })}
                            className="inline-flex items-center gap-2 text-[var(--text-primary)] hover:text-[var(--accent-primary)] truncate"
                          >
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${item.colorBar}`}
                            />
                            <span className="truncate">{item.name}</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-2 text-[var(--text-secondary)] truncate">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${item.colorBar}`}
                            />
                            <span className="truncate">{item.name}</span>
                          </span>
                        )}
                        <span className="font-mono-num text-[var(--text-muted)] shrink-0">
                          {item.completed}/{item.total}
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.colorBar} transition-all duration-200`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
