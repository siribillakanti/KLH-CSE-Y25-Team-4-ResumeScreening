import type {
  CandidateEvaluation,
  ComparisonSortOption,
  ExperienceFilterOption,
  HistorySortOption,
  HistorySourceFilter,
  JobInput,
  RankedCandidate,
  RankingMethodology,
  ScreenResponse,
} from '../types/screening';

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const DEFAULT_MAX_BATCH_RESUMES = 10;
export const ALLOWED_EXTENSIONS = ['.pdf', '.docx'] as const;

export interface FileLike {
  name: string;
  size: number;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getFileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

export function validateResumeFile(file: FileLike | null): string | null {
  if (!file) return 'Upload a PDF or DOCX resume before starting evaluation.';

  const ext = getFileExtension(file.name);
  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    return `Unsupported file format "${ext || 'unknown'}". Please upload a PDF (.pdf) or Word (.docx) document.`;
  }

  if (file.size <= 0) {
    return 'The selected file appears to be empty (0 bytes). Please choose a valid resume.';
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File exceeds the 10 MB limit (${formatFileSize(file.size)}). Please upload a smaller document.`;
  }

  return null;
}

export function parseSkillsDraft(existing: string[], raw: string): string[] {
  const parts = raw
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (parts.length === 0) return existing;

  const seen = new Set(existing.map((s) => s.toLowerCase()));
  const next = [...existing];
  for (const part of parts) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      next.push(part);
    }
  }
  return next;
}

export function validateJobInput(job: JobInput): string | null {
  if (!job.jobTitle.trim()) {
    return 'Enter a job title for the role being evaluated.';
  }
  if (job.jobDescription.trim().length < 20) {
    return 'Provide a job description (at least 20 characters) to evaluate evidence against.';
  }
  if (job.requiredSkills.length === 0 && job.preferredSkills.length === 0) {
    return 'Add at least one required or preferred skill to evaluate.';
  }
  return null;
}

export interface EvaluationChartDatasets {
  coverageDonut: Array<{ name: string; value: number; color: string }>;
  tierComparison: Array<{ tier: string; supported: number; noEvidence: number }>;
  evidenceDistribution: Array<{ label: string; count: number; color: string }>;
  skillBreakdown: Array<{ category: string; count: number }>;
}

export function computeChartDatasets(evaluation: CandidateEvaluation): EvaluationChartDatasets {
  const { coverage, extracted_skills } = evaluation;
  const noEvidenceTotal = Math.max(0, coverage.overall_total - coverage.overall_supported);

  const coverageDonut = [
    { name: 'Supported by Evidence', value: coverage.overall_supported, color: '#15803D' },
    { name: 'No Evidence Found', value: noEvidenceTotal, color: '#D97706' },
  ].filter((item) => item.value > 0);

  const tierComparison = [
    {
      tier: 'Required',
      supported: coverage.required_supported,
      noEvidence: Math.max(0, coverage.required_total - coverage.required_supported),
    },
    {
      tier: 'Preferred',
      supported: coverage.preferred_supported,
      noEvidence: Math.max(0, coverage.preferred_total - coverage.preferred_supported),
    },
  ].filter((row) => row.supported + row.noEvidence > 0);

  const evidenceDistribution = [
    { label: 'Supported (Req)', count: coverage.required_supported, color: '#15803D' },
    { label: 'Supported (Pref)', count: coverage.preferred_supported, color: '#0369A1' },
    { label: 'No Evidence', count: noEvidenceTotal, color: '#D97706' },
  ].filter((row) => row.count > 0);

  const categoryCounts = new Map<string, number>();
  for (const skill of extracted_skills) {
    const key = skill.category?.trim() || 'Other';
    categoryCounts.set(key, (categoryCounts.get(key) ?? 0) + 1);
  }
  const skillBreakdown = Array.from(categoryCounts.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 7);

  return {
    coverageDonut,
    tierComparison,
    evidenceDistribution,
    skillBreakdown,
  };
}

export function filterAndSortHistory(
  items: ScreenResponse[],
  options: {
    query: string;
    sourceFilter: HistorySourceFilter;
    minCoverage: number;
    sortBy: HistorySortOption;
  }
): ScreenResponse[] {
  const q = options.query.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (options.sourceFilter === 'live' && item.is_static_sample) return false;
    if (options.sourceFilter === 'sample' && !item.is_static_sample) return false;

    const pct = item.evaluation.coverage.overall_coverage_percent ?? 0;
    if (options.minCoverage > 0 && pct < options.minCoverage) return false;

    if (!q) return true;
    return (
      item.evaluation.candidate_name.toLowerCase().includes(q) ||
      item.job_title.toLowerCase().includes(q) ||
      item.source_filename.toLowerCase().includes(q)
    );
  });

  return [...filtered].sort((a, b) => {
    if (options.sortBy === 'oldest') {
      return new Date(a.evaluated_at).getTime() - new Date(b.evaluated_at).getTime();
    }
    if (options.sortBy === 'coverage_desc') {
      const aPct = a.evaluation.coverage.overall_coverage_percent ?? -1;
      const bPct = b.evaluation.coverage.overall_coverage_percent ?? -1;
      return bPct - aPct;
    }
    if (options.sortBy === 'name_asc') {
      return a.evaluation.candidate_name.localeCompare(b.evaluation.candidate_name);
    }
    return new Date(b.evaluated_at).getTime() - new Date(a.evaluated_at).getTime();
  });
}

export function formatGenerationModeLabel(mode?: string): string {
  if (mode === 'json_schema') return 'JSON Schema constrained';
  if (mode === 'json_mode_fallback') return 'JSON mode fallback';
  if (mode === 'json_mode') return 'JSON mode';
  return 'Not recorded';
}

export interface BatchFileInspection {
  key: string;
  file: FileLike;
  error: string | null;
  isDuplicate: boolean;
}

export function fileIdentityKey(file: FileLike): string {
  return `${file.name.trim().toLowerCase()}::${file.size}`;
}

export function inspectBatchFiles(
  files: FileLike[],
  maxBatchSize: number = DEFAULT_MAX_BATCH_RESUMES
): {
  items: BatchFileInspection[];
  validCount: number;
  invalidCount: number;
  duplicateWarnings: string[];
  exceedsLimit: boolean;
} {
  const seen = new Set<string>();
  const duplicateWarnings: string[] = [];
  let validCount = 0;
  let invalidCount = 0;

  const items: BatchFileInspection[] = files.map((file, idx) => {
    const error = validateResumeFile(file);
    const idKey = fileIdentityKey(file);
    const isDuplicate = seen.has(idKey);
    if (isDuplicate) {
      duplicateWarnings.push(`Duplicate file detected: "${file.name}" (${formatFileSize(file.size)}).`);
    } else {
      seen.add(idKey);
    }

    if (error) invalidCount += 1;
    else validCount += 1;

    return {
      key: `${idKey}::${idx}`,
      file,
      error,
      isDuplicate,
    };
  });

  return {
    items,
    validCount,
    invalidCount,
    duplicateWarnings,
    exceedsLimit: files.length > maxBatchSize,
  };
}

export function filterAndSortRankedCandidates(
  candidates: RankedCandidate[],
  options: {
    query: string;
    minScore: number;
    experienceFilter: ExperienceFilterOption;
    sortBy: ComparisonSortOption;
  }
): RankedCandidate[] {
  const q = options.query.trim().toLowerCase();

  const filtered = candidates.filter((item) => {
    if (options.minScore > 0 && item.weighted_score_percent < options.minScore) return false;
    if (options.experienceFilter === 'with_experience' && item.experience_count === 0) return false;
    if (options.experienceFilter === 'no_experience' && item.experience_count > 0) return false;

    if (!q) return true;
    return (
      item.candidate_name.toLowerCase().includes(q) ||
      item.source_filename.toLowerCase().includes(q) ||
      item.relevant_experience_summary.toLowerCase().includes(q)
    );
  });

  return [...filtered].sort((a, b) => {
    switch (options.sortBy) {
      case 'weighted_desc':
        return (
          b.weighted_score_percent - a.weighted_score_percent ||
          a.rank - b.rank
        );
      case 'required_desc':
        return (
          (b.required_coverage_percent ?? -1) - (a.required_coverage_percent ?? -1) ||
          a.rank - b.rank
        );
      case 'preferred_desc':
        return (
          (b.preferred_coverage_percent ?? -1) - (a.preferred_coverage_percent ?? -1) ||
          a.rank - b.rank
        );
      case 'verified_desc':
        return b.verified_evidence_count - a.verified_evidence_count || a.rank - b.rank;
      case 'name_asc':
        return a.candidate_name.localeCompare(b.candidate_name);
      case 'rank':
      default:
        return (
          a.rank - b.rank ||
          a.candidate_name.localeCompare(b.candidate_name) ||
          a.source_filename.localeCompare(b.source_filename)
        );
    }
  });
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function buildComparisonCsv(
  job: JobInput,
  methodology: RankingMethodology,
  candidates: RankedCandidate[]
): string {
  const headerLines = [
    ['TraceCV Candidate Comparison Report'],
    ['Job Title', job.jobTitle],
    ['Job Description', job.jobDescription],
    ['Required Skills', job.requiredSkills.join('; ')],
    ['Preferred Skills', job.preferredSkills.join('; ')],
    ['Ranking Formula', methodology.formula_description],
    ['Effective Weights', `Required ${Math.round(methodology.effective_required_weight * 100)}% / Preferred ${Math.round(methodology.effective_preferred_weight * 100)}%`],
    ['Tie-Breaking Rules', methodology.tie_breaking_rules.join(' | ')],
    ['Notice', methodology.decision_support_notice],
    [],
    [
      'Rank',
      'Candidate Name',
      'Source File',
      'Weighted Evidence Match (%)',
      'Required Supported',
      'Required Total',
      'Required Coverage (%)',
      'Preferred Supported',
      'Preferred Total',
      'Preferred Coverage (%)',
      'Verified Required Evidence',
      'Verified Total Evidence',
      'Missing Evidence Count',
      'Relevant Experience',
      'Supported Required Skills',
      'Supported Preferred Skills',
      'No Evidence Requirements',
      'Rank Explanation',
    ],
  ];

  const rows = candidates.map((c) => [
    c.rank,
    c.candidate_name,
    c.source_filename,
    c.weighted_score_percent.toFixed(1),
    c.required_supported,
    c.required_total,
    c.required_coverage_percent !== null ? c.required_coverage_percent.toFixed(1) : 'N/A',
    c.preferred_supported,
    c.preferred_total,
    c.preferred_coverage_percent !== null ? c.preferred_coverage_percent.toFixed(1) : 'N/A',
    c.verified_required_evidence_count,
    c.verified_evidence_count,
    c.missing_evidence_count,
    c.relevant_experience_summary,
    c.report.evaluation.matched_required_skills.join('; '),
    c.report.evaluation.matched_preferred_skills.join('; '),
    c.report.evaluation.missing_evidence_requirements.join('; '),
    c.rank_explanation,
  ]);

  return [...headerLines, ...rows]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\n');
}

export function buildComparisonJsonPayload(
  job: JobInput,
  methodology: RankingMethodology,
  candidates: RankedCandidate[],
  failedSummaries: Array<{ filename: string; error_code: string | null; error_message: string | null }>
): Record<string, unknown> {
  return {
    export_type: 'tracecv_candidate_comparison',
    exported_at: new Date().toISOString(),
    job_summary: {
      job_title: job.jobTitle,
      job_description: job.jobDescription,
      required_skills: job.requiredSkills,
      preferred_skills: job.preferredSkills,
    },
    ranking_methodology: methodology,
    candidate_rankings: candidates.map((c) => ({
      rank: c.rank,
      is_top_ranked: c.is_top_ranked,
      is_exact_tie: c.is_exact_tie,
      candidate_name: c.candidate_name,
      source_filename: c.source_filename,
      weighted_score_percent: c.weighted_score_percent,
      required_coverage_percent: c.required_coverage_percent,
      required_supported: c.required_supported,
      required_total: c.required_total,
      preferred_coverage_percent: c.preferred_coverage_percent,
      preferred_supported: c.preferred_supported,
      preferred_total: c.preferred_total,
      verified_required_evidence_count: c.verified_required_evidence_count,
      verified_preferred_evidence_count: c.verified_preferred_evidence_count,
      verified_evidence_count: c.verified_evidence_count,
      missing_evidence_count: c.missing_evidence_count,
      relevant_experience_summary: c.relevant_experience_summary,
      tie_breaker_note: c.tie_breaker_note,
      rank_explanation: c.rank_explanation,
      verified_evidence_summary: c.report.evaluation.requirement_assessments
        .filter((r) => r.status === 'supported')
        .map((r) => ({
          requirement: r.requirement,
          tier: r.tier,
          source_section: r.source_section,
          evidence_quote: r.evidence_quote,
        })),
      missing_evidence_requirements: c.report.evaluation.missing_evidence_requirements,
    })),
    failed_candidates: failedSummaries,
    limitations_and_notice: [
      methodology.decision_support_notice,
      'Pydantic v2 validates JSON schema structure (types, required fields, enums, bounds) — it does not independently verify the factual truth of resume claims.',
      'Requirements marked "no_evidence" simply lack supporting text in the resume and must never be treated as proof that a candidate lacks the skill.',
    ],
  };
}
