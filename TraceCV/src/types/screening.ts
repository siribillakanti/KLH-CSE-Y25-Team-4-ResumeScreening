export type SkillTier = 'required' | 'preferred';
export type EvidenceStatus = 'supported' | 'no_evidence';
export type GenerationMode = 'json_schema' | 'json_mode_fallback' | 'json_mode';

export interface ContactInfo {
  email: string | null;
  phone: string | null;
  location: string | null;
  linkedin: string | null;
  github: string | null;
  portfolio: string | null;
}

export interface EducationItem {
  institution: string;
  degree: string;
  field_of_study: string | null;
  graduation_year: string | null;
  details: string | null;
}

export interface ExperienceItem {
  title: string;
  organization: string;
  duration: string | null;
  summary: string;
  evidence_quote: string | null;
}

export interface ProjectItem {
  name: string;
  description: string;
  technologies: string[];
  evidence_quote: string | null;
}

export interface ExtractedSkill {
  name: string;
  category: string;
  evidence_quote: string;
}

export interface RequirementEvidence {
  requirement: string;
  tier: SkillTier;
  status: EvidenceStatus;
  category: string;
  evidence_quote: string | null;
  source_section: string | null;
  explanation: string;
}

export interface RequirementCoverage {
  required_supported: number;
  required_total: number;
  required_coverage_percent: number | null;
  preferred_supported: number;
  preferred_total: number;
  preferred_coverage_percent: number | null;
  overall_supported: number;
  overall_total: number;
  overall_coverage_percent: number | null;
  formula_description: string;
}

export interface ValidationMeta {
  schema_name: string;
  pydantic_version: string;
  status: 'validated';
  generation_mode?: GenerationMode;
  generation_fallback_reason?: string | null;
  retry_count: number;
  model_name: string;
  prompt_strategy: string;
  few_shot_example_count: number;
  validation_note: string;
  inference_seconds?: number | null;
  prompt_eval_seconds?: number | null;
  generation_seconds?: number | null;
  prompt_tokens?: number | null;
  generated_tokens?: number | null;
  verbatim_quotes_verified?: number | null;
  verbatim_quotes_total?: number | null;
  verified_required_evidence_count?: number | null;
  verified_preferred_evidence_count?: number | null;
  non_verbatim_quote_locations?: string[];
}

export interface CandidateEvaluation {
  candidate_name: string;
  contact: ContactInfo;
  professional_summary: string | null;
  education: EducationItem[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  extracted_skills: ExtractedSkill[];
  matched_required_skills: string[];
  matched_preferred_skills: string[];
  missing_evidence_requirements: string[];
  requirement_assessments: RequirementEvidence[];
  evaluation_explanation: string;
  coverage: RequirementCoverage;
}

export interface ScreenResponse {
  evaluation_id: string;
  evaluated_at: string;
  job_title: string;
  source_filename: string;
  source_file_type: 'pdf' | 'docx';
  extracted_char_count: number;
  evaluation: CandidateEvaluation;
  validation: ValidationMeta;
  raw_validated_json: Record<string, unknown>;
  /** Present only for the clearly labeled client-side static demonstration preview. */
  is_static_sample?: boolean;
}

export interface ExtractResponse {
  filename: string;
  file_type: 'pdf' | 'docx';
  char_count: number;
  word_count: number;
  page_count: number | null;
  extracted_text: string;
  preview_truncated: boolean;
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  api_version: string;
  pydantic_version: string;
  configured_model: string;
  ollama_base_url: string;
  structured_output_enabled?: boolean;
  document_parsers?: Record<string, boolean>;
  max_upload_size_mb?: number;
  max_validation_retries?: number;
  ollama_timeout_seconds?: number | null;
  max_batch_resumes?: number;
  batch_concurrency?: number;
  ranking_required_weight?: number;
  ranking_preferred_weight?: number;
}

export interface OllamaStatusResponse {
  reachable: boolean;
  base_url: string;
  configured_model: string;
  model_available: boolean;
  installed_models: string[];
  error_message: string | null;
  recommended_action: string | null;
}

export interface FewShotExampleSummary {
  id: string;
  label: string;
  scenario: string;
  job_title: string;
  required_skills: string[];
  preferred_skills: string[];
  resume_excerpt: string;
  expected_json: Record<string, unknown>;
}

export interface MethodologyResponse {
  prompt_strategy: string;
  system_instructions: string;
  few_shot_examples: FewShotExampleSummary[];
  pydantic_schema: Record<string, unknown>;
  ollama_generation_schema?: Record<string, unknown>;
  structured_output_enabled?: boolean;
  generation_strategy?: string;
  coverage_formula: string;
  validation_disclaimer: string;
}

export interface JobInput {
  jobTitle: string;
  jobDescription: string;
  requiredSkills: string[];
  preferredSkills: string[];
}

export type AppView = 'screen' | 'report' | 'history' | 'methodology' | 'status';

export interface ScreeningErrorDetail {
  code: string;
  message: string;
  hint?: string;
  statusCode?: number;
  validationErrors?: Array<{ loc: string; msg: string; type: string }>;
}

export type HistorySortOption = 'newest' | 'oldest' | 'coverage_desc' | 'name_asc';
export type HistorySourceFilter = 'all' | 'live' | 'sample';

export interface RankingMethodology {
  required_weight: number;
  preferred_weight: number;
  effective_required_weight: number;
  effective_preferred_weight: number;
  formula_description: string;
  tie_breaking_rules: string[];
  decision_support_notice: string;
}

export interface RankedCandidate {
  rank: number;
  is_top_ranked: boolean;
  is_exact_tie: boolean;
  evaluation_id: string;
  candidate_name: string;
  source_filename: string;
  source_file_type: 'pdf' | 'docx';
  weighted_score_percent: number;
  required_supported: number;
  required_total: number;
  required_coverage_percent: number | null;
  preferred_supported: number;
  preferred_total: number;
  preferred_coverage_percent: number | null;
  overall_supported: number;
  overall_total: number;
  overall_coverage_percent: number | null;
  verified_required_evidence_count: number;
  verified_preferred_evidence_count: number;
  verified_evidence_count: number;
  missing_evidence_count: number;
  experience_count: number;
  relevant_experience_summary: string;
  tie_breaker_note: string | null;
  rank_explanation: string;
  inference_seconds: number | null;
  report: ScreenResponse;
}

export interface RankResponse {
  ranked_candidates: RankedCandidate[];
  methodology: RankingMethodology;
  total_candidates: number;
}

export interface BatchCandidateOutcome {
  index: number;
  filename: string;
  status: 'completed' | 'failed';
  elapsed_seconds: number;
  is_duplicate: boolean;
  error_code: string | null;
  error_message: string | null;
  error_hint: string | null;
  validation_errors?: Array<{ loc: string; msg: string; type: string }> | null;
  report: ScreenResponse | null;
}

export interface BatchScreenResponse {
  batch_id: string;
  completed_at: string;
  job_title: string;
  total_submitted: number;
  completed_count: number;
  failed_count: number;
  duplicate_warnings: string[];
  concurrency_used: number;
  total_elapsed_seconds: number;
  outcomes: BatchCandidateOutcome[];
  ranked_candidates: RankedCandidate[];
  methodology: RankingMethodology;
  decision_support_notice: string;
}

export type CandidateTaskStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface CandidateTaskItem {
  id: string;
  file: File;
  filename: string;
  status: CandidateTaskStatus;
  isDuplicate: boolean;
  elapsedSeconds: number | null;
  error: ScreeningErrorDetail | null;
  report: ScreenResponse | null;
}

export type ComparisonSortOption =
  | 'rank'
  | 'weighted_desc'
  | 'required_desc'
  | 'preferred_desc'
  | 'verified_desc'
  | 'name_asc';

export type ExperienceFilterOption = 'all' | 'with_experience' | 'no_experience';

export interface BatchRankingWeights {
  requiredWeight: number;
  preferredWeight: number;
}
