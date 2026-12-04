import React, { useState } from 'react';
import {
  FlaskConical,
  RefreshCw,
  AlertCircle,
  GitCompare,
  ShieldAlert,
  Repeat,
  Database,
} from 'lucide-react';
import type { ExperimentRunSummary } from '../types/screening';
import { ApiRequestError, getApiConfig, screeningApi } from '../services/api';
import { Card, CardHeader } from '../components/Card';
import { Badge } from '../components/Badge';

type ExperimentTab = 'prompting' | 'validation' | 'consistency';

interface ExperimentsPageProps {
  onBackendStatusChange: (connected: boolean) => void;
}

export const ExperimentsPage: React.FC<ExperimentsPageProps> = ({
  onBackendStatusChange,
}) => {
  const [activeTab, setActiveTab] = useState<ExperimentTab>('prompting');
  const [runs, setRuns] = useState<ExperimentRunSummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const handleSyncExperiments = async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const data = await screeningApi.listExperiments();
      setRuns(data);
      onBackendStatusChange(true);
    } catch (err) {
      onBackendStatusChange(false);
      if (err instanceof ApiRequestError) {
        setFetchError(err.detail.message);
      } else {
        setFetchError('Unable to fetch experiment runs from backend.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const apiConfig = getApiConfig();

  const tabMeta: Record<
    ExperimentTab,
    {
      title: string;
      subtitle: string;
      icon: React.FC<{ className?: string }>;
      columns: string[];
      emptyDescription: string;
    }
  > = {
    prompting: {
      title: 'Zero-Shot vs. Few-Shot Prompting Comparison',
      subtitle:
        'Controlled comparison of schema adherence, evidence citation rate, and gap disambiguation across prompt strategies.',
      icon: GitCompare,
      columns: [
        'Run ID',
        'Prompt Strategy',
        'Sample Size (N)',
        'Schema Pass Rate',
        'Evidence Grounding',
        'Recorded At',
      ],
      emptyDescription:
        'No prompting benchmark runs have been recorded yet. Connect the FastAPI experiment runner to compare Zero-Shot and Few-Shot outputs on identical resume sets.',
    },
    validation: {
      title: 'Pydantic Schema Validation Results',
      subtitle:
        'Tracks first-pass Pydantic validation success, retry repair rates, and field-level constraint violations.',
      icon: ShieldAlert,
      columns: [
        'Run ID',
        'Prompt Strategy',
        'Sample Size (N)',
        'First-Pass Valid',
        'Repaired on Retry',
        'Terminal Failures',
      ],
      emptyDescription:
        'No schema validation logs are connected yet. Once backend evaluation batches run, Pydantic pass/retry/failure statistics will populate here.',
    },
    consistency: {
      title: 'Resume Consistency Tests',
      subtitle:
        'Measures score variance and requirement classification stability when screening the same resume multiple times.',
      icon: Repeat,
      columns: [
        'Run ID',
        'Prompt Strategy',
        'Repeated Trials',
        'Mean Score Variance',
        'Classification Stability',
        'Notes',
      ],
      emptyDescription:
        'No repeated-run consistency experiments have been executed yet. Avoids fabricated variance numbers until actual FastAPI test runs are connected.',
    },
  };

  const currentMeta = tabMeta[activeTab];
  const filteredRuns = runs.filter((run) => {
    if (activeTab === 'prompting') return run.experimentType === 'zero_shot_vs_few_shot';
    if (activeTab === 'validation') return run.experimentType === 'schema_validation';
    return run.experimentType === 'consistency_test';
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="slate">Evaluation Workbench</Badge>
            <Badge variant="amber">Awaiting Backend Experiments</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Experiments &amp; Benchmarks
          </h1>
          <p className="max-w-2xl text-sm text-slate-600">
            Dedicated comparison interface for Zero-Shot vs. Few-Shot
            Prompting, Pydantic schema validation rates, and resume consistency
            tests.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSyncExperiments}
          disabled={isLoading}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{isLoading ? 'Checking FastAPI...' : 'Sync from FastAPI'}</span>
        </button>
      </div>

      {/* Experimental Categories Overview Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab('prompting')}
          className={`rounded-xl border p-4 text-left transition-all ${
            activeTab === 'prompting'
              ? 'border-slate-900 bg-white shadow-sm ring-1 ring-slate-900'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Experiment 01
            </span>
            <GitCompare className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900">
            Zero-Shot vs. Few-Shot
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Compare evidence grounding and classification accuracy across prompt
            strategies.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('validation')}
          className={`rounded-xl border p-4 text-left transition-all ${
            activeTab === 'validation'
              ? 'border-slate-900 bg-white shadow-sm ring-1 ring-slate-900'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Experiment 02
            </span>
            <ShieldAlert className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900">
            Schema Validation Results
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Measure Pydantic pass rate, retry repairs, and malformed JSON counts.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('consistency')}
          className={`rounded-xl border p-4 text-left transition-all ${
            activeTab === 'consistency'
              ? 'border-slate-900 bg-white shadow-sm ring-1 ring-slate-900'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Experiment 03
            </span>
            <Repeat className="h-4 w-4 text-slate-700" />
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900">
            Resume Consistency Tests
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Evaluate variance across repeated runs on identical resume-JD inputs.
          </p>
        </button>
      </div>

      {/* Sync Error Alert if attempted */}
      {fetchError && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="space-y-1">
            <p className="font-semibold">
              Could not load experiment runs from {apiConfig.baseUrl}/api/v1/experiments
            </p>
            <p className="text-amber-900">{fetchError}</p>
          </div>
        </div>
      )}

      {/* Comparison Table / Honest Empty State */}
      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <CardHeader
            title={currentMeta.title}
            subtitle={currentMeta.subtitle}
            action={
              <code className="rounded bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-600">
                GET /api/v1/experiments
              </code>
            }
          />
        </div>

        {/* Table Header (Always visible to show structure) */}
        <div className="overflow-x-auto border-b border-slate-200 bg-slate-50">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-500">
                {currentMeta.columns.map((col) => (
                  <th
                    key={col}
                    className="whitespace-nowrap px-6 py-3 font-semibold uppercase tracking-wider"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            {filteredRuns.length > 0 && (
              <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                {filteredRuns.map((run) => (
                  <tr key={run.runId}>
                    <td className="px-6 py-3.5 font-mono font-medium text-slate-900">
                      {run.runId}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge variant="blue">{run.promptStrategy}</Badge>
                    </td>
                    <td className="px-6 py-3.5">{run.sampleSize}</td>
                    <td className="px-6 py-3.5">
                      {run.schemaPassRate !== null ? `${run.schemaPassRate}%` : '—'}
                    </td>
                    <td className="px-6 py-3.5">
                      {run.meanScoreVariance !== null
                        ? run.meanScoreVariance.toFixed(2)
                        : '—'}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">
                      {run.notes || run.createdAt}
                    </td>
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>

        {/* Empty State */}
        {filteredRuns.length === 0 && (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500">
              <FlaskConical className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              No Experiment Results Connected
            </h3>
            <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-slate-500">
              {currentMeta.emptyDescription}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5">
                <Database className="h-3.5 w-3.5 text-slate-400" />
                Zero fabricated metrics displayed
              </span>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
