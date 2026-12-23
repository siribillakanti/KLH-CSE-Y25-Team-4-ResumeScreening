import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  FileSearch,
  History,
  Loader2,
} from 'lucide-react';
import { TopNav } from './components/TopNav';
import type { ConnectionStateSummary } from './components/TopNav';
import { ScreeningComposer } from './components/ScreeningComposer';
import { BatchProgressPanel } from './components/BatchProgressPanel';
import { ComparisonDashboard } from './components/ComparisonDashboard';
import { EvaluationReport } from './components/EvaluationReport';
import { HistoryView } from './components/HistoryView';
import { MethodologyView } from './components/MethodologyView';
import { StatusView } from './components/StatusView';
import {
  ApiRequestError,
  checkBackendHealth,
  checkOllamaStatus,
  rankCandidates,
  screenResume,
} from './services/api';
import { STATIC_SAMPLE_REPORT_PREVIEW } from './data/sampleData';
import {
  DEFAULT_MAX_BATCH_RESUMES,
  fileIdentityKey,
} from './utils/validation';
import type {
  AppView,
  BatchRankingWeights,
  CandidateTaskItem,
  JobInput,
  RankedCandidate,
  RankingMethodology,
  ScreenResponse,
  ScreeningErrorDetail,
} from './types/screening';

const LOCAL_HISTORY_KEY = 'tracecv_screening_history_v1';

const EMPTY_JOB_INPUT: JobInput = {
  jobTitle: '',
  jobDescription: '',
  requiredSkills: [],
  preferredSkills: [],
};

const DEFAULT_WEIGHTS: BatchRankingWeights = {
  requiredWeight: 0.7,
  preferredWeight: 0.3,
};

function loadLocalHistory(): ScreenResponse[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ScreenResponse =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof item.evaluation_id === 'string' &&
            item.evaluation &&
            item.evaluation.coverage &&
            item.validation
        )
    );
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('screen');
  const [screenMode, setScreenMode] = useState<'compose' | 'batch'>('compose');

  const [files, setFiles] = useState<File[]>([]);
  const [jobInput, setJobInput] = useState<JobInput>(EMPTY_JOB_INPUT);
  const [weights, setWeights] = useState<BatchRankingWeights>(DEFAULT_WEIGHTS);

  const [maxBatchResumes, setMaxBatchResumes] = useState<number>(DEFAULT_MAX_BATCH_RESUMES);
  const [batchConcurrency, setBatchConcurrency] = useState<number>(1);

  const [history, setHistory] = useState<ScreenResponse[]>(loadLocalHistory);
  const [activeReport, setActiveReport] = useState<ScreenResponse | null>(null);
  const [reportCameFromComparison, setReportCameFromComparison] = useState(false);

  // Single-resume state
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [screeningError, setScreeningError] = useState<ScreeningErrorDetail | null>(null);

  // Multi-resume batch state
  const [batchTasks, setBatchTasks] = useState<CandidateTaskItem[]>([]);
  const [batchJobSnapshot, setBatchJobSnapshot] = useState<JobInput | null>(null);
  const [isRunningBatch, setIsRunningBatch] = useState(false);
  const [isReRanking, setIsReRanking] = useState(false);
  const [rankedCandidates, setRankedCandidates] = useState<RankedCandidate[]>([]);
  const [rankingMethodology, setRankingMethodology] = useState<RankingMethodology | null>(null);
  const batchTasksRef = useRef<CandidateTaskItem[]>([]);
  batchTasksRef.current = batchTasks;

  const [connection, setConnection] = useState<ConnectionStateSummary>({ state: 'checking' });
  const activeModelLabel =
    connection.state === 'ready' ||
    connection.state === 'model_missing' ||
    connection.state === 'ollama_down'
      ? connection.model
      : 'qwen2.5:3b';

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // localStorage quota exceeded or unavailable
    }
  }, [history]);

  useEffect(() => {
    if (!isAnalysing) {
      setElapsedSeconds(0);
      return;
    }
    const started = Date.now();
    const id = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isAnalysing]);

  const probeServices = useCallback(async () => {
    setConnection({ state: 'checking' });
    try {
      const health = await checkBackendHealth();
      if (typeof health.max_batch_resumes === 'number' && health.max_batch_resumes > 0) {
        setMaxBatchResumes(health.max_batch_resumes);
      }
      if (typeof health.batch_concurrency === 'number' && health.batch_concurrency >= 1) {
        setBatchConcurrency(Math.min(4, health.batch_concurrency));
      }
      try {
        const ollama = await checkOllamaStatus();
        if (ollama.reachable && ollama.model_available) {
          setConnection({ state: 'ready', model: ollama.configured_model });
        } else if (ollama.reachable && !ollama.model_available) {
          setConnection({ state: 'model_missing', model: ollama.configured_model });
        } else {
          setConnection({ state: 'ollama_down', model: health.configured_model });
        }
      } catch {
        setConnection({ state: 'ollama_down', model: health.configured_model });
      }
    } catch {
      setConnection({ state: 'backend_down' });
    }
  }, []);

  useEffect(() => {
    void probeServices();
  }, [probeServices]);

  const recomputeRanking = useCallback(
    async (reports: ScreenResponse[], targetWeights: BatchRankingWeights) => {
      if (reports.length === 0) {
        setRankedCandidates([]);
        return;
      }
      setIsReRanking(true);
      try {
        const res = await rankCandidates(reports, targetWeights);
        setRankedCandidates(res.ranked_candidates);
        setRankingMethodology(res.methodology);
      } catch {
        // Keep previous ranking visible if backend briefly disconnects
      } finally {
        setIsReRanking(false);
      }
    },
    []
  );

  const runBatchTasks = useCallback(
    async (
      taskIdsToRun: string[],
      jobPayload: JobInput,
      targetWeights: BatchRankingWeights
    ) => {
      if (taskIdsToRun.length === 0) return;

      setIsRunningBatch(true);
      setScreeningError(null);
      setScreenMode('batch');

      const idSet = new Set(taskIdsToRun);
      setBatchTasks((prev) => {
        const next = prev.map((t) =>
          idSet.has(t.id)
            ? { ...t, status: 'queued' as const, error: null, elapsedSeconds: null }
            : t
        );
        batchTasksRef.current = next;
        return next;
      });

      const queue = [...taskIdsToRun];
      const workerCount = Math.max(1, Math.min(batchConcurrency, queue.length));

      const worker = async () => {
        while (queue.length > 0) {
          const taskId = queue.shift();
          if (!taskId) break;
          const target = batchTasksRef.current.find((t) => t.id === taskId);
          if (!target) continue;

          setBatchTasks((prev) => {
            const next = prev.map((t) =>
              t.id === taskId ? { ...t, status: 'processing' as const, error: null } : t
            );
            batchTasksRef.current = next;
            return next;
          });

          const started = performance.now();
          try {
            const report = await screenResume(target.file, jobPayload);
            const elapsed = (performance.now() - started) / 1000;

            setBatchTasks((prev) => {
              const next = prev.map((t) =>
                t.id === taskId
                  ? { ...t, status: 'completed' as const, elapsedSeconds: elapsed, report, error: null }
                  : t
              );
              batchTasksRef.current = next;
              return next;
            });

            setHistory((prev) => [
              report,
              ...prev.filter((item) => item.evaluation_id !== report.evaluation_id),
            ]);
          } catch (err) {
            const elapsed = (performance.now() - started) / 1000;
            const detail: ScreeningErrorDetail =
              err instanceof ApiRequestError
                ? err.detail
                : {
                    code: 'UNKNOWN_ERROR',
                    message:
                      err instanceof Error
                        ? err.message
                        : 'Unexpected error while evaluating this resume.',
                  };

            setBatchTasks((prev) => {
              const next = prev.map((t) =>
                t.id === taskId
                  ? { ...t, status: 'failed' as const, elapsedSeconds: elapsed, error: detail }
                  : t
              );
              batchTasksRef.current = next;
              return next;
            });
          }

          // Re-rank completed evaluations deterministically via backend (zero LLM calls)
          const doneReports = batchTasksRef.current
            .filter((t) => t.status === 'completed' && t.report !== null)
            .map((t) => t.report as ScreenResponse);
          if (doneReports.length > 0) {
            await recomputeRanking(doneReports, targetWeights);
          }
        }
      };

      await Promise.all(Array.from({ length: workerCount }, () => worker()));
      setIsRunningBatch(false);
      void probeServices();
    },
    [batchConcurrency, probeServices, recomputeRanking]
  );

  const handleAnalyse = async (effectiveJobInput?: JobInput, validFiles?: File[]) => {
    const chosenFiles = validFiles ?? files;
    if (chosenFiles.length === 0 || isAnalysing || isRunningBatch) return;
    const payload = effectiveJobInput ?? jobInput;

    // Single-resume path preserved verbatim
    if (chosenFiles.length === 1) {
      setIsAnalysing(true);
      setScreeningError(null);
      setReportCameFromComparison(false);

      try {
        const result = await screenResume(chosenFiles[0], payload);
        setActiveReport(result);
        setHistory((prev) => [
          result,
          ...prev.filter((item) => item.evaluation_id !== result.evaluation_id),
        ]);
        setActiveView('report');
        void probeServices();
      } catch (err) {
        if (err instanceof ApiRequestError) {
          setScreeningError(err.detail);
        } else {
          setScreeningError({
            code: 'UNKNOWN_ERROR',
            message:
              err instanceof Error
                ? err.message
                : 'An unexpected error occurred while screening the resume.',
          });
        }
      } finally {
        setIsAnalysing(false);
      }
      return;
    }

    // Multi-resume batch screening with live progress & deterministic ranking
    const seen = new Set<string>();
    const tasks: CandidateTaskItem[] = chosenFiles.map((f, idx) => {
      const idKey = fileIdentityKey(f);
      const isDuplicate = seen.has(idKey);
      seen.add(idKey);
      return {
        id: `${idKey}::${Date.now()}::${idx}`,
        file: f,
        filename: f.name,
        status: 'queued',
        isDuplicate,
        elapsedSeconds: null,
        error: null,
        report: null,
      };
    });

    setBatchJobSnapshot(payload);
    setBatchTasks(tasks);
    batchTasksRef.current = tasks;
    setRankedCandidates([]);
    setRankingMethodology(null);
    await runBatchTasks(
      tasks.map((t) => t.id),
      payload,
      weights
    );
  };

  const handleRetryFailed = () => {
    if (isRunningBatch || !batchJobSnapshot) return;
    const failedIds = batchTasksRef.current
      .filter((t) => t.status === 'failed')
      .map((t) => t.id);
    if (failedIds.length > 0) {
      void runBatchTasks(failedIds, batchJobSnapshot, weights);
    }
  };

  const handleRetryOne = (taskId: string) => {
    if (isRunningBatch || !batchJobSnapshot) return;
    void runBatchTasks([taskId], batchJobSnapshot, weights);
  };

  const handleWeightsChange = (nextWeights: BatchRankingWeights) => {
    setWeights(nextWeights);
    const doneReports = batchTasksRef.current
      .filter((t) => t.status === 'completed' && t.report !== null)
      .map((t) => t.report as ScreenResponse);
    if (doneReports.length > 0 && screenMode === 'batch' && !isRunningBatch) {
      void recomputeRanking(doneReports, nextWeights);
    }
  };

  const handleResetForm = () => {
    setFiles([]);
    setJobInput(EMPTY_JOB_INPUT);
    setScreeningError(null);
  };

  const handleNewScreening = () => {
    setScreeningError(null);
    setReportCameFromComparison(false);
    setScreenMode('compose');
    setActiveView('screen');
  };

  const handleOpenHistoryItem = (report: ScreenResponse) => {
    setActiveReport(report);
    setReportCameFromComparison(false);
    setScreeningError(null);
    setActiveView('report');
  };

  const handleOpenCandidateFromComparison = (candidate: RankedCandidate) => {
    setActiveReport(candidate.report);
    setReportCameFromComparison(true);
    setScreeningError(null);
    setActiveView('report');
  };

  const handleOpenTaskReport = (taskId: string) => {
    const found = batchTasksRef.current.find((t) => t.id === taskId);
    if (found?.report) {
      setActiveReport(found.report);
      setReportCameFromComparison(true);
      setScreeningError(null);
      setActiveView('report');
    }
  };

  const handleDeleteHistoryItem = (evaluationId: string) => {
    setHistory((prev) => prev.filter((item) => item.evaluation_id !== evaluationId));
    if (activeReport?.evaluation_id === evaluationId) {
      setActiveReport(null);
      if (activeView === 'report') setActiveView('history');
    }
  };

  const handleClearHistory = () => {
    setHistory([]);
    if (activeReport && !activeReport.is_static_sample) {
      setActiveReport(null);
    }
  };

  const handleLoadStaticPreview = () => {
    setScreeningError(null);
    setReportCameFromComparison(false);
    setActiveReport(STATIC_SAMPLE_REPORT_PREVIEW);
    setActiveView('report');
  };

  const recentRecords = history.slice(0, 4);
  const hasBatchResults = batchTasks.length > 0 && batchJobSnapshot !== null;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopNav
        activeView={activeView}
        historyCount={history.length}
        connection={connection}
        onNavigate={(view) => {
          setScreeningError(null);
          setActiveView(view);
        }}
        onOpenStatus={() => setActiveView('status')}
        onRefreshStatus={() => void probeServices()}
      />

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-5 py-7 sm:px-8">
        {activeView === 'screen' ? (
          screenMode === 'batch' && hasBatchResults ? (
            <div className="space-y-6">
              <BatchProgressPanel
                tasks={batchTasks}
                isRunning={isRunningBatch}
                concurrency={batchConcurrency}
                modelLabel={activeModelLabel}
                onRetryFailed={handleRetryFailed}
                onRetryOne={handleRetryOne}
                onOpenReport={handleOpenTaskReport}
              />

              {rankedCandidates.length > 0 && rankingMethodology ? (
                <ComparisonDashboard
                  job={batchJobSnapshot}
                  rankedCandidates={rankedCandidates}
                  methodology={rankingMethodology}
                  tasks={batchTasks}
                  weights={weights}
                  isReRanking={isReRanking}
                  isRunningBatch={isRunningBatch}
                  onWeightsChange={handleWeightsChange}
                  onOpenCandidateReport={handleOpenCandidateFromComparison}
                  onRetryFailed={handleRetryFailed}
                  onStartNewScreening={handleNewScreening}
                />
              ) : !isRunningBatch ? (
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 flex items-center justify-between gap-4">
                  <p className="text-sm text-[#64748B]">
                    No resumes completed validation in this batch. Retry failed items or start a new screening.
                  </p>
                  <button
                    type="button"
                    onClick={handleNewScreening}
                    className="rounded-lg bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E3A8A] whitespace-nowrap cursor-pointer"
                  >
                    Back to Upload
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E2E8F0] pb-5">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#0F172A]">
                    New Screening
                  </h1>
                  <p className="mt-1 text-sm text-[#64748B]">
                    Evaluate one or multiple PDF/DOCX resumes against shared role requirements with deterministic ranking and Pydantic v2 validation.
                  </p>
                </div>
                {hasBatchResults ? (
                  <button
                    type="button"
                    onClick={() => setScreenMode('batch')}
                    className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2 text-xs font-medium text-[#1E40AF] hover:bg-[#DBEAFE] whitespace-nowrap cursor-pointer"
                  >
                    View Latest Comparison ({rankedCandidates.length} ranked)
                  </button>
                ) : null}
              </div>

              {screeningError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="text-sm font-semibold text-[#991B1B]">
                        Screening Request Could Not Complete ({screeningError.code})
                      </h2>
                      <p className="text-sm leading-relaxed text-[#7F1D1D]">
                        {screeningError.message}
                      </p>
                    </div>
                  </div>

                  {screeningError.hint ? (
                    <p className="rounded-lg border border-[#FECACA] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#334155]">
                      <span className="font-semibold text-[#0F172A]">How to resolve: </span>
                      {screeningError.hint}
                    </p>
                  ) : null}

                  {screeningError.validationErrors &&
                  screeningError.validationErrors.length > 0 ? (
                    <div className="rounded-lg border border-[#FECACA] bg-white p-3.5 space-y-2">
                      <p className="text-xs font-semibold text-[#0F172A]">
                        Pydantic Validation Failures
                      </p>
                      <ul className="space-y-1 font-mono text-[11px] text-[#7F1D1D]">
                        {screeningError.validationErrors.map((ve, idx) => (
                          <li key={idx}>
                            {ve.loc}: {ve.msg} ({ve.type})
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveView('status')}
                      className="text-xs font-medium text-[#991B1B] underline hover:no-underline cursor-pointer"
                    >
                      Open System Status
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreeningError(null)}
                      className="text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ) : null}

              {isAnalysing ? (
                <div
                  aria-live="polite"
                  className="rounded-xl border border-[#E2E8F0] bg-white px-8 py-14 text-center space-y-4"
                >
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#1E40AF]" />
                  <div className="space-y-1.5">
                    <h2 className="text-base font-semibold text-[#0F172A]">
                      Running TraceCV Screening Pipeline
                    </h2>
                    <p className="mx-auto max-w-lg text-xs leading-relaxed text-[#64748B]">
                      Extracting resume text · Building Few-Shot Prompt · Requesting schema-constrained JSON from Ollama ({activeModelLabel}) · Validating with Pydantic v2.
                    </p>
                    <p className="font-mono text-xs text-[#475569] tabular-nums">
                      Elapsed: {elapsedSeconds}s
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-8 xl:grid-cols-12 items-start">
                <div className="xl:col-span-7 min-w-0">
                  <ScreeningComposer
                    files={files}
                    onFilesChange={setFiles}
                    jobInput={jobInput}
                    onJobInputChange={setJobInput}
                    weights={weights}
                    onWeightsChange={setWeights}
                    maxBatchResumes={maxBatchResumes}
                    onAnalyse={(effective, validFiles) =>
                      void handleAnalyse(effective, validFiles)
                    }
                    isAnalysing={isAnalysing || isRunningBatch}
                    onResetForm={handleResetForm}
                  />
                </div>

                <div className="xl:col-span-5 space-y-6">
                  <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5">
                    <div className="space-y-2">
                      <FileSearch className="h-6 w-6 text-[#1E40AF]" strokeWidth={1.75} />
                      <h2 className="text-base font-semibold text-[#0F172A]">
                        Evidence-Based Assessment
                      </h2>
                      <p className="text-xs leading-relaxed text-[#475569]">
                        TraceCV extracts structured candidate records and evaluates each requirement against verbatim resume quotations. Missing mentions are recorded as <span className="font-medium text-[#0F172A]">No evidence found</span> — never assumed to mean lack of skill.
                      </p>
                    </div>

                    <div className="space-y-3 border-t border-[#E2E8F0] pt-4 text-xs">
                      <div>
                        <p className="font-semibold text-[#0F172A]">
                          <span className="font-mono text-[#1E40AF] mr-1.5">01.</span>
                          Single or Multi-Resume Upload
                        </p>
                        <p className="mt-0.5 text-[#64748B]">
                          Upload 1 resume for an individual report or up to {maxBatchResumes} resumes for batch comparison with duplicate warnings.
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#0F172A]">
                          <span className="font-mono text-[#1E40AF] mr-1.5">02.</span>
                          Few-Shot Prompting + Strict Validation
                        </p>
                        <p className="mt-0.5 text-[#64748B]">
                          Every resume runs independently through local Ollama ({activeModelLabel}) with discriminated JSON Schema and strict Pydantic v2 checks.
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#0F172A]">
                          <span className="font-mono text-[#1E40AF] mr-1.5">03.</span>
                          Deterministic Evidence Ranking
                        </p>
                        <p className="mt-0.5 text-[#64748B]">
                          Weighted match (default 70% required + 30% preferred) computed server-side with deterministic tie-breaking — zero LLM winner selection.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 border-t border-[#E2E8F0] pt-4">
                      <button
                        type="button"
                        onClick={handleLoadStaticPreview}
                        className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                      >
                        Preview Sample Report
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveView('methodology')}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] hover:underline cursor-pointer"
                      >
                        <BookOpenCheck className="h-3.5 w-3.5" />
                        Inspect Live Methodology
                      </button>
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      The sample report uses clearly labeled fictional preview data.
                    </p>
                  </section>

                  <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                        <History className="h-4 w-4 text-[#64748B]" />
                        Recent Screenings
                      </h2>
                      {history.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setActiveView('history')}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1E40AF] hover:underline cursor-pointer"
                        >
                          View all
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      ) : null}
                    </div>

                    {recentRecords.length === 0 ? (
                      <p className="text-xs leading-relaxed text-[#64748B]">
                        No evaluations saved yet. Completed screenings will appear here and persist locally in your browser.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[#F1F5F9]">
                        {recentRecords.map((item) => {
                          const pct = item.evaluation.coverage.overall_coverage_percent;
                          return (
                            <li key={item.evaluation_id}>
                              <button
                                type="button"
                                onClick={() => handleOpenHistoryItem(item)}
                                className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-[#F8FAFC] rounded-md px-1 -mx-1 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-[#0F172A]">
                                    {item.evaluation.candidate_name}
                                  </p>
                                  <p className="truncate text-[11px] text-[#64748B]">
                                    {item.job_title}
                                  </p>
                                </div>
                                <span className="font-mono text-xs font-medium text-[#0F172A] tabular-nums shrink-0">
                                  {pct !== null ? `${pct.toFixed(0)}%` : 'N/A'}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                </div>
              </div>
            </div>
          )
        ) : activeView === 'report' ? (
          activeReport ? (
            <EvaluationReport
              key={activeReport.evaluation_id}
              report={activeReport}
              onStartNewScreening={handleNewScreening}
              onBackToHistory={() => setActiveView('history')}
              onBackToComparison={
                reportCameFromComparison && hasBatchResults
                  ? () => {
                      setScreenMode('batch');
                      setActiveView('screen');
                    }
                  : undefined
              }
            />
          ) : (
            <div className="mx-auto max-w-xl rounded-xl border border-[#E2E8F0] bg-white p-10 text-center space-y-4">
              <h2 className="text-lg font-semibold text-[#0F172A]">
                No Active Report Selected
              </h2>
              <p className="text-sm text-[#64748B]">
                Run a new resume screening or open a saved evaluation from your Screening History.
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleNewScreening}
                  className="rounded-lg bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E3A8A] cursor-pointer"
                >
                  New Screening
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('history')}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  Open History
                </button>
              </div>
            </div>
          )
        ) : activeView === 'history' ? (
          <HistoryView
            items={history}
            onOpenReport={handleOpenHistoryItem}
            onDeleteReport={handleDeleteHistoryItem}
            onClearHistory={handleClearHistory}
            onGoToScreen={handleNewScreening}
          />
        ) : activeView === 'methodology' ? (
          <MethodologyView />
        ) : (
          <StatusView />
        )}
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white py-5 no-print">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-2 px-5 text-xs text-[#64748B] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            TraceCV · Evidence-based Resume Intelligence · Resume Screening using Few-Shot Prompting and Pydantic Validation.
          </p>
          <p>
            Local inference via Ollama ({activeModelLabel}) · Decision-support tool only
          </p>
        </div>
      </footer>
    </div>
  );
}
