import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  FileText,
  X,
  Plus,
  Sparkles,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ArrowRight,
  Layers,
} from 'lucide-react';
import type {
  CandidateEvaluation,
  ResumeFileMetadata,
} from '../types/screening';
import { ApiRequestError, getApiConfig, screeningApi } from '../services/api';
import { SAMPLE_JOB_PRESET } from '../data/mockEvaluations';
import { Card, CardHeader } from '../components/Card';
import { Badge } from '../components/Badge';
import type { PageRoute } from '../components/Sidebar';

interface ResumeScreeningPageProps {
  onNavigate: (route: PageRoute) => void;
  onEvaluationCreated: (evaluation: CandidateEvaluation) => void;
  onBackendStatusChange: (connected: boolean) => void;
}

const ACCEPTED_EXTENSIONS = ['.pdf', '.docx'];
const ACCEPTED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ResumeScreeningPage: React.FC<ResumeScreeningPageProps> = ({
  onNavigate,
  onEvaluationCreated,
  onBackendStatusChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileMetadata, setFileMetadata] = useState<ResumeFileMetadata | null>(
    null
  );
  const [isDragging, setIsDragging] = useState(false);

  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [preferredSkills, setPreferredSkills] = useState<string[]>([]);
  const [requiredInput, setRequiredInput] = useState('');
  const [preferredInput, setPreferredInput] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorState, setErrorState] = useState<{
    title: string;
    message: string;
    endpoint?: string;
    isValidation?: boolean;
  } | null>(null);

  const validateAndAttachFile = (file: File) => {
    setErrorState(null);
    const lowerName = file.name.toLowerCase();
    const hasValidExtension = ACCEPTED_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext)
    );
    const hasValidMime =
      !file.type || ACCEPTED_MIME_TYPES.has(file.type);

    if (!hasValidExtension || !hasValidMime) {
      setErrorState({
        title: 'Unsupported File Format',
        message:
          'Only PDF (.pdf) and Word (.docx) resume files are supported.',
        isValidation: true,
      });
      return;
    }

    const fileType = lowerName.endsWith('.pdf') ? 'PDF' : 'DOCX';
    setSelectedFile(file);
    setFileMetadata({
      fileName: file.name,
      fileSizeBytes: file.size,
      fileType,
      mimeType:
        file.type ||
        (fileType === 'PDF'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
      uploadedAt: new Date().toISOString(),
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndAttachFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndAttachFile(file);
    }
  };

  const addSkill = (type: 'required' | 'preferred', rawValue: string) => {
    const cleaned = rawValue.trim();
    if (!cleaned) return;

    if (type === 'required') {
      if (!requiredSkills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
        setRequiredSkills((prev) => [...prev, cleaned]);
      }
      setRequiredInput('');
    } else {
      if (!preferredSkills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
        setPreferredSkills((prev) => [...prev, cleaned]);
      }
      setPreferredInput('');
    }
  };

  const removeSkill = (type: 'required' | 'preferred', skillToRemove: string) => {
    if (type === 'required') {
      setRequiredSkills((prev) => prev.filter((s) => s !== skillToRemove));
    } else {
      setPreferredSkills((prev) => prev.filter((s) => s !== skillToRemove));
    }
  };

  const loadSampleJobPreset = () => {
    setJobTitle(SAMPLE_JOB_PRESET.jobTitle);
    setJobDescription(SAMPLE_JOB_PRESET.description);
    setRequiredSkills([...SAMPLE_JOB_PRESET.requiredSkills]);
    setPreferredSkills([...SAMPLE_JOB_PRESET.preferredSkills]);
    setErrorState(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorState(null);

    if (!selectedFile) {
      setErrorState({
        title: 'Resume File Required',
        message: 'Please upload a PDF or DOCX resume before starting analysis.',
        isValidation: true,
      });
      return;
    }

    if (!jobTitle.trim() || !jobDescription.trim()) {
      setErrorState({
        title: 'Job Title and Description Required',
        message: 'Please enter both a job title and a job description.',
        isValidation: true,
      });
      return;
    }

    if (requiredSkills.length === 0) {
      setErrorState({
        title: 'Required Skills Missing',
        message:
          'Please add at least one required skill for requirement matching.',
        isValidation: true,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await screeningApi.analyzeResume({
        file: selectedFile,
        jobDescription: {
          jobTitle: jobTitle.trim(),
          description: jobDescription.trim(),
          requiredSkills,
          preferredSkills,
        },
        promptStrategy: 'few-shot',
      });
      onBackendStatusChange(true);
      onEvaluationCreated(result);
      onNavigate('evaluations');
    } catch (err) {
      onBackendStatusChange(false);
      if (err instanceof ApiRequestError) {
        setErrorState({
          title:
            err.detail.code === 'BACKEND_UNREACHABLE'
              ? 'FastAPI Backend Not Connected'
              : 'Analysis Request Failed',
          message: err.detail.message,
          endpoint: err.detail.endpoint,
        });
      } else {
        setErrorState({
          title: 'Unexpected Error',
          message:
            err instanceof Error
              ? err.message
              : 'An unexpected error occurred while submitting the request.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const apiConfig = getApiConfig();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Resume Screening
          </h1>
          <p className="text-sm text-slate-600">
            Upload a candidate resume (PDF or DOCX) and enter job requirements
            to send to the FastAPI screening pipeline.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSampleJobPreset}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
        >
          <Sparkles className="h-3.5 w-3.5 text-blue-600" />
          <span>Load Sample Job Role</span>
        </button>
      </div>

      {/* Error State Banner */}
      {errorState && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50/90 p-4 text-sm text-rose-950 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-rose-950">
                  {errorState.title}
                </h2>
                {errorState.endpoint && (
                  <code className="rounded border border-rose-200 bg-white/80 px-2 py-0.5 text-xs text-rose-800">
                    POST {errorState.endpoint}
                  </code>
                )}
              </div>
              <p className="text-xs leading-relaxed text-rose-900">
                {errorState.message}
              </p>
              {!errorState.isValidation && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('evaluations')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-100/60"
                  >
                    <span>View Sample Result (Demonstration Data)</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Resume Upload + Primary Strategy */}
        <div className="space-y-6 lg:col-span-5">
          <Card padding="lg">
            <CardHeader
              title="1. Upload Resume"
              subtitle="Accepted formats: PDF (.pdf) and Word (.docx)"
              className="mb-4"
            />

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              className="hidden"
              id="resume-file-input"
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/70'
                  : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50'
              }`}
            >
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-blue-600 shadow-xs">
                <UploadCloud className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-900">
                Click to select or drag &amp; drop
              </p>
              <p className="mt-1 text-xs text-slate-500">
                PDF or DOCX file
              </p>
            </div>

            {/* Selected File Information */}
            {fileMetadata && selectedFile && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
                      <FileText className="h-4 w-4 text-blue-600" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {fileMetadata.fileName}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <Badge variant="blue">{fileMetadata.fileType}</Badge>
                        <span>{formatFileSize(fileMetadata.fileSizeBytes)}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      setFileMetadata(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    aria-label="Remove uploaded file"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </Card>

          {/* Primary Prompting Strategy */}
          <Card padding="lg">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
                <Layers className="h-4 w-4" />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Few-Shot Prompting
                  </h2>
                  <Badge variant="teal">Primary Strategy</Badge>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Requests use Few-Shot Prompting to guide evidence extraction,
                  and responses are validated by Pydantic in the FastAPI backend.
                </p>
                <p className="pt-1 font-mono text-[11px] text-slate-500">
                  Endpoint: POST {apiConfig.baseUrl}/api/v1/screen
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Right Column: Job Description & Skills */}
        <div className="lg:col-span-7">
          <Card padding="lg" className="space-y-5">
            <CardHeader
              title="2. Job Details & Requirements"
              subtitle="Specify the target role, required skills, and preferred skills"
            />

            <div className="space-y-1.5">
              <label
                htmlFor="job-title"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Job Title <span className="text-rose-600">*</span>
              </label>
              <input
                id="job-title"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Junior Backend & Applied ML Engineer"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="job-description"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Job Description <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="job-description"
                rows={4}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the role responsibilities and key qualifications..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            {/* Required Skills */}
            <div className="space-y-2">
              <label
                htmlFor="required-skills-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Required Skills <span className="text-rose-600">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="required-skills-input"
                  type="text"
                  value={requiredInput}
                  onChange={(e) => setRequiredInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSkill('required', requiredInput);
                    }
                  }}
                  placeholder="Add required skill (e.g. Python, Pydantic) and press Enter"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="button"
                  onClick={() => addSkill('required', requiredInput)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {requiredSkills.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No required skills added yet.
                  </p>
                ) : (
                  requiredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800"
                    >
                      <span>{skill}</span>
                      <button
                        type="button"
                        onClick={() => removeSkill('required', skill)}
                        className="rounded p-0.5 text-blue-600 hover:bg-blue-100"
                        aria-label={`Remove required skill ${skill}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Preferred Skills */}
            <div className="space-y-2">
              <label
                htmlFor="preferred-skills-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Preferred Skills (Optional)
              </label>
              <div className="flex gap-2">
                <input
                  id="preferred-skills-input"
                  type="text"
                  value={preferredInput}
                  onChange={(e) => setPreferredInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSkill('preferred', preferredInput);
                    }
                  }}
                  placeholder="Add preferred skill (e.g. Docker, Pytest) and press Enter"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="button"
                  onClick={() => addSkill('preferred', preferredInput)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {preferredSkills.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No preferred skills added yet.
                  </p>
                ) : (
                  preferredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800"
                    >
                      <span>{skill}</span>
                      <button
                        type="button"
                        onClick={() => removeSkill('preferred', skill)}
                        className="rounded p-0.5 text-teal-700 hover:bg-teal-100"
                        aria-label={`Remove preferred skill ${skill}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Submit Bar */}
            <div className="flex justify-end border-t border-slate-200 pt-4">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-teal-300" />
                    <span>Sending to FastAPI...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-teal-300" />
                    <span>Analyse Resume</span>
                  </>
                )}
              </button>
            </div>

            {isSubmitting && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900">
                Submitting file and requirements to FastAPI for text extraction,
                Few-Shot Prompting, and Pydantic validation...
              </div>
            )}
          </Card>
        </div>
      </form>
    </div>
  );
};
