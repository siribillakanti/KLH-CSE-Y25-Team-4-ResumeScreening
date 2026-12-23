import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildComparisonCsv,
  buildComparisonJsonPayload,
  computeChartDatasets,
  filterAndSortHistory,
  filterAndSortRankedCandidates,
  formatFileSize,
  formatGenerationModeLabel,
  getFileExtension,
  inspectBatchFiles,
  MAX_FILE_SIZE_BYTES,
  parseSkillsDraft,
  validateJobInput,
  validateResumeFile,
} from '../../src/utils/validation.ts';
import type {
  CandidateEvaluation,
  RankedCandidate,
  RankingMethodology,
  ScreenResponse,
} from '../../src/types/screening.ts';

function makeEvaluation(overrides: Partial<CandidateEvaluation> = {}): CandidateEvaluation {
  return {
    candidate_name: 'Riya Patel',
    contact: {
      email: 'riya@example.com',
      phone: null,
      location: 'Austin, TX',
      linkedin: null,
      github: null,
      portfolio: null,
    },
    professional_summary: 'Backend engineer focused on Python APIs.',
    education: [],
    experience: [],
    projects: [],
    extracted_skills: [
      { name: 'Python', category: 'Languages', evidence_quote: 'Built Python services.' },
      { name: 'SQL', category: 'Databases', evidence_quote: 'Optimized SQL queries.' },
      { name: 'FastAPI', category: 'Frameworks', evidence_quote: 'Maintained FastAPI APIs.' },
      { name: 'TypeScript', category: 'Languages', evidence_quote: 'Wrote TypeScript tools.' },
    ],
    matched_required_skills: ['Python', 'SQL'],
    matched_preferred_skills: ['FastAPI'],
    missing_evidence_requirements: ['Kubernetes'],
    requirement_assessments: [],
    evaluation_explanation: 'Resume supports three of four listed requirements.',
    coverage: {
      required_supported: 2,
      required_total: 2,
      required_coverage_percent: 100,
      preferred_supported: 1,
      preferred_total: 2,
      preferred_coverage_percent: 50,
      overall_supported: 3,
      overall_total: 4,
      overall_coverage_percent: 75,
      formula_description: '(3 / 4) * 100',
    },
    ...overrides,
  };
}

function makeHistoryItem(
  id: string,
  name: string,
  jobTitle: string,
  evaluatedAt: string,
  coveragePercent: number | null,
  isSample = false
): ScreenResponse {
  return {
    evaluation_id: id,
    evaluated_at: evaluatedAt,
    job_title: jobTitle,
    source_filename: `${id}.pdf`,
    source_file_type: 'pdf',
    extracted_char_count: 1200,
    is_static_sample: isSample,
    evaluation: makeEvaluation({
      candidate_name: name,
      coverage: {
        required_supported: 1,
        required_total: 2,
        required_coverage_percent: 50,
        preferred_supported: 0,
        preferred_total: 0,
        preferred_coverage_percent: null,
        overall_supported: 1,
        overall_total: 2,
        overall_coverage_percent: coveragePercent,
        formula_description: '(1 / 2) * 100',
      },
    }),
    validation: {
      schema_name: 'LLMEvaluationPayload',
      pydantic_version: '2.9.0',
      status: 'validated',
      generation_mode: 'json_schema',
      retry_count: 0,
      model_name: 'qwen2.5:3b',
      prompt_strategy: 'few-shot-v1',
      few_shot_example_count: 2,
      validation_note: 'Schema validated only.',
    },
    raw_validated_json: {},
  };
}

describe('formatFileSize & getFileExtension', () => {
  it('formats bytes, KB, and MB accurately', () => {
    assert.equal(formatFileSize(512), '512 B');
    assert.equal(formatFileSize(2048), '2.0 KB');
    assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
  });

  it('extracts lowercase file extension or empty string', () => {
    assert.equal(getFileExtension('Resume.PDF'), '.pdf');
    assert.equal(getFileExtension('archive.tar.docx'), '.docx');
    assert.equal(getFileExtension('README'), '');
  });
});

describe('validateResumeFile', () => {
  it('accepts valid PDF and DOCX files within 10 MB', () => {
    assert.equal(validateResumeFile({ name: 'resume.pdf', size: 1024 }), null);
    assert.equal(validateResumeFile({ name: 'cv.DOCX', size: 4096 }), null);
  });

  it('rejects missing, empty, unsupported, and oversized files', () => {
    assert.match(validateResumeFile(null) ?? '', /Upload a PDF or DOCX/);
    assert.match(validateResumeFile({ name: 'notes.txt', size: 500 }) ?? '', /Unsupported file format/);
    assert.match(validateResumeFile({ name: 'blank.pdf', size: 0 }) ?? '', /empty/);
    assert.match(
      validateResumeFile({ name: 'huge.pdf', size: MAX_FILE_SIZE_BYTES + 1 }) ?? '',
      /10 MB limit/
    );
  });
});

describe('parseSkillsDraft', () => {
  it('splits on commas, semicolons, and newlines while deduplicating case-insensitively', () => {
    const result = parseSkillsDraft(['Python', 'SQL'], 'python, FastAPI; Docker\nsql\n');
    assert.deepEqual(result, ['Python', 'SQL', 'FastAPI', 'Docker']);
  });

  it('returns the original array reference when input is blank', () => {
    const existing = ['Python'];
    assert.equal(parseSkillsDraft(existing, '  , ; \n '), existing);
  });
});

describe('validateJobInput', () => {
  it('validates title, description length, and at least one skill', () => {
    assert.equal(
      validateJobInput({
        jobTitle: 'Backend Engineer',
        jobDescription: 'Build and maintain Python APIs and PostgreSQL services.',
        requiredSkills: ['Python'],
        preferredSkills: [],
      }),
      null
    );
    assert.match(
      validateJobInput({
        jobTitle: '  ',
        jobDescription: 'Build and maintain Python APIs and PostgreSQL services.',
        requiredSkills: ['Python'],
        preferredSkills: [],
      }) ?? '',
      /job title/
    );
    assert.match(
      validateJobInput({
        jobTitle: 'Backend Engineer',
        jobDescription: 'Too short',
        requiredSkills: ['Python'],
        preferredSkills: [],
      }) ?? '',
      /at least 20 characters/
    );
    assert.match(
      validateJobInput({
        jobTitle: 'Backend Engineer',
        jobDescription: 'Build and maintain Python APIs and PostgreSQL services.',
        requiredSkills: [],
        preferredSkills: [],
      }) ?? '',
      /at least one required or preferred skill/
    );
  });
});

describe('computeChartDatasets', () => {
  it('computes all 4 Recharts datasets from validated evaluation data', () => {
    const datasets = computeChartDatasets(makeEvaluation());

    assert.deepEqual(datasets.coverageDonut, [
      { name: 'Supported by Evidence', value: 3, color: '#15803D' },
      { name: 'No Evidence Found', value: 1, color: '#D97706' },
    ]);
    assert.deepEqual(datasets.tierComparison, [
      { tier: 'Required', supported: 2, noEvidence: 0 },
      { tier: 'Preferred', supported: 1, noEvidence: 1 },
    ]);
    assert.deepEqual(datasets.evidenceDistribution, [
      { label: 'Supported (Req)', count: 2, color: '#15803D' },
      { label: 'Supported (Pref)', count: 1, color: '#0369A1' },
      { label: 'No Evidence', count: 1, color: '#D97706' },
    ]);
    assert.equal(datasets.skillBreakdown[0].category, 'Languages');
    assert.equal(datasets.skillBreakdown[0].count, 2);
  });
});

describe('filterAndSortHistory', () => {
  const items = [
    makeHistoryItem('a', 'Zara Khan', 'ML Engineer', '2026-02-01T10:00:00Z', 80, false),
    makeHistoryItem('b', 'Amit Nair', 'Data Engineer', '2026-02-03T10:00:00Z', 40, false),
    makeHistoryItem('c', 'Sample Candidate', 'Backend Engineer', '2026-02-02T10:00:00Z', 95, true),
  ];

  it('filters by source, minimum coverage, and search query', () => {
    assert.deepEqual(
      filterAndSortHistory(items, {
        query: '',
        sourceFilter: 'live',
        minCoverage: 0,
        sortBy: 'newest',
      }).map((i) => i.evaluation_id),
      ['b', 'a']
    );

    assert.deepEqual(
      filterAndSortHistory(items, {
        query: '',
        sourceFilter: 'sample',
        minCoverage: 0,
        sortBy: 'newest',
      }).map((i) => i.evaluation_id),
      ['c']
    );

    assert.deepEqual(
      filterAndSortHistory(items, {
        query: 'engineer',
        sourceFilter: 'all',
        minCoverage: 70,
        sortBy: 'coverage_desc',
      }).map((i) => i.evaluation_id),
      ['c', 'a']
    );
  });

  it('sorts by oldest and candidate name A-Z', () => {
    assert.deepEqual(
      filterAndSortHistory(items, {
        query: '',
        sourceFilter: 'all',
        minCoverage: 0,
        sortBy: 'oldest',
      }).map((i) => i.evaluation_id),
      ['a', 'c', 'b']
    );

    assert.deepEqual(
      filterAndSortHistory(items, {
        query: '',
        sourceFilter: 'all',
        minCoverage: 0,
        sortBy: 'name_asc',
      }).map((i) => i.evaluation_id),
      ['b', 'c', 'a']
    );
  });
});

describe('formatGenerationModeLabel', () => {
  it('returns clear user-facing labels for every mode', () => {
    assert.equal(formatGenerationModeLabel('json_schema'), 'JSON Schema constrained');
    assert.equal(formatGenerationModeLabel('json_mode_fallback'), 'JSON mode fallback');
    assert.equal(formatGenerationModeLabel('json_mode'), 'JSON mode');
    assert.equal(formatGenerationModeLabel(undefined), 'Not recorded');
  });
});

describe('inspectBatchFiles', () => {
  it('detects invalid files, duplicates, and batch limit cleanly', () => {
    const res = inspectBatchFiles(
      [
        { name: 'alice.pdf', size: 1024 },
        { name: 'notes.txt', size: 512 },
        { name: 'Alice.PDF', size: 1024 },
      ],
      2
    );
    assert.equal(res.validCount, 2);
    assert.equal(res.invalidCount, 1);
    assert.equal(res.duplicateWarnings.length, 1);
    assert.equal(res.items[1].error !== null, true);
    assert.equal(res.items[2].isDuplicate, true);
    assert.equal(res.exceedsLimit, true);
  });
});

describe('comparison dashboard filters, sorting & exports', () => {
  const methodology: RankingMethodology = {
    required_weight: 0.7,
    preferred_weight: 0.3,
    effective_required_weight: 0.7,
    effective_preferred_weight: 0.3,
    formula_description: '(70% × Required Coverage) + (30% × Preferred Coverage)',
    tie_breaking_rules: ['1. Higher required coverage', '2. Higher preferred coverage'],
    decision_support_notice: 'Decision-support only — not a hiring decision.',
  };

  function makeRanked(
    id: string,
    rank: number,
    name: string,
    weighted: number,
    reqPct: number,
    prefPct: number,
    verified: number,
    expCount: number
  ): RankedCandidate {
    return {
      rank,
      is_top_ranked: rank === 1,
      is_exact_tie: false,
      evaluation_id: id,
      candidate_name: name,
      source_filename: `${id}.pdf`,
      source_file_type: 'pdf',
      weighted_score_percent: weighted,
      required_supported: 1,
      required_total: 2,
      required_coverage_percent: reqPct,
      preferred_supported: 1,
      preferred_total: 2,
      preferred_coverage_percent: prefPct,
      overall_supported: 2,
      overall_total: 4,
      overall_coverage_percent: (reqPct + prefPct) / 2,
      verified_required_evidence_count: verified,
      verified_preferred_evidence_count: 0,
      verified_evidence_count: verified,
      missing_evidence_count: 2,
      experience_count: expCount,
      relevant_experience_summary: expCount > 0 ? 'Backend Intern' : 'No formal work experience listed',
      tie_breaker_note: null,
      rank_explanation: `Weighted score ${weighted}%.`,
      inference_seconds: 12.4,
      report: makeHistoryItem(id, name, 'Backend Engineer', '2026-12-23T00:00:00Z', weighted),
    };
  }

  const rankedList = [
    makeRanked('a', 1, 'Zara Khan', 85, 100, 50, 3, 2),
    makeRanked('b', 2, 'Amit Student', 55, 50, 66.7, 1, 0),
  ];

  it('filters by minScore, experience, and sorts by multiple columns', () => {
    assert.deepEqual(
      filterAndSortRankedCandidates(rankedList, {
        query: '',
        minScore: 70,
        experienceFilter: 'all',
        sortBy: 'rank',
      }).map((c) => c.evaluation_id),
      ['a']
    );

    assert.deepEqual(
      filterAndSortRankedCandidates(rankedList, {
        query: '',
        minScore: 0,
        experienceFilter: 'no_experience',
        sortBy: 'rank',
      }).map((c) => c.evaluation_id),
      ['b']
    );

    assert.deepEqual(
      filterAndSortRankedCandidates(rankedList, {
        query: '',
        minScore: 0,
        experienceFilter: 'all',
        sortBy: 'name_asc',
      }).map((c) => c.candidate_name),
      ['Amit Student', 'Zara Khan']
    );
  });

  it('generates structured CSV and JSON comparison exports', () => {
    const job = {
      jobTitle: 'Backend Engineer',
      jobDescription: 'Build Python APIs, SQL databases, and Docker services.',
      requiredSkills: ['Python', 'SQL'],
      preferredSkills: ['Docker'],
    };

    const csv = buildComparisonCsv(job, methodology, rankedList);
    assert.match(csv, /TraceCV Candidate Comparison Report/);
    assert.match(csv, /Zara Khan/);
    assert.match(csv, /Decision-support only/);
    assert.match(csv, /85\.0/);

    const jsonExport = buildComparisonJsonPayload(job, methodology, rankedList, [
      { filename: 'bad.txt', error_code: 'UNSUPPORTED_FILE_TYPE', error_message: 'Bad type' },
    ]);
    assert.equal(jsonExport.export_type, 'tracecv_candidate_comparison');
    assert.equal((jsonExport.candidate_rankings as unknown[]).length, 2);
    assert.equal((jsonExport.failed_candidates as unknown[]).length, 1);
  });
});
