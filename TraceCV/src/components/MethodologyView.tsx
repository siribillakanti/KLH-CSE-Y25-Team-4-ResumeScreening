import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { fetchMethodology, getApiBaseUrl } from '../services/api';
import type { MethodologyResponse } from '../types/screening';

const PIPELINE_STAGES = [
  {
    index: '01',
    title: 'Resume Upload',
    detail: 'PDF or DOCX submitted to FastAPI multipart endpoint with extension, non-empty, and 10 MB size checks.',
  },
  {
    index: '02',
    title: 'Document Text Extraction',
    detail: 'PyMuPDF (pypdf fallback) parses PDFs; python-docx extracts Word paragraphs and structured tables.',
  },
  {
    index: '03',
    title: 'Job Requirement Input',
    detail: 'Job title, description, required skills, and preferred skills normalized before prompt assembly.',
  },
  {
    index: '04',
    title: 'Few-Shot Prompt Construction',
    detail: 'System schema rules plus concrete input-output examples guide qwen2.5:3b using in-context learning.',
  },
  {
    index: '05',
    title: 'Schema-Constrained Generation',
    detail: 'Ollama /api/chat receives LLMEvaluationPayload JSON Schema in format, with documented HTTP-400 JSON fallback.',
  },
  {
    index: '06',
    title: 'Pydantic v2 Validation',
    detail: 'Strict type, required-field, enum, and bounds checks reject malformed payloads rather than passing them through.',
  },
  {
    index: '07',
    title: 'Controlled Single Retry',
    detail: 'On validation failure, up to 25 field-level errors (loc, msg, type) are returned in a single retry prompt.',
  },
  {
    index: '08',
    title: 'Deterministic Coverage Math',
    detail: 'Backend recomputes required, preferred, and overall evidence ratios independently of the LLM.',
  },
  {
    index: '09',
    title: 'Interactive Evidence Report',
    detail: 'TraceCV renders verbatim quotes, neutral missing-evidence notes, 4 Recharts visuals, and JSON inspection.',
  },
];

interface SchemaPropertySummary {
  field: string;
  type: string;
  required: boolean;
  description: string;
}

function summarizeJsonSchema(schema: Record<string, unknown> | undefined): SchemaPropertySummary[] {
  if (!schema || typeof schema !== 'object') return [];
  const props = schema.properties;
  if (!props || typeof props !== 'object') return [];
  const requiredSet = new Set(
    Array.isArray(schema.required) ? schema.required.map(String) : []
  );

  return Object.entries(props as Record<string, Record<string, unknown>>).map(
    ([field, def]) => {
      let typeLabel = 'object';
      if (typeof def.type === 'string') {
        typeLabel = def.type;
        if (def.type === 'array' && def.items && typeof def.items === 'object') {
          const items = def.items as Record<string, unknown>;
          if (typeof items.$ref === 'string') {
            typeLabel = `array<${items.$ref.split('/').pop()}>`;
          } else if (typeof items.type === 'string') {
            typeLabel = `array<${items.type}>`;
          }
        }
      } else if (typeof def.$ref === 'string') {
        typeLabel = def.$ref.split('/').pop() ?? 'object';
      } else if (Array.isArray(def.anyOf)) {
        const names = def.anyOf.map((branch) => {
          if (branch && typeof branch === 'object') {
            const b = branch as Record<string, unknown>;
            if (typeof b.$ref === 'string') return b.$ref.split('/').pop() ?? 'object';
            if (typeof b.type === 'string') return b.type;
          }
          return 'unknown';
        });
        typeLabel = names.join(' | ');
      }

      return {
        field,
        type: typeLabel,
        required: requiredSet.has(field),
        description: typeof def.description === 'string' ? def.description : 'Validated schema property.',
      };
    }
  );
}

export function MethodologyView() {
  const apiBase = getApiBaseUrl();
  const [liveData, setLiveData] = useState<MethodologyResponse | null>(null);
  const [status, setStatus] = useState<'loading' | 'live' | 'offline'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedExampleId, setSelectedExampleId] = useState<string>('');
  const [showRawSchema, setShowRawSchema] = useState(false);

  const loadFromBackend = useCallback(async () => {
    setStatus('loading');
    setErrorMessage(null);
    try {
      const data = await fetchMethodology();
      setLiveData(data);
      setStatus('live');
      setSelectedExampleId((prev) => {
        if (prev && data.few_shot_examples.some((ex) => ex.id === prev)) return prev;
        return data.few_shot_examples[0]?.id ?? '';
      });
    } catch (err) {
      setLiveData(null);
      setStatus('offline');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to fetch live methodology from the local FastAPI backend.'
      );
    }
  }, []);

  useEffect(() => {
    void loadFromBackend();
  }, [loadFromBackend]);

  const examples = liveData?.few_shot_examples ?? [];
  const activeExample = examples.find((e) => e.id === selectedExampleId) ?? examples[0];
  const schemaSummary = summarizeJsonSchema(liveData?.pydantic_schema);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A]">
            Methodology & Architecture
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
            How TraceCV implements <span className="font-medium text-[#0F172A]">Resume Screening using Few-Shot Prompting and Pydantic Validation</span> with local Ollama inference (<code className="font-mono text-xs">qwen2.5:3b</code>). Prompt instructions, examples, and schema details below are loaded strictly from the live backend API so they can never drift from runtime behavior.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadFromBackend()}
          disabled={status === 'loading'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${status === 'loading' ? 'animate-spin' : ''}`} />
          Retry Sync
        </button>
      </div>

      {/* 9-Stage Evaluation Pipeline */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-[#0F172A]">Nine-Stage Evaluation Pipeline</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PIPELINE_STAGES.map((stage) => (
            <div
              key={stage.index}
              className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-2"
            >
              <span className="font-mono text-xs font-medium text-[#1E40AF] tabular-nums">
                {stage.index}.
              </span>
              <h4 className="text-sm font-semibold text-[#0F172A]">{stage.title}</h4>
              <p className="text-xs leading-relaxed text-[#475569]">{stage.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Backend Methodology Inspector */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5">
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">
              Live Prompt & Schema Inspector
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Endpoint: <code className="font-mono">{apiBase}/api/v1/methodology</code>
              {' · '}
              {status === 'live'
                ? 'Synced with active FastAPI backend'
                : status === 'loading'
                  ? 'Fetching live contract…'
                  : 'Backend unreachable (no hardcoded copy displayed)'}
            </p>
          </div>

          {liveData && examples.length > 0 ? (
            <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-0.5">
              {examples.map((ex, i) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setSelectedExampleId(ex.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeExample?.id === ex.id
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Example {i + 1}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {status === 'loading' ? (
          <div className="flex items-center gap-2.5 py-10 text-sm text-[#64748B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#1E40AF]" />
            Loading live system instructions, Few-Shot examples, and Pydantic JSON schema…
          </div>
        ) : status === 'offline' || !liveData ? (
          <div
            role="alert"
            className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#991B1B]">
                  Live Backend Methodology Unavailable
                </p>
                <p className="text-xs leading-relaxed text-[#7F1D1D]">
                  {errorMessage ??
                    'Could not reach GET /api/v1/methodology on your local FastAPI server.'}{' '}
                  To prevent stale prompt or example drift, TraceCV intentionally does not display hardcoded mirror copies when the backend is offline.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void loadFromBackend()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Sync
              </button>
              <span className="font-mono text-[11px] text-[#7F1D1D]">
                uvicorn app.main:app --reload --port 8000
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Active Generation Strategy */}
            <dl className="grid grid-cols-1 gap-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-[#64748B]">Prompt Strategy</dt>
                <dd className="mt-1 font-medium text-[#0F172A]">{liveData.prompt_strategy}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Structured Output</dt>
                <dd className="mt-1 font-medium text-[#0F172A]">
                  {liveData.structured_output_enabled === false
                    ? 'JSON mode only (schema disabled)'
                    : 'Enabled (JSON Schema in Ollama format)'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Generation Strategy</dt>
                <dd className="mt-1 text-[#0F172A]">
                  {liveData.generation_strategy ?? 'Ollama structured output + Pydantic v2 validation'}
                </dd>
              </div>
            </dl>

            {/* System Instructions */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#0F172A]">
                Live System Instructions (backend/app/prompts.py)
              </h4>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 font-mono text-xs leading-relaxed text-[#1E293B]">
                {liveData.system_instructions}
              </pre>
            </div>

            {/* Active Few-Shot Example */}
            {activeExample ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
                  <p className="text-xs font-semibold text-[#0F172A]">{activeExample.label}</p>
                  <p className="text-xs text-[#64748B]">{activeExample.scenario}</p>
                  <div className="border-t border-[#E2E8F0] pt-3 space-y-1.5 text-xs text-[#334155]">
                    <p>
                      <span className="font-medium text-[#0F172A]">Role:</span>{' '}
                      {activeExample.job_title}
                    </p>
                    <p>
                      <span className="font-medium text-[#0F172A]">Required:</span>{' '}
                      {activeExample.required_skills.join(', ')}
                    </p>
                    <p>
                      <span className="font-medium text-[#0F172A]">Preferred:</span>{' '}
                      {activeExample.preferred_skills.join(', ')}
                    </p>
                    <pre className="pt-1 whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#475569]">
                      {activeExample.resume_excerpt}
                    </pre>
                  </div>
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Validated Target JSON Output
                  </p>
                  <pre className="max-h-80 overflow-auto font-mono text-[11px] leading-relaxed text-[#1E293B]">
                    {JSON.stringify(activeExample.expected_json, null, 2)}
                  </pre>
                </div>
              </div>
            ) : null}

            {/* Live Pydantic JSON Schema Summary */}
            <div className="space-y-3 border-t border-[#E2E8F0] pt-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-[#0F172A]">
                    Live Pydantic JSON Schema Summary
                  </h4>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    {liveData.ollama_generation_schema
                      ? 'Ollama uses a simplified discriminated JSON Schema (explicit required keys + anyOf evidence constraint) for fast grammar decoding; Pydantic v2 still enforces every bound below server-side.'
                      : 'Strict Pydantic v2 schema validated against every LLM response.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRawSchema((v) => !v)}
                  className="text-xs font-medium text-[#1E40AF] hover:underline cursor-pointer"
                >
                  {showRawSchema ? 'Hide raw JSON Schema' : 'View raw JSON Schema'}
                </button>
              </div>

              {schemaSummary.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                        <th className="py-2 pr-4">Field</th>
                        <th className="py-2 pr-4">Schema Type</th>
                        <th className="py-2 pr-4">Required</th>
                        <th className="py-2">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] text-xs">
                      {schemaSummary.map((row) => (
                        <tr key={row.field}>
                          <td className="py-2.5 pr-4 font-mono font-medium text-[#0F172A] whitespace-nowrap">
                            {row.field}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-[#1E40AF] whitespace-nowrap">
                            {row.type}
                          </td>
                          <td className="py-2.5 pr-4 text-[#475569] whitespace-nowrap">
                            {row.required ? 'Yes' : 'Optional'}
                          </td>
                          <td className="py-2.5 text-[#475569]">{row.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {showRawSchema ? (
                <pre className="max-h-96 overflow-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 font-mono text-[11px] leading-relaxed text-[#1E293B]">
                  {JSON.stringify(liveData.pydantic_schema, null, 2)}
                </pre>
              ) : null}
            </div>

            <p className="text-xs leading-relaxed text-[#475569] border-t border-[#E2E8F0] pt-4">
              <strong className="text-[#0F172A]">Validation disclaimer: </strong>
              {liveData.validation_disclaimer}
            </p>
          </div>
        )}
      </section>

      {/* Educational Reference & Limitations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-3">
          <h3 className="text-base font-semibold text-[#0F172A]">
            Conceptual Foundations
          </h3>
          <ul className="space-y-3 text-xs leading-relaxed text-[#334155]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1E40AF]" />
              <span>
                <strong className="text-[#0F172A]">Few-Shot Prompting ≠ Fine-Tuning:</strong>{' '}
                No model weights are changed. Structured input-output examples are placed inside the prompt context to teach output format, quotation grounding, and empty-experience handling.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1E40AF]" />
              <span>
                <strong className="text-[#0F172A]">Evidence Grounding:</strong>{' '}
                Every supported requirement and extracted skill must carry verbatim text from the parsed resume. Missing mentions are recorded as <code className="font-mono">no_evidence</code>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1E40AF]" />
              <span>
                <strong className="text-[#0F172A]">Deterministic Formula:</strong>{' '}
                {liveData?.coverage_formula ??
                  '(Requirements supported by resume evidence / Total evaluated requirements) × 100'}
                . Computed server-side, never guessed by the LLM.
              </span>
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-3">
          <h3 className="text-base font-semibold text-[#0F172A]">
            Limitations & Responsible Use
          </h3>
          <ul className="space-y-3 text-xs leading-relaxed text-[#334155]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
              <span>
                <strong className="text-[#0F172A]">Structural validation ≠ factual truth:</strong>{' '}
                Pydantic v2 confirms types, required keys, enums, and bounds — it cannot independently verify whether resume claims are truthful.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
              <span>
                <strong className="text-[#0F172A]">Decision-support only:</strong>{' '}
                TraceCV assists human reviewers in locating resume evidence; it does not rank, hire, reject, or predict candidate success.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
              <span>
                <strong className="text-[#0F172A]">Binary evidence model:</strong>{' '}
                Assessments intentionally distinguish only <code className="font-mono">supported</code> vs <code className="font-mono">no_evidence</code> to keep the coverage formula transparent and strict.
              </span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
