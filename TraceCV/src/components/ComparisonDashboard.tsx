import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Download,
  FilePlus2,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type {
  BatchRankingWeights,
  CandidateTaskItem,
  ComparisonSortOption,
  ExperienceFilterOption,
  JobInput,
  RankedCandidate,
  RankingMethodology,
} from '../types/screening';
import {
  buildComparisonCsv,
  buildComparisonJsonPayload,
  filterAndSortRankedCandidates,
} from '../utils/validation';

interface ComparisonDashboardProps {
  job: JobInput;
  rankedCandidates: RankedCandidate[];
  methodology: RankingMethodology;
  tasks: CandidateTaskItem[];
  weights: BatchRankingWeights;
  isReRanking: boolean;
  isRunningBatch: boolean;
  onWeightsChange: (next: BatchRankingWeights) => void;
  onOpenCandidateReport: (candidate: RankedCandidate) => void;
  onRetryFailed: () => void;
  onStartNewScreening: () => void;
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function ComparisonDashboard({
  job,
  rankedCandidates,
  methodology,
  tasks,
  weights,
  isReRanking,
  isRunningBatch,
  onWeightsChange,
  onOpenCandidateReport,
  onRetryFailed,
  onStartNewScreening,
}: ComparisonDashboardProps) {
  const [query, setQuery] = useState('');
  const [minScore, setMinScore] = useState(0);
  const [experienceFilter, setExperienceFilter] = useState<ExperienceFilterOption>('all');
  const [sortBy, setSortBy] = useState<ComparisonSortOption>('rank');

  const failedTasks = tasks.filter((t) => t.status === 'failed');

  const filtered = useMemo(
    () =>
      filterAndSortRankedCandidates(rankedCandidates, {
        query,
        minScore,
        experienceFilter,
        sortBy,
      }),
    [rankedCandidates, query, minScore, experienceFilter, sortBy]
  );

  const topCandidate = rankedCandidates.find((c) => c.is_top_ranked) ?? rankedCandidates[0];
  const avgScore =
    rankedCandidates.length > 0
      ? rankedCandidates.reduce((acc, c) => acc + c.weighted_score_percent, 0) /
        rankedCandidates.length
      : 0;

  const chartData = useMemo(
    () =>
      rankedCandidates.slice(0, 10).map((c) => ({
        name:
          c.candidate_name.length > 16
            ? `${c.candidate_name.slice(0, 15)}…`
            : c.candidate_name,
        weighted: c.weighted_score_percent,
        required: c.required_coverage_percent ?? 0,
        preferred: c.preferred_coverage_percent ?? 0,
      })),
    [rankedCandidates]
  );

  const safeJobSlug =
    job.jobTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'comparison';

  const handleExportCsv = () => {
    const csv = buildComparisonCsv(job, methodology, rankedCandidates);
    triggerDownload(csv, `tracecv-${safeJobSlug}-comparison.csv`, 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    const failedSummaries = failedTasks.map((t) => ({
      filename: t.filename,
      error_code: t.error?.code ?? null,
      error_message: t.error?.message ?? null,
    }));
    const payload = buildComparisonJsonPayload(job, methodology, rankedCandidates, failedSummaries);
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `tracecv-${safeJobSlug}-comparison.json`,
      'application/json'
    );
  };

  const handleWeightSlider = (reqPct: number) => {
    const clampedReq = Math.max(0, Math.min(100, Math.round(reqPct)));
    onWeightsChange({
      requiredWeight: clampedReq / 100,
      preferredWeight: (100 - clampedReq) / 100,
    });
  };

  const reqWeightPct = Math.round(weights.requiredWeight * 100);
  const prefWeightPct = Math.round(weights.preferredWeight * 100);

  return (
    <div className="space-y-6 print-full">
      {/* Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A]">
            Candidate Comparison
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Role: <span className="font-medium text-[#0F172A]">{job.jobTitle}</span>
            {' · '}
            {rankedCandidates.length} ranked
            {failedTasks.length > 0 ? ` · ${failedTasks.length} failed` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {failedTasks.length > 0 && !isRunningBatch ? (
            <button
              type="button"
              onClick={onRetryFailed}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Failed ({failedTasks.length})
            </button>
          ) : null}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rankedCandidates.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={rankedCandidates.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={onStartNewScreening}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            New Screening
          </button>
        </div>
      </div>

      {/* Decision Support Notice */}
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A8A]"
      >
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1E40AF]" />
        <p className="leading-relaxed">
          <span className="font-semibold">Decision-support ranking only.</span>{' '}
          {methodology.decision_support_notice}
        </p>
      </div>

      {/* Summary KPIs */}
      <section className="grid grid-cols-2 gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:grid-cols-4">
        <div>
          <p className="text-xs text-[#64748B]">Candidates Ranked</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
            {rankedCandidates.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#64748B]">Highest Evidence Match</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {topCandidate ? `${topCandidate.weighted_score_percent.toFixed(1)}%` : 'N/A'}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#64748B]">Average Match</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
            {rankedCandidates.length > 0 ? `${avgScore.toFixed(1)}%` : 'N/A'}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#64748B]">Failed / Skipped</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              failedTasks.length > 0 ? 'text-[#B91C1C]' : 'text-[#64748B]'
            }`}
          >
            {failedTasks.length}
          </p>
        </div>
      </section>

      {/* Top Evidence Match Highlight (neutral, non-hiring tone) */}
      {topCandidate ? (
        <section className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#166534]">
              Top-Ranked Evidence Match · Rank #{topCandidate.rank}
              {topCandidate.is_exact_tie ? ' (Tie)' : ''}
            </p>
            <h3 className="text-lg font-semibold text-[#0F172A]">
              {topCandidate.candidate_name}
            </h3>
            <p className="text-xs leading-relaxed text-[#14532D]">
              {topCandidate.rank_explanation}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCandidateReport(topCandidate)}
            className="self-start rounded-lg border border-[#86EFAC] bg-white px-3.5 py-2 text-xs font-medium text-[#166534] hover:bg-[#DCFCE7] whitespace-nowrap shrink-0 cursor-pointer sm:self-center no-print"
          >
            Inspect Full Report
          </button>
        </section>
      ) : null}

      {/* Ranking Methodology & Configurable Weights */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Deterministic Ranking Weights
            </h3>
            <span className="font-mono text-xs text-[#1E40AF] tabular-nums">
              {isReRanking ? 'Re-ranking…' : `${reqWeightPct}% / ${prefWeightPct}%`}
            </span>
          </div>

          <p className="text-xs text-[#475569]">
            <span className="font-medium text-[#0F172A]">Formula: </span>
            {methodology.formula_description}
          </p>

          <div className="space-y-2 no-print">
            <div className="flex justify-between text-xs text-[#64748B] tabular-nums">
              <label htmlFor="ranking-weight-slider">Required: {reqWeightPct}%</label>
              <span>Preferred: {prefWeightPct}%</span>
            </div>
            <input
              id="ranking-weight-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={reqWeightPct}
              disabled={isRunningBatch || isReRanking}
              onChange={(e) => handleWeightSlider(Number(e.target.value))}
              className="w-full accent-[#1E40AF] cursor-pointer disabled:opacity-50"
            />
            <p className="text-[11px] text-[#64748B]">
              Adjusting weights re-ranks deterministically via the backend API without re-running Ollama.
            </p>
          </div>

          <div className="border-t border-[#E2E8F0] pt-3 space-y-1">
            <p className="text-xs font-medium text-[#0F172A]">Deterministic Tie-Breaking</p>
            <ul className="space-y-0.5 text-[11px] text-[#64748B]">
              {methodology.tie_breaking_rules.slice(0, 4).map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Comparison Chart */}
        {chartData.length > 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col lg:col-span-7">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Evidence Match Comparison
              </h3>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Weighted match vs required and preferred coverage across ranked candidates
              </p>
            </div>
            <div className="mt-3 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    unit="%"
                  />
                  <Tooltip
                    cursor={{ fill: '#F8FAFC' }}
                    formatter={(val) => [`${Number(val ?? 0).toFixed(1)}%`, '']}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="weighted"
                    name="Weighted Match"
                    fill="#1E40AF"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="required"
                    name="Required Coverage"
                    fill="#15803D"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="preferred"
                    name="Preferred Coverage"
                    fill="#0369A1"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : null}
      </section>

      {/* Partial Failure Notice */}
      {failedTasks.length > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 flex items-start gap-2.5 text-xs text-[#7F1D1D]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
          <div className="space-y-1">
            <p className="font-semibold">
              {failedTasks.length} resume{failedTasks.length === 1 ? '' : 's'} failed — successful results are preserved above.
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              {failedTasks.map((t) => (
                <li key={t.id}>
                  <span className="font-medium">{t.filename}</span>: {t.error?.message ?? 'Evaluation failed'}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {/* Filters & Comparison Table */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#E2E8F0] p-4 no-print">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search candidate, file, or role…"
              className="w-full rounded-lg border border-[#CBD5E1] bg-white py-1.5 pl-8 pr-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E40AF] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by minimum weighted match score"
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
            className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#1E40AF] focus:outline-none cursor-pointer"
          >
            <option value={0}>Any match score</option>
            <option value={40}>40%+ match</option>
            <option value={60}>60%+ match</option>
            <option value={80}>80%+ match</option>
          </select>

          <select
            aria-label="Filter by work experience"
            value={experienceFilter}
            onChange={(e) => setExperienceFilter(e.target.value as ExperienceFilterOption)}
            className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#1E40AF] focus:outline-none cursor-pointer"
          >
            <option value="all">All candidates</option>
            <option value="with_experience">Has work experience</option>
            <option value="no_experience">No work experience listed</option>
          </select>

          <select
            aria-label="Sort candidates"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ComparisonSortOption)}
            className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#1E40AF] focus:outline-none cursor-pointer"
          >
            <option value="rank">Sort: Deterministic Rank</option>
            <option value="weighted_desc">Sort: Highest Weighted Match</option>
            <option value="required_desc">Sort: Highest Required %</option>
            <option value="preferred_desc">Sort: Highest Preferred %</option>
            <option value="verified_desc">Sort: Most Verified Evidence</option>
            <option value="name_asc">Sort: Candidate A–Z</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-3 py-3 text-right">Required</th>
                <th className="px-3 py-3 text-right">Preferred</th>
                <th className="px-3 py-3 text-right">Evidence Match</th>
                <th className="px-3 py-3 text-right">Verified</th>
                <th className="px-3 py-3 text-right">Missing</th>
                <th className="px-4 py-3">Relevant Experience</th>
                <th className="px-4 py-3 text-right no-print">Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-sm text-[#64748B]">
                    No ranked candidates match the current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.evaluation_id}
                    className={c.is_top_ranked ? 'bg-[#F0FDF4]/60 hover:bg-[#F0FDF4]' : 'hover:bg-[#F8FAFC]'}
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                          c.is_top_ranked
                            ? 'bg-[#DCFCE7] text-[#166534]'
                            : 'bg-[#F1F5F9] text-[#334155]'
                        }`}
                      >
                        #{c.rank}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => onOpenCandidateReport(c)}
                        className="font-semibold text-[#0F172A] hover:text-[#1E40AF] text-left cursor-pointer"
                      >
                        {c.candidate_name}
                      </button>
                      <p className="mt-0.5 text-[11px] text-[#64748B] truncate max-w-[200px]">
                        {c.source_filename}
                      </p>
                      {c.tie_breaker_note ? (
                        <p className="mt-0.5 text-[11px] text-[#B45309] max-w-[240px]">
                          {c.tie_breaker_note}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs text-[#15803D] tabular-nums whitespace-nowrap">
                      {c.required_coverage_percent !== null
                        ? `${c.required_coverage_percent.toFixed(0)}%`
                        : 'N/A'}
                      <span className="block text-[10px] text-[#64748B]">
                        {c.required_supported}/{c.required_total}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs text-[#0369A1] tabular-nums whitespace-nowrap">
                      {c.preferred_coverage_percent !== null
                        ? `${c.preferred_coverage_percent.toFixed(0)}%`
                        : 'N/A'}
                      <span className="block text-[10px] text-[#64748B]">
                        {c.preferred_supported}/{c.preferred_total}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-sm font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {c.weighted_score_percent.toFixed(1)}%
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs text-[#15803D] tabular-nums whitespace-nowrap">
                      {c.verified_evidence_count}
                      <span className="block text-[10px] text-[#64748B]">
                        {c.verified_required_evidence_count} req
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs text-[#B45309] tabular-nums whitespace-nowrap">
                      {c.missing_evidence_count}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#334155] max-w-[220px]">
                      {c.relevant_experience_summary}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap no-print">
                      <button
                        type="button"
                        onClick={() => onOpenCandidateReport(c)}
                        className="text-xs font-medium text-[#1E40AF] hover:underline cursor-pointer"
                      >
                        View Report
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
