"""Unit and integration tests for deterministic ranking and multi-resume batch screening."""

from __future__ import annotations

import io
import json
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.ranking import RankingConfig, compute_weighted_score, rank_candidates
from app.schemas import (
    CandidateEvaluation,
    OllamaStatusResponse,
    RequirementCoverage,
    RequirementEvidence,
    ScreenResponse,
    ValidationMeta,
)

client = TestClient(app)


def _make_pdf_bytes(text: str) -> bytes:
    fitz = pytest.importorskip("fitz")
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


def _make_docx_bytes(lines: list[str]) -> bytes:
    docx = pytest.importorskip("docx")
    document = docx.Document()
    for line in lines:
        document.add_paragraph(line)
    buf = io.BytesIO()
    document.save(buf)
    return buf.getvalue()


def _make_report(
    eval_id: str,
    name: str,
    filename: str,
    *,
    req_sup: int,
    req_tot: int,
    pref_sup: int,
    pref_tot: int,
    ver_req: int | None = None,
    ver_pref: int | None = None,
    exp_count: int = 1,
    file_type: str = "pdf",
) -> ScreenResponse:
    req_pct = round((req_sup / req_tot) * 100.0, 1) if req_tot > 0 else None
    pref_pct = round((pref_sup / pref_tot) * 100.0, 1) if pref_tot > 0 else None
    ov_sup = req_sup + pref_sup
    ov_tot = req_tot + pref_tot
    ov_pct = round((ov_sup / ov_tot) * 100.0, 1) if ov_tot > 0 else None

    assessments: list[RequirementEvidence] = []
    for i in range(req_tot):
        sup = i < req_sup
        assessments.append(
            RequirementEvidence(
                requirement=f"Req{i}",
                tier="required",
                status="supported" if sup else "no_evidence",
                evidence_quote=f"Used Req{i}" if sup else None,
                explanation="Evaluated.",
            )
        )
    for i in range(pref_tot):
        sup = i < pref_sup
        assessments.append(
            RequirementEvidence(
                requirement=f"Pref{i}",
                tier="preferred",
                status="supported" if sup else "no_evidence",
                evidence_quote=f"Used Pref{i}" if sup else None,
                explanation="Evaluated.",
            )
        )

    exps = [
        {
            "title": f"Role {i}",
            "organization": "Acme Lab",
            "summary": "Built APIs.",
            "evidence_quote": "Built APIs.",
        }
        for i in range(exp_count)
    ]

    cov = RequirementCoverage(
        required_supported=req_sup,
        required_total=req_tot,
        required_coverage_percent=req_pct,
        preferred_supported=pref_sup,
        preferred_total=pref_tot,
        preferred_coverage_percent=pref_pct,
        overall_supported=ov_sup,
        overall_total=ov_tot,
        overall_coverage_percent=ov_pct,
    )
    ev = CandidateEvaluation(
        candidate_name=name,
        experience=exps,
        requirement_assessments=assessments,
        evaluation_explanation="Candidate evaluation summary for ranking tests.",
        coverage=cov,
    )
    val = ValidationMeta(
        pydantic_version="2.10.4",
        retry_count=0,
        model_name="qwen2.5:3b",
        prompt_strategy="Few-Shot Prompting (2 input-output examples)",
        few_shot_example_count=2,
        verified_required_evidence_count=ver_req if ver_req is not None else req_sup,
        verified_preferred_evidence_count=ver_pref if ver_pref is not None else pref_sup,
        verbatim_quotes_verified=(ver_req if ver_req is not None else req_sup) + (ver_pref if ver_pref is not None else pref_sup),
        verbatim_quotes_total=ov_sup,
    )
    return ScreenResponse(
        evaluation_id=eval_id,
        evaluated_at="2026-12-23T00:00:00Z",
        job_title="Backend Engineer",
        source_filename=filename,
        source_file_type=file_type,  # type: ignore[arg-type]
        extracted_char_count=500,
        evaluation=ev,
        validation=val,
        raw_validated_json={},
    )


def _valid_llm_json(name: str, *, include_python: bool = True, include_docker: bool = False) -> str:
    return json.dumps(
        {
            "candidate_name": name,
            "contact": {"email": None, "phone": None, "location": None, "linkedin": None, "github": None, "portfolio": None},
            "professional_summary": None,
            "education": [],
            "experience": [],
            "projects": [],
            "extracted_skills": (
                [{"name": "Python", "category": "Languages", "evidence_quote": "Python"}]
                if include_python
                else []
            ),
            "requirement_assessments": [
                {
                    "requirement": "Python",
                    "tier": "required",
                    "status": "supported" if include_python else "no_evidence",
                    "category": "Languages",
                    "evidence_quote": "Python" if include_python else None,
                    "source_section": "Summary" if include_python else None,
                    "explanation": "Checked Python.",
                },
                {
                    "requirement": "Docker",
                    "tier": "preferred",
                    "status": "supported" if include_docker else "no_evidence",
                    "category": "DevOps",
                    "evidence_quote": "Docker" if include_docker else None,
                    "source_section": "Summary" if include_docker else None,
                    "explanation": "Checked Docker.",
                },
            ],
            "evaluation_explanation": f"Evaluated {name} against Python and Docker requirements.",
        }
    )


def test_weighted_score_formula_and_single_tier_fallbacks() -> None:
    # 70% * 100 + 30% * 50 = 85.0
    assert (
        compute_weighted_score(
            required_coverage_percent=100.0,
            preferred_coverage_percent=50.0,
            required_total=4,
            preferred_total=2,
            effective_required_weight=0.70,
            effective_preferred_weight=0.30,
        )
        == 85.0
    )
    # Required only -> 100% weight on required
    assert (
        compute_weighted_score(
            required_coverage_percent=66.7,
            preferred_coverage_percent=None,
            required_total=3,
            preferred_total=0,
            effective_required_weight=1.0,
            effective_preferred_weight=0.0,
        )
        == 66.7
    )
    # Preferred only -> 100% weight on preferred
    assert (
        compute_weighted_score(
            required_coverage_percent=None,
            preferred_coverage_percent=50.0,
            required_total=0,
            preferred_total=2,
            effective_required_weight=0.0,
            effective_preferred_weight=1.0,
        )
        == 50.0
    )


def test_ranking_default_weights_and_tie_breakers() -> None:
    # Candidate A & B both score 70%:
    #   A: 100% req, 0% pref -> wins tie-breaker #1 (higher required coverage)
    #   B: 57.1% req (4/7), 100% pref (70*0.571 + 30*1 = 70.0)
    cand_b = _make_report("b", "Candidate B", "b.pdf", req_sup=4, req_tot=7, pref_sup=2, pref_tot=2)
    cand_a = _make_report("a", "Candidate A", "a.pdf", req_sup=7, req_tot=7, pref_sup=0, pref_tot=2)
    ranked, methodology = rank_candidates([cand_b, cand_a], RankingConfig(required_weight=0.7, preferred_weight=0.3))
    assert methodology.effective_required_weight == 0.7
    assert methodology.effective_preferred_weight == 0.3
    assert [c.candidate_name for c in ranked] == ["Candidate A", "Candidate B"]
    assert ranked[0].is_top_ranked is True
    assert ranked[0].rank == 1
    assert ranked[1].rank == 2
    assert ranked[0].tie_breaker_note is not None


def test_ranking_tie_breaker_verified_required_evidence_and_exact_tie() -> None:
    # Same weighted score, same required %, same preferred %, different verified required quotes
    low_ver = _make_report("1", "Low Ver", "1.pdf", req_sup=2, req_tot=2, pref_sup=1, pref_tot=2, ver_req=1, ver_pref=1)
    high_ver = _make_report("2", "High Ver", "2.pdf", req_sup=2, req_tot=2, pref_sup=1, pref_tot=2, ver_req=2, ver_pref=1)
    exact_tie = _make_report("3", "Exact Tie", "3.pdf", req_sup=2, req_tot=2, pref_sup=1, pref_tot=2, ver_req=2, ver_pref=1)

    ranked, _ = rank_candidates([low_ver, exact_tie, high_ver])
    assert ranked[0].rank == 1
    assert ranked[1].rank == 1
    assert ranked[0].is_exact_tie is True
    assert ranked[1].is_exact_tie is True
    assert ranked[2].rank == 3
    assert ranked[2].candidate_name == "Low Ver"


def test_rank_endpoint_recomputes_with_custom_weights() -> None:
    req_heavy = _make_report("r1", "Req Heavy", "r1.pdf", req_sup=2, req_tot=2, pref_sup=0, pref_tot=2)
    pref_heavy = _make_report("r2", "Pref Heavy", "r2.pdf", req_sup=0, req_tot=2, pref_sup=2, pref_tot=2)

    resp = client.post(
        "/api/v1/rank",
        json={
            "reports": [req_heavy.model_dump(mode="json"), pref_heavy.model_dump(mode="json")],
            "required_weight": 0.2,
            "preferred_weight": 0.8,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["ranked_candidates"][0]["candidate_name"] == "Pref Heavy"
    assert body["ranked_candidates"][0]["weighted_score_percent"] == 80.0


def test_rank_endpoint_rejects_zero_weights() -> None:
    resp = client.post(
        "/api/v1/rank",
        json={"reports": [], "required_weight": 0.0, "preferred_weight": 0.0},
    )
    assert resp.status_code == 400
    assert resp.json()["detail"]["code"] == "INVALID_RANKING_WEIGHTS"


def test_batch_endpoint_handles_mixed_pdf_docx_invalid_and_duplicates() -> None:
    pdf_a = _make_pdf_bytes("Alice Dev. Built Python and Docker services.")
    docx_b = _make_docx_bytes(["Bob Student", "Learned Python in coursework."])

    async def fake_generate(messages: list[dict[str, str]]) -> str:
        user_text = messages[-1]["content"]
        if "Alice Dev" in user_text:
            return _valid_llm_json("Alice Dev", include_python=True, include_docker=True)
        return _valid_llm_json("Bob Student", include_python=True, include_docker=False)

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
        resp = client.post(
            "/api/v1/screen/batch",
            files=[
                ("resumes", ("alice.pdf", pdf_a, "application/pdf")),
                ("resumes", ("bob.docx", docx_b, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")),
                ("resumes", ("bad.txt", b"unsupported file", "text/plain")),
                ("resumes", ("alice.pdf", pdf_a, "application/pdf")),  # duplicate
            ],
            data={
                "job_title": "Python Developer",
                "job_description": "Build Python backend services and Docker containers.",
                "required_skills": json.dumps(["Python"]),
                "preferred_skills": json.dumps(["Docker"]),
                "concurrency": "2",
            },
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["total_submitted"] == 4
    assert body["completed_count"] == 3
    assert body["failed_count"] == 1
    assert body["concurrency_used"] == 2
    assert len(body["duplicate_warnings"]) == 1
    assert body["outcomes"][2]["status"] == "failed"
    assert body["outcomes"][2]["error_code"] == "UNSUPPORTED_FILE_TYPE"
    assert body["outcomes"][3]["is_duplicate"] is True
    # Alice (100%) ranks ahead of Bob (70%)
    assert body["ranked_candidates"][0]["candidate_name"] == "Alice Dev"
    assert body["ranked_candidates"][0]["weighted_score_percent"] == 100.0
    assert body["ranked_candidates"][2]["candidate_name"] == "Bob Student"
    assert body["ranked_candidates"][2]["weighted_score_percent"] == 70.0


def test_batch_endpoint_preserves_valid_results_on_partial_validation_failure() -> None:
    pdf_ok = _make_pdf_bytes("Good Candidate. Python developer.")
    pdf_bad = _make_pdf_bytes("Broken Candidate. Some text.")

    async def fake_generate(messages: list[dict[str, str]]) -> str:
        user_text = messages[-1]["content"]
        if "Good Candidate" in user_text:
            return _valid_llm_json("Good Candidate", include_python=True, include_docker=False)
        return json.dumps({"candidate_name": ""})  # fails strict Pydantic validation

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
        resp = client.post(
            "/api/v1/screen/batch",
            files=[
                ("resumes", ("good.pdf", pdf_ok, "application/pdf")),
                ("resumes", ("broken.pdf", pdf_bad, "application/pdf")),
            ],
            data={
                "job_title": "Python Developer",
                "job_description": "Build Python backend services and Docker containers.",
                "required_skills": json.dumps(["Python"]),
                "preferred_skills": json.dumps(["Docker"]),
            },
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["completed_count"] == 1
    assert body["failed_count"] == 1
    assert body["ranked_candidates"][0]["candidate_name"] == "Good Candidate"
    assert body["outcomes"][1]["status"] == "failed"
    assert body["outcomes"][1]["error_code"] == "PYDANTIC_VALIDATION_FAILED"


def test_batch_endpoint_rejects_over_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAX_BATCH_RESUMES", "2")
    pdf = _make_pdf_bytes("Candidate Python.")

    resp = client.post(
        "/api/v1/screen/batch",
        files=[
            ("resumes", ("a.pdf", pdf, "application/pdf")),
            ("resumes", ("b.pdf", pdf, "application/pdf")),
            ("resumes", ("c.pdf", pdf, "application/pdf")),
        ],
        data={
            "job_title": "Python Developer",
            "job_description": "Build Python backend services and Docker containers.",
            "required_skills": json.dumps(["Python"]),
            "preferred_skills": json.dumps([]),
        },
    )
    assert resp.status_code == 400
    assert resp.json()["detail"]["code"] == "BATCH_LIMIT_EXCEEDED"
