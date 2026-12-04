import type {
  ApiErrorDetail,
  ApiHealthResponse,
  CandidateEvaluation,
  ExperimentRunSummary,
  ResumeUploadPayload,
} from '../types/screening';

/**
 * Modular FastAPI client for the Resume Screening backend.
 *
 * No fake AI responses are returned from these functions. When the backend is not
 * running or unreachable, methods reject with a structured ApiRequestError so the UI
 * can surface honest connection and validation states.
 */

const DEFAULT_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:8000';

const STORAGE_KEY_API_URL = 'resumescreen_api_base_url';
const STORAGE_KEY_TIMEOUT_MS = 'resumescreen_api_timeout_ms';

export class ApiRequestError extends Error {
  readonly detail: ApiErrorDetail;

  constructor(detail: ApiErrorDetail) {
    super(detail.message);
    this.name = 'ApiRequestError';
    this.detail = detail;
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  timeoutMs: number;
}

export function getApiConfig(): ApiClientConfig {
  if (typeof window === 'undefined') {
    return { baseUrl: DEFAULT_API_BASE_URL, timeoutMs: 30000 };
  }

  const storedUrl = window.localStorage.getItem(STORAGE_KEY_API_URL);
  const storedTimeout = window.localStorage.getItem(STORAGE_KEY_TIMEOUT_MS);
  const parsedTimeout = storedTimeout ? Number.parseInt(storedTimeout, 10) : 30000;

  return {
    baseUrl: (storedUrl && storedUrl.trim()) || DEFAULT_API_BASE_URL,
    timeoutMs: Number.isFinite(parsedTimeout) && parsedTimeout >= 2000 ? parsedTimeout : 30000,
  };
}

export function saveApiConfig(config: ApiClientConfig): void {
  if (typeof window === 'undefined') return;
  const sanitizedUrl = config.baseUrl.trim().replace(/\/+$/, '');
  window.localStorage.setItem(STORAGE_KEY_API_URL, sanitizedUrl || DEFAULT_API_BASE_URL);
  window.localStorage.setItem(STORAGE_KEY_TIMEOUT_MS, String(config.timeoutMs));
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const { baseUrl, timeoutMs } = getApiConfig();
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const endpoint = `${normalizedBase}${path}`;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      ...options,
      signal: controller.signal,
    });

    if (!response.ok) {
      let message = `Backend returned HTTP ${response.status} (${response.statusText || 'Error'})`;
      try {
        const body = (await response.json()) as { detail?: string; message?: string };
        if (body.detail) message = body.detail;
        else if (body.message) message = body.message;
      } catch {
        // Ignore non-JSON error payloads
      }

      throw new ApiRequestError({
        code: 'HTTP_ERROR',
        message,
        statusCode: response.status,
        endpoint,
      });
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiRequestError) {
      throw err;
    }

    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiRequestError({
        code: 'REQUEST_TIMEOUT',
        message: `Request to ${endpoint} timed out after ${Math.round(timeoutMs / 1000)}s.`,
        endpoint,
      });
    }

    throw new ApiRequestError({
      code: 'BACKEND_UNREACHABLE',
      message: `Unable to connect to the FastAPI backend at ${endpoint}. Start the backend server or update the API base URL in Settings.`,
      endpoint,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

export const screeningApi = {
  /**
   * Checks FastAPI service availability (`GET /api/v1/health`).
   */
  async checkHealth(): Promise<ApiHealthResponse> {
    return requestJson<ApiHealthResponse>('/api/v1/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  },

  /**
   * Submits a resume file (PDF/DOCX) and structured job description to FastAPI
   * for Few-Shot LLM evaluation and Pydantic schema validation (`POST /api/v1/screen`).
   */
  async analyzeResume(payload: ResumeUploadPayload): Promise<CandidateEvaluation> {
    const formData = new FormData();
    formData.append('resume_file', payload.file);
    formData.append('job_title', payload.jobDescription.jobTitle);
    formData.append('job_description', payload.jobDescription.description);
    formData.append(
      'required_skills',
      JSON.stringify(payload.jobDescription.requiredSkills)
    );
    formData.append(
      'preferred_skills',
      JSON.stringify(payload.jobDescription.preferredSkills)
    );
    formData.append('prompt_strategy', payload.promptStrategy ?? 'few-shot');

    return requestJson<CandidateEvaluation>('/api/v1/screen', {
      method: 'POST',
      body: formData,
    });
  },

  /**
   * Retrieves stored candidate evaluations from FastAPI (`GET /api/v1/evaluations`).
   */
  async listEvaluations(): Promise<CandidateEvaluation[]> {
    return requestJson<CandidateEvaluation[]>('/api/v1/evaluations', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  },

  /**
   * Retrieves experiment comparison runs (`GET /api/v1/experiments`).
   */
  async listExperiments(): Promise<ExperimentRunSummary[]> {
    return requestJson<ExperimentRunSummary[]>('/api/v1/experiments', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  },
};
