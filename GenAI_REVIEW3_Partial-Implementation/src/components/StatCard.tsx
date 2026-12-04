import React from 'react';
import { Card } from './Card';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.FC<{ className?: string }>;
  accent?: 'blue' | 'teal' | 'navy' | 'slate';
  badgeText?: string;
}

const ACCENT_ICON_BG: Record<NonNullable<StatCardProps['accent']>, string> = {
  blue: 'bg-blue-50 text-blue-700 border-blue-100',
  teal: 'bg-teal-50 text-teal-700 border-teal-100',
  navy: 'bg-slate-100 text-slate-800 border-slate-200',
  slate: 'bg-slate-50 text-slate-600 border-slate-200',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = 'blue',
  badgeText,
}) => {
  return (
    <Card padding="md">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {label}
            </p>
            {badgeText && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                {badgeText}
              </span>
            )}
          </div>
          <p className="text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          {sublabel && (
            <p className="text-xs text-slate-500">{sublabel}</p>
          )}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${ACCENT_ICON_BG[accent]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
};
