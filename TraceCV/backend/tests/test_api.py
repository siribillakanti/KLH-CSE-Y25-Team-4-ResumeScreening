"""Integration tests for FastAPI routes using mocked Ollama HTTP transport (tests only)."""

from __future__ import annotations

import json
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.schemas import OllamaStatusResponse

client = TestClient(app)


def _sample_pdf_bytes(text: str = "Ananya Deshmukh. Built FastAPI services in Python.") -> bytes:
    fitz = pytest.importorskip("fitz")
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


def _valid_llm_json() -> str:
    return json.dumps(
        {
            "candidate_name": "Ananya Deshmukh",
            "contact": {"email": None, "phone": None, "location": None, "linkedin": None, "github": None, "portfolio": None},
            "professional_summary": None,
            "education": [],
            "experience": [],
            "projects": [],
            "extracted_skills": [
                {"name": "Python", "category": "Languages", "evidence_quote": "in Python"}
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
                    "evidence_quote": "Built FastAPI services in Python.",
                    "source_section": "Summary",
                    "explanation": "Resume explicitly mentions Python.",
                },
                {
                    "requirement": "Kubernetes",
                    "tier": "preferred",
                    "status": "no_evidence",
                    "category": "Cloud & DevOps",
                    "evidence_quote": None,
                    "source_section": None,
                    "explanation": "No resume evidence found.",
                },
            ],
            "evaluation_explanation": "Resume supports Python and has no evidence for Kubernetes.",
        }
    )


def test_health_endpoint() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "pydantic_version" in body
    assert body["configured_model"]
    assert "structured_output_enabled" in body
    assert "document_parsers" in body
    assert set(body["document_parsers"].keys()) == {"pymupdf", "pypdf", "python_docx"}


def test_methodology_endpoint() -> None:
    response = client.get("/api/v1/methodology")
    assert response.status_code == 200
    body = response.json()
    assert len(body["few_shot_examples"]) >= 2
    assert "properties" in body["pydantic_schema"]
    assert "structured_output_enabled" in body
    assert body["generation_strategy"]


def test_extract_endpoint_rejects_unsupported_extension() -> None:
    response = client.post(
        "/api/v1/extract",
        files={"resume": ("notes.txt", b"hello world", "text/plain")},
    )
    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "UNSUPPORTED_FILE_TYPE"


def test_screen_endpoint_returns_503_when_ollama_down() -> None:
    pdf_bytes = _sample_pdf_bytes()
    with patch(
        "app.ollama_client.OllamaClient.check_status",
        new=AsyncMock(
            return_value=OllamaStatusResponse(
                reachable=False,
                base_url="http://localhost:11434",
                configured_model="qwen2.5:3b",
                model_available=False,
                error_message="Ollama unreachable",
            )
        ),
    ):
        response = client.post(
            "/api/v1/screen",
            files={"resume": ("sample.pdf", pdf_bytes, "application/pdf")},
            data={
                "job_title": "Backend Engineer",
                "job_description": "Develop Python APIs and deploy cloud services.",
                "required_skills": json.dumps(["Python"]),
                "preferred_skills": json.dumps(["Kubernetes"]),
            },
        )
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "OLLAMA_UNAVAILABLE"


def test_screen_endpoint_validates_and_returns_report() -> None:
    pdf_bytes = _sample_pdf_bytes()
    with (
        patch(
            "app.ollama_client.OllamaClient.check_status",
            new=AsyncMock(
                return_value=OllamaStatusResponse(
                    reachable=True,
                    base_url="http://localhost:11434",
                    configured_model="qwen2.5:3b",
                    model_available=True,
                    installed_models=["qwen2.5:3b"],
                )
            ),
        ),
        patch(
            "app.ollama_client.OllamaClient.generate_json",
            new=AsyncMock(return_value=_valid_llm_json()),
        ),
    ):
        response = client.post(
            "/api/v1/screen",
            files={"resume": ("sample.pdf", pdf_bytes, "application/pdf")},
            data={
                "job_title": "Backend Engineer",
                "job_description": "Develop Python APIs and deploy cloud services.",
                "required_skills": json.dumps(["Python"]),
                "preferred_skills": json.dumps(["Kubernetes"]),
            },
        )

    assert response.status_code == 200
    body = response.json()
    assert body["evaluation"]["candidate_name"] == "Ananya Deshmukh"
    assert body["evaluation"]["coverage"]["overall_coverage_percent"] == 50.0
    assert body["validation"]["status"] == "validated"
    assert body["validation"]["retry_count"] == 0
    assert body["validation"]["generation_mode"] in {
        "json_schema",
        "json_mode_fallback",
        "json_mode",
    }


def test_screen_endpoint_retries_once_then_fails_cleanly_on_invalid_schema() -> None:
    pdf_bytes = _sample_pdf_bytes()
    bad_json = json.dumps({"candidate_name": ""})  # fails Pydantic validation

    with (
        patch(
            "app.ollama_client.OllamaClient.check_status",
            new=AsyncMock(
                return_value=OllamaStatusResponse(
                    reachable=True,
                    base_url="http://localhost:11434",
                    configured_model="qwen2.5:3b",
                    model_available=True,
                    installed_models=["qwen2.5:3b"],
                )
            ),
        ),
        patch(
            "app.ollama_client.OllamaClient.generate_json",
            new=AsyncMock(return_value=bad_json),
        ) as mock_gen,
    ):
        response = client.post(
            "/api/v1/screen",
            files={"resume": ("sample.pdf", pdf_bytes, "application/pdf")},
            data={
                "job_title": "Backend Engineer",
                "job_description": "Develop Python APIs and deploy cloud services.",
                "required_skills": json.dumps(["Python"]),
                "preferred_skills": json.dumps([]),
            },
        )

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert detail["code"] == "PYDANTIC_VALIDATION_FAILED"
    assert detail["retry_count"] == 1
    assert mock_gen.await_count == 2


def test_screen_endpoint_retry_includes_all_errors_and_recovers_on_valid_retry() -> None:
    pdf_bytes = _sample_pdf_bytes()
    captured_messages: list[list[dict[str, str]]] = []
    # Reproduces the exact 8 failure categories reported on real qwen2.5:3b output
    first_bad_output = json.dumps(
        {
            "candidate_name": "Ananya Deshmukh",
            "experience": [{"role": "Intern"}, {"company": "Lab"}],
            "extracted_skills": [{"name": "Python", "category": "Languages", "evidence_quote": None}],
            "requirement_assessments": [],
        }
    )

    async def fake_generate(messages: list[dict[str, str]]) -> str:
        captured_messages.append(messages)
        if len(captured_messages) == 1:
            return first_bad_output
        return _valid_llm_json()

    with (
        patch(
            "app.ollama_client.OllamaClient.check_status",
            new=AsyncMock(
                return_value=OllamaStatusResponse(
                    reachable=True,
                    base_url="http://localhost:11434",
                    configured_model="qwen2.5:3b",
                    model_available=True,
                    installed_models=["qwen2.5:3b"],
                )
            ),
        ),
        patch(
            "app.ollama_client.OllamaClient.generate_json",
            new=AsyncMock(side_effect=fake_generate),
        ),
    ):
        response = client.post(
            "/api/v1/screen",
            files={"resume": ("sample.pdf", pdf_bytes, "application/pdf")},
            data={
                "job_title": "Backend Engineer",
                "job_description": "Develop Python APIs and deploy cloud services.",
                "required_skills": json.dumps(["Python"]),
                "preferred_skills": json.dumps(["Kubernetes"]),
            },
        )

    assert response.status_code == 200
    assert len(captured_messages) == 2
    retry_user_prompt = captured_messages[1][-1]["content"]
    assert "experience.0.title" in retry_user_prompt
    assert "experience.0.organization" in retry_user_prompt
    assert "experience.0.summary" in retry_user_prompt
    assert "experience.1.title" in retry_user_prompt
    assert "experience.1.organization" in retry_user_prompt
    assert "experience.1.summary" in retry_user_prompt
    assert "extracted_skills.0.evidence_quote" in retry_user_prompt
    assert "evaluation_explanation" in retry_user_prompt

    body = response.json()
    assert body["validation"]["status"] == "validated"
    assert body["validation"]["retry_count"] == 1


def test_summarize_validation_errors_includes_over_eight_and_caps_at_25() -> None:
    from app.evaluator import summarize_validation_errors

    errors = [
        {"loc": f"experience.{i}.title", "msg": "Field required", "type": "missing"}
        for i in range(30)
    ]
    summary = summarize_validation_errors(errors, max_errors=25)
    # Errors 0..24 (including >8) must all appear with loc, msg, and type
    for i in range(25):
        assert f"- experience.{i}.title: Field required (type: missing)" in summary
    assert "experience.25.title" not in summary
    assert "...and 5 more validation error(s)." in summary


def test_screen_endpoint_retry_forwards_more_than_eight_errors() -> None:
    pdf_bytes = _sample_pdf_bytes()
    captured_messages: list[list[dict[str, str]]] = []
    # Produces 10+ validation errors (3 missing experience fields x 3 items + extracted_skills quote + evaluation_explanation = 11 errors)
    first_bad_output = json.dumps(
        {
            "candidate_name": "Ananya Deshmukh",
            "experience": [{}, {}, {}],
            "extracted_skills": [{"name": "Python", "category": "Languages", "evidence_quote": None}],
            "requirement_assessments": [],
        }
    )

    async def fake_generate(messages: list[dict[str, str]]) -> str:
        captured_messages.append(messages)
        if len(captured_messages) == 1:
            return first_bad_output
        return _valid_llm_json()

    with (
        patch(
            "app.ollama_client.OllamaClient.check_status",
            new=AsyncMock(
                return_value=OllamaStatusResponse(
                    reachable=True,
                    base_url="http://localhost:11434",
                    configured_model="qwen2.5:3b",
                    model_available=True,
                    installed_models=["qwen2.5:3b"],
                )
            ),
        ),
        patch(
            "app.ollama_client.OllamaClient.generate_json",
            new=AsyncMock(side_effect=fake_generate),
        ),
    ):
        response = client.post(
            "/api/v1/screen",
            files={"resume": ("sample.pdf", pdf_bytes, "application/pdf")},
            data={
                "job_title": "Backend Engineer",
                "job_description": "Develop Python APIs and deploy cloud services.",
                "required_skills": json.dumps(["Python"]),
                "preferred_skills": json.dumps(["Kubernetes"]),
            },
        )

    assert response.status_code == 200
    assert len(captured_messages) == 2
    retry_prompt = captured_messages[1][-1]["content"]
    for idx in range(3):
        assert f"experience.{idx}.title" in retry_prompt
        assert f"experience.{idx}.organization" in retry_prompt
        assert f"experience.{idx}.summary" in retry_prompt
    assert "extracted_skills.0.evidence_quote" in retry_prompt
    assert "evaluation_explanation" in retry_prompt
    assert "(type: missing)" in retry_prompt
    assert "(type: string_type)" in retry_prompt
