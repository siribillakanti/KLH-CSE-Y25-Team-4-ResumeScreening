import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FilePlus2,
  HelpCircle,
  Printer,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { ScreenResponse } from '../types/screening';
import { formatGenerationModeLabel } from '../utils/validation';
import { EvaluationCharts } from './EvaluationCharts';

interface EvaluationReportProps {
  report: ScreenResponse;
  onStartNewScreening: () => void;
  onBackToHistory: () => void;
  onBackToComparison?: () => void;
}

type StatusFilter = 'all' | 'supported' | 'no_evidence';
type TierFilter = 'all' | 'required' | 'preferred';

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function EvaluationReport({
  report,
  onStartNewScreening,
  onBackToHistory,
  onBackToComparison,
}: EvaluationReportProps) {
  const { evaluation, validation } = report;
  const { coverage } = evaluation;

  const [reqQuery, setReqQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [expandedReqs, setExpandedReqs] = useState<Set<string>>(() => {
    const first = evaluation.requirement_assessments[0];
    return first ? new Set([`${first.tier}:${first.requirement}`]) : new Set();
  });

  const [skillCategoryFilter, setSkillCategoryFilter] = useState<string>('all');
  const [showJsonInspector, setShowJsonInspector] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const reqCategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of evaluation.requirement_assessments) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set).sort();
  }, [evaluation.requirement_assessments]);

  const filteredRequirements = useMemo(() => {
    const q = reqQuery.trim().toLowerCase();
    return evaluation.requirement_assessments.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (tierFilter !== 'all' && item.tier !== tierFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.requirement.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q) ||
        (item.evidence_quote?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [evaluation.requirement_assessments, reqQuery, statusFilter, tierFilter, categoryFilter]);

  const skillCategories = useMemo(() => {
    const set = new Set<string>();
    for (const s of evaluation.extracted_skills) {
      set.add(s.category || 'Other');
    }
    return Array.from(set).sort();
  }, [evaluation.extracted_skills]);

  const filteredSkills = useMemo(() => {
    if (skillCategoryFilter === 'all') return evaluation.extracted_skills;
    return evaluation.extracted_skills.filter(
      (s) => (s.category || 'Other') === skillCategoryFilter
    );
  }, [evaluation.extracted_skills, skillCategoryFilter]);

  const toggleRequirement = (reqKey: string) => {
    setExpandedReqs((prev) => {
      const next = new Set(prev);
      if (next.has(reqKey)) next.delete(reqKey);
      else next.add(reqKey);
      return next;
    });
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName =
      evaluation.candidate_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'candidate';
    link.href = url;
    link.download = `tracecv-${safeName}-report.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(report.raw_validated_json, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const contactEntries = [
    evaluation.contact.email,
    evaluation.contact.phone,
    evaluation.contact.location,
    evaluation.contact.linkedin,
    evaluation.contact.github,
    evaluation.contact.portfolio,
  ].filter((v): v is string => Boolean(v && v.trim()));

  const noEvidenceCount = Math.max(0, coverage.overall_total - coverage.overall_supported);

  return (
    <div className="space-y-6 print-full">
      {/* Report Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          {onBackToComparison ? (
            <button
              type="button"
              onClick={onBackToComparison}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-xs font-medium text-[#1E40AF] hover:bg-[#DBEAFE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Comparison
            </button>
          ) : null}
          <button
            type="button"
            onClick={onBackToHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to History
          </button>
          <button
            type="button"
            onClick={onStartNewScreening}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Start New Screening
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            Print Report
          </button>
        </div>
      </div>

      {/* Static Sample Disclosure */}
      {report.is_static_sample ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-semibold">Static Sample Report Preview.</span>{' '}
            This view displays fictional demonstration data illustrating TraceCV layout, evidence quoting, and analytics. It was not generated by a live Ollama evaluation. Upload a resume with the local FastAPI backend running to produce a real screening result.
          </div>
        </div>
      ) : null}

      {/* Section A: Candidate Overview */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-5">
          <p className="text-xs text-[#64748B]">
            <span>Role: {report.job_title}</span>
            <span aria-hidden="true"> · </span>
            <span>{report.source_filename}</span>
            <span aria-hidden="true"> · </span>
            <span>{report.source_file_type.toUpperCase()}</span>
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">{formatTimestamp(report.evaluated_at)}</span>
          </p>
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A]">
            {evaluation.candidate_name}
          </h2>
          {contactEntries.length > 0 ? (
            <p className="text-xs text-[#475569] break-words">{contactEntries.join(' · ')}</p>
          ) : (
            <p className="text-xs text-[#64748B]">
              No contact details extracted from the resume text.
            </p>
          )}
          {evaluation.professional_summary ? (
            <p className="pt-1 text-sm leading-relaxed text-[#334155]">
              {evaluation.professional_summary}
            </p>
          ) : null}
        </div>

        {/* Section B: KPI Overview */}
        <div className="grid grid-cols-2 gap-6 pt-5 sm:grid-cols-4">
          <div>
            <p className="text-xs text-[#64748B]">Requirement Coverage</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
              {coverage.overall_coverage_percent !== null
                ? `${coverage.overall_coverage_percent.toFixed(1)}%`
                : 'N/A'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
              {coverage.overall_supported} of {coverage.overall_total} requirements
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Required Supported</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
              {coverage.required_supported} / {coverage.required_total}
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
              {coverage.required_coverage_percent !== null
                ? `${coverage.required_coverage_percent.toFixed(1)}% evidenced`
                : 'None specified'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Preferred Supported</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#0369A1] tabular-nums">
              {coverage.preferred_supported} / {coverage.preferred_total}
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
              {coverage.preferred_coverage_percent !== null
                ? `${coverage.preferred_coverage_percent.toFixed(1)}% evidenced`
                : 'None specified'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">No Evidence Found</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
              {noEvidenceCount}
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">Not confirmed absent</p>
          </div>
        </div>
      </section>

      {/* Section C: Analytics Charts (4 Recharts Visualizations) */}
      <EvaluationCharts evaluation={evaluation} />

      {/* Section D: Skill Assessment Matrix (Searchable, Filterable, Expandable) */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#E2E8F0] p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Skill Assessment Matrix
              </h3>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Binary evidence assessment (Supported by resume evidence / No evidence found). Expand a row to inspect verbatim quotes and neutral rationale.
              </p>
            </div>
            <span className="text-xs text-[#64748B] tabular-nums shrink-0">
              Showing {filteredRequirements.length} of {evaluation.requirement_assessments.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={reqQuery}
                onChange={(e) => setReqQuery(e.target.value)}
                placeholder="Search requirement or quote…"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white py-1.5 pl-8 pr-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E40AF] focus:outline-none"
              />
            </div>

            <div className="inline-flex items-center rounded-lg bg-[#F1F5F9] p-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'supported', label: 'Supported' },
                  { id: 'no_evidence', label: 'No Evidence' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center rounded-lg bg-[#F1F5F9] p-0.5">
              {(
                [
                  { id: 'all', label: 'All Tiers' },
                  { id: 'required', label: 'Required' },
                  { id: 'preferred', label: 'Preferred' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTierFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tierFilter === tab.id
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {reqCategories.length > 1 ? (
              <select
                aria-label="Filter requirements by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#1E40AF] focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                {reqCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        </div>

        {filteredRequirements.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            No requirements match the active filters.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {filteredRequirements.map((item) => {
              const reqKey = `${item.tier}:${item.requirement}`;
              const isExpanded = expandedReqs.has(reqKey);
              const isSupported = item.status === 'supported';

              return (
                <div key={reqKey} className="bg-white">
                  <button
                    type="button"
                    onClick={() => toggleRequirement(reqKey)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="text-sm font-semibold text-[#0F172A]">
                          {item.requirement}
                        </span>
                        <span className="text-xs text-[#64748B]">
                          {item.tier === 'required' ? 'Required' : 'Preferred'}
                          {' · '}
                          {item.category}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                          isSupported ? 'text-[#15803D]' : 'text-[#B45309]'
                        }`}
                      >
                        {isSupported ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                        )}
                        {isSupported ? 'Supported by evidence' : 'No evidence found'}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-[#64748B]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#64748B]" />
                      )}
                    </div>
                  </button>

                  {isExpanded ? (
                    <div className="border-t border-[#F1F5F9] bg-[#F8FAFC] px-5 py-4 space-y-3">
                      <p className="text-sm leading-relaxed text-[#334155]">{item.explanation}</p>

                      {item.evidence_quote ? (
                        <div className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3">
                          <p className="text-xs text-[#64748B]">
                            Supporting resume quotation
                            {item.source_section ? ` · Section: ${item.source_section}` : ''}
                          </p>
                          <p className="mt-1.5 font-mono text-xs leading-relaxed text-[#0F172A]">
                            “{item.evidence_quote}”
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-[#92400E]">
                          No verbatim quote was found in the extracted resume text. Absence of mention does not confirm the candidate lacks this skill.
                        </p>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section E: Extracted Skills Directory */}
      {evaluation.extracted_skills.length > 0 ? (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Extracted Skills Directory
              </h3>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Skills explicitly referenced inside the resume text ({evaluation.extracted_skills.length} total).
              </p>
            </div>
            <div className="flex flex-wrap gap-1 no-print">
              <button
                type="button"
                onClick={() => setSkillCategoryFilter('all')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  skillCategoryFilter === 'all'
                    ? 'bg-[#1E40AF] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                All
              </button>
              {skillCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSkillCategoryFilter(cat)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    skillCategoryFilter === cat
                      ? 'bg-[#1E40AF] text-white'
                      : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="py-2 pr-4">Skill</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2">Supporting Resume Quotation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-sm">
                {filteredSkills.map((skill, idx) => (
                  <tr key={`${skill.name}-${idx}`} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 pr-4 font-medium text-[#0F172A] whitespace-nowrap">
                      {skill.name}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#64748B] whitespace-nowrap">
                      {skill.category}
                    </td>
                    <td className="py-2.5 font-mono text-xs text-[#475569]">
                      “{skill.evidence_quote}”
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Sections F & G: Experience Analysis + Education & Projects */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7 flex flex-col">
          <h3 className="text-base font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-3">
            Experience Analysis
          </h3>
          {evaluation.experience.length === 0 ? (
            <div className="py-8 text-sm text-[#64748B] space-y-1">
              <p className="font-medium text-[#334155]">
                No formal work experience entries extracted.
              </p>
              <p className="text-xs leading-relaxed">
                This may occur for students, recent graduates, or resumes emphasizing academic projects. TraceCV never fabricates experience entries when none appear in the source text.
              </p>
            </div>
          ) : (
            <ol className="mt-4 space-y-5">
              {evaluation.experience.map((exp, idx) => (
                <li
                  key={`${exp.title}-${exp.organization}-${idx}`}
                  className={idx > 0 ? 'border-t border-[#F1F5F9] pt-5' : ''}
                >
                  <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                    <h4 className="text-sm font-semibold text-[#0F172A]">
                      {exp.title}
                      <span className="font-normal text-[#475569]"> · {exp.organization}</span>
                    </h4>
                    {exp.duration ? (
                      <span className="font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap shrink-0">
                        {exp.duration}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">{exp.summary}</p>
                  {exp.evidence_quote ? (
                    <p className="mt-2 font-mono text-[11px] leading-relaxed text-[#64748B]">
                      Quote: “{exp.evidence_quote}”
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5 flex flex-col">
          <h3 className="text-base font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-3">
            Education & Projects
          </h3>
          {evaluation.education.length === 0 ? (
            <p className="py-6 text-sm text-[#64748B]">
              No education records were extracted from the resume.
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {evaluation.education.map((edu, idx) => (
                <li
                  key={`${edu.institution}-${edu.degree}-${idx}`}
                  className={idx > 0 ? 'border-t border-[#F1F5F9] pt-4' : ''}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h4 className="text-sm font-semibold text-[#0F172A]">{edu.degree}</h4>
                    {edu.graduation_year ? (
                      <span className="font-mono text-xs text-[#64748B] tabular-nums shrink-0">
                        {edu.graduation_year}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-sm text-[#475569]">
                    {edu.institution}
                    {edu.field_of_study ? ` · ${edu.field_of_study}` : ''}
                  </p>
                  {edu.details ? (
                    <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                      {edu.details}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          {evaluation.projects.length > 0 ? (
            <div className="mt-6 border-t border-[#E2E8F0] pt-4">
              <h4 className="text-sm font-semibold text-[#0F172A]">Key Projects</h4>
              <ul className="mt-3 space-y-4">
                {evaluation.projects.map((proj, idx) => (
                  <li
                    key={`${proj.name}-${idx}`}
                    className={idx > 0 ? 'border-t border-[#F1F5F9] pt-4' : ''}
                  >
                    <h5 className="text-sm font-semibold text-[#0F172A]">{proj.name}</h5>
                    <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                      {proj.description}
                    </p>
                    {proj.technologies.length > 0 ? (
                      <p className="mt-1.5 text-xs text-[#64748B]">
                        {proj.technologies.join(' · ')}
                      </p>
                    ) : null}
                    {proj.evidence_quote ? (
                      <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-[#64748B]">
                        Quote: “{proj.evidence_quote}”
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>

      {/* Section H: Structured Evaluation Explanation */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-3">
        <h3 className="text-base font-semibold text-[#0F172A]">Evaluation Explanation</h3>
        <p className="text-sm leading-relaxed text-[#334155]">
          {evaluation.evaluation_explanation}
        </p>
        <div className="border-t border-[#E2E8F0] pt-3 text-xs leading-relaxed text-[#64748B] space-y-1">
          <p>
            <span className="font-semibold text-[#475569]">Coverage formula: </span>
            {coverage.formula_description}. This metric reflects textual evidence in the supplied document, not the probability of hiring success.
          </p>
          <p>
            Decision-support notice: Requirements marked “No evidence found” simply lack supporting text in the resume and must never be interpreted as proof that a candidate lacks those skills.
          </p>
        </div>
      </section>

      {/* Section I: Validation & Generation Metadata */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1E40AF]" />
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Validation & Generation Metadata
                </h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Validated against <span className="font-mono">{validation.schema_name}</span> (Pydantic {validation.pydantic_version})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowJsonInspector((v) => !v)}
              aria-expanded={showJsonInspector}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap shrink-0 cursor-pointer no-print"
            >
              {showJsonInspector ? 'Hide JSON' : 'Inspect validated JSON'}
              {showJsonInspector ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <dl className="grid grid-cols-2 gap-4 border-t border-[#E2E8F0] pt-4 text-xs sm:grid-cols-3 lg:grid-cols-5">
            <div>
              <dt className="text-[#64748B]">Generation Mode</dt>
              <dd className="mt-1 font-medium text-[#0F172A]">
                {formatGenerationModeLabel(validation.generation_mode)}
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Model</dt>
              <dd className="mt-1 font-mono text-[#0F172A]">{validation.model_name}</dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Prompt Strategy</dt>
              <dd className="mt-1 text-[#0F172A]">{validation.prompt_strategy}</dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Few-Shot Examples</dt>
              <dd className="mt-1 font-mono text-[#0F172A] tabular-nums">
                {validation.few_shot_example_count}
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Retries Used</dt>
              <dd className="mt-1 font-mono text-[#0F172A] tabular-nums">
                {validation.retry_count}
              </dd>
            </div>
          </dl>

          {validation.inference_seconds != null ||
          validation.verbatim_quotes_total != null ? (
            <dl className="grid grid-cols-2 gap-4 border-t border-[#F1F5F9] pt-4 text-xs sm:grid-cols-4">
              {validation.inference_seconds != null ? (
                <div>
                  <dt className="text-[#64748B]">Ollama Inference</dt>
                  <dd className="mt-1 font-mono text-[#0F172A] tabular-nums">
                    {validation.inference_seconds.toFixed(2)}s
                  </dd>
                </div>
              ) : null}
              {validation.prompt_tokens != null ? (
                <div>
                  <dt className="text-[#64748B]">Prompt Tokens</dt>
                  <dd className="mt-1 font-mono text-[#0F172A] tabular-nums">
                    {validation.prompt_tokens}
                    {validation.prompt_eval_seconds != null
                      ? ` (${validation.prompt_eval_seconds.toFixed(2)}s)`
                      : ''}
                  </dd>
                </div>
              ) : null}
              {validation.generated_tokens != null ? (
                <div>
                  <dt className="text-[#64748B]">Generated Tokens</dt>
                  <dd className="mt-1 font-mono text-[#0F172A] tabular-nums">
                    {validation.generated_tokens}
                    {validation.generation_seconds != null
                      ? ` (${validation.generation_seconds.toFixed(2)}s)`
                      : ''}
                  </dd>
                </div>
              ) : null}
              {validation.verbatim_quotes_total != null ? (
                <div>
                  <dt className="text-[#64748B]">Verbatim Quotes</dt>
                  <dd
                    className={`mt-1 font-mono tabular-nums ${
                      validation.verbatim_quotes_verified === validation.verbatim_quotes_total
                        ? 'text-[#15803D]'
                        : 'text-[#B45309]'
                    }`}
                  >
                    {validation.verbatim_quotes_verified ?? 0} / {validation.verbatim_quotes_total} verified
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}

          {validation.generation_fallback_reason ? (
            <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
              <span className="font-semibold">Fallback reason: </span>
              {validation.generation_fallback_reason}
            </p>
          ) : null}

          <p className="text-xs leading-relaxed text-[#475569]">
            <span className="font-semibold text-[#0F172A]">
              Structural validation vs. factual verification:{' '}
            </span>
            {validation.validation_note}
          </p>
        </div>

        {showJsonInspector ? (
          <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Raw Validated Payload ({validation.schema_name})
              </span>
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] hover:underline cursor-pointer"
              >
                {copiedJson ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy JSON
                  </>
                )}
              </button>
            </div>

            <pre className="max-h-96 overflow-auto rounded-lg border border-[#E2E8F0] bg-white p-4 font-mono text-xs leading-relaxed text-[#1E293B]">
              {JSON.stringify(report.raw_validated_json, null, 2)}
            </pre>
          </div>
        ) : null}
      </section>
    </div>
  );
}
