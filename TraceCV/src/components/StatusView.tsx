import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  Server,
  Terminal,
  XCircle,
} from 'lucide-react';
import {
  checkBackendHealth,
  checkOllamaStatus,
  getApiBaseUrl,
} from '../services/api';
import type { HealthResponse, OllamaStatusResponse } from '../types/screening';

const PARSER_LABELS: Array<{ key: string; label: string; role: string }> = [
  { key: 'pymupdf', label: 'PyMuPDF (fitz)', role: 'Primary PDF parser' },
  { key: 'pypdf', label: 'pypdf', role: 'Fallback PDF parser' },
  { key: 'python_docx', label: 'python-docx', role: 'DOCX paragraph & table parser' },
];

export function StatusView() {
  const apiBase = getApiBaseUrl();
  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [ollama, setOllama] = useState<OllamaStatusResponse | null>(null);
  const [ollamaError, setOllamaError] = useState<string | null>(null);

  const runChecks = useCallback(async () => {
    setChecking(true);
    setHealthError(null);
    setOllamaError(null);

    try {
      const h = await checkBackendHealth();
      setHealth(h);
    } catch (err) {
      setHealth(null);
      setHealthError(err instanceof Error ? err.message : 'Unable to reach FastAPI backend.');
    }

    try {
      const o = await checkOllamaStatus();
      setOllama(o);
    } catch (err) {
      setOllama(null);
      setOllamaError(err instanceof Error ? err.message : 'Unable to check Ollama status.');
    }

    setChecking(false);
  }, []);

  useEffect(() => {
    void runChecks();
  }, [runChecks]);

  const backendBadge = checking
    ? { label: 'Checking', tone: 'text-[#64748B]', Icon: Loader2, spin: true }
    : health
      ? { label: 'Connected', tone: 'text-[#15803D]', Icon: CheckCircle2, spin: false }
      : { label: 'Disconnected', tone: 'text-[#B91C1C]', Icon: XCircle, spin: false };

  const ollamaBadge = checking
    ? { label: 'Checking', tone: 'text-[#64748B]', Icon: Loader2, spin: true }
    : ollama?.reachable && ollama.model_available
      ? { label: 'Connected', tone: 'text-[#15803D]', Icon: CheckCircle2, spin: false }
      : ollama?.reachable && !ollama.model_available
        ? { label: 'Model unavailable', tone: 'text-[#B45309]', Icon: XCircle, spin: false }
        : { label: 'Disconnected', tone: 'text-[#B91C1C]', Icon: XCircle, spin: false };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A]">
            System Status
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Live diagnostics for the TraceCV FastAPI backend, local Ollama runtime, and document parsers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void runChecks()}
          disabled={checking}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {/* Live Service Checks */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Server className="h-5 w-5 text-[#475569]" />
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">FastAPI Backend</h3>
                <p className="font-mono text-xs text-[#64748B]">{apiBase}</p>
              </div>
            </div>
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${backendBadge.tone}`}>
              <backendBadge.Icon className={`h-4 w-4 ${backendBadge.spin ? 'animate-spin' : ''}`} />
              {backendBadge.label}
            </span>
          </div>

          {health ? (
            <dl className="divide-y divide-[#F1F5F9] border-t border-[#E2E8F0] text-xs">
              <div className="flex justify-between py-2.5">
                <dt className="text-[#64748B]">Service</dt>
                <dd className="font-mono text-[#0F172A]">{health.service}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#64748B]">API Version</dt>
                <dd className="font-mono text-[#0F172A] tabular-nums">{health.api_version}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#64748B]">Pydantic Version</dt>
                <dd className="font-mono text-[#0F172A] tabular-nums">{health.pydantic_version}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#64748B]">Structured Output</dt>
                <dd className="font-medium text-[#0F172A]">
                  {health.structured_output_enabled === false
                    ? 'JSON mode only'
                    : 'JSON Schema enabled'}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#64748B]">Max Upload Size</dt>
                <dd className="font-mono text-[#0F172A] tabular-nums">
                  {health.max_upload_size_mb ?? 10} MB
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#64748B]">Max Validation Retries</dt>
                <dd className="font-mono text-[#0F172A] tabular-nums">
                  {health.max_validation_retries ?? 1}
                </dd>
              </div>
              {health.ollama_timeout_seconds != null ? (
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#64748B]">Ollama Timeout</dt>
                  <dd className="font-mono text-[#0F172A] tabular-nums">
                    {health.ollama_timeout_seconds}s
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="border-t border-[#E2E8F0] pt-3 text-xs leading-relaxed text-[#475569]">
              {healthError ??
                'Start the local FastAPI backend server so resume extraction and Ollama screening requests can execute.'}
            </p>
          )}
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Terminal className="h-5 w-5 text-[#475569]" />
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">Local Ollama Runtime</h3>
                <p className="font-mono text-xs text-[#64748B]">
                  {ollama?.base_url ?? health?.ollama_base_url ?? 'http://localhost:11434'}
                </p>
              </div>
            </div>
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${ollamaBadge.tone}`}>
              <ollamaBadge.Icon className={`h-4 w-4 ${ollamaBadge.spin ? 'animate-spin' : ''}`} />
              {ollamaBadge.label}
            </span>
          </div>

          {ollama ? (
            <div className="border-t border-[#E2E8F0] pt-3 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Active Model</span>
                <span className="font-mono text-[#0F172A]">{ollama.configured_model}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Model Available</span>
                <span
                  className={
                    ollama.model_available
                      ? 'font-medium text-[#15803D]'
                      : 'font-medium text-[#B91C1C]'
                  }
                >
                  {ollama.model_available ? 'Yes' : 'No'}
                </span>
              </div>
              {ollama.installed_models.length > 0 ? (
                <div className="pt-1">
                  <p className="text-[#64748B] mb-1">Installed models:</p>
                  <p className="font-mono text-[11px] text-[#334155]">
                    {ollama.installed_models.join(', ')}
                  </p>
                </div>
              ) : null}
              {ollama.error_message ? (
                <p className="text-[#92400E]">{ollama.error_message}</p>
              ) : null}
              {ollama.recommended_action ? (
                <p className="font-mono text-[11px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#0F172A]">
                  {ollama.recommended_action}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="border-t border-[#E2E8F0] pt-3 text-xs leading-relaxed text-[#475569]">
              {ollamaError ??
                'Ollama status is checked through the FastAPI backend (GET /api/v1/ollama/status). The browser never calls Ollama directly.'}
            </p>
          )}
        </section>
      </div>

      {/* Document Parsers */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[#0F172A]">Document Parsers</h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Detected server-side inside the FastAPI Python environment via <code className="font-mono">/api/v1/health</code>.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {PARSER_LABELS.map((parser) => {
            const installed = health?.document_parsers?.[parser.key];
            return (
              <div
                key={parser.key}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex items-start justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">{parser.label}</p>
                  <p className="mt-0.5 text-xs text-[#64748B]">{parser.role}</p>
                </div>
                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    installed === true
                      ? 'text-[#15803D]'
                      : installed === false
                        ? 'text-[#B91C1C]'
                        : 'text-[#64748B]'
                  }`}
                >
                  {installed === true ? 'Installed' : installed === false ? 'Missing' : 'Unknown'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Local Setup Commands (macOS) */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[#0F172A]">
            Local Execution Commands (macOS)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
            Cloud-hosted previews cannot access services running on your machine’s <code className="font-mono">localhost</code>. Run TraceCV locally in three terminals:
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
            <p className="text-xs font-semibold text-[#0F172A]">1. Start Ollama & pull model</p>
            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-[#1E293B]">{`ollama serve
ollama pull qwen2.5:3b`}</pre>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
            <p className="text-xs font-semibold text-[#0F172A]">2. Start FastAPI (port 8000)</p>
            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-[#1E293B]">{`cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000`}</pre>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
            <p className="text-xs font-semibold text-[#0F172A]">3. Start Frontend (port 3000)</p>
            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-[#1E293B]">{`npm install
npm run dev
# http://localhost:3000`}</pre>
          </div>
        </div>
      </section>
    </div>
  );
}
