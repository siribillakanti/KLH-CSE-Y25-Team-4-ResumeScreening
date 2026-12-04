/**
 * Core domain types and API contracts for:
 * "Resume Screening using Few-Shot Prompting and Pydantic Validation"
 *
 * These TypeScript interfaces mirror the planned Python Pydantic v2 schemas
 * served by the FastAPI backend.
 */

export type AcceptedResumeMimeType =
  | 'application/pdf'
  | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export interface ResumeFileMetadata {
  fileName: string;
  fileSizeBytes: number;
  fileType: 'PDF' | 'DOCX';
  mimeType: string;
  uploadedAt?: string;
  pageCount?: number;
  extractedCharCount?: number;
}

export interface ResumeUploadPayload {
  file: File;
  jobDescription: JobDescriptionInput;
  promptStrategy?: PromptStrategy;
}

export interface JobDescriptionInput {
  jobTitle: string;
  department?: string;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
}

export type PromptStrategy = 'few-shot' | 'zero-shot';

export interface CandidateInfo {
  fullName: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  linkedinUrl?: string | null;
  githubOrPortfolioUrl?: string | null;
  currentRoleOrStatus: string;
}

export interface EducationEntry {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  graduationPeriod: string;
  gpaOrGrade?: string | null;
}

export interface ExperienceEntry {
  roleTitle: string;
  organization: string;
  duration: string;
  highlights: string[];
}

export interface ResumeEvidence {
  quote: string;
  resumeSection: string;
  relevanceNote: string;
}

export type RequirementCategory = 'required' | 'preferred';

export interface MatchedRequirement {
  id: string;
  requirement: string;
  category: RequirementCategory;
  matchStrength: 'strong' | 'partial';
  evidence: ResumeEvidence[];
}

/**
 * Distinguishes between:
 * - 'missing_evidence': Requirement not mentioned or substantiated in the resume text.
 * - 'confirmed_lack': Resume explicitly provides information showing the candidate does not meet the requirement.
 */
export type GapClassification = 'missing_evidence' | 'confirmed_lack';

export interface MissingRequirement {
  id: string;
  requirement: string;
  category: RequirementCategory;
  classification: GapClassification;
  rationale: string;
  contradictingExcerpt?: string | null;
}

export type ValidationOutcome = 'passed' | 'passed_after_retry' | 'failed';

export interface ValidationCheckItem {
  field: string;
  rule: string;
  passed: boolean;
  detail?: string;
}

export interface PydanticValidationStatus {
  status: ValidationOutcome;
  schemaName: string;
  schemaVersion: string;
  validatedAt: string;
  retryCount: number;
  checks: ValidationCheckItem[];
  errorMessages: string[];
}

export interface CandidateEvaluation {
  evaluationId: string;
  isDemonstrationData?: boolean;
  promptStrategy: PromptStrategy;
  modelName: string;
  evaluatedAt: string;
  resumeFile: ResumeFileMetadata;
  jobTitle: string;
  candidate: CandidateInfo;
  education: EducationEntry[];
  experience: ExperienceEntry[];
  extractedSkills: string[];
  matchedRequirements: MatchedRequirement[];
  missingRequirements: MissingRequirement[];
  preliminaryScore: number;
  scoreBreakdown: {
    requiredCoverage: number;
    preferredCoverage: number;
    experienceRelevance: number;
  };
  evaluationExplanation: string;
  validation: PydanticValidationStatus;
}

export interface ApiHealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  pydanticVersion?: string;
  llmProviderConfigured?: boolean;
}

export interface ExperimentRunSummary {
  runId: string;
  experimentType: 'zero_shot_vs_few_shot' | 'schema_validation' | 'consistency_test';
  createdAt: string;
  sampleSize: number;
  promptStrategy: PromptStrategy;
  schemaPassRate: number | null;
  meanScoreVariance: number | null;
  notes?: string;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  statusCode?: number;
  endpoint: string;
}
