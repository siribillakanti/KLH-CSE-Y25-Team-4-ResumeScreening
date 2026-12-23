import { useMemo, useState } from 'react';
import { ArrowRight, Search, Trash2 } from 'lucide-react';
import type {
  HistorySortOption,
  HistorySourceFilter,
  ScreenResponse,
} from '../types/screening';
import { filterAndSortHistory, formatGenerationModeLabel } from '../utils/validation';

interface HistoryViewProps {
  items: ScreenResponse[];
  onOpenReport: (report: ScreenResponse) => void;
  onDeleteReport: (evaluationId: string) => void;
  onClearHistory: () => void;
  onGoToScreen: () => void;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HistoryView({
  items,
  onOpenReport,
  onDeleteReport,
  onClearHistory,
  onGoToScreen,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<HistorySourceFilter>('all');
  const [minCoverage, setMinCoverage] = useState<number>(0);
  const [sortBy, setSortBy] = useState<HistorySortOption>('newest');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(
    () =>
      filterAndSortHistory(items, {
        query,
        sourceFilter,
        minCoverage,
        sortBy,
      }),
    [items, query, sourceFilter, minCoverage, sortBy]
  );

  const hasActiveFilters =
    query.trim().length > 0 || sourceFilter !== 'all' || minCoverage > 0;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-[#E2E8F0] bg-white px-8 py-14 text-center">
        <h2 className="text-xl font-semibold text-[#0F172A]">
          No Screening Records Yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#64748B]">
          Completed TraceCV evaluations are saved locally in your browser (<code className="font-mono text-xs">localStorage</code>) so you can revisit and compare reports without a cloud database.
        </p>
        <button
          type="button"
          onClick={onGoToScreen}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A] transition-colors cursor-pointer"
        >
          Start New Screening
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A]">
            Screening History
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            <span className="tabular-nums">{items.length}</span> saved evaluation{items.length === 1 ? '' : 's'} · Stored locally in this browser via <code className="font-mono text-xs">localStorage</code> (never uploaded externally).
          </p>
        </div>

        {confirmClear ? (
          <div className="flex items-center gap-2 self-start lg:self-auto">
            <span className="text-xs text-[#64748B]">Delete all saved evaluations?</span>
            <button
              type="button"
              onClick={() => {
                onClearHistory();
                setConfirmClear(false);
              }}
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Confirm clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="self-start rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer lg:self-auto"
          >
            Clear local history
          </button>
        )}
      </div>

      {/* Filters & Sorting Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search candidate, role, or file…"
            className="w-full rounded-lg border border-[#CBD5E1] bg-white py-1.5 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E40AF] focus:outline-none"
          />
        </div>

        <div className="inline-flex items-center rounded-lg bg-[#F1F5F9] p-0.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'live', label: 'Live' },
              { id: 'sample', label: 'Sample' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceFilter(tab.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sourceFilter === tab.id
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by minimum requirement coverage"
          value={minCoverage}
          onChange={(e) => setMinCoverage(Number(e.target.value))}
          className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#1E40AF] focus:outline-none cursor-pointer"
        >
          <option value={0}>Any coverage</option>
          <option value={50}>50%+ coverage</option>
          <option value={70}>70%+ coverage</option>
          <option value={85}>85%+ coverage</option>
        </select>

        <select
          aria-label="Sort screening history"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as HistorySortOption)}
          className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#1E40AF] focus:outline-none cursor-pointer"
        >
          <option value="newest">Sort: Newest first</option>
          <option value="oldest">Sort: Oldest first</option>
          <option value="coverage_desc">Sort: Highest coverage</option>
          <option value="name_asc">Sort: Candidate A–Z</option>
        </select>

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSourceFilter('all');
              setMinCoverage(0);
            }}
            className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset filters
          </button>
        ) : null}
      </div>

      {/* History Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="px-5 py-3">Candidate</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3 text-right">Required</th>
                <th className="px-4 py-3 text-right">Preferred</th>
                <th className="px-4 py-3 text-right">Coverage</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Evaluated</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-[#64748B]">
                    No screening records match the current search and filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const cov = item.evaluation.coverage;
                  return (
                    <tr key={item.evaluation_id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => onOpenReport(item)}
                          className="font-semibold text-[#0F172A] hover:text-[#1E40AF] text-left cursor-pointer"
                        >
                          {item.evaluation.candidate_name}
                        </button>
                        <p className="mt-0.5 text-xs text-[#64748B] truncate max-w-[220px]">
                          {item.source_filename}
                          {item.is_static_sample ? ' · Static sample' : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-[#334155]">{item.job_title}</td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-[#15803D] tabular-nums whitespace-nowrap">
                        {cov.required_supported} / {cov.required_total}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-[#0369A1] tabular-nums whitespace-nowrap">
                        {cov.preferred_supported} / {cov.preferred_total}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {cov.overall_coverage_percent !== null
                          ? `${cov.overall_coverage_percent.toFixed(1)}%`
                          : 'N/A'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#64748B] whitespace-nowrap">
                        {item.is_static_sample
                          ? 'Static preview'
                          : formatGenerationModeLabel(item.validation.generation_mode)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatDate(item.evaluated_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onOpenReport(item)}
                            className="text-xs font-medium text-[#1E40AF] hover:underline cursor-pointer"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteReport(item.evaluation_id)}
                            aria-label={`Delete evaluation for ${item.evaluation.candidate_name}`}
                            className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
