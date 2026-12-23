"""FastAPI application entry point for TraceCV — Evidence-based Resume Intelligence."""

from __future__ import annotations

import asyncio
import json
import logging
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Literal

import pydantic
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .config import get_settings
from .evaluator import EvaluationValidationError, run_screening_pipeline
from .ollama_client import OllamaClient, OllamaError
from .prompts import (
    PROMPT_STRATEGY_LABEL,
    SYSTEM_INSTRUCTIONS,
    get_methodology_examples_for_api,
)
from .ranking import (
    RANKING_DISCLAIMER,
    RankedCandidate,
    RankingConfig,
    RankingMethodology,
    rank_candidates,
)
from .resume_parser import ResumeParsingError, detect_installed_parsers, extract_resume
from .schemas import (
    COVERAGE_FORMULA_DESCRIPTION,
    VALIDATION_DISCLAIMER,
    ExtractResponse,
    HealthResponse,
    LLMEvaluationPayload,
    OllamaStatusResponse,
    ScreenResponse,
    build_ollama_json_schema,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("tracecv.api")

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.api_version,
    description=(
        "TraceCV local-first REST API for evidence-based resume intelligence using "
        "Few-Shot Prompting, Ollama (qwen2.5:3b) with JSON-Schema structured outputs, "
        "and strict Pydantic v2 validation."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _build_ollama_client() -> OllamaClient:
    current = get_settings()
    return OllamaClient(
        base_url=current.ollama_base_url,
        model=current.ollama_model,
        timeout_seconds=current.ollama_timeout_seconds,
        use_structured_output=current.ollama_structured_output,
        keep_alive=current.ollama_keep_alive,
    )


class RankRequest(BaseModel):
    """Request payload for deterministic ranking without invoking the LLM."""

    reports: list[ScreenResponse] = Field(default_factory=list, max_length=50)
    required_weight: float | None = Field(default=None, ge=0.0, le=1.0)
    preferred_weight: float | None = Field(default=None, ge=0.0, le=1.0)


class RankResponse(BaseModel):
    """Deterministic ranking response returned by POST /api/v1/rank."""

    ranked_candidates: list[RankedCandidate]
    methodology: RankingMethodology
    total_candidates: int = Field(ge=0)


class BatchCandidateOutcome(BaseModel):
    """Per-file outcome returned by POST /api/v1/screen/batch."""

    index: int = Field(ge=0)
    filename: str
    status: Literal["completed", "failed"]
    elapsed_seconds: float = Field(ge=0.0)
    is_duplicate: bool = False
    error_code: str | None = None
    error_message: str | None = None
    error_hint: str | None = None
    validation_errors: list[dict[str, str]] | None = None
    report: ScreenResponse | None = None


class BatchScreenResponse(BaseModel):
    """Aggregate response returned by POST /api/v1/screen/batch."""

    batch_id: str
    completed_at: str
    job_title: str
    total_submitted: int = Field(ge=0)
    completed_count: int = Field(ge=0)
    failed_count: int = Field(ge=0)
    duplicate_warnings: list[str] = Field(default_factory=list)
    concurrency_used: int = Field(ge=1)
    total_elapsed_seconds: float = Field(ge=0.0)
    outcomes: list[BatchCandidateOutcome]
    ranked_candidates: list[RankedCandidate]
    methodology: RankingMethodology
    decision_support_notice: str = Field(default=RANKING_DISCLAIMER)


def _parse_skills_list(raw: str | None, field_label: str) -> list[str]:
    if not raw or not raw.strip():
        return []
    text = raw.strip()
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        return [item.strip() for item in text.split(",") if item.strip()]

    if not isinstance(parsed, list):
        raise HTTPException(
            status_code=400,
            detail={
                "code": "INVALID_SKILLS_FORMAT",
                "message": f'"{field_label}" must be a JSON array of strings or comma-separated text.',
            },
        )
    return [str(item).strip() for item in parsed if str(item).strip()]


@app.get("/api/v1/health", response_model=HealthResponse, tags=["System"])
async def health_check() -> HealthResponse:
    """Confirm FastAPI backend health, parser availability, and non-secret runtime config."""
    current = get_settings()
    return HealthResponse(
        status="ok",
        service=current.app_name,
        api_version=current.api_version,
        pydantic_version=pydantic.__version__,
        configured_model=current.ollama_model,
        ollama_base_url=current.ollama_base_url,
        structured_output_enabled=current.ollama_structured_output,
        document_parsers=detect_installed_parsers(),
        max_upload_size_mb=current.max_upload_size_mb,
        max_validation_retries=current.max_validation_retries,
        ollama_timeout_seconds=current.ollama_timeout_seconds,
        max_batch_resumes=current.max_batch_resumes,
        batch_concurrency=current.batch_concurrency,
        ranking_required_weight=current.ranking_required_weight,
        ranking_preferred_weight=current.ranking_preferred_weight,
    )


@app.get("/api/v1/ollama/status", response_model=OllamaStatusResponse, tags=["System"])
async def ollama_status() -> OllamaStatusResponse:
    """Check whether the local Ollama server is reachable and the configured model is available."""
    client = _build_ollama_client()
    return await client.check_status()


@app.get("/api/v1/methodology", tags=["Methodology"])
async def get_methodology() -> dict[str, Any]:
    """Expose the active Few-Shot prompt examples, system instructions, and Pydantic JSON Schema."""
    current = get_settings()
    return {
        "prompt_strategy": PROMPT_STRATEGY_LABEL,
        "system_instructions": SYSTEM_INSTRUCTIONS,
        "few_shot_examples": get_methodology_examples_for_api(),
        "pydantic_schema": LLMEvaluationPayload.model_json_schema(),
        "ollama_generation_schema": build_ollama_json_schema(),
        "structured_output_enabled": current.ollama_structured_output,
        "generation_strategy": (
            "Simplified discriminated JSON-Schema constrained decoding (with automatic JSON-mode fallback if unsupported) + full Pydantic v2 validation"
            if current.ollama_structured_output
            else "JSON mode ('format': 'json') + full Pydantic v2 validation"
        ),
        "coverage_formula": COVERAGE_FORMULA_DESCRIPTION,
        "validation_disclaimer": VALIDATION_DISCLAIMER,
    }


@app.post("/api/v1/extract", response_model=ExtractResponse, tags=["Resume"])
async def extract_resume_endpoint(resume: UploadFile = File(...)) -> ExtractResponse:
    """Extract readable text from an uploaded PDF or DOCX resume."""
    current = get_settings()
    content = await resume.read()

    try:
        parsed = extract_resume(
            resume.filename or "resume",
            content,
            max_size_bytes=current.max_upload_size_bytes,
        )
    except ResumeParsingError as exc:
        logger.warning("Resume extraction rejected code=%s", exc.code)
        raise HTTPException(
            status_code=400,
            detail={"code": exc.code, "message": exc.message, "hint": exc.hint},
        ) from exc

    preview_limit = 6000
    truncated = len(parsed.text) > preview_limit
    preview_text = parsed.text[:preview_limit] + ("\n...[preview truncated]..." if truncated else "")

    return ExtractResponse(
        filename=parsed.filename,
        file_type=parsed.file_type,
        char_count=parsed.char_count,
        word_count=parsed.word_count,
        page_count=parsed.page_count,
        extracted_text=preview_text,
        preview_truncated=truncated,
    )


@app.post("/api/v1/screen", response_model=ScreenResponse, tags=["Screening"])
async def screen_resume_endpoint(
    resume: UploadFile = File(...),
    job_title: str = Form(...),
    job_description: str = Form(...),
    required_skills: str = Form("[]"),
    preferred_skills: str = Form("[]"),
) -> ScreenResponse:
    """Run the full Few-Shot Prompting + local Ollama + Pydantic v2 validation workflow."""
    current = get_settings()

    clean_title = job_title.strip()
    clean_description = job_description.strip()
    if not clean_title:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "MISSING_JOB_TITLE",
                "message": "A job title is required for resume screening.",
            },
        )
    if len(clean_description) < 20:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "MISSING_JOB_DESCRIPTION",
                "message": "Provide a job description of at least 20 characters.",
            },
        )

    req_list = _parse_skills_list(required_skills, "required_skills")
    pref_list = _parse_skills_list(preferred_skills, "preferred_skills")
    if not req_list and not pref_list:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "MISSING_SKILLS",
                "message": "Supply at least one required or preferred skill to evaluate.",
            },
        )

    content = await resume.read()
    try:
        parsed_resume = extract_resume(
            resume.filename or "resume",
            content,
            max_size_bytes=current.max_upload_size_bytes,
        )
    except ResumeParsingError as exc:
        logger.warning("Resume parsing failed during screening code=%s", exc.code)
        raise HTTPException(
            status_code=400,
            detail={"code": exc.code, "message": exc.message, "hint": exc.hint},
        ) from exc

    ollama_client = _build_ollama_client()
    status = await ollama_client.check_status()
    if not status.reachable:
        logger.warning("Screening aborted: Ollama unavailable")
        raise HTTPException(
            status_code=503,
            detail={
                "code": "OLLAMA_UNAVAILABLE",
                "message": status.error_message or "Local Ollama server is not reachable.",
                "hint": f"Start Ollama locally (`ollama serve`) and ensure it listens at {current.ollama_base_url}.",
            },
        )
    if not status.model_available:
        logger.warning("Screening aborted: model=%s unavailable", current.ollama_model)
        raise HTTPException(
            status_code=503,
            detail={
                "code": "MODEL_NOT_FOUND",
                "message": f'Ollama model "{current.ollama_model}" is not downloaded locally.',
                "hint": f"Run `ollama pull {current.ollama_model}` in your terminal and retry.",
            },
        )

    try:
        return await run_screening_pipeline(
            parsed_resume=parsed_resume,
            job_title=clean_title,
            job_description=clean_description,
            required_skills=req_list,
            preferred_skills=pref_list,
            ollama_client=ollama_client,
            max_retries=current.max_validation_retries,
        )
    except OllamaError as exc:
        logger.warning("Screening failed with OllamaError code=%s", exc.code)
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message, "hint": exc.hint},
        ) from exc
    except EvaluationValidationError as exc:
        logger.warning(
            "Screening failed Pydantic validation retries=%d errors=%d",
            exc.retry_count,
            len(exc.validation_errors),
        )
        raise HTTPException(
            status_code=422,
            detail={
                "code": "PYDANTIC_VALIDATION_FAILED",
                "message": exc.message,
                "hint": "Review the field errors below or retry with a clearer resume/job description.",
                "validation_errors": exc.validation_errors,
                "retry_count": exc.retry_count,
            },
        ) from exc


@app.post("/api/v1/rank", response_model=RankResponse, tags=["Ranking"])
async def rank_candidates_endpoint(payload: RankRequest) -> RankResponse:
    """Deterministically rank validated candidate evaluations (zero LLM calls)."""
    current = get_settings()
    req_w = current.ranking_required_weight if payload.required_weight is None else payload.required_weight
    pref_w = current.ranking_preferred_weight if payload.preferred_weight is None else payload.preferred_weight

    try:
        cfg = RankingConfig(required_weight=req_w, preferred_weight=pref_w)
        cfg.normalized_weights()
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "INVALID_RANKING_WEIGHTS", "message": str(exc)},
        ) from exc

    ranked, methodology = rank_candidates(payload.reports, cfg)
    return RankResponse(
        ranked_candidates=ranked,
        methodology=methodology,
        total_candidates=len(ranked),
    )


@app.post("/api/v1/screen/batch", response_model=BatchScreenResponse, tags=["Screening"])
async def screen_batch_endpoint(
    resumes: list[UploadFile] = File(...),
    job_title: str = Form(...),
    job_description: str = Form(...),
    required_skills: str = Form("[]"),
    preferred_skills: str = Form("[]"),
    required_weight: float | None = Form(None),
    preferred_weight: float | None = Form(None),
    concurrency: int | None = Form(None),
) -> BatchScreenResponse:
    """Evaluate multiple resumes independently with bounded concurrency and deterministic ranking."""
    current = get_settings()

    clean_title = job_title.strip()
    clean_description = job_description.strip()
    if not clean_title:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "MISSING_JOB_TITLE",
                "message": "A job title is required for batch resume screening.",
            },
        )
    if len(clean_description) < 20:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "MISSING_JOB_DESCRIPTION",
                "message": "Provide a job description of at least 20 characters.",
            },
        )

    req_list = _parse_skills_list(required_skills, "required_skills")
    pref_list = _parse_skills_list(preferred_skills, "preferred_skills")
    if not req_list and not pref_list:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "MISSING_SKILLS",
                "message": "Supply at least one required or preferred skill to evaluate.",
            },
        )

    if not resumes:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "MISSING_RESUMES",
                "message": "Upload at least one PDF or DOCX resume for batch screening.",
            },
        )

    if len(resumes) > current.max_batch_resumes:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "BATCH_LIMIT_EXCEEDED",
                "message": (
                    f"Submitted {len(resumes)} resumes, which exceeds the configured "
                    f"limit of {current.max_batch_resumes} resumes per batch."
                ),
            },
        )

    req_w = current.ranking_required_weight if required_weight is None else required_weight
    pref_w = current.ranking_preferred_weight if preferred_weight is None else preferred_weight
    try:
        rank_cfg = RankingConfig(required_weight=req_w, preferred_weight=pref_w)
        rank_cfg.normalized_weights()
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "INVALID_RANKING_WEIGHTS", "message": str(exc)},
        ) from exc

    ollama_client = _build_ollama_client()
    status = await ollama_client.check_status()
    if not status.reachable:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "OLLAMA_UNAVAILABLE",
                "message": status.error_message or "Local Ollama server is not reachable.",
                "hint": f"Start Ollama locally (`ollama serve`) and ensure it listens at {current.ollama_base_url}.",
            },
        )
    if not status.model_available:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "MODEL_NOT_FOUND",
                "message": f'Ollama model "{current.ollama_model}" is not downloaded locally.',
                "hint": f"Run `ollama pull {current.ollama_model}` in your terminal and retry.",
            },
        )

    # Bounded concurrency (never unbounded fan-out to a local LLM)
    effective_concurrency = max(1, min(4, current.batch_concurrency if concurrency is None else concurrency))
    semaphore = asyncio.Semaphore(effective_concurrency)

    # Read file bytes up front and detect duplicates by filename + size
    raw_items: list[tuple[int, str, bytes, bool]] = []
    seen_keys: set[tuple[str, int]] = set()
    duplicate_warnings: list[str] = []

    for idx, upload in enumerate(resumes):
        filename = upload.filename or f"resume_{idx + 1}"
        content = await upload.read()
        dup_key = (filename.strip().lower(), len(content))
        is_dup = dup_key in seen_keys
        if is_dup:
            duplicate_warnings.append(f'Duplicate file detected: "{filename}" ({len(content)} bytes).')
        else:
            seen_keys.add(dup_key)
        raw_items.append((idx, filename, content, is_dup))

    batch_start = time.perf_counter()

    async def _evaluate_one(
        idx: int,
        filename: str,
        content: bytes,
        is_dup: bool,
    ) -> BatchCandidateOutcome:
        t0 = time.perf_counter()
        try:
            parsed_resume = extract_resume(
                filename,
                content,
                max_size_bytes=current.max_upload_size_bytes,
            )
        except ResumeParsingError as exc:
            logger.warning("Batch item %d rejected during parsing code=%s", idx, exc.code)
            return BatchCandidateOutcome(
                index=idx,
                filename=filename,
                status="failed",
                elapsed_seconds=round(time.perf_counter() - t0, 2),
                is_duplicate=is_dup,
                error_code=exc.code,
                error_message=exc.message,
                error_hint=exc.hint,
            )

        async with semaphore:
            try:
                report = await run_screening_pipeline(
                    parsed_resume=parsed_resume,
                    job_title=clean_title,
                    job_description=clean_description,
                    required_skills=req_list,
                    preferred_skills=pref_list,
                    ollama_client=ollama_client,
                    max_retries=current.max_validation_retries,
                )
                return BatchCandidateOutcome(
                    index=idx,
                    filename=filename,
                    status="completed",
                    elapsed_seconds=round(time.perf_counter() - t0, 2),
                    is_duplicate=is_dup,
                    report=report,
                )
            except OllamaError as exc:
                logger.warning("Batch item %d failed with OllamaError code=%s", idx, exc.code)
                return BatchCandidateOutcome(
                    index=idx,
                    filename=filename,
                    status="failed",
                    elapsed_seconds=round(time.perf_counter() - t0, 2),
                    is_duplicate=is_dup,
                    error_code=exc.code,
                    error_message=exc.message,
                    error_hint=exc.hint,
                )
            except EvaluationValidationError as exc:
                logger.warning(
                    "Batch item %d failed Pydantic validation retries=%d errors=%d",
                    idx,
                    exc.retry_count,
                    len(exc.validation_errors),
                )
                return BatchCandidateOutcome(
                    index=idx,
                    filename=filename,
                    status="failed",
                    elapsed_seconds=round(time.perf_counter() - t0, 2),
                    is_duplicate=is_dup,
                    error_code="PYDANTIC_VALIDATION_FAILED",
                    error_message=exc.message,
                    error_hint="Review the field errors or retry this candidate individually.",
                    validation_errors=exc.validation_errors,
                )
            except Exception as exc:
                logger.exception("Unexpected error evaluating batch item %d: %s", idx, type(exc).__name__)
                return BatchCandidateOutcome(
                    index=idx,
                    filename=filename,
                    status="failed",
                    elapsed_seconds=round(time.perf_counter() - t0, 2),
                    is_duplicate=is_dup,
                    error_code="INTERNAL_ERROR",
                    error_message="Unexpected error while evaluating this resume.",
                )

    outcomes = list(await asyncio.gather(*(_evaluate_one(*item) for item in raw_items)))
    outcomes.sort(key=lambda o: o.index)

    completed_reports = [o.report for o in outcomes if o.status == "completed" and o.report is not None]
    ranked, methodology = rank_candidates(completed_reports, rank_cfg)
    total_elapsed = round(time.perf_counter() - batch_start, 2)

    logger.info(
        "Batch screening completed batch_size=%d completed=%d failed=%d concurrency=%d total=%.2fs",
        len(outcomes),
        len(completed_reports),
        len(outcomes) - len(completed_reports),
        effective_concurrency,
        total_elapsed,
    )

    return BatchScreenResponse(
        batch_id=str(uuid.uuid4()),
        completed_at=datetime.now(timezone.utc).isoformat(),
        job_title=clean_title,
        total_submitted=len(outcomes),
        completed_count=len(completed_reports),
        failed_count=len(outcomes) - len(completed_reports),
        duplicate_warnings=duplicate_warnings,
        concurrency_used=effective_concurrency,
        total_elapsed_seconds=total_elapsed,
        outcomes=outcomes,
        ranked_candidates=ranked,
        methodology=methodology,
    )
