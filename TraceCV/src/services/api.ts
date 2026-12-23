import type {
  BatchScreenResponse,
  ExtractResponse,
  HealthResponse,
  JobInput,
  MethodologyResponse,
  OllamaStatusResponse,
  RankResponse,
  ScreenResponse,
  ScreeningErrorDetail,
} from '../types/screening';

const DEFAULT_API_BASE = 'http://localhost:8000';

export function getApiBaseUrl(): string {
  const envUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return (envUrl && envUrl.trim().length > 0 ? envUrl.trim() : DEFAULT_API_BASE).replace(/\/+$/, '');
}

export class ApiRequestError extends Error {
  detail: ScreeningErrorDetail;

  constructor(detail: ScreeningErrorDetail) {
    super(detail.message);
    this.name = 'ApiRequestError';
    this.detail = detail;
  }
}

async function parseErrorResponse(response: Response): Promise<ScreeningErrorDetail> {
  try {
    const body = await response.json();
    const detail = body?.detail ?? body;

    if (typeof detail === 'string') {
      return {
        code: `HTTP_${response.status}`,
        message: detail,
        statusCode: response.status,
      };
    }

    if (detail && typeof detail === 'object') {
      return {
        code: typeof detail.code === 'string' ? detail.code : `HTTP_${response.status}`,
        message:
          typeof detail.message === 'string'
            ? detail.message
            : `Request failed with status ${response.status}.`,
        hint: typeof detail.hint === 'string' ? detail.hint : undefined,
        statusCode: response.status,
        validationErrors: Array.isArray(detail.validation_errors)
          ? detail.validation_errors
          : undefined,
      };
    }
  } catch {
    // Non-JSON error body
  }

  return {
    code: `HTTP_${response.status}`,
    message: `Backend returned HTTP ${response.status} (${response.statusText || 'Error'}).`,
    statusCode: response.status,
  };
}

function mapNetworkError(err: unknown, url: string): ApiRequestError {
  if (err instanceof ApiRequestError) {
    return err;
  }

  if (err instanceof DOMException && err.name === 'AbortError') {
    return new ApiRequestError({
      code: 'REQUEST_TIMEOUT',
      message: 'The request timed out while waiting for the backend or local Ollama model.',
      hint: 'Check that Ollama is responsive and that qwen2.5:3b is already loaded into memory (try running `ollama run qwen2.5:3b` once in your terminal).',
    });
  }

  return new ApiRequestError({
    code: 'BACKEND_UNREACHABLE',
    message: `Cannot reach the FastAPI backend at ${url}.`,
    hint: 'Start the local Python backend (`uvicorn app.main:app --reload --port 8000` inside /backend) and verify CORS allows this frontend origin.',
  });
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function checkBackendHealth(): Promise<HealthResponse> {
  const base = getApiBaseUrl();
  try {
    const res = await fetchWithTimeout(`${base}/api/v1/health`, { method: 'GET' }, 6000);
    if (!res.ok) {
      throw new ApiRequestError(await parseErrorResponse(res));
    }
    return (await res.json()) as HealthResponse;
  } catch (err) {
    throw mapNetworkError(err, base);
  }
}

export async function checkOllamaStatus(): Promise<OllamaStatusResponse> {
  const base = getApiBaseUrl();
  try {
    const res = await fetchWithTimeout(`${base}/api/v1/ollama/status`, { method: 'GET' }, 8000);
    if (!res.ok) {
      throw new ApiRequestError(await parseErrorResponse(res));
    }
    return (await res.json()) as OllamaStatusResponse;
  } catch (err) {
    throw mapNetworkError(err, base);
  }
}

export async function fetchMethodology(): Promise<MethodologyResponse> {
  const base = getApiBaseUrl();
  try {
    const res = await fetchWithTimeout(`${base}/api/v1/methodology`, { method: 'GET' }, 8000);
    if (!res.ok) {
      throw new ApiRequestError(await parseErrorResponse(res));
    }
    return (await res.json()) as MethodologyResponse;
  } catch (err) {
    throw mapNetworkError(err, base);
  }
}

export async function extractResumeText(file: File): Promise<ExtractResponse> {
  const base = getApiBaseUrl();
  const formData = new FormData();
  formData.append('resume', file);

  try {
    const res = await fetchWithTimeout(
      `${base}/api/v1/extract`,
      { method: 'POST', body: formData },
      25000
    );
    if (!res.ok) {
      throw new ApiRequestError(await parseErrorResponse(res));
    }
    return (await res.json()) as ExtractResponse;
  } catch (err) {
    throw mapNetworkError(err, base);
  }
}

export async function screenResume(file: File, job: JobInput): Promise<ScreenResponse> {
  const base = getApiBaseUrl();
  const formData = new FormData();
  formData.append('resume', file);
  formData.append('job_title', job.jobTitle.trim());
  formData.append('job_description', job.jobDescription.trim());
  formData.append('required_skills', JSON.stringify(job.requiredSkills));
  formData.append('preferred_skills', JSON.stringify(job.preferredSkills));

  try {
    // Local 3B LLM evaluation (plus optional 1 validation retry) can take 60-200s depending on hardware
    const res = await fetchWithTimeout(
      `${base}/api/v1/screen`,
      { method: 'POST', body: formData },
      240000
    );
    if (!res.ok) {
      throw new ApiRequestError(await parseErrorResponse(res));
    }
    return (await res.json()) as ScreenResponse;
  } catch (err) {
    throw mapNetworkError(err, base);
  }
}

export async function rankCandidates(
  reports: ScreenResponse[],
  weights?: { requiredWeight: number; preferredWeight: number }
): Promise<RankResponse> {
  const base = getApiBaseUrl();
  try {
    const res = await fetchWithTimeout(
      `${base}/api/v1/rank`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reports,
          required_weight: weights?.requiredWeight ?? null,
          preferred_weight: weights?.preferredWeight ?? null,
        }),
      },
      15000
    );
    if (!res.ok) {
      throw new ApiRequestError(await parseErrorResponse(res));
    }
    return (await res.json()) as RankResponse;
  } catch (err) {
    throw mapNetworkError(err, base);
  }
}

export async function screenResumeBatch(
  files: File[],
  job: JobInput,
  options?: { requiredWeight?: number; preferredWeight?: number; concurrency?: number }
): Promise<BatchScreenResponse> {
  const base = getApiBaseUrl();
  const formData = new FormData();
  for (const file of files) {
    formData.append('resumes', file);
  }
  formData.append('job_title', job.jobTitle.trim());
  formData.append('job_description', job.jobDescription.trim());
  formData.append('required_skills', JSON.stringify(job.requiredSkills));
  formData.append('preferred_skills', JSON.stringify(job.preferredSkills));
  if (options?.requiredWeight !== undefined) {
    formData.append('required_weight', String(options.requiredWeight));
  }
  if (options?.preferredWeight !== undefined) {
    formData.append('preferred_weight', String(options.preferredWeight));
  }
  if (options?.concurrency !== undefined) {
    formData.append('concurrency', String(options.concurrency));
  }

  const timeoutMs = Math.max(240000, files.length * 180000);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/v1/screen/batch`,
      { method: 'POST', body: formData },
      timeoutMs
    );
    if (!res.ok) {
      throw new ApiRequestError(await parseErrorResponse(res));
    }
    return (await res.json()) as BatchScreenResponse;
  } catch (err) {
    throw mapNetworkError(err, base);
  }
}
