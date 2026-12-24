'use client';

import React from 'react';
import {
  BookOpen,
  Compass,
  Code2,
  Cpu,
  FlaskConical,
  Globe,
  Layers,
  Target,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { ActivityIconKey } from '@/lib/types';

export const ACTIVITY_ICON_OPTIONS: { key: ActivityIconKey; label: string }[] = [
  { key: 'cpu', label: 'Hardware / Systems' },
  { key: 'code', label: 'Software / AI' },
  { key: 'book', label: 'Course / Study' },
  { key: 'compass', label: 'Exploration' },
  { key: 'layers', label: 'Architecture' },
  { key: 'wrench', label: 'Engineering' },
  { key: 'globe', label: 'Research / Web' },
  { key: 'flask', label: 'Experiments' },
  { key: 'terminal', label: 'CLI / DevOps' },
  { key: 'target', label: 'Goal / Focus' },
];

export function ActivityIcon({
  icon,
  className = 'w-4 h-4',
}: {
  icon: ActivityIconKey;
  className?: string;
}) {
  switch (icon) {
    case 'cpu':
      return <Cpu className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'flask':
      return <FlaskConical className={className} />;
    case 'terminal':
      return <Terminal className={className} />;
    case 'target':
      return <Target className={className} />;
    default:
      return <Layers className={className} />;
  }
}
