import React from 'react';
import {
  FileUp,
  FileCode2,
  Layers,
  Cpu,
  ShieldCheck,
  ClipboardCheck,
  ArrowRight,
} from 'lucide-react';
import { Card, CardHeader } from '../components/Card';
import { Badge } from '../components/Badge';

interface PipelineStage {
  stepNumber: number;
  title: string;
  icon: React.FC<{ className?: string }>;
  summary: string;
}

const PIPELINE_STAGES: PipelineStage[] = [
  {
    stepNumber: 1,
    title: 'Resume Input',
    icon: FileUp,
    summary:
      'Accepts a PDF or DOCX resume alongside the job title, description, required skills, and preferred skills.',
  },
  {
    stepNumber: 2,
    title: 'Text Extraction',
    icon: FileCode2,
    summary:
      'Parses raw document files into clean, normalized plain text so downstream prompts operate consistently across formats.',
  },
  {
    stepNumber: 3,
    title: 'Few-Shot Prompting',
    icon: Layers,
    summary:
      'Supplies curated resume-evaluation examples to guide JSON formatting, verbatim evidence quotes, and gap classification.',
  },
  {
    stepNumber: 4,
    title: 'LLM Evaluation',
    icon: Cpu,
    summary:
      'Compares extracted resume content semantically against required and preferred job criteria to produce a structured draft.',
  },
  {
    stepNumber: 5,
    title: 'Pydantic Validation',
    icon: ShieldCheck,
    summary:
      'Validates the LLM JSON output against strict Pydantic v2 models, checking types, score bounds, and required evidence fields.',
  },
  {
    stepNumber: 6,
    title: 'Structured Report',
    icon: ClipboardCheck,
    summary:
      'Presents the verified summary, extracted skills, evidence-backed matches, and validation status for human review.',
  },
];

export const MethodologyPage: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Badge variant="blue">System Architecture</Badge>
          <Badge variant="slate">Review 3 Presentation</Badge>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Methodology
        </h1>
        <p className="max-w-3xl text-sm text-slate-600">
          Overview of the six-stage resume screening pipeline combining Few-Shot
          Prompting with deterministic Pydantic schema validation.
        </p>
      </div>

      {/* Six-Stage Pipeline Visual Flow */}
      <Card padding="lg">
        <CardHeader
          title="Six-Stage System Pipeline"
          subtitle="Resume Input → Text Extraction → Few-Shot Prompting → LLM Evaluation → Pydantic Validation → Structured Report"
          className="mb-5"
        />

        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {PIPELINE_STAGES.map((stage, index) => {
            const Icon = stage.icon;
            return (
              <React.Fragment key={stage.stepNumber}>
                <div className="flex flex-1 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 lg:flex-col lg:items-start lg:gap-2">
                  <div className="flex w-full items-center justify-between">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-blue-600">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Stage {stage.stepNumber}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900">
                    {stage.title}
                  </p>
                </div>

                {index < PIPELINE_STAGES.length - 1 && (
                  <div className="hidden items-center justify-center text-slate-300 lg:flex">
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Brief Explanation of Each Stage */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PIPELINE_STAGES.map((stage) => (
            <div
              key={stage.stepNumber}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-center gap-2">
                <Badge variant="navy">{stage.stepNumber}</Badge>
                <h2 className="text-sm font-semibold text-slate-900">
                  {stage.title}
                </h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {stage.summary}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Core Techniques */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card padding="lg" className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Why Few-Shot Prompting?
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Providing concrete input–output examples in the prompt anchors the
            LLM to cite verbatim resume quotes and clearly separate unmentioned
            skills (<em>missing evidence</em>) from explicit requirement
            contradictions (<em>confirmed lack</em>).
          </p>
        </Card>

        <Card padding="lg" className="space-y-2.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Why Pydantic Validation?
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            LLM outputs can still drift in structure or types. Validating every
            response against Pydantic v2 models in FastAPI guarantees reliable
            fields, bounded scores, and traceable evidence before rendering the
            report.
          </p>
        </Card>
      </div>
    </div>
  );
};
