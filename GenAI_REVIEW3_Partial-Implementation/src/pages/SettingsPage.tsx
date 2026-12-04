import React, { useState } from 'react';
import {
  Server,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { ApiRequestError, getApiConfig, saveApiConfig, screeningApi } from '../services/api';
import { Card, CardHeader } from '../components/Card';
import { Badge } from '../components/Badge';

interface SettingsPageProps {
  isDemoMode: boolean;
  onResetToDemoData: () => void;
  onBackendStatusChange: (connected: boolean) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  isDemoMode,
  onResetToDemoData,
  onBackendStatusChange,
}) => {
  const initialConfig = getApiConfig();
  const [baseUrl, setBaseUrl] = useState(initialConfig.baseUrl);
  const [timeoutMs, setTimeoutMs] = useState(String(initialConfig.timeoutMs));
  const [savedNotice, setSavedNotice] = useState(false);

  const [testingHealth, setTestingHealth] = useState(false);
  const [healthResult, setHealthResult] = useState<{
    ok: boolean;
    message: string;
    detail?: string;
  } | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTimeout = Number.parseInt(timeoutMs, 10);
    saveApiConfig({
      baseUrl: baseUrl.trim() || 'http://localhost:8000',
      timeoutMs: Number.isFinite(parsedTimeout) && parsedTimeout >= 2000 ? parsedTimeout : 30000,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleTestConnection = async () => {
    const parsedTimeout = Number.parseInt(timeoutMs, 10);
    saveApiConfig({
      baseUrl: baseUrl.trim() || 'http://localhost:8000',
      timeoutMs: Number.isFinite(parsedTimeout) && parsedTimeout >= 2000 ? parsedTimeout : 30000,
    });

    setTestingHealth(true);
    setHealthResult(null);
    try {
      const res = await screeningApi.checkHealth();
      onBackendStatusChange(true);
      setHealthResult({
        ok: true,
        message: `Connected to ${res.service} (v${res.version})`,
        detail: res.pydanticVersion
          ? `Pydantic ${res.pydanticVersion} • Status: ${res.status}`
          : `Status: ${res.status}`,
      });
    } catch (err) {
      onBackendStatusChange(false);
      setHealthResult({
        ok: false,
        message: 'Backend Connection Failed',
        detail:
          err instanceof ApiRequestError
            ? err.detail.message
            : 'Unable to reach FastAPI health endpoint.',
      });
    } finally {
      setTestingHealth(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Settings &amp; Backend Configuration
        </h1>
        <p className="text-sm text-slate-600">
          Configure the modular Python FastAPI connection and inspect active
          demonstration mode settings.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* FastAPI Configuration */}
        <Card padding="lg" className="lg:col-span-7">
          <CardHeader
            title="FastAPI Backend Endpoint"
            subtitle="Requests in Resume Screening and Experiments target this base URL"
            action={<Badge variant="blue">REST + Multipart</Badge>}
            className="mb-5"
          />

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="api-base-url"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                API Base URL
              </label>
              <input
                id="api-base-url"
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="http://localhost:8000"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              <p className="text-xs text-slate-500">
                Overrides <code>VITE_API_BASE_URL</code> locally in browser
                storage.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="api-timeout"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Request Timeout (ms)
              </label>
              <input
                id="api-timeout"
                type="number"
                min={2000}
                max={120000}
                step={1000}
                value={timeoutMs}
                onChange={(e) => setTimeoutMs(e.target.value)}
                className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-slate-800"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Configuration</span>
              </button>

              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testingHealth}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {testingHealth ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Server className="h-3.5 w-3.5" />
                )}
                <span>Test Health Endpoint</span>
              </button>

              {savedNotice && (
                <span className="text-xs font-medium text-teal-700">
                  Saved to local settings.
                </span>
              )}
            </div>
          </form>

          {healthResult && (
            <div
              className={`mt-5 flex items-start gap-2.5 rounded-lg border p-3.5 text-xs ${
                healthResult.ok
                  ? 'border-teal-200 bg-teal-50 text-teal-950'
                  : 'border-rose-200 bg-rose-50 text-rose-950'
              }`}
            >
              {healthResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              )}
              <div>
                <p className="font-semibold">{healthResult.message}</p>
                {healthResult.detail && (
                  <p className="mt-0.5 opacity-90">{healthResult.detail}</p>
                )}
              </div>
            </div>
          )}
        </Card>

        {/* Demonstration Data & Schema Contract */}
        <div className="space-y-6 lg:col-span-5">
          <Card padding="lg">
            <CardHeader
              title="Demonstration Preview State"
              subtitle="Transparency controls for university project review"
              className="mb-3"
            />
            <div className="space-y-3 text-xs leading-relaxed text-slate-600">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <span className="font-medium text-slate-700">Active Data Mode</span>
                <Badge variant={isDemoMode ? 'amber' : 'teal'}>
                  {isDemoMode ? 'Mock Demonstration Data' : 'Live FastAPI Data'}
                </Badge>
              </div>
              <p>
                While the Python FastAPI backend is decoupled, the Dashboard and
                Candidate Evaluations views display clearly labelled sample
                fixtures. Live analysis requests never return fabricated AI
                responses.
              </p>
              <button
                type="button"
                onClick={onResetToDemoData}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restore Sample Demonstration Fixtures</span>
              </button>
            </div>
          </Card>

          <Card padding="lg">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Planned FastAPI Endpoints
              </h2>
            </div>
            <ul className="mt-3 space-y-2 font-mono text-[11px] text-slate-600">
              <li className="rounded bg-slate-50 px-2.5 py-1.5 border border-slate-200">
                GET /api/v1/health
              </li>
              <li className="rounded bg-slate-50 px-2.5 py-1.5 border border-slate-200">
                POST /api/v1/screen
              </li>
              <li className="rounded bg-slate-50 px-2.5 py-1.5 border border-slate-200">
                GET /api/v1/evaluations
              </li>
              <li className="rounded bg-slate-50 px-2.5 py-1.5 border border-slate-200">
                GET /api/v1/experiments
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
};
