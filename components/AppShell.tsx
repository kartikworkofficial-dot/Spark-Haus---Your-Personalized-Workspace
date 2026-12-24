'use client';

import React, { useState } from 'react';
import {
  BookmarkCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Download,
  FileText,
  GitBranch,
  Home,
  Layers,
  Menu,
  Moon,
  PlayCircle,
  Search,
  Settings,
  Sun,
  Timer,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '@/hooks/use-pwa-install';
import type { NavSection } from '@/lib/types';
import { ACTIVITY_COLOR_STYLES } from '@/lib/utils-workspace';
import { useWorkspace } from '@/lib/workspace-context';
import { ActivityIcon } from './ActivityIcon';

const PRIMARY_NAV: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'activities', label: 'My Activities', icon: Layers },
  { id: 'continue', label: 'Continue Working', icon: PlayCircle },
  { id: 'weekly', label: 'Weekly Plan', icon: CalendarDays },
  { id: 'paths', label: 'Learning Paths', icon: GitBranch },
  { id: 'command', label: 'Command Center', icon: Cpu },
];

const SECONDARY_NAV: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'sessions', label: 'Study Log', icon: Timer },
  { id: 'review', label: 'Review Queue', icon: BookmarkCheck },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'recent', label: 'Recently Opened', icon: Clock },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function SparkHausMark() {
  return (
    <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#0E1E38" />
      <path
        d="M10 10.5L16 7L22 10.5V17L16 20.5L10 17V10.5Z"
        stroke="#22D3EE"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M16 11.5L22 15V21.5L16 25L10 21.5V15L16 11.5Z"
        stroke="#2E7CF6"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="2" fill="#F59E0B" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    section,
    selectedActivityId,
    selectedProjectId,
    activities,
    projects,
    settings,
    navigate,
    setTheme,
    updateSettings,
    setSearchOpen,
    toasts,
    dismissToast,
    recordRecent,
  } = useWorkspace();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const activeActivities = activities.filter((a) => a.status === 'active');
  const currentActivity = selectedActivityId
    ? activities.find((a) => a.id === selectedActivityId)
    : undefined;
  const currentProject = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId)
    : undefined;

  const isSidebarCollapsed = settings.sidebarCollapsed;

  const handleNavClick = (id: NavSection) => {
    navigate(id);
    setMobileMenuOpen(false);
  };

  const renderBreadcrumbs = () => {
    if (section === 'home') {
      return (
        <span className="text-sm font-medium text-[var(--text-primary)] whitespace-nowrap">
          Home
        </span>
      );
    }

    const allNav = [...PRIMARY_NAV, ...SECONDARY_NAV];
    const crumbs: { label: string; onClick?: () => void }[] = [
      { label: 'Home', onClick: () => navigate('home') },
    ];

    if (section === 'activities') {
      crumbs.push({ label: 'My Activities' });
    } else if (section === 'activity' && currentActivity) {
      crumbs.push({ label: 'My Activities', onClick: () => navigate('activities') });
      crumbs.push({ label: currentActivity.name });
    } else if (section === 'project' && currentProject) {
      crumbs.push({ label: 'My Activities', onClick: () => navigate('activities') });
      if (currentActivity) {
        crumbs.push({
          label: currentActivity.name,
          onClick: () => navigate('activity', { activityId: currentActivity.id }),
        });
      }
      crumbs.push({ label: currentProject.name });
    } else {
      const navItem = allNav.find((n) => n.id === section);
      crumbs.push({ label: navItem?.label ?? 'Workspace' });
    }

    return (
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
        {crumbs.map((c, idx) => {
          const isLast = idx === crumbs.length - 1;
          return (
            <React.Fragment key={`${c.label}_${idx}`}>
              {idx > 0 && (
                <ChevronRight
                  className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0"
                  aria-hidden="true"
                />
              )}
              {c.onClick && !isLast ? (
                <button
                  type="button"
                  onClick={c.onClick}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors truncate max-w-[160px]"
                >
                  {c.label}
                </button>
              ) : (
                <span className="font-medium text-[var(--text-primary)] truncate max-w-[240px]">
                  {c.label}
                </span>
              )}
            </React.Fragment>
          );
        })}
      </nav>
    );
  };

  const renderNavButton = (item: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }) => {
    const Icon = item.icon;
    const isActive =
      section === item.id ||
      (item.id === 'activities' && (section === 'activity' || section === 'project'));
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNavClick(item.id)}
        title={isSidebarCollapsed ? item.label : undefined}
        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
          isActive
            ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        {!isSidebarCollapsed && <span className="truncate">{item.label}</span>}
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] select-none">
      {/* Brand header */}
      <div className="h-14 px-3.5 flex items-center justify-between border-b border-[var(--border-subtle)] shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="flex items-center gap-2.5 min-w-0 text-left"
        >
          <SparkHausMark />
          {!isSidebarCollapsed && (
            <span className="font-display font-bold text-[15px] tracking-tight text-[var(--text-primary)] whitespace-nowrap">
              Spark Haus
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ sidebarCollapsed: !isSidebarCollapsed })}
          aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
        >
          {isSidebarCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Structured Navigation Groups */}
      <div className="px-2.5 py-3 overflow-y-auto flex-1 space-y-5">
        <div className="space-y-0.5">{PRIMARY_NAV.map(renderNavButton)}</div>

        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-0.5">
          {SECONDARY_NAV.map(renderNavButton)}
        </div>

        {/* Active Learning Areas */}
        {!isSidebarCollapsed && settings.showActivitiesInSidebar && activeActivities.length > 0 && (
          <div className="pt-3 border-t border-[var(--border-subtle)]">
            <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              Active Areas
            </div>
            <div className="space-y-0.5">
              {activeActivities.map((act) => {
                const style = ACTIVITY_COLOR_STYLES[act.color];
                const isSelected =
                  (section === 'activity' || section === 'project') &&
                  selectedActivityId === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={async () => {
                      await recordRecent({
                        itemType: 'activity',
                        itemId: act.id,
                        title: act.name,
                        subtitle: 'Activity',
                        activityId: act.id,
                        activityName: act.name,
                      });
                      navigate('activity', { activityId: act.id });
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors text-left ${
                      isSelected
                        ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${style.bg} ${style.text}`}
                    >
                      <ActivityIcon icon={act.icon} className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate">{act.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Install button */}
      {!isSidebarCollapsed && !isInstalled && (isInstallable || isIOS) && (
        <div className="p-3 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => (isInstallable ? install() : setShowIOSGuide(true))}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-white hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Install Spark Haus</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-150 ${
          isSidebarCollapsed ? 'w-[64px]' : 'w-[244px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 max-w-[82vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <Menu className="w-4 h-4" />
            </button>
            {renderBreadcrumbs()}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
              <span className="hidden md:inline font-mono-num text-[11px] text-[var(--text-muted)] ml-1">
                Ctrl+K
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
              aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
              className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors shrink-0"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-blue-700" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 max-w-[1200px] w-full mx-auto">
          {children}
        </main>
      </div>

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-amber-600 dark:text-amber-300">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Offline mode — Local IndexedDB active</span>
        </div>
      )}

      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border text-sm bg-[var(--bg-surface)] ${
                t.kind === 'error'
                  ? 'border-red-500/40 text-red-600 dark:text-red-300'
                  : t.kind === 'success'
                  ? 'border-teal-500/40 text-teal-700 dark:text-teal-300'
                  : 'border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss message"
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Install Spark Haus on iOS
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              1. Tap the Share button in Safari.<br />
              2. Select Add to Home Screen.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
