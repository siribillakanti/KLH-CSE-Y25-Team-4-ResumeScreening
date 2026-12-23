import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CandidateEvaluation } from '../types/screening';
import { computeChartDatasets } from '../utils/validation';

interface EvaluationChartsProps {
  evaluation: CandidateEvaluation;
}

const TOOLTIP_STYLE = {
  borderRadius: '8px',
  border: '1px solid #E2E8F0',
  backgroundColor: '#FFFFFF',
  fontSize: '12px',
  color: '#0F172A',
};

export function EvaluationCharts({ evaluation }: EvaluationChartsProps) {
  const { coverage, extracted_skills } = evaluation;
  const { coverageDonut, tierComparison, evidenceDistribution, skillBreakdown } =
    computeChartDatasets(evaluation);

  const hasEvaluatedRequirements = coverage.overall_total > 0;
  const noEvidenceTotal = Math.max(0, coverage.overall_total - coverage.overall_supported);

  if (
    coverageDonut.length === 0 &&
    tierComparison.length === 0 &&
    evidenceDistribution.length === 0 &&
    skillBreakdown.length === 0
  ) {
    return null;
  }

  return (
    <section aria-label="Evaluation analytics charts" className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {/* 1. Requirement Coverage Donut */}
      {hasEvaluatedRequirements && coverageDonut.length > 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">Requirement Coverage</h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Document evidence ratio · Not hiring probability
            </p>
          </div>

          <div className="relative mt-3 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={coverageDonut}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={82}
                  paddingAngle={coverageDonut.length > 1 ? 2 : 0}
                  stroke="none"
                >
                  {coverageDonut.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => {
                    const num = Number(value ?? 0);
                    return [`${num} requirement${num === 1 ? '' : 's'}`, ''];
                  }}
                  contentStyle={TOOLTIP_STYLE}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {coverage.overall_coverage_percent !== null
                  ? `${coverage.overall_coverage_percent.toFixed(0)}%`
                  : 'N/A'}
              </span>
              <span className="text-[11px] text-[#64748B] tabular-nums">
                {coverage.overall_supported} / {coverage.overall_total}
              </span>
            </div>
          </div>

          <div className="mt-auto pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#15803D]" aria-hidden="true" />
              Supported ({coverage.overall_supported})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#D97706]" aria-hidden="true" />
              No evidence ({noEvidenceTotal})
            </span>
          </div>
        </div>
      ) : null}

      {/* 2. Required vs Preferred Grouped Bar */}
      {tierComparison.length > 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">Required vs Preferred</h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Count of evaluated requirements by tier and evidence status
            </p>
          </div>

          <div className="mt-3 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={tierComparison}
                margin={{ top: 12, right: 12, left: -20, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis
                  dataKey="tier"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip cursor={{ fill: '#F8FAFC' }} contentStyle={TOOLTIP_STYLE} />
                <Bar
                  dataKey="supported"
                  name="Supported by Evidence"
                  fill="#15803D"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={42}
                />
                <Bar
                  dataKey="noEvidence"
                  name="No Evidence Found"
                  fill="#D97706"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-auto pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] tabular-nums">
            <span>
              Req: {coverage.required_supported}/{coverage.required_total}
              {coverage.required_coverage_percent !== null
                ? ` (${coverage.required_coverage_percent.toFixed(0)}%)`
                : ''}
            </span>
            <span>
              Pref: {coverage.preferred_supported}/{coverage.preferred_total}
              {coverage.preferred_coverage_percent !== null
                ? ` (${coverage.preferred_coverage_percent.toFixed(0)}%)`
                : ''}
            </span>
          </div>
        </div>
      ) : null}

      {/* 3. Supported vs No Evidence Distribution */}
      {evidenceDistribution.length > 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">Evidence Distribution</h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Breakdown of supported required, preferred, and unevidenced items
            </p>
          </div>

          <div className="mt-3 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={evidenceDistribution}
                margin={{ top: 12, right: 12, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  formatter={(value) => {
                    const num = Number(value ?? 0);
                    return [`${num} requirement${num === 1 ? '' : 's'}`, 'Count'];
                  }}
                  contentStyle={TOOLTIP_STYLE}
                />
                <Bar dataKey="count" name="Requirements" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {evidenceDistribution.map((entry) => (
                    <Cell key={entry.label} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-auto pt-3 border-t border-[#E2E8F0] text-xs text-[#64748B]">
            Missing evidence does not imply the candidate lacks the skill.
          </div>
        </div>
      ) : null}

      {/* 4. Skill Category Breakdown */}
      {skillBreakdown.length > 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">Skill Category Breakdown</h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {extracted_skills.length} extracted skills supported by resume text
            </p>
          </div>

          <div className="mt-3 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={skillBreakdown}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F1F5F9" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={116}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  formatter={(value) => {
                    const num = Number(value ?? 0);
                    return [`${num} skill${num === 1 ? '' : 's'}`, 'Extracted'];
                  }}
                  contentStyle={TOOLTIP_STYLE}
                />
                <Bar
                  dataKey="count"
                  name="Skills"
                  fill="#1E40AF"
                  radius={[0, 4, 4, 0]}
                  barSize={16}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-auto pt-3 border-t border-[#E2E8F0] text-xs text-[#64748B]">
            Grouped directly from validated extracted_skills entries
          </div>
        </div>
      ) : null}
    </section>
  );
}
