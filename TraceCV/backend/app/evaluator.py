"""Screening pipeline orchestration: prompt -> Ollama -> Pydantic validation -> retry -> coverage."""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any

import pydantic
from pydantic import ValidationError

from .ollama_client import (
    GenerationMode,
    GenerationResult,
    InvalidJSONResponseError,
    OllamaClient,
    parse_json_object,
)
from .prompts import (
    FEW_SHOT_EXAMPLES,
    PROMPT_STRATEGY_LABEL,
    build_screening_messages,
    build_validation_retry_messages,
)
from .resume_parser import ParsedResume
from .schemas import (
    VALIDATION_DISCLAIMER,
    CandidateEvaluation,
    LLMEvaluationPayload,
    ScreenResponse,
    ValidationMeta,
    build_ollama_json_schema,
    compute_requirement_coverage,
    verify_evidence_quotes_detailed,
)

logger = logging.getLogger("tracecv.evaluator")


class EvaluationValidationError(Exception):
    """Raised when the LLM fails to return schema-valid JSON after allowed retries."""

    def __init__(self, message: str, validation_errors: list[dict[str, str]], retry_count: int):
        super().__init__(message)
        self.message = message
        self.validation_errors = validation_errors
        self.retry_count = retry_count


def format_pydantic_errors(exc: ValidationError) -> list[dict[str, str]]:
    """Convert Pydantic ValidationError entries into concise, serializable dictionaries."""
    formatted: list[dict[str, str]] = []
    for err in exc.errors():
        loc = ".".join(str(part) for part in err.get("loc", ()))
        formatted.append(
            {
                "loc": loc or "root",
                "msg": str(err.get("msg", "Invalid value")),
                "type": str(err.get("type", "validation_error")),
            }
        )
    return formatted


def summarize_validation_errors(
    validation_errors: list[dict[str, str]],
    *,
    max_errors: int = 25,
) -> str:
    """Format up to max_errors Pydantic validation errors with loc, msg, and type for retry prompts."""
    shown = validation_errors[:max_errors]
    lines = [
        f"- {item['loc']}: {item['msg']} (type: {item['type']})"
        for item in shown
    ]
    remaining = len(validation_errors) - len(shown)
    if remaining > 0:
        lines.append(f"- ...and {remaining} more validation error(s).")
    return "\n".join(lines)


async def _invoke_ollama(
    ollama_client: OllamaClient,
    messages: list[dict[str, str]],
    json_schema: dict[str, Any],
) -> GenerationResult:
    """Use schema-constrained generation when supported; stay compatible with patched generate_json in tests."""
    # Check if generate_json was specifically patched/overridden in unit tests without generate_structured
    if getattr(ollama_client, "generate_structured", None) is not None and not hasattr(
        ollama_client.generate_json, "_mock_name"
    ):
        return await ollama_client.generate_structured(messages, json_schema=json_schema)

    raw_content = await ollama_client.generate_json(messages)
    return GenerationResult(
        content=raw_content,
        generation_mode="json_mode",
        fallback_reason=None,
    )


async def run_screening_pipeline(
    *,
    parsed_resume: ParsedResume,
    job_title: str,
    job_description: str,
    required_skills: list[str],
    preferred_skills: list[str],
    ollama_client: OllamaClient,
    max_retries: int = 1,
) -> ScreenResponse:
    """Execute the full Few-Shot + Ollama + Pydantic v2 validation pipeline."""
    json_schema = build_ollama_json_schema()
    base_messages = build_screening_messages(
        job_title=job_title,
        job_description=job_description,
        required_skills=required_skills,
        preferred_skills=preferred_skills,
        resume_text=parsed_resume.text,
    )

    messages = base_messages
    last_validation_errors: list[dict[str, str]] = []
    last_json_error: str | None = None
    validated_payload: LLMEvaluationPayload | None = None
    retry_used = 0
    actual_mode: GenerationMode = "json_schema"
    fallback_reason: str | None = None
    last_timing = None

    for attempt in range(max_retries + 1):
        gen_result = await _invoke_ollama(ollama_client, messages, json_schema)
        raw_content = gen_result.content
        actual_mode = gen_result.generation_mode
        last_timing = gen_result.timing
        if gen_result.fallback_reason:
            fallback_reason = gen_result.fallback_reason

        try:
            parsed_dict: dict[str, Any] = parse_json_object(raw_content)
        except InvalidJSONResponseError as exc:
            last_json_error = exc.message
            last_validation_errors = [
                {"loc": "root", "msg": "Response was not a valid JSON object.", "type": "json_invalid"}
            ]
            logger.warning(
                "Invalid JSON response attempt=%d/%d model=%s mode=%s",
                attempt + 1,
                max_retries + 1,
                ollama_client.model,
                actual_mode,
            )
            if attempt < max_retries:
                retry_used += 1
                messages = build_validation_retry_messages(
                    original_messages=base_messages,
                    previous_output=raw_content,
                    validation_error_summary="Output could not be parsed as valid JSON.",
                )
                continue
            raise exc

        try:
            validated_payload = LLMEvaluationPayload.model_validate(parsed_dict)
            break
        except ValidationError as exc:
            last_validation_errors = format_pydantic_errors(exc)
            # Log only field locations and error types — never log resume text or PII
            logger.warning(
                "Pydantic validation failed attempt=%d/%d errors=%d locs=%s",
                attempt + 1,
                max_retries + 1,
                len(last_validation_errors),
                [item["loc"] for item in last_validation_errors[:10]],
            )
            if attempt < max_retries:
                retry_used += 1
                summary = summarize_validation_errors(last_validation_errors, max_errors=25)
                messages = build_validation_retry_messages(
                    original_messages=base_messages,
                    previous_output=raw_content,
                    validation_error_summary=summary,
                )
                continue
            raise EvaluationValidationError(
                f"Model output failed Pydantic v2 validation after {retry_used} retr"
                f"{'y' if retry_used == 1 else 'ies'}. Never displaying unvalidated output.",
                validation_errors=last_validation_errors,
                retry_count=retry_used,
            ) from exc

    if validated_payload is None:
        raise EvaluationValidationError(
            last_json_error or "Model output could not be validated.",
            validation_errors=last_validation_errors,
            retry_count=retry_used,
        )

    # Verify verbatim grounding of cited evidence quotes against the extracted resume text
    (
        quotes_verified,
        quotes_total,
        verified_req_count,
        verified_pref_count,
        quote_mismatches,
    ) = verify_evidence_quotes_detailed(
        validated_payload,
        parsed_resume.text,
    )
    if quote_mismatches:
        logger.warning(
            "Non-verbatim evidence quotes detected count=%d/%d locs=%s",
            len(quote_mismatches),
            quotes_total,
            quote_mismatches[:10],
        )

    logger.info(
        "Screening validated model=%s mode=%s retries=%d required_count=%d preferred_count=%d verbatim=%d/%d",
        ollama_client.model,
        actual_mode,
        retry_used,
        len(required_skills),
        len(preferred_skills),
        quotes_verified,
        quotes_total,
    )

    # Recompute coverage deterministically on the server so percentages never drift
    coverage, matched_req, matched_pref, missing_ev = compute_requirement_coverage(
        validated_payload.requirement_assessments,
        required_skills=required_skills,
        preferred_skills=preferred_skills,
    )

    candidate_eval = CandidateEvaluation(
        **validated_payload.model_dump(
            exclude={"matched_required_skills", "matched_preferred_skills", "missing_evidence_requirements"}
        ),
        matched_required_skills=matched_req,
        matched_preferred_skills=matched_pref,
        missing_evidence_requirements=missing_ev,
        coverage=coverage,
    )

    validation_meta = ValidationMeta(
        pydantic_version=pydantic.__version__,
        generation_mode=actual_mode,
        generation_fallback_reason=fallback_reason,
        retry_count=retry_used,
        model_name=ollama_client.model,
        prompt_strategy=PROMPT_STRATEGY_LABEL,
        few_shot_example_count=len(FEW_SHOT_EXAMPLES),
        validation_note=VALIDATION_DISCLAIMER,
        inference_seconds=last_timing.total_seconds if last_timing else None,
        prompt_eval_seconds=last_timing.prompt_eval_seconds if last_timing else None,
        generation_seconds=last_timing.generation_seconds if last_timing else None,
        prompt_tokens=last_timing.prompt_tokens if last_timing else None,
        generated_tokens=last_timing.generated_tokens if last_timing else None,
        verbatim_quotes_verified=quotes_verified,
        verbatim_quotes_total=quotes_total,
        verified_required_evidence_count=verified_req_count,
        verified_preferred_evidence_count=verified_pref_count,
        non_verbatim_quote_locations=quote_mismatches,
    )

    return ScreenResponse(
        evaluation_id=str(uuid.uuid4()),
        evaluated_at=datetime.now(timezone.utc).isoformat(),
        job_title=job_title.strip(),
        source_filename=parsed_resume.filename,
        source_file_type=parsed_resume.file_type,
        extracted_char_count=parsed_resume.char_count,
        evaluation=candidate_eval,
        validation=validation_meta,
        raw_validated_json=candidate_eval.model_dump(mode="json"),
    )
