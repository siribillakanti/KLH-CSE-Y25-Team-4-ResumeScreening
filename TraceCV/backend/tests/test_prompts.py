"""Unit tests for Few-Shot Prompt construction."""

from __future__ import annotations

import json

from app.prompts import (
    FEW_SHOT_EXAMPLES,
    SYSTEM_INSTRUCTIONS,
    build_screening_messages,
    build_validation_retry_messages,
)


def test_few_shot_examples_exist_and_are_valid_json() -> None:
    assert len(FEW_SHOT_EXAMPLES) >= 2
    has_populated_experience = False
    has_empty_experience = False

    for example in FEW_SHOT_EXAMPLES:
        assert example["job_title"]
        assert example["resume_excerpt"]
        expected = example["expected_json"]
        assert isinstance(expected, dict)
        assert isinstance(expected["evaluation_explanation"], str)
        assert len(expected["evaluation_explanation"]) >= 10

        exp = expected["experience"]
        assert isinstance(exp, list)
        if exp:
            has_populated_experience = True
            for item in exp:
                assert {"title", "organization", "duration", "summary", "evidence_quote"} <= set(item.keys())
                assert isinstance(item["title"], str) and item["title"].strip()
                assert isinstance(item["organization"], str) and item["organization"].strip()
                assert isinstance(item["summary"], str) and item["summary"].strip()
        else:
            has_empty_experience = True

        for skill in expected["extracted_skills"]:
            assert skill["evidence_quote"] is not None
            assert isinstance(skill["evidence_quote"], str) and skill["evidence_quote"].strip()
            assert skill["evidence_quote"] in example["resume_excerpt"]

        for assessment in expected["requirement_assessments"]:
            assert assessment["tier"] in ("required", "preferred")
            assert assessment["status"] in ("supported", "no_evidence")
            if assessment["status"] == "supported":
                assert assessment["evidence_quote"] is not None
                assert isinstance(assessment["evidence_quote"], str) and assessment["evidence_quote"].strip()
                assert assessment["evidence_quote"] in example["resume_excerpt"]
            else:
                assert assessment["evidence_quote"] is None

        statuses = {r["status"] for r in expected["requirement_assessments"]}
        assert "no_evidence" in statuses
        assert "supported" in statuses

    assert has_populated_experience is True
    assert has_empty_experience is True


def test_build_screening_messages_structure() -> None:
    messages = build_screening_messages(
        job_title="ML Engineer",
        job_description="Build NLP pipelines using Python and PyTorch.",
        required_skills=["Python", "PyTorch"],
        preferred_skills=["Docker"],
        resume_text="Jane Doe\nBuilt PyTorch models in Python.",
    )

    # 1 system + 2 * len(FEW_SHOT_EXAMPLES) + 1 final user prompt
    expected_len = 1 + (2 * len(FEW_SHOT_EXAMPLES)) + 1
    assert len(messages) == expected_len
    assert messages[0]["role"] == "system"
    system_text = messages[0]["content"]
    assert "Never fabricate" in SYSTEM_INSTRUCTIONS
    assert "no_evidence" in system_text
    for required_key in (
        '"candidate_name"',
        '"contact"',
        '"professional_summary"',
        '"education"',
        '"experience"',
        '"title"',
        '"organization"',
        '"duration"',
        '"summary"',
        '"projects"',
        '"extracted_skills"',
        '"evidence_quote"',
        '"matched_required_skills"',
        '"matched_preferred_skills"',
        '"missing_evidence_requirements"',
        '"requirement_assessments"',
        '"evaluation_explanation"',
    ):
        assert required_key in system_text, f"Missing {required_key} in SYSTEM_INSTRUCTIONS"
    assert "NON-NULL" in system_text

    # Every assistant demonstration must parse cleanly as JSON
    for msg in messages:
        if msg["role"] == "assistant":
            parsed = json.loads(msg["content"])
            assert "candidate_name" in parsed
            assert "experience" in parsed
            assert "requirement_assessments" in parsed
            assert "evaluation_explanation" in parsed

    target = messages[-1]["content"]
    assert "ML Engineer" in target
    assert "Python" in target
    assert "Docker" in target
    assert "Jane Doe" in target
    assert "evaluation_explanation" in target


def test_build_validation_retry_messages_appends_error_feedback() -> None:
    base = build_screening_messages(
        job_title="Backend Dev",
        job_description="Build APIs with FastAPI.",
        required_skills=["FastAPI"],
        preferred_skills=[],
        resume_text="Alex Smith — Built APIs.",
    )
    error_lines = [
        f"- field_{i}: Field required (type: missing)"
        for i in range(12)
    ]
    error_lines.extend([
        "- experience.0.title: Field required (type: missing)",
        "- extracted_skills.0.evidence_quote: Input should be a valid string (type: string_type)",
        "- evaluation_explanation: Field required (type: missing)",
    ])
    error_summary = "\n".join(error_lines)

    retry = build_validation_retry_messages(
        original_messages=base,
        previous_output='{"candidate_name": "Alex Smith", "experience": [{}]}',
        validation_error_summary=error_summary,
    )
    assert len(retry) == len(base) + 2
    assert retry[-2]["role"] == "assistant"
    assert retry[-1]["role"] == "user"
    retry_prompt = retry[-1]["content"]
    for i in range(12):
        assert f"field_{i}" in retry_prompt
    assert "experience.0.title" in retry_prompt
    assert "extracted_skills.0.evidence_quote" in retry_prompt
    assert "evaluation_explanation" in retry_prompt
    assert "Do NOT invent resume facts" in retry_prompt
