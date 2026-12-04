import React, { useState } from 'react';
import {
  FileSearch,
  GitBranch,
  ClipboardCheck,
  Server,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import type { PageRoute } from '../components/Sidebar';
import { getApiConfig, screeningApi } from '../services/api';
import { Card, CardHeader } from '../components/Card';
import { Badge } from '../components/Badge';
import { DemoBanner } from '../components/DemoBanner';

interface DashboardPageProps {
  isDemoMode: boolean;
  backendConnected: boolean | null;
  onNavigate: (route: PageRoute) => void;
  onBackendStatusChange: (connected: boolean) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  isDemoMode,
  backendConnected,
  onNavigate,
  onBackendStatusChange,
}) => {
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [healthMessage, setHealthMessage] = useState<string | null>(null);
  const apiConfig = getApiConfig();

  const handleCheckBackend = async () => {
    setCheckingHealth(true);
    setHealthMessage(null);
    try {
      const res = await screeningApi.checkHealth();
      onBackendStatusChange(true);
      setHealthMessage(`Connected to ${res.service} (v${res.version})`);
    } catch {
      onBackendStatusChange(false);
      setHealthMessage(
        `FastAPI backend not reachable at ${apiConfig.baseUrl}. Running in demonstration preview mode.`
      );
    } finally {
      setCheckingHealth(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <Card padding="lg">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">Academic Prototype • Review 3</Badge>
              <Badge variant={isDemoMode ? 'amber' : 'teal'}>
                {isDemoMode ? 'Demonstration Preview Mode' : 'Live FastAPI Results'}
              </Badge>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Resume Screening using Few-Shot Prompting and Pydantic Validation
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
              An academic Generative AI prototype that evaluates candidate resumes
              against structured job requirements using Few-Shot Prompting for
              evidence-grounded analysis and Pydantic schemas for output validation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('screening')}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-slate-800"
            >
              <FileSearch className="h-4 w-4 text-teal-300" />
              <span>Screen a Resume</span>
            </button>
          </div>
        </div>
      </Card>

      {/* Prototype Status Indicator */}
      <Card padding="lg">
        <CardHeader
          title="Prototype Status Indicator"
          subtitle="Current implementation stage and FastAPI backend integration status"
          action={
            <button
              type="button"
              onClick={handleCheckBackend}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {checkingHealth ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Server className="h-3.5 w-3.5 text-slate-500" />
              )}
              <span>{checkingHealth ? 'Checking...' : 'Check FastAPI Status'}</span>
            </button>
          }
          className="mb-4"
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Frontend Interface
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-600" />
              <span className="text-sm font-semibold text-slate-900">
                Active (React + TypeScript)
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Upload workflow, structured JD inputs, and results viewer ready.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              FastAPI Backend Link
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              {backendConnected === true ? (
                <CheckCircle2 className="h-4 w-4 text-teal-600" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-600" />
              )}
              <span className="text-sm font-semibold text-slate-900">
                {backendConnected === true
                  ? 'Connected'
                  : backendConnected === false
                  ? 'Not Connected'
                  : 'Standby (Unverified)'}
              </span>
            </div>
            <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
              Target: {apiConfig.baseUrl}/api/v1
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Evaluation Data Source
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isDemoMode ? 'bg-amber-500' : 'bg-teal-500'
                }`}
              />
              <span className="text-sm font-semibold text-slate-900">
                {isDemoMode ? 'Sample Demonstration Data' : 'Live Backend Output'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              No fabricated screening metrics or simulated AI inference.
            </p>
          </div>
        </div>

        {healthMessage && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            {healthMessage}
          </div>
        )}
      </Card>

      {/* Honest Demonstration Scope Notice */}
      <DemoBanner
        title="Review 3 Scope — Honest Frontend & API Separation"
        description="Live Few-Shot Prompting and Pydantic schema validation execute only when the Python FastAPI backend is running. Until connected, the Candidate Results page displays clearly labelled sample fixtures to demonstrate the output structure."
      />

      {/* Focused Quick Links */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card padding="md" className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-blue-700">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Candidate Results Preview
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Inspect the 4-section evaluation output: Summary, Extracted Skills,
                Requirement Matching with Evidence, and Validation Status.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('evaluations')}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <span>Open</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </Card>

        <Card padding="md" className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <GitBranch className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                System Methodology
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Walk through the 6-stage pipeline from Resume Input to Few-Shot
                Prompting and Pydantic Validation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('methodology')}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <span>Open</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </Card>
      </div>

      {/* Core Techniques Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <Layers className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <div>
            <p className="text-xs font-semibold text-slate-900">
              Primary Strategy: Few-Shot Prompting
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Curated exemplars guide the LLM to cite verbatim resume quotes and
              separate missing evidence from confirmed skill gaps.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
          <div>
            <p className="text-xs font-semibold text-slate-900">
              Output Contract: Pydantic Validation
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              FastAPI validates every LLM JSON response against strict Pydantic v2
              models before displaying results.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
