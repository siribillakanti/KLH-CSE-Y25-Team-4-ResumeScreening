import { useMemo, useRef, useState } from 'react';
import type { DragEvent, FormEvent, KeyboardEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Eye,
  FileText,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BatchRankingWeights,
  ExtractResponse,
  JobInput,
} from '../types/screening';
import { ApiRequestError, extractResumeText } from '../services/api';
import { SAMPLE_JOB_INPUT } from '../data/sampleData';
import {
  DEFAULT_MAX_BATCH_RESUMES,
  formatFileSize,
  getFileExtension,
  inspectBatchFiles,
  parseSkillsDraft,
  validateJobInput,
} from '../utils/validation';

interface ScreeningComposerProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  jobInput: JobInput;
  onJobInputChange: (next: JobInput) => void;
  weights: BatchRankingWeights;
  onWeightsChange: (next: BatchRankingWeights) => void;
  maxBatchResumes?: number;
  onAnalyse: (effectiveJobInput?: JobInput, validFiles?: File[]) => void;
  isAnalysing: boolean;
  onResetForm: () => void;
}

export function ScreeningComposer({
  files,
  onFilesChange,
  jobInput,
  onJobInputChange,
  weights,
  onWeightsChange,
  maxBatchResumes = DEFAULT_MAX_BATCH_RESUMES,
  onAnalyse,
  isAnalysing,
  onResetForm,
}: ScreeningComposerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [requiredDraft, setRequiredDraft] = useState('');
  const [preferredDraft, setPreferredDraft] = useState('');

  const [previewFileKey, setPreviewFileKey] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractResult, setExtractResult] = useState<ExtractResponse | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);

  const inspection = useMemo(
    () => inspectBatchFiles(files, maxBatchResumes),
    [files, maxBatchResumes]
  );

  const appendFiles = (incoming: File[]) => {
    setFileError(null);
    setFormError(null);
    if (incoming.length === 0) return;

    const combined = [...files, ...incoming];
    if (combined.length > maxBatchResumes) {
      setFileError(
        `Maximum of ${maxBatchResumes} resumes per batch. Extra files beyond ${maxBatchResumes} were not added.`
      );
      onFilesChange(combined.slice(0, maxBatchResumes));
      return;
    }
    onFilesChange(combined);
  };

  const removeFileAt = (index: number) => {
    const removedKey = inspection.items[index]?.key;
    if (removedKey && removedKey === previewFileKey) {
      setPreviewFileKey(null);
      setExtractResult(null);
      setExtractError(null);
    }
    setFileError(null);
    setFormError(null);
    onFilesChange(files.filter((_, i) => i !== index));
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isAnalysing) return;
    const dropped = Array.from(e.dataTransfer.files ?? []);
    appendFiles(dropped);
  };

  const handlePreviewExtraction = async (file: File, key: string) => {
    if (isExtracting) return;
    setPreviewFileKey(key);
    setIsExtracting(true);
    setExtractError(null);
    setExtractResult(null);
    try {
      const res = await extractResumeText(file);
      setExtractResult(res);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        const msg = err.detail.hint
          ? `${err.detail.message} ${err.detail.hint}`
          : err.detail.message;
        setExtractError(msg);
      } else {
        setExtractError(
          err instanceof Error ? err.message : 'Unable to extract resume text from the backend.'
        );
      }
    } finally {
      setIsExtracting(false);
    }
  };

  const addSkill = (tier: 'required' | 'preferred', raw: string) => {
    const key = tier === 'required' ? 'requiredSkills' : 'preferredSkills';
    const next = parseSkillsDraft(jobInput[key], raw);
    if (next !== jobInput[key]) {
      onJobInputChange({ ...jobInput, [key]: next });
    }
    if (tier === 'required') setRequiredDraft('');
    else setPreferredDraft('');
    setFormError(null);
  };

  const removeSkill = (tier: 'required' | 'preferred', skillToRemove: string) => {
    const key = tier === 'required' ? 'requiredSkills' : 'preferredSkills';
    onJobInputChange({
      ...jobInput,
      [key]: jobInput[key].filter((s) => s !== skillToRemove),
    });
  };

  const handleSkillKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    tier: 'required' | 'preferred',
    draft: string
  ) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addSkill(tier, draft);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isAnalysing) return;
    setFormError(null);

    if (files.length === 0) {
      setFormError('Upload at least one PDF or DOCX resume before starting evaluation.');
      return;
    }

    const validFiles = files.filter((_, i) => !inspection.items[i]?.error);
    if (validFiles.length === 0) {
      setFormError(
        'None of the uploaded files passed validation. Remove invalid files or upload valid PDF/DOCX resumes.'
      );
      return;
    }

    if (inspection.exceedsLimit) {
      setFormError(`Please keep the batch at or below ${maxBatchResumes} resumes.`);
      return;
    }

    const nextRequired = requiredDraft.trim()
      ? parseSkillsDraft(jobInput.requiredSkills, requiredDraft)
      : jobInput.requiredSkills;
    const nextPreferred = preferredDraft.trim()
      ? parseSkillsDraft(jobInput.preferredSkills, preferredDraft)
      : jobInput.preferredSkills;

    const effectiveJobInput: JobInput = {
      ...jobInput,
      requiredSkills: nextRequired,
      preferredSkills: nextPreferred,
    };

    if (
      nextRequired !== jobInput.requiredSkills ||
      nextPreferred !== jobInput.preferredSkills
    ) {
      onJobInputChange(effectiveJobInput);
      setRequiredDraft('');
      setPreferredDraft('');
    }

    const jobValidationError = validateJobInput(effectiveJobInput);
    if (jobValidationError) {
      setFormError(jobValidationError);
      return;
    }

    onAnalyse(effectiveJobInput, validFiles);
  };

  const handleLoadSampleJob = () => {
    setFormError(null);
    onJobInputChange({
      jobTitle: SAMPLE_JOB_INPUT.jobTitle,
      jobDescription: SAMPLE_JOB_INPUT.jobDescription,
      requiredSkills: [...SAMPLE_JOB_INPUT.requiredSkills],
      preferredSkills: [...SAMPLE_JOB_INPUT.preferredSkills],
    });
  };

  const handleReset = () => {
    setFileError(null);
    setFormError(null);
    setRequiredDraft('');
    setPreferredDraft('');
    setPreviewFileKey(null);
    setExtractResult(null);
    setExtractError(null);
    onResetForm();
  };

  const reqWeightPct = Math.round(weights.requiredWeight * 100);
  const prefWeightPct = Math.round(weights.preferredWeight * 100);
  const isMultiMode = inspection.validCount > 1;

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-6 no-print"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">Screening Configuration</h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Upload one or multiple PDF/DOCX resumes and define shared role requirements.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLoadSampleJob}
          disabled={isAnalysing}
          className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          Fill sample job
        </button>
      </div>

      {/* Section 1: Multi-Resume Upload */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-sm font-medium text-[#0F172A]">
            <span className="font-mono text-xs text-[#64748B] mr-1.5">1.</span>
            Candidate Resume{files.length === 1 ? '' : 's'}
          </label>
          <span className="text-xs text-[#64748B] tabular-nums">
            PDF or DOCX · Max 10 MB each · {files.length}/{maxBatchResumes}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          aria-label="Upload one or more PDF or DOCX resumes"
          onChange={(e) => {
            const chosen = Array.from(e.target.files ?? []);
            appendFiles(chosen);
            e.target.value = '';
          }}
        />

        <div
          role="button"
          tabIndex={0}
          onClick={() => !isAnalysing && fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (!isAnalysing && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isAnalysing) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors cursor-pointer ${
            isDragging
              ? 'border-[#1E40AF] bg-[#EFF6FF]'
              : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#1E40AF]/60 hover:bg-[#F1F5F9]'
          } ${isAnalysing ? 'pointer-events-none opacity-60' : ''}`}
        >
          <Upload className="h-5 w-5 text-[#475569]" strokeWidth={1.75} />
          <p className="mt-2 text-sm font-medium text-[#0F172A]">
            {files.length === 0
              ? 'Drop one or more resumes here or click to browse'
              : 'Drop additional resumes or click to add more'}
          </p>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Each resume is extracted and evaluated independently on your local FastAPI server
          </p>
        </div>

        {/* Uploaded file list */}
        {files.length > 0 ? (
          <div className="space-y-2">
            <ul className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
              {inspection.items.map((item, idx) => {
                const fileObj = files[idx];
                const hasErr = Boolean(item.error);
                const isPreviewOpen = previewFileKey === item.key;

                return (
                  <li key={item.key} className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <FileText
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            hasErr ? 'text-[#B91C1C]' : 'text-[#1E40AF]'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#0F172A]" title={fileObj.name}>
                            {fileObj.name}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B] tabular-nums">
                            <span>
                              {(getFileExtension(fileObj.name).replace('.', '') || 'FILE').toUpperCase()}
                              {' · '}
                              {formatFileSize(fileObj.size)}
                            </span>
                            {item.isDuplicate ? (
                              <span className="inline-flex items-center gap-1 rounded bg-[#FFFBEB] px-1.5 py-0.5 text-[11px] font-medium text-[#B45309] border border-[#FDE68A]">
                                <AlertTriangle className="h-3 w-3" />
                                Duplicate
                              </span>
                            ) : null}
                          </div>
                          {item.error ? (
                            <p className="mt-1 text-xs text-[#B91C1C]" role="alert">
                              {item.error}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!hasErr ? (
                          <button
                            type="button"
                            onClick={() => void handlePreviewExtraction(fileObj, item.key)}
                            disabled={isExtracting || isAnalysing}
                            title="Preview extracted text"
                            aria-label={`Preview extracted text for ${fileObj.name}`}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[#1E40AF] hover:bg-[#EFF6FF] disabled:opacity-50 cursor-pointer"
                          >
                            {isExtracting && isPreviewOpen ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                            <span className="hidden sm:inline">Preview</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => removeFileAt(idx)}
                          disabled={isAnalysing}
                          aria-label={`Remove ${fileObj.name}`}
                          className="rounded p-1 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#B91C1C] cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {isPreviewOpen && (extractResult || extractError) ? (
                      <div className="rounded-md border border-[#E2E8F0] bg-white p-3">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-medium text-[#475569]">
                            {extractError
                              ? 'Extraction Error'
                              : `Extracted Text Preview (${extractResult?.word_count} words${
                                  extractResult?.page_count ? ` · ${extractResult.page_count} pages` : ''
                                })`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewFileKey(null);
                              setExtractResult(null);
                              setExtractError(null);
                            }}
                            aria-label="Close extracted text preview"
                            className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {extractError ? (
                          <p className="text-xs text-[#B91C1C]">{extractError}</p>
                        ) : (
                          <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#334155]">
                            {extractResult?.extracted_text}
                          </pre>
                        )}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            {inspection.duplicateWarnings.length > 0 ? (
              <p className="flex items-start gap-1.5 text-xs text-[#92400E]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {inspection.duplicateWarnings.length} duplicate file warning
                  {inspection.duplicateWarnings.length === 1 ? '' : 's'} detected. You may remove duplicates before screening.
                </span>
              </p>
            ) : null}

            {inspection.invalidCount > 0 && inspection.validCount > 0 ? (
              <p className="flex items-start gap-1.5 text-xs text-[#475569]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                <span>
                  {inspection.invalidCount} invalid file
                  {inspection.invalidCount === 1 ? '' : 's'} will be skipped; {inspection.validCount} valid resume
                  {inspection.validCount === 1 ? '' : 's'} will be evaluated.
                </span>
              </p>
            ) : null}
          </div>
        ) : null}

        {fileError ? (
          <p className="flex items-start gap-1.5 text-xs text-[#B91C1C]" role="alert">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{fileError}</span>
          </p>
        ) : null}
      </div>

      {/* Section 2: Role Details */}
      <div className="space-y-4 border-t border-[#E2E8F0] pt-5">
        <div className="space-y-1.5">
          <label htmlFor="job-title" className="block text-sm font-medium text-[#0F172A]">
            <span className="font-mono text-xs text-[#64748B] mr-1.5">2.</span>
            Job Title
          </label>
          <input
            id="job-title"
            type="text"
            value={jobInput.jobTitle}
            disabled={isAnalysing}
            onChange={(e) => {
              setFormError(null);
              onJobInputChange({ ...jobInput, jobTitle: e.target.value });
            }}
            placeholder="e.g., Junior Machine Learning Engineer"
            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E40AF] focus:outline-none disabled:bg-[#F8FAFC] disabled:opacity-70"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="job-description" className="block text-sm font-medium text-[#0F172A]">
              Job Description
            </label>
            <span className="text-xs text-[#64748B] tabular-nums">
              {jobInput.jobDescription.length} chars
            </span>
          </div>
          <textarea
            id="job-description"
            rows={5}
            value={jobInput.jobDescription}
            disabled={isAnalysing}
            onChange={(e) => {
              setFormError(null);
              onJobInputChange({ ...jobInput, jobDescription: e.target.value });
            }}
            placeholder="Paste the responsibilities, technical context, and role expectations..."
            className="w-full resize-y rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm leading-relaxed text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E40AF] focus:outline-none disabled:bg-[#F8FAFC] disabled:opacity-70"
          />
        </div>
      </div>

      {/* Section 3: Skills */}
      <div className="space-y-4 border-t border-[#E2E8F0] pt-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="required-skill-input" className="text-sm font-medium text-[#0F172A]">
              <span className="font-mono text-xs text-[#64748B] mr-1.5">3.</span>
              Required Skills
            </label>
            <span className="text-xs text-[#64748B] tabular-nums">
              {jobInput.requiredSkills.length} added
            </span>
          </div>
          <div className="flex gap-2">
            <input
              id="required-skill-input"
              type="text"
              value={requiredDraft}
              disabled={isAnalysing}
              onChange={(e) => setRequiredDraft(e.target.value)}
              onKeyDown={(e) => handleSkillKeyDown(e, 'required', requiredDraft)}
              placeholder="Add skill (press Enter or comma-separate)"
              className="min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E40AF] focus:outline-none disabled:bg-[#F8FAFC] disabled:opacity-70"
            />
            <button
              type="button"
              disabled={isAnalysing}
              onClick={() => addSkill('required', requiredDraft)}
              aria-label="Add required skill"
              className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          {jobInput.requiredSkills.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5 pt-0.5" aria-label="Required skills list">
              {jobInput.requiredSkills.map((skill) => (
                <li key={skill}>
                  <button
                    type="button"
                    onClick={() => removeSkill('required', skill)}
                    title={`Remove ${skill}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors cursor-pointer"
                  >
                    <span>{skill}</span>
                    <X className="h-3 w-3 opacity-60" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#64748B]">No required skills added yet.</p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="preferred-skill-input" className="text-sm font-medium text-[#0F172A]">
              Preferred Skills
            </label>
            <span className="text-xs text-[#64748B] tabular-nums">
              {jobInput.preferredSkills.length} added
            </span>
          </div>
          <div className="flex gap-2">
            <input
              id="preferred-skill-input"
              type="text"
              value={preferredDraft}
              disabled={isAnalysing}
              onChange={(e) => setPreferredDraft(e.target.value)}
              onKeyDown={(e) => handleSkillKeyDown(e, 'preferred', preferredDraft)}
              placeholder="Add optional skill"
              className="min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E40AF] focus:outline-none disabled:bg-[#F8FAFC] disabled:opacity-70"
            />
            <button
              type="button"
              disabled={isAnalysing}
              onClick={() => addSkill('preferred', preferredDraft)}
              aria-label="Add preferred skill"
              className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          {jobInput.preferredSkills.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5 pt-0.5" aria-label="Preferred skills list">
              {jobInput.preferredSkills.map((skill) => (
                <li key={skill}>
                  <button
                    type="button"
                    onClick={() => removeSkill('preferred', skill)}
                    title={`Remove ${skill}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs text-[#475569] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors cursor-pointer"
                  >
                    <span>{skill}</span>
                    <X className="h-3 w-3 opacity-60" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#64748B]">Optional — add preferred qualifications if applicable.</p>
          )}
        </div>
      </div>

      {/* Section 4: Ranking Weights (shown when screening 2+ valid resumes) */}
      {isMultiMode ? (
        <div className="space-y-2 border-t border-[#E2E8F0] pt-5">
          <div className="flex items-center justify-between">
            <label htmlFor="composer-weight-slider" className="text-sm font-medium text-[#0F172A]">
              <span className="font-mono text-xs text-[#64748B] mr-1.5">4.</span>
              Ranking Weights
            </label>
            <span className="font-mono text-xs text-[#1E40AF] tabular-nums">
              {reqWeightPct}% Required / {prefWeightPct}% Preferred
            </span>
          </div>
          <input
            id="composer-weight-slider"
            type="range"
            min={0}
            max={100}
            step={5}
            value={reqWeightPct}
            disabled={isAnalysing}
            onChange={(e) => {
              const r = Number(e.target.value);
              onWeightsChange({ requiredWeight: r / 100, preferredWeight: (100 - r) / 100 });
            }}
            className="w-full accent-[#1E40AF] cursor-pointer disabled:opacity-50"
          />
          <p className="text-[11px] text-[#64748B]">
            Deterministic formula applied after validation. Ties break by higher required %, preferred %, then verified required quotes.
          </p>
        </div>
      ) : null}

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="flex items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={isAnalysing}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A8A] disabled:opacity-70 transition-colors cursor-pointer whitespace-nowrap"
        >
          {isAnalysing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {isMultiMode ? `Screening ${inspection.validCount} Resumes…` : 'Analysing Resume…'}
            </>
          ) : isMultiMode ? (
            `Screen ${inspection.validCount} Resumes & Rank`
          ) : (
            'Analyse Resume'
          )}
        </button>
        <button
          type="button"
          onClick={handleReset}
          disabled={isAnalysing}
          aria-label="Clear form"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-4 w-4" />
          Clear
        </button>
      </div>
    </form>
  );
}
