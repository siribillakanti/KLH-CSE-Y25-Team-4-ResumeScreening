import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { CandidateTaskItem } from '../types/screening';

interface BatchProgressPanelProps {
  tasks: CandidateTaskItem[];
  isRunning: boolean;
  concurrency: number;
  modelLabel: string;
  onRetryFailed: () => void;
  onRetryOne?: (taskId: string) => void;
  onOpenReport?: (taskId: string) => void;
}

export function BatchProgressPanel({
  tasks,
  isRunning,
  concurrency,
  modelLabel,
  onRetryFailed,
  onRetryOne,
  onOpenReport,
}: BatchProgressPanelProps) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === 'completed').length;
  const failed = tasks.filter((t) => t.status === 'failed').length;
  const processing = tasks.filter((t) => t.status === 'processing').length;
  const remaining = tasks.filter((t) => t.status === 'queued').length;
  const finished = completed + failed;
  const progressPct = total > 0 ? Math.round((finished / total) * 100) : 0;

  return (
    <section
      aria-live="polite"
      className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">
            {isRunning ? 'Multi-Resume Screening in Progress' : 'Batch Screening Summary'}
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Evaluating each resume independently with Ollama ({modelLabel}) · Few-Shot Prompting · Strict Pydantic v2 validation · Concurrency: {concurrency}
          </p>
        </div>

        {!isRunning && failed > 0 ? (
          <button
            type="button"
            onClick={onRetryFailed}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry failed ({failed})
          </button>
        ) : null}
      </div>

      {/* Progress bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#475569] tabular-nums">
          <span>
            {finished} of {total} processed
            {failed > 0 ? ` (${failed} failed)` : ''}
          </span>
          <span className="font-mono font-medium text-[#0F172A]">{progressPct}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]"
        >
          <div
            className={`h-full transition-all duration-300 ${
              failed > 0 && !isRunning ? 'bg-[#D97706]' : 'bg-[#1E40AF]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Compact status counters */}
      <dl className="grid grid-cols-2 gap-4 border-y border-[#E2E8F0] py-3.5 text-xs sm:grid-cols-4 tabular-nums">
        <div>
          <dt className="text-[#64748B]">Submitted</dt>
          <dd className="mt-0.5 font-mono text-lg font-semibold text-[#0F172A]">{total}</dd>
        </div>
        <div>
          <dt className="text-[#64748B]">Completed</dt>
          <dd className="mt-0.5 font-mono text-lg font-semibold text-[#15803D]">{completed}</dd>
        </div>
        <div>
          <dt className="text-[#64748B]">Processing</dt>
          <dd className="mt-0.5 font-mono text-lg font-semibold text-[#1E40AF]">{processing}</dd>
        </div>
        <div>
          <dt className="text-[#64748B]">Remaining</dt>
          <dd className="mt-0.5 font-mono text-lg font-semibold text-[#475569]">{remaining}</dd>
        </div>
      </dl>

      {/* Per-candidate live status rows */}
      <ul className="divide-y divide-[#F1F5F9]">
        {tasks.map((task) => {
          const isCompleted = task.status === 'completed';
          const isFailed = task.status === 'failed';
          const isProcessing = task.status === 'processing';

          return (
            <li key={task.id} className="py-3 space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  {isCompleted ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
                  ) : isFailed ? (
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
                  ) : isProcessing ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#1E40AF]" />
                  ) : (
                    <Clock className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#0F172A]">
                      {task.report?.evaluation.candidate_name ?? task.filename}
                    </p>
                    <p className="truncate text-[11px] text-[#64748B]">
                      {task.filename}
                      {task.isDuplicate ? ' · Duplicate warning' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {task.elapsedSeconds !== null ? (
                    <span className="font-mono text-xs text-[#64748B] tabular-nums">
                      {task.elapsedSeconds.toFixed(1)}s
                    </span>
                  ) : null}

                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      isCompleted
                        ? 'text-[#15803D]'
                        : isFailed
                          ? 'text-[#B91C1C]'
                          : isProcessing
                            ? 'text-[#1E40AF]'
                            : 'text-[#64748B]'
                    }`}
                  >
                    {isCompleted
                      ? 'Completed'
                      : isFailed
                        ? 'Failed'
                        : isProcessing
                          ? 'Processing…'
                          : 'Queued'}
                  </span>

                  {isCompleted && onOpenReport ? (
                    <button
                      type="button"
                      onClick={() => onOpenReport(task.id)}
                      className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Report
                    </button>
                  ) : null}

                  {isFailed && !isRunning && onRetryOne ? (
                    <button
                      type="button"
                      onClick={() => onRetryOne(task.id)}
                      className="text-xs font-medium text-[#991B1B] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Retry
                    </button>
                  ) : null}
                </div>
              </div>

              {isFailed && task.error ? (
                <div className="ml-6 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#7F1D1D] space-y-1">
                  <p>
                    <span className="font-semibold">{task.error.code}:</span> {task.error.message}
                  </p>
                  {task.error.hint ? (
                    <p className="text-[11px] text-[#475569]">{task.error.hint}</p>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
