"""Unit tests for Pydantic v2 schema validation and coverage calculation."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.schemas import (
    LLMEvaluationPayload,
    RequirementCoverage,
    RequirementEvidence,
    compute_requirement_coverage,
)


def _valid_payload() -> dict:
    return {
        "candidate_name": "Ananya Deshmukh",
        "contact": {"email": "ananya@example.edu"},
        "education": [
            {
                "institution": "State University",
                "degree": "B.S. Computer Science",
                "graduation_year": "2026",
            }
        ],
        "experience": [
            {
                "title": "ML Intern",
                "organization": "Civic Data Lab",
                "summary": "Trained scikit-learn classifiers.",
                "evidence_quote": "Trained scikit-learn classification pipelines",
            }
        ],
        "projects": [],
        "extracted_skills": [
            {
                "name": "Python",
                "category": "Languages",
                "evidence_quote": "Built APIs in Python",
            }
        ],
        "matched_required_skills": ["Python"],
        "matched_preferred_skills": [],
        "missing_evidence_requirements": ["Kubernetes"],
        "requirement_assessments": [
            {
                "requirement": "Python",
                "tier": "required",
                "status": "supported",
                "category": "Languages",
                "evidence_quote": "Built APIs in Python",
                "source_section": "Experience",
                "explanation": "Explicitly evidenced in experience.",
            },
            {
                "requirement": "Kubernetes",
                "tier": "preferred",
                "status": "no_evidence",
                "category": "Cloud & DevOps",
                "evidence_quote": None,
                "source_section": None,
                "explanation": "No resume evidence found mentioning Kubernetes.",
            },
        ],
        "evaluation_explanation": "Resume supports Python and shows no evidence for Kubernetes.",
    }


def test_valid_llm_payload_passes_validation() -> None:
    model = LLMEvaluationPayload.model_validate(_valid_payload())
    assert model.candidate_name == "Ananya Deshmukh"
    assert len(model.requirement_assessments) == 2


def test_supported_requirement_without_quote_fails_validation() -> None:
    payload = _valid_payload()
    payload["requirement_assessments"][0]["evidence_quote"] = None

    with pytest.raises(ValidationError) as exc_info:
        LLMEvaluationPayload.model_validate(payload)

    assert "evidence_quote" in str(exc_info.value)


def test_invalid_status_enum_fails_validation() -> None:
    payload = _valid_payload()
    payload["requirement_assessments"][1]["status"] = "definitely_lacks_skill"

    with pytest.raises(ValidationError):
        LLMEvaluationPayload.model_validate(payload)


def test_no_evidence_clears_stray_quote() -> None:
    item = RequirementEvidence(
        requirement="Docker",
        tier="preferred",
        status="no_evidence",
        evidence_quote="Should be stripped",
        explanation="No mention found.",
    )
    assert item.evidence_quote is None


def test_coverage_percentage_bounds() -> None:
    with pytest.raises(ValidationError):
        RequirementCoverage(
            required_supported=1,
            required_total=1,
            required_coverage_percent=150.0,
            preferred_supported=0,
            preferred_total=0,
            overall_supported=1,
            overall_total=1,
            overall_coverage_percent=100.0,
        )


def test_absent_experience_empty_list_is_valid() -> None:
    payload = _valid_payload()
    payload["experience"] = []
    model = LLMEvaluationPayload.model_validate(payload)
    assert model.experience == []


def test_experience_missing_required_fields_fails_validation() -> None:
    payload = _valid_payload()
    payload["experience"] = [
        {"role": "Intern", "company": "Lab"},  # wrong keys; missing title, organization, summary
        {"title": "TA"},  # missing organization, summary
    ]

    with pytest.raises(ValidationError) as exc_info:
        LLMEvaluationPayload.model_validate(payload)

    locs = {".".join(str(p) for p in err["loc"]) for err in exc_info.value.errors()}
    assert "experience.0.title" in locs
    assert "experience.0.organization" in locs
    assert "experience.0.summary" in locs
    assert "experience.1.organization" in locs
    assert "experience.1.summary" in locs


@pytest.mark.parametrize("bad_quote", [None, "", 123, ["Python"]])
def test_extracted_skill_invalid_evidence_quote_fails_validation(bad_quote: object) -> None:
    payload = _valid_payload()
    payload["extracted_skills"][0]["evidence_quote"] = bad_quote

    with pytest.raises(ValidationError) as exc_info:
        LLMEvaluationPayload.model_validate(payload)

    locs = {".".join(str(p) for p in err["loc"]) for err in exc_info.value.errors()}
    assert "extracted_skills.0.evidence_quote" in locs


@pytest.mark.parametrize("bad_explanation", [None, "", "Short"])
def test_missing_or_short_evaluation_explanation_fails_validation(bad_explanation: object) -> None:
    payload = _valid_payload()
    if bad_explanation is None:
        del payload["evaluation_explanation"]
    else:
        payload["evaluation_explanation"] = bad_explanation

    with pytest.raises(ValidationError) as exc_info:
        LLMEvaluationPayload.model_validate(payload)

    locs = {".".join(str(p) for p in err["loc"]) for err in exc_info.value.errors()}
    assert "evaluation_explanation" in locs


def test_few_shot_examples_pass_strict_pydantic_validation() -> None:
    from app.prompts import FEW_SHOT_EXAMPLES

    assert len(FEW_SHOT_EXAMPLES) >= 2
    for example in FEW_SHOT_EXAMPLES:
        validated = LLMEvaluationPayload.model_validate(example["expected_json"])
        assert validated.candidate_name
        assert len(validated.evaluation_explanation) >= 10
        for skill in validated.extracted_skills:
            assert isinstance(skill.evidence_quote, str) and skill.evidence_quote.strip()


def test_compute_requirement_coverage_formula() -> None:
    assessments = [
        RequirementEvidence(
            requirement="Python",
            tier="required",
            status="supported",
            evidence_quote="Used Python",
            explanation="Found.",
        ),
        RequirementEvidence(
            requirement="SQL",
            tier="required",
            status="no_evidence",
            explanation="Not mentioned.",
        ),
        RequirementEvidence(
            requirement="Docker",
            tier="preferred",
            status="supported",
            evidence_quote="Packaged with Docker",
            explanation="Found.",
        ),
    ]
    coverage, matched_req, matched_pref, missing = compute_requirement_coverage(
        assessments,
        required_skills=["Python", "SQL"],
        preferred_skills=["Docker", "Kubernetes"],
    )
    assert matched_req == ["Python"]
    assert matched_pref == ["Docker"]
    assert missing == ["SQL", "Kubernetes"]
    assert coverage.required_coverage_percent == 50.0
    assert coverage.preferred_coverage_percent == 50.0
    assert coverage.overall_supported == 2
    assert coverage.overall_total == 4
    assert coverage.overall_coverage_percent == 50.0


def test_build_ollama_json_schema_enforces_discriminated_evidence_and_closed_objects() -> None:
    from app.schemas import OLLAMA_OMITTED_SERVER_COMPUTED_FIELDS, build_ollama_json_schema

    schema = build_ollama_json_schema()
    assert schema["additionalProperties"] is False
    # Redundant server-computed summary lists are omitted from LLM generation schema
    for omitted in OLLAMA_OMITTED_SERVER_COMPUTED_FIELDS:
        assert omitted not in schema["properties"]
    # All remaining top-level properties are explicitly required
    assert set(schema["required"]) == set(schema["properties"].keys())

    # RequirementEvidence uses discriminated anyOf so supported MUST have string quote
    branches = schema["properties"]["requirement_assessments"]["items"]["anyOf"]
    assert len(branches) == 2
    by_status = {b["properties"]["status"]["enum"][0]: b for b in branches}
    assert set(by_status.keys()) == {"supported", "no_evidence"}
    assert by_status["supported"]["properties"]["evidence_quote"] == {
        "type": "string",
        "minLength": 1,
    }
    assert "evidence_quote" in by_status["supported"]["required"]
    assert by_status["supported"]["additionalProperties"] is False
    assert by_status["no_evidence"]["properties"]["evidence_quote"] == {"type": "null"}
    assert by_status["no_evidence"]["properties"]["source_section"] == {"type": "null"}

    # No bloat keywords sent to llama.cpp GBNF compiler (minLength: 1 is kept for non-empty quotes/keys)
    serialized = str(schema)
    for bloat in ("maxLength", "maxItems", "minItems"):
        assert bloat not in serialized


def test_verify_evidence_quotes_normalizes_and_flags_non_verbatim() -> None:
    from app.schemas import verify_evidence_quotes

    resume_text = "Experience:\nBuilt FastAPI REST endpoints \u2013 May 2025.\nUsed Python and SQL."
    payload = _valid_payload()
    payload["extracted_skills"] = [
        {"name": "FastAPI", "category": "Frameworks", "evidence_quote": "Built FastAPI REST endpoints - May 2025"},
        {"name": "Docker", "category": "DevOps", "evidence_quote": "Deployed clusters with Docker Swarm"},
    ]
    payload["requirement_assessments"] = [
        {
            "requirement": "Python",
            "tier": "required",
            "status": "supported",
            "category": "Languages",
            "evidence_quote": "Used Python and SQL.",
            "source_section": "Experience",
            "explanation": "Explicitly listed.",
        }
    ]
    model = LLMEvaluationPayload.model_validate(payload)
    verified, total, mismatches = verify_evidence_quotes(model, resume_text)
    assert verified == 2
    assert total == 3
    assert mismatches == ["extracted_skills.1.evidence_quote"]
