"""Few-Shot Prompting templates for evidence-grounded resume screening.

This module implements *Few-Shot Prompting* (in-context learning): example input-output
pairs are embedded in the prompt to guide the local LLM's reasoning, quotation accuracy,
and JSON structure. No model weights are modified (this is NOT fine-tuning).
"""

from __future__ import annotations

import json
from typing import Any

from .schemas import OLLAMA_OMITTED_SERVER_COMPUTED_FIELDS

PROMPT_STRATEGY_LABEL = "Few-Shot Prompting (2 input-output examples)"

SYSTEM_INSTRUCTIONS = """You are an evidence-grounded resume screening assistant supporting human reviewers.

RULES:
1. Rely ONLY on explicit resume text. Never fabricate skills, roles, dates, orgs, or quotes.
2. Absence of mention does NOT mean lack of skill. Use status "no_evidence" when unsupported.
3. Stay neutral and concise. Never score hiring probability or issue accept/reject decisions.
4. Copy every "evidence_quote" as a short, exact verbatim substring from RESUME TEXT. Do not paraphrase or merge separate lines.
5. For "experience": use [] if the resume has no work/internship/TA section. Required keys: "title", "organization", "summary" (exact names, NOT role/company/description), plus nullable "duration" and "evidence_quote". Use "Not specified" only if an entry omits a required string.
6. Every "extracted_skills" item MUST have a NON-NULL verbatim "evidence_quote" (omit skills without one).
7. Emit ONE "requirement_assessments" item per required and preferred skill. When status is "supported", "evidence_quote" MUST be a NON-NULL verbatim quote; when "no_evidence", both "evidence_quote" and "source_section" MUST be null.
8. Include ALL keys: "candidate_name", "contact", "professional_summary", "education", "experience", "projects", "extracted_skills", "requirement_assessments", "evaluation_explanation" (min 10 chars). (Server deterministically computes "matched_required_skills", "matched_preferred_skills", and "missing_evidence_requirements" from "requirement_assessments".)
9. Keep "explanation" to one short neutral sentence. Return ONLY compact valid JSON."""

FEW_SHOT_EXAMPLES: list[dict[str, Any]] = [
    {
        "id": "example_1",
        "label": "Example 1 · Populated Experience & Partial Evidence Match",
        "scenario": (
            "Demonstrates exact experience keys (title, organization, duration, summary, evidence_quote), "
            "non-null string evidence_quote on extracted_skills, and supported vs no_evidence assessments."
        ),
        "job_title": "Backend Python Developer",
        "job_description": "Build REST APIs with Python, FastAPI, PostgreSQL. Docker and Redis preferred.",
        "required_skills": ["Python", "FastAPI", "PostgreSQL"],
        "preferred_skills": ["Docker", "Redis"],
        "resume_excerpt": (
            "Asha Verma | asha@example.edu | Austin, TX\n"
            "Experience:\n"
            "SWE Intern, Metro Systems Lab (May 2025 - Aug 2025)\n"
            "Built Python and FastAPI REST APIs with SQLite.\n"
            "Lab Assistant\n"
            "Maintained pytest tests for campus APIs."
        ),
        "expected_json": {
            "candidate_name": "Asha Verma",
            "contact": {
                "email": "asha@example.edu",
                "phone": None,
                "location": "Austin, TX",
                "linkedin": None,
                "github": None,
                "portfolio": None,
            },
            "professional_summary": None,
            "education": [],
            "experience": [
                {
                    "title": "SWE Intern",
                    "organization": "Metro Systems Lab",
                    "duration": "May 2025 - Aug 2025",
                    "summary": "Built Python and FastAPI REST APIs with SQLite.",
                    "evidence_quote": "Built Python and FastAPI REST APIs with SQLite.",
                },
                {
                    "title": "Lab Assistant",
                    "organization": "Not specified",
                    "duration": None,
                    "summary": "Maintained pytest tests for campus APIs.",
                    "evidence_quote": "Maintained pytest tests for campus APIs.",
                },
            ],
            "projects": [],
            "extracted_skills": [
                {"name": "Python", "category": "Languages", "evidence_quote": "Python and FastAPI REST APIs"},
                {"name": "FastAPI", "category": "Frameworks", "evidence_quote": "FastAPI REST APIs"},
                {"name": "SQLite", "category": "Databases", "evidence_quote": "with SQLite."},
                {"name": "pytest", "category": "Testing", "evidence_quote": "pytest tests"},
            ],
            "matched_required_skills": ["Python", "FastAPI"],
            "matched_preferred_skills": [],
            "missing_evidence_requirements": ["PostgreSQL", "Docker", "Redis"],
            "requirement_assessments": [
                {
                    "requirement": "Python",
                    "tier": "required",
                    "status": "supported",
                    "category": "Languages",
                    "evidence_quote": "Built Python and FastAPI REST APIs",
                    "source_section": "Experience",
                    "explanation": "Explicitly used to build REST APIs.",
                },
                {
                    "requirement": "FastAPI",
                    "tier": "required",
                    "status": "supported",
                    "category": "Frameworks",
                    "evidence_quote": "FastAPI REST APIs",
                    "source_section": "Experience",
                    "explanation": "Explicitly cited for REST APIs.",
                },
                {
                    "requirement": "PostgreSQL",
                    "tier": "required",
                    "status": "no_evidence",
                    "category": "Databases",
                    "evidence_quote": None,
                    "source_section": None,
                    "explanation": "No mention of PostgreSQL; only SQLite appears.",
                },
                {
                    "requirement": "Docker",
                    "tier": "preferred",
                    "status": "no_evidence",
                    "category": "DevOps",
                    "evidence_quote": None,
                    "source_section": None,
                    "explanation": "No resume evidence for Docker.",
                },
                {
                    "requirement": "Redis",
                    "tier": "preferred",
                    "status": "no_evidence",
                    "category": "Databases",
                    "evidence_quote": None,
                    "source_section": None,
                    "explanation": "No resume evidence for Redis.",
                },
            ],
            "evaluation_explanation": "Supports 2/3 required skills (Python, FastAPI) and 0/2 preferred; no evidence for PostgreSQL, Docker, Redis.",
        },
    },
    {
        "id": "example_2",
        "label": "Example 2 · Sparse Resume Without Experience Section",
        "scenario": (
            "Demonstrates using empty list for absent experience, null for unavailable contact fields, "
            "'Not specified' for missing required institution, and non-null quotes on extracted_skills."
        ),
        "job_title": "Frontend Data Analyst",
        "job_description": "Build dashboards with TypeScript, React, SQL. D3.js preferred.",
        "required_skills": ["TypeScript", "React", "SQL"],
        "preferred_skills": ["D3.js"],
        "resume_excerpt": (
            "David Okafor\n"
            "B.S. Information Systems, 2026\n"
            "Coursework: SQL databases.\n"
            "Project: React energy dashboard."
        ),
        "expected_json": {
            "candidate_name": "David Okafor",
            "contact": {
                "email": None,
                "phone": None,
                "location": None,
                "linkedin": None,
                "github": None,
                "portfolio": None,
            },
            "professional_summary": None,
            "education": [
                {
                    "institution": "Not specified",
                    "degree": "B.S. Information Systems",
                    "field_of_study": "Information Systems",
                    "graduation_year": "2026",
                    "details": "Coursework: SQL databases.",
                }
            ],
            "experience": [],
            "projects": [
                {
                    "name": "Energy Dashboard",
                    "description": "React energy dashboard.",
                    "technologies": ["React"],
                    "evidence_quote": "React energy dashboard.",
                }
            ],
            "extracted_skills": [
                {"name": "SQL", "category": "Databases", "evidence_quote": "SQL databases."},
                {"name": "React", "category": "Frameworks", "evidence_quote": "React energy dashboard."},
            ],
            "matched_required_skills": ["React", "SQL"],
            "matched_preferred_skills": [],
            "missing_evidence_requirements": ["TypeScript", "D3.js"],
            "requirement_assessments": [
                {
                    "requirement": "TypeScript",
                    "tier": "required",
                    "status": "no_evidence",
                    "category": "Languages",
                    "evidence_quote": None,
                    "source_section": None,
                    "explanation": "No mention of TypeScript.",
                },
                {
                    "requirement": "React",
                    "tier": "required",
                    "status": "supported",
                    "category": "Frameworks",
                    "evidence_quote": "React energy dashboard.",
                    "source_section": "Projects",
                    "explanation": "Built a React project.",
                },
                {
                    "requirement": "SQL",
                    "tier": "required",
                    "status": "supported",
                    "category": "Databases",
                    "evidence_quote": "SQL databases.",
                    "source_section": "Education",
                    "explanation": "Listed in coursework.",
                },
                {
                    "requirement": "D3.js",
                    "tier": "preferred",
                    "status": "no_evidence",
                    "category": "Visualization",
                    "evidence_quote": None,
                    "source_section": None,
                    "explanation": "No mention of D3.js.",
                },
            ],
            "evaluation_explanation": "Supports 2/3 required skills (React, SQL) and 0/1 preferred; no evidence for TypeScript or D3.js.",
        },
    },
]


def _format_example_user_prompt(example: dict[str, Any]) -> str:
    return (
        f"JOB TITLE: {example['job_title']}\n"
        f"JOB DESCRIPTION: {example['job_description']}\n"
        f"REQUIRED SKILLS: {json.dumps(example['required_skills'])}\n"
        f"PREFERRED SKILLS: {json.dumps(example['preferred_skills'])}\n\n"
        f"RESUME TEXT:\n{example['resume_excerpt']}\n\n"
        "Evaluate EVERY required skill and EVERY preferred skill using only the resume text above. "
        "Include every required schema field with exact key names and return JSON only."
    )


def build_screening_messages(
    *,
    job_title: str,
    job_description: str,
    required_skills: list[str],
    preferred_skills: list[str],
    resume_text: str,
) -> list[dict[str, str]]:
    """Build multi-turn chat messages containing system rules, few-shot pairs, and target input."""
    messages: list[dict[str, str]] = [
        {"role": "system", "content": SYSTEM_INSTRUCTIONS}
    ]

    for example in FEW_SHOT_EXAMPLES:
        messages.append(
            {
                "role": "user",
                "content": _format_example_user_prompt(example),
            }
        )
        # Compact JSON + omit server-computed summary lists so few-shot outputs
        # match the exact grammar-constrained schema sent to Ollama.
        compact_expected = {
            key: value
            for key, value in example["expected_json"].items()
            if key not in OLLAMA_OMITTED_SERVER_COMPUTED_FIELDS
        }
        messages.append(
            {
                "role": "assistant",
                "content": json.dumps(compact_expected, ensure_ascii=False, separators=(",", ":")),
            }
        )

    # Cap overly long resumes safely so local 3B models stay inside context budget
    truncated_resume = resume_text.strip()
    if len(truncated_resume) > 14000:
        truncated_resume = truncated_resume[:14000] + "\n...[truncated due to context length]..."

    req_lines = [f"- {skill} (tier: required)" for skill in required_skills if skill.strip()]
    pref_lines = [f"- {skill} (tier: preferred)" for skill in preferred_skills if skill.strip()]
    total_reqs = len(req_lines) + len(pref_lines)
    checklist_block = "\n".join(req_lines + pref_lines)

    target_user_prompt = (
        f"JOB TITLE: {job_title.strip()}\n"
        f"JOB DESCRIPTION: {job_description.strip()}\n"
        f"REQUIREMENTS TO ASSESS ({total_reqs} total — emit ALL {total_reqs} in requirement_assessments):\n"
        f"{checklist_block}\n\n"
        f"RESUME TEXT:\n{truncated_resume}\n\n"
        f"Return compact JSON with ALL {total_reqs} requirement_assessments (both required and preferred). "
        "Keep quotes short and exact verbatim substrings from RESUME TEXT (e.g. a clause naming the skill). "
        "Use `[]` for experience if none; exact keys `title`/`organization`/`summary`. "
        "For `supported`, `evidence_quote` must be a non-null verbatim string; for `no_evidence`, both "
        "`evidence_quote` and `source_section` must be null. Keep explanations concise (1 short sentence). "
        "Provide `evaluation_explanation` >= 10 chars."
    )

    messages.append({"role": "user", "content": target_user_prompt})
    return messages


def build_validation_retry_messages(
    *,
    original_messages: list[dict[str, str]],
    previous_output: str,
    validation_error_summary: str,
) -> list[dict[str, str]]:
    """Append a single corrective turn containing the actual Pydantic validation errors."""
    clipped_previous = previous_output.strip()
    if len(clipped_previous) > 6000:
        clipped_previous = clipped_previous[:6000] + "\n...[truncated]..."

    return [
        *original_messages,
        {"role": "assistant", "content": clipped_previous},
        {
            "role": "user",
            "content": (
                "Your previous JSON response failed strict Pydantic v2 validation with these exact errors:\n"
                f"{validation_error_summary}\n\n"
                "Fix EVERY error listed above and return ONLY one corrected JSON object:\n"
                "- Do NOT invent resume facts, jobs, or quotes.\n"
                "- Every `experience` item MUST use exact required string keys: `title`, `organization`, `summary` "
                "(use \"Not specified\" only if the resume entry omits one; use `[]` if the candidate has no experience).\n"
                "- Every `extracted_skills` item MUST have a non-null, non-empty string `evidence_quote` copied verbatim "
                "from the resume (remove any skill item that lacks a verbatim quote).\n"
                "- Every `requirement_assessments` item with `status`: \"supported\" MUST have a non-empty string "
                "`evidence_quote`; items with `status`: \"no_evidence\" MUST have `evidence_quote`: null.\n"
                "- Include `evaluation_explanation` as a non-empty string (at least 10 characters).\n"
                "Return ONLY valid JSON."
            ),
        },
    ]


def get_methodology_examples_for_api() -> list[dict[str, Any]]:
    """Return a clean summary of few-shot examples for frontend inspection."""
    return [
        {
            "id": ex["id"],
            "label": ex["label"],
            "scenario": ex["scenario"],
            "job_title": ex["job_title"],
            "required_skills": ex["required_skills"],
            "preferred_skills": ex["preferred_skills"],
            "resume_excerpt": ex["resume_excerpt"],
            "expected_json": ex["expected_json"],
        }
        for ex in FEW_SHOT_EXAMPLES
    ]
