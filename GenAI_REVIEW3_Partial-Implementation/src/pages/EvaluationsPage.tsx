import React from 'react';
import {
  FileText,
  CheckCircle2,
  Quote,
  HelpCircle,
  XCircle,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import type { CandidateEvaluation } from '../types/screening';
import { Card, CardHeader } from '../components/Card';
import { Badge } from '../components/Badge';
import { DemoBanner } from '../components/DemoBanner';

interface EvaluationsPageProps {
  evaluations: CandidateEvaluation[];
  selectedEvaluationId: string;
  onSelectEvaluation: (evaluationId: string) => void;
}

export const EvaluationsPage: React.FC<EvaluationsPageProps> = ({
  evaluations,
  selectedEvaluationId,
  onSelectEvaluation,
}) => {
  const activeEval =
    evaluations.find((e) => e.evaluationId === selectedEvaluationId) ??
    evaluations[0];

  if (!activeEval) {
    return (
      <Card padding="lg" className="text-center">
        <p className="text-sm font-medium text-slate-700">
          No candidate results available yet.
        </p>
      </Card>
    );
  }

  const isDemoRecord = activeEval.isDemonstrationData === true;
  const missingEvidenceItems = activeEval.missingRequirements.filter(
    (item) => item.classification === 'missing_evidence'
  );
  const confirmedLackItems = activeEval.missingRequirements.filter(
    (item) => item.classification === 'confirmed_lack'
  );

  return (
    <div className="space-y-6">
      {/* Header + Sample Selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Candidate Results
            </h1>
            {isDemoRecord ? (
              <Badge variant="amber">Demonstration Fixture (Not Live AI)</Badge>
            ) : (
              <Badge variant="teal">FastAPI Backend Result</Badge>
            )}
          </div>
          <p className="text-sm text-slate-600">
            Structured screening output organized into summary, extracted skills,
            evidence-grounded requirement matching, and Pydantic schema status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="candidate-selector"
            className="text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            Record:
          </label>
          <select
            id="candidate-selector"
            value={activeEval.evaluationId}
            onChange={(e) => onSelectEvaluation(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-xs focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          >
            {evaluations.map((ev) => (
              <option key={ev.evaluationId} value={ev.evaluationId}>
                {ev.candidate.fullName} — {ev.resumeFile.fileName}
                {ev.isDemonstrationData ? ' (Demo)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isDemoRecord && (
        <DemoBanner
          compact
          description="This record is static demonstration data illustrating the expected output format. Live Few-Shot Prompting and Pydantic validation have not executed."
        />
      )}

      {/* Section 1: Screening Summary */}
      <Card padding="lg" className="space-y-4">
        <CardHeader
          title="1. Screening Summary"
          subtitle="Preliminary evaluation overview for reviewer inspection"
          action={
            <div className="flex items-center gap-2">
              <Badge variant="slate">{activeEval.resumeFile.fileType}</Badge>
              <Badge variant="blue">
                {isDemoRecord
                  ? `Sample Score: ${activeEval.preliminaryScore}/100`
                  : `Preliminary Score: ${activeEval.preliminaryScore}/100`}
              </Badge>
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3">
          <div>
            <p className="font-semibold uppercase tracking-wider text-slate-400">
              Candidate Profile
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {activeEval.candidate.fullName}
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wider text-slate-400">
              Target Role
            </p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {activeEval.jobTitle}
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wider text-slate-400">
              Resume Document
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{activeEval.resumeFile.fileName}</span>
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Evaluation Explanation
          </p>
          <p className="text-sm leading-relaxed text-slate-700">
            {activeEval.evaluationExplanation}
          </p>
        </div>
      </Card>

      {/* Section 2: Extracted Skills */}
      <Card padding="lg">
        <CardHeader
          title="2. Extracted Skills"
          subtitle="Skills and technical competencies identified in the resume text"
          className="mb-4"
        />
        <div className="flex flex-wrap gap-2">
          {activeEval.extractedSkills.map((skill) => (
            <Badge key={skill} variant="slate" className="py-1 text-xs">
              {skill}
            </Badge>
          ))}
        </div>
      </Card>

      {/* Section 3: Requirement Matching with Resume Evidence */}
      <Card padding="lg" className="space-y-6">
        <CardHeader
          title="3. Requirement Matching with Resume Evidence"
          subtitle="Matched skills backed by verbatim resume quotes, alongside unverified omissions and confirmed gaps"
        />

        {/* Matched Requirements */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Matched Requirements ({activeEval.matchedRequirements.length})
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {activeEval.matchedRequirements.map((req) => (
              <div
                key={req.id}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-teal-600" />
                    <span className="text-sm font-semibold text-slate-900">
                      {req.requirement}
                    </span>
                  </div>
                  <Badge variant={req.category === 'required' ? 'blue' : 'slate'}>
                    {req.category}
                  </Badge>
                </div>

                <div className="mt-3 space-y-2">
                  {req.evidence.map((ev, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="flex items-start gap-2">
                        <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                        <p className="text-xs italic leading-relaxed text-slate-800">
                          “{ev.quote}”
                        </p>
                      </div>
                      <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                        Source: {ev.resumeSection}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Missing Requirements: Missing Evidence vs Confirmed Lack */}
        <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-amber-600" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Missing Resume Evidence ({missingEvidenceItems.length})
                </h3>
              </div>
              <Badge variant="amber">Not Evidenced</Badge>
            </div>

            {missingEvidenceItems.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                None recorded.
              </p>
            ) : (
              missingEvidenceItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-amber-200 bg-amber-50/40 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {item.requirement}
                    </span>
                    <Badge variant={item.category === 'required' ? 'blue' : 'slate'}>
                      {item.category}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                    {item.rationale}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <XCircle className="h-4 w-4 text-rose-600" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Confirmed Lack of Requirement ({confirmedLackItems.length})
                </h3>
              </div>
              <Badge variant="rose">Confirmed Gap</Badge>
            </div>

            {confirmedLackItems.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                No confirmed requirement contradictions found.
              </p>
            ) : (
              confirmedLackItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-rose-200 bg-rose-50/40 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {item.requirement}
                    </span>
                    <Badge variant={item.category === 'required' ? 'blue' : 'slate'}>
                      {item.category}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                    {item.rationale}
                  </p>
                  {item.contradictingExcerpt && (
                    <p className="mt-2 rounded border border-rose-200 bg-white p-2 text-xs italic text-rose-950">
                      “{item.contradictingExcerpt}”
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </Card>

      {/* Section 4: Pydantic Validation Status */}
      <Card padding="lg">
        <CardHeader
          title="4. Pydantic Validation Status"
          subtitle="Structural contract verification for the screening response"
          action={
            isDemoRecord ? (
              <Badge variant="amber">
                <Clock className="h-3.5 w-3.5" />
                <span>Not Executed (Sample Preview)</span>
              </Badge>
            ) : activeEval.validation.status === 'passed' ? (
              <Badge variant="teal">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Backend Validation Passed</span>
              </Badge>
            ) : activeEval.validation.status === 'passed_after_retry' ? (
              <Badge variant="blue">
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Passed After Retry ({activeEval.validation.retryCount})</span>
              </Badge>
            ) : (
              <Badge variant="rose">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Validation Failed</span>
              </Badge>
            )
          }
          className="mb-4"
        />

        {isDemoRecord ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 text-xs leading-relaxed text-amber-950">
            <p className="font-semibold">
              Backend Validation Not Executed on This Sample
            </p>
            <p className="mt-1 text-amber-900">
              Because this is a static demonstration fixture, neither Few-Shot
              Prompting nor live Pydantic validation has run. When the FastAPI
              backend processes a resume, this section displays the confirmed{' '}
              <code className="rounded bg-white px-1 py-0.5 font-mono text-amber-950">
                {activeEval.validation.schemaName} v{activeEval.validation.schemaVersion}
              </code>{' '}
              validation result returned by the server.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="font-mono text-xs text-slate-600">
              Schema: {activeEval.validation.schemaName} v{activeEval.validation.schemaVersion}
            </p>
            <ul className="space-y-2">
              {activeEval.validation.checks.map((check, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs text-slate-700"
                >
                  {check.passed ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                  )}
                  <div>
                    <span className="font-mono font-medium text-slate-900">
                      {check.field}
                    </span>{' '}
                    — {check.rule}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
};
