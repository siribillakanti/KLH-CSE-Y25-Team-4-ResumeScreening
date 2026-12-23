"""Pydantic v2 schemas and deterministic coverage computation.

NOTE: Pydantic validates JSON *structure* (types, required fields, enums, numeric bounds).
It does NOT prove the factual truthfulness of claims inside a candidate's resume.
"""

from __future__ import annotations

import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

COVERAGE_FORMULA_DESCRIPTION = (
    "(Number of requirements supported by resume evidence / Total evaluated requirements) × 100"
)

VALIDATION_DISCLAIMER = (
    "Pydantic v2 validated the response schema (types, required fields, nested models, and bounds). "
    "Structural validation does not independently verify whether claims in the resume are factually true."
)


def _strip_optional(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


def _dedupe_strings(items: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for raw in items:
        cleaned = raw.strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            result.append(cleaned)
    return result


class ContactInfo(BaseModel):
    """Optional contact information extracted strictly when present in the resume."""

    model_config = ConfigDict(extra="ignore")

    email: str | None = Field(default=None, max_length=200)
    phone: str | None = Field(default=None, max_length=80)
    location: str | None = Field(default=None, max_length=160)
    linkedin: str | None = Field(default=None, max_length=300)
    github: str | None = Field(default=None, max_length=300)
    portfolio: str | None = Field(default=None, max_length=300)

    @field_validator("email", "phone", "location", "linkedin", "github", "portfolio", mode="before")
    @classmethod
    def clean_optional_fields(cls, value: Any) -> str | None:
        if value is None:
            return None
        return _strip_optional(str(value))


class EducationItem(BaseModel):
    """Academic degree or credential extracted from the resume."""

    model_config = ConfigDict(extra="ignore")

    institution: str = Field(min_length=1, max_length=250)
    degree: str = Field(min_length=1, max_length=250)
    field_of_study: str | None = Field(default=None, max_length=200)
    graduation_year: str | None = Field(default=None, max_length=40)
    details: str | None = Field(default=None, max_length=500)


class ExperienceItem(BaseModel):
    """Work, internship, research, or teaching experience entry."""

    model_config = ConfigDict(extra="ignore")

    title: str = Field(min_length=1, max_length=200)
    organization: str = Field(min_length=1, max_length=200)
    duration: str | None = Field(default=None, max_length=100)
    summary: str = Field(min_length=1, max_length=1000)
    evidence_quote: str | None = Field(default=None, max_length=600)


class ProjectItem(BaseModel):
    """Academic or technical project described in the resume."""

    model_config = ConfigDict(extra="ignore")

    name: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=1000)
    technologies: list[str] = Field(default_factory=list, max_length=30)
    evidence_quote: str | None = Field(default=None, max_length=600)

    @field_validator("technologies", mode="before")
    @classmethod
    def normalize_technologies(cls, value: Any) -> list[str]:
        if not isinstance(value, list):
            return []
        return _dedupe_strings([str(v) for v in value])


class ExtractedSkill(BaseModel):
    """Technical or domain skill explicitly evidenced in the resume text."""

    model_config = ConfigDict(extra="ignore")

    name: str = Field(min_length=1, max_length=120)
    category: str = Field(default="General", min_length=1, max_length=80)
    evidence_quote: str = Field(min_length=1, max_length=600)


class RequirementEvidence(BaseModel):
    """Evidence-backed assessment for a single required or preferred job skill."""

    model_config = ConfigDict(extra="ignore")

    requirement: str = Field(min_length=1, max_length=180)
    tier: Literal["required", "preferred"]
    status: Literal["supported", "no_evidence"]
    category: str = Field(default="General", min_length=1, max_length=80)
    evidence_quote: str | None = Field(default=None, max_length=600)
    source_section: str | None = Field(default=None, max_length=120)
    explanation: str = Field(min_length=1, max_length=800)

    @field_validator("evidence_quote", "source_section", mode="before")
    @classmethod
    def normalize_nullable_text(cls, value: Any) -> str | None:
        if value is None:
            return None
        return _strip_optional(str(value))

    @model_validator(mode="after")
    def enforce_evidence_consistency(self) -> "RequirementEvidence":
        if self.status == "supported" and not self.evidence_quote:
            raise ValueError(
                f'Requirement "{self.requirement}" is marked "supported" but lacks a supporting "evidence_quote".'
            )
        if self.status == "no_evidence":
            # Prevent stray quotes on items marked unsupported by resume text
            self.evidence_quote = None
        return self


class LLMEvaluationPayload(BaseModel):
    """Schema strictly validated directly against the local Ollama LLM's JSON output."""

    model_config = ConfigDict(extra="ignore")

    candidate_name: str = Field(min_length=1, max_length=160)
    contact: ContactInfo = Field(default_factory=ContactInfo)
    professional_summary: str | None = Field(default=None, max_length=1200)
    education: list[EducationItem] = Field(default_factory=list, max_length=15)
    experience: list[ExperienceItem] = Field(default_factory=list, max_length=25)
    projects: list[ProjectItem] = Field(default_factory=list, max_length=25)
    extracted_skills: list[ExtractedSkill] = Field(default_factory=list, max_length=80)
    matched_required_skills: list[str] = Field(default_factory=list, max_length=60)
    matched_preferred_skills: list[str] = Field(default_factory=list, max_length=60)
    missing_evidence_requirements: list[str] = Field(default_factory=list, max_length=100)
    requirement_assessments: list[RequirementEvidence] = Field(default_factory=list, max_length=100)
    evaluation_explanation: str = Field(min_length=10, max_length=2500)

    @field_validator(
        "matched_required_skills",
        "matched_preferred_skills",
        "missing_evidence_requirements",
        mode="before",
    )
    @classmethod
    def normalize_skill_lists(cls, value: Any) -> list[str]:
        if not isinstance(value, list):
            return []
        return _dedupe_strings([str(v) for v in value])


class RequirementCoverage(BaseModel):
    """Deterministic requirement coverage metrics calculated server-side."""

    required_supported: int = Field(ge=0)
    required_total: int = Field(ge=0)
    required_coverage_percent: float | None = Field(default=None, ge=0.0, le=100.0)
    preferred_supported: int = Field(ge=0)
    preferred_total: int = Field(ge=0)
    preferred_coverage_percent: float | None = Field(default=None, ge=0.0, le=100.0)
    overall_supported: int = Field(ge=0)
    overall_total: int = Field(ge=0)
    overall_coverage_percent: float | None = Field(default=None, ge=0.0, le=100.0)
    formula_description: str = Field(default=COVERAGE_FORMULA_DESCRIPTION)


class CandidateEvaluation(LLMEvaluationPayload):
    """Validated LLM payload augmented with deterministic requirement coverage metrics."""

    coverage: RequirementCoverage


class ValidationMeta(BaseModel):
    """Metadata describing the structural validation, constrained decoding, and prompting configuration."""

    schema_name: str = "LLMEvaluationPayload"
    pydantic_version: str
    status: Literal["validated"] = "validated"
    generation_mode: Literal["json_schema", "json_mode_fallback", "json_mode"] = "json_schema"
    generation_fallback_reason: str | None = None
    retry_count: int = Field(ge=0, le=5)
    model_name: str
    prompt_strategy: str
    few_shot_example_count: int = Field(ge=0)
    validation_note: str = Field(default=VALIDATION_DISCLAIMER)
    inference_seconds: float | None = Field(default=None, ge=0.0)
    prompt_eval_seconds: float | None = Field(default=None, ge=0.0)
    generation_seconds: float | None = Field(default=None, ge=0.0)
    prompt_tokens: int | None = Field(default=None, ge=0)
    generated_tokens: int | None = Field(default=None, ge=0)
    verbatim_quotes_verified: int | None = Field(default=None, ge=0)
    verbatim_quotes_total: int | None = Field(default=None, ge=0)
    verified_required_evidence_count: int | None = Field(default=None, ge=0)
    verified_preferred_evidence_count: int | None = Field(default=None, ge=0)
    non_verbatim_quote_locations: list[str] = Field(default_factory=list)


class ScreenResponse(BaseModel):
    """Full API response returned by POST /api/v1/screen."""

    evaluation_id: str
    evaluated_at: str
    job_title: str
    source_filename: str
    source_file_type: Literal["pdf", "docx"]
    extracted_char_count: int = Field(ge=0)
    evaluation: CandidateEvaluation
    validation: ValidationMeta
    raw_validated_json: dict[str, Any]


class ExtractResponse(BaseModel):
    """API response returned by POST /api/v1/extract."""

    filename: str
    file_type: Literal["pdf", "docx"]
    char_count: int = Field(ge=0)
    word_count: int = Field(ge=0)
    page_count: int | None = None
    extracted_text: str
    preview_truncated: bool = False


class HealthResponse(BaseModel):
    """API response returned by GET /api/v1/health."""

    status: Literal["ok"] = "ok"
    service: str
    api_version: str
    pydantic_version: str
    configured_model: str
    ollama_base_url: str
    structured_output_enabled: bool = True
    document_parsers: dict[str, bool] = Field(default_factory=dict)
    max_upload_size_mb: int = 10
    max_validation_retries: int = 1
    ollama_timeout_seconds: float | None = None
    max_batch_resumes: int = 10
    batch_concurrency: int = 1
    ranking_required_weight: float = 0.70
    ranking_preferred_weight: float = 0.30


class OllamaStatusResponse(BaseModel):
    """API response returned by GET /api/v1/ollama/status."""

    reachable: bool
    base_url: str
    configured_model: str
    model_available: bool
    installed_models: list[str] = Field(default_factory=list)
    error_message: str | None = None
    recommended_action: str | None = None


def _pct(supported: int, total: int) -> float | None:
    if total <= 0:
        return None
    return round((supported / total) * 100.0, 1)


def compute_requirement_coverage(
    assessments: list[RequirementEvidence],
    *,
    required_skills: list[str],
    preferred_skills: list[str],
) -> tuple[RequirementCoverage, list[str], list[str], list[str]]:
    """Recompute coverage metrics deterministically from requirement_assessments.

    This avoids trusting any LLM arithmetic and keeps matched/missing lists aligned
    with the actual evidence-backed requirement rows.
    """
    req_list = _dedupe_strings(required_skills)
    pref_list = _dedupe_strings(preferred_skills)

    # Index assessments by lowercase requirement name
    by_name: dict[str, RequirementEvidence] = {
        item.requirement.strip().lower(): item for item in assessments
    }

    matched_required: list[str] = []
    matched_preferred: list[str] = []
    missing_evidence: list[str] = []

    if req_list or pref_list:
        for req in req_list:
            row = by_name.get(req.lower())
            if row and row.status == "supported":
                matched_required.append(req)
            else:
                missing_evidence.append(req)

        for pref in pref_list:
            row = by_name.get(pref.lower())
            if row and row.status == "supported":
                matched_preferred.append(pref)
            else:
                missing_evidence.append(pref)

        req_total = len(req_list)
        pref_total = len(pref_list)
    else:
        # Fallback if the caller supplied assessments without explicit skill arrays
        req_total = 0
        pref_total = 0
        for row in assessments:
            if row.tier == "required":
                req_total += 1
                if row.status == "supported":
                    matched_required.append(row.requirement)
                else:
                    missing_evidence.append(row.requirement)
            else:
                pref_total += 1
                if row.status == "supported":
                    matched_preferred.append(row.requirement)
                else:
                    missing_evidence.append(row.requirement)

    req_supported = len(matched_required)
    pref_supported = len(matched_preferred)
    overall_supported = req_supported + pref_supported
    overall_total = req_total + pref_total

    coverage = RequirementCoverage(
        required_supported=req_supported,
        required_total=req_total,
        required_coverage_percent=_pct(req_supported, req_total),
        preferred_supported=pref_supported,
        preferred_total=pref_total,
        preferred_coverage_percent=_pct(pref_supported, pref_total),
        overall_supported=overall_supported,
        overall_total=overall_total,
        overall_coverage_percent=_pct(overall_supported, overall_total),
    )

    return coverage, matched_required, matched_preferred, missing_evidence


# Fields excluded ONLY from the Ollama grammar schema because the backend
# recomputes them deterministically from requirement_assessments.
OLLAMA_OMITTED_SERVER_COMPUTED_FIELDS: frozenset[str] = frozenset(
    {
        "matched_required_skills",
        "matched_preferred_skills",
        "missing_evidence_requirements",
    }
)


def build_ollama_json_schema() -> dict[str, Any]:
    """Build a grammar-friendly JSON Schema for Ollama constrained decoding.

    Why this differs from raw LLMEvaluationPayload.model_json_schema():
    1. Drops bloat length/count/meta keywords (maxLength, maxItems, title,
       description, default) that expand llama.cpp GBNF grammars while keeping
       minLength: 1 on non-empty required strings (forbidding "" quotes) and
       running full server-side strict Pydantic v2 validation.
    2. Sets additionalProperties: false and explicit required lists on every
       object so small local models cannot rename keys (e.g. 'role' vs 'title')
       or silently omit required fields.
    3. Uses a discriminated anyOf on RequirementEvidence so status='supported'
       MUST include a non-null string evidence_quote, while status='no_evidence'
       MUST set evidence_quote and source_section to null.
    4. Omits the three redundant lists that the backend recomputes
       deterministically from requirement_assessments, cutting output tokens.

    Strict Pydantic v2 validation via LLMEvaluationPayload.model_validate(...)
    still runs in full on every single model response.
    """
    nullable_str: dict[str, Any] = {"type": ["string", "null"]}

    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "candidate_name": {"type": "string"},
            "contact": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "email": nullable_str,
                    "phone": nullable_str,
                    "location": nullable_str,
                    "linkedin": nullable_str,
                    "github": nullable_str,
                    "portfolio": nullable_str,
                },
                "required": ["email", "phone", "location", "linkedin", "github", "portfolio"],
            },
            "professional_summary": nullable_str,
            "education": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": {
                        "institution": {"type": "string"},
                        "degree": {"type": "string"},
                        "field_of_study": nullable_str,
                        "graduation_year": nullable_str,
                        "details": nullable_str,
                    },
                    "required": [
                        "institution",
                        "degree",
                        "field_of_study",
                        "graduation_year",
                        "details",
                    ],
                },
            },
            "experience": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": {
                        "title": {"type": "string"},
                        "organization": {"type": "string"},
                        "duration": nullable_str,
                        "summary": {"type": "string"},
                        "evidence_quote": nullable_str,
                    },
                    "required": ["title", "organization", "duration", "summary", "evidence_quote"],
                },
            },
            "projects": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": {
                        "name": {"type": "string"},
                        "description": {"type": "string"},
                        "technologies": {"type": "array", "items": {"type": "string"}},
                        "evidence_quote": nullable_str,
                    },
                    "required": ["name", "description", "technologies", "evidence_quote"],
                },
            },
            "extracted_skills": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": {
                        "name": {"type": "string", "minLength": 1},
                        "category": {"type": "string", "minLength": 1},
                        "evidence_quote": {"type": "string", "minLength": 1},
                    },
                    "required": ["name", "category", "evidence_quote"],
                },
            },
            "requirement_assessments": {
                "type": "array",
                "items": {
                    "anyOf": [
                        {
                            "type": "object",
                            "additionalProperties": False,
                            "properties": {
                                "requirement": {"type": "string", "minLength": 1},
                                "tier": {"type": "string", "enum": ["required", "preferred"]},
                                "status": {"type": "string", "enum": ["supported"]},
                                "category": {"type": "string", "minLength": 1},
                                "evidence_quote": {"type": "string", "minLength": 1},
                                "source_section": nullable_str,
                                "explanation": {"type": "string", "minLength": 1},
                            },
                            "required": [
                                "requirement",
                                "tier",
                                "status",
                                "category",
                                "evidence_quote",
                                "source_section",
                                "explanation",
                            ],
                        },
                        {
                            "type": "object",
                            "additionalProperties": False,
                            "properties": {
                                "requirement": {"type": "string"},
                                "tier": {"type": "string", "enum": ["required", "preferred"]},
                                "status": {"type": "string", "enum": ["no_evidence"]},
                                "category": {"type": "string"},
                                "evidence_quote": {"type": "null"},
                                "source_section": {"type": "null"},
                                "explanation": {"type": "string"},
                            },
                            "required": [
                                "requirement",
                                "tier",
                                "status",
                                "category",
                                "evidence_quote",
                                "source_section",
                                "explanation",
                            ],
                        },
                    ]
                },
            },
            "evaluation_explanation": {"type": "string"},
        },
        "required": [
            "candidate_name",
            "contact",
            "professional_summary",
            "education",
            "experience",
            "projects",
            "extracted_skills",
            "requirement_assessments",
            "evaluation_explanation",
        ],
    }


def _normalize_quote_text(text: str) -> str:
    text = text.replace("\u2013", "-").replace("\u2014", "-")
    text = text.replace("\u2018", "'").replace("\u2019", "'")
    text = text.replace("\u201c", '"').replace("\u201d", '"')
    text = re.sub(r"\s+", " ", text)
    return text.strip().lower()


def verify_evidence_quotes_detailed(
    payload: LLMEvaluationPayload,
    resume_text: str,
) -> tuple[int, int, int, int, list[str]]:
    """Verify cited evidence quotes verbatim (normalized) against extracted resume text.

    Returns (verified_total, total_quotes, verified_required_reqs, verified_preferred_reqs, mismatch_locs).
    Never includes raw quote text or candidate PII in mismatch_locs.
    """
    norm_resume = _normalize_quote_text(resume_text)
    verified = 0
    total = 0
    verified_req = 0
    verified_pref = 0
    mismatches: list[str] = []

    for idx, skill in enumerate(payload.extracted_skills):
        total += 1
        if _normalize_quote_text(skill.evidence_quote) in norm_resume:
            verified += 1
        else:
            mismatches.append(f"extracted_skills.{idx}.evidence_quote")

    for idx, item in enumerate(payload.requirement_assessments):
        if item.status == "supported" and item.evidence_quote:
            total += 1
            if _normalize_quote_text(item.evidence_quote) in norm_resume:
                verified += 1
                if item.tier == "required":
                    verified_req += 1
                else:
                    verified_pref += 1
            else:
                mismatches.append(f"requirement_assessments.{idx}.evidence_quote")

    return verified, total, verified_req, verified_pref, mismatches


def verify_evidence_quotes(
    payload: LLMEvaluationPayload,
    resume_text: str,
) -> tuple[int, int, list[str]]:
    """Verify whether cited evidence quotes appear verbatim (normalized) in the resume text.

    Returns (verified_count, total_count, non_verbatim_field_locations).
    Never includes raw quote text or candidate PII in the returned locations list.
    """
    verified, total, _ver_req, _ver_pref, mismatches = verify_evidence_quotes_detailed(
        payload, resume_text
    )
    return verified, total, mismatches
