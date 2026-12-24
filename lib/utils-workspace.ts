import { getSparkDesktop } from './desktop-bridge';
import type { ActivityColor, ActivityStatus, ResourceStatus, ResourceType } from './types';

export function createId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${random}`;
}

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getWeekDates(offsetWeeks = 0): { key: string; label: string; shortDay: string; dayNum: string; isToday: boolean }[] {
  const now = new Date();
  const currentDay = now.getDay(); // 0=Sun, 1=Mon
  const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday + offsetWeeks * 7);
  monday.setHours(0, 0, 0, 0);

  const todayKey = toLocalDateKey(now);
  const result = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = toLocalDateKey(d);
    result.push({
      key,
      label: d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }),
      shortDay: d.toLocaleDateString(undefined, { weekday: 'short' }),
      dayNum: String(d.getDate()).padStart(2, '0'),
      isToday: key === todayKey,
    });
  }
  return result;
}

export function formatReadableDate(isoOrDateKey?: string): string {
  if (!isoOrDateKey) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDateKey)) {
    const [y, m, d] = isoOrDateKey.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
  const date = new Date(isoOrDateKey);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Never';
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return '';
  const diffSec = Math.floor((Date.now() - time) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatReadableDate(iso);
}

export function validateExternalUrl(raw: string): { valid: boolean; normalized?: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'URL cannot be empty.' };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: 'Only http:// and https:// URLs are supported.' };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { valid: false, error: 'Enter a valid domain name (e.g., https://coursera.org/...).' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: 'Enter a valid URL (e.g., https://docs.python.org).' };
  }
}

export function openSafeExternalUrl(rawUrl: string): boolean {
  const check = validateExternalUrl(rawUrl);
  if (!check.valid || !check.normalized) return false;
  const desktop = getSparkDesktop();
  if (desktop) {
    void desktop.openExternalUrl(check.normalized);
    return true;
  }
  const link = document.createElement('a');
  link.href = check.normalized;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

export function supportsFileSystemAccess(): boolean {
  if (typeof window === 'undefined') return false;
  return 'showOpenFilePicker' in window && 'showDirectoryPicker' in window;
}

export const ACTIVITY_COLOR_STYLES: Record<
  ActivityColor,
  { bg: string; text: string; border: string; bar: string; label: string }
> = {
  blue: {
    bg: 'bg-blue-500/12 dark:bg-blue-500/18',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-500/30',
    bar: 'bg-blue-600 dark:bg-blue-500',
    label: 'Cobalt Blue',
  },
  teal: {
    bg: 'bg-teal-500/12 dark:bg-teal-500/18',
    text: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-500/30',
    bar: 'bg-teal-600 dark:bg-teal-400',
    label: 'Precision Teal',
  },
  cyan: {
    bg: 'bg-cyan-500/12 dark:bg-cyan-500/18',
    text: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-500/30',
    bar: 'bg-cyan-600 dark:bg-cyan-400',
    label: 'Electric Cyan',
  },
  amber: {
    bg: 'bg-amber-500/12 dark:bg-amber-500/18',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-500/30',
    bar: 'bg-amber-600 dark:bg-amber-400',
    label: 'Signal Amber',
  },
  indigo: {
    bg: 'bg-indigo-500/12 dark:bg-indigo-500/18',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-500/30',
    bar: 'bg-indigo-600 dark:bg-indigo-400',
    label: 'Deep Indigo',
  },
  emerald: {
    bg: 'bg-emerald-500/12 dark:bg-emerald-500/18',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-500/30',
    bar: 'bg-emerald-600 dark:bg-emerald-400',
    label: 'Emerald',
  },
};

export const ACTIVITY_STATUS_META: Record<ActivityStatus, { label: string; colorClass: string }> = {
  active: { label: 'Active', colorClass: 'text-teal-700 dark:text-teal-300' },
  paused: { label: 'Paused', colorClass: 'text-amber-700 dark:text-amber-300' },
  completed: { label: 'Completed', colorClass: 'text-blue-700 dark:text-blue-300' },
  archived: { label: 'Archived', colorClass: 'text-[var(--text-muted)]' },
};

export const RESOURCE_STATUS_META: Record<ResourceStatus, { label: string; colorClass: string }> = {
  'not-started': { label: 'Not started', colorClass: 'text-[var(--text-muted)]' },
  'in-progress': { label: 'In progress', colorClass: 'text-cyan-700 dark:text-cyan-300' },
  completed: { label: 'Completed', colorClass: 'text-teal-700 dark:text-teal-300' },
  paused: { label: 'Paused', colorClass: 'text-amber-700 dark:text-amber-300' },
};

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  course: 'Course',
  website: 'Website',
  video: 'Video',
  docs: 'Documentation',
  'local-file': 'Local File',
  'local-folder': 'Local Folder',
  other: 'Resource',
};
