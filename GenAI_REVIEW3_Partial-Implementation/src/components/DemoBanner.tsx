import React from 'react';
import { FlaskConical, Info } from 'lucide-react';

interface DemoBannerProps {
  title?: string;
  description?: string;
  compact?: boolean;
}

export const DemoBanner: React.FC<DemoBannerProps> = ({
  title = 'Demonstration Mode — Preview Mock Data',
  description = 'Showing structured sample fixtures to preview the interface. Live AI analysis and database persistence require connecting the Python FastAPI backend.',
  compact = false,
}) => {
  if (compact) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
        <Info className="h-3.5 w-3.5 shrink-0 text-amber-700" />
        <span>
          <strong className="font-semibold">Demonstration Data:</strong> {description}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200/90 bg-amber-50/70 px-4 py-3 text-sm text-amber-950 shadow-xs">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-white text-amber-700">
        <FlaskConical className="h-4 w-4" />
      </div>
      <div className="space-y-0.5">
        <p className="font-semibold text-amber-950">{title}</p>
        <p className="text-xs leading-relaxed text-amber-900/90">{description}</p>
      </div>
    </div>
  );
};
